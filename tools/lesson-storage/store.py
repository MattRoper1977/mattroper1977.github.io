"""Verify a versioned download store and prepare a separate Pages folder.

The input is the complete output AFTER the original build and admission checks.
This program never removes a file. Only a release with proven live addresses can
be packaged by the opt-in publication workflow. No credentials are used.
"""
from __future__ import annotations
import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import http.client
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import threading
import time
from urllib.parse import quote, urlsplit

# Pinned 2026-12-15 from the reviewed Lessons delivery commit and its downloads subtree.
COMMIT='74664dfeba8bc6017240bec394bf9afdd5fafaa8'
TREE='87e6de2a582906be18dcef2738555de2ac24809d'
COUNT=5086
TOTAL=1035505987
LIMIT=1_000_000_000
CHUNK=8*1024*1024
LIVE='https://madebymatt.uk'
LOCAL='http://127.0.0.1:8794'
PREFIX='/Lessons/'
TYPES={'.pdf':'application/pdf','.zip':'application/zip',
       '.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
       '.pptx':'application/vnd.openxmlformats-officedocument.presentationml.presentation'}


def require(value,detail):
    if not value:
        raise ValueError(detail)


def digest(path):
    with path.open('rb') as inp:
        h=sha256()
        for b in iter(lambda:inp.read(1024*1024),b''):
            h.update(b)
        return h.hexdigest()


def unique(pairs):
    d={}
    for k,v in pairs:
        require(k not in d,'Duplicate key '+k)
        d[k]=v
    return d


def git(root,*args):
    return subprocess.check_output(['git','-C',str(root),*args],text=True).strip()


def inventory(root):
    require(root.is_dir() and not root.is_symlink(),'Expected plain directory')
    out={}
    for path in root.rglob('*'):
        require(not path.is_symlink(),'Symlink in '+str(path))
        if path.is_dir():
            continue
        require(path.is_file(),'Unexpected file '+str(path))
        rel=path.relative_to(root).as_posix()
        out[rel]=(path.stat().st_size,digest(path))
    return out


def store_files(store):
    require(git(store,'rev-parse','HEAD')==COMMIT,'Unreviewed store commit')
    require(git(store,'rev-parse','HEAD:downloads')==TREE,'Incorrect download tree')
    doc=json.loads((store/'dist/manifest.json').read_text(),object_pairs_hook=unique)
    require(doc['tree']==TREE and doc['count']==COUNT and doc['bytes']==TOTAL,'Manifest drift')
    require(doc.get('chunk')==CHUNK,'Unexpected store chunk size')
    selected={}
    for key,(n,h) in doc['routes'].items():
        require(key.startswith(PREFIX),'Invalid prefix')
        name=key[len(PREFIX):]
        require(all(c not in ('','.','..') for c in name.split('/')) and not re.search(r'[\\\x00-\x1f\x7f]',name),'Invalid path')
        require(Path(name).suffix in TYPES and re.fullmatch(r'[a-f0-9]{64}',h) and n>0,'Unapproved asset')
        selected[name]=(n,h)
    require(len(selected)==COUNT and sum(n for n,_ in selected.values())==TOTAL,'Incomplete store')
    require(inventory(store/'downloads')==selected,'Store files do not match manifest')
    return selected


def checked_core(full,selected,protected):
    for name,record in selected.items():
        require(full.get(name)==record,'Missing or changed download '+name)
    # Keep a second copy of the downloads spanning more than one Worker asset.
    # These five original paths then survive a complete bypass of the Worker.
    retained={name for name,(size,_) in selected.items() if size>CHUNK}
    core={name:record for name,record in full.items() if name not in selected or name in retained}
    require(core.keys() & selected.keys()==retained,'Incorrect overlap')
    require(all(p in core for p in protected),'Missing monitored path')
    require(all(p in core for p in ('subject.html','kits/class_tools/My_tools.html','resources.json','index.html')),'Critical page missing')
    require(len(core)+len(selected)-len(retained)==len(full) and {**core,**selected}==full,'Recombined output differs')
    require(sum(n for n,h in core.values())<LIMIT,'Reduced Pages tree still exceeds 1 GB')
    return core


def prepare(root,selected,output):
    require(not output.exists() and not output.is_symlink() and root.resolve() not in output.resolve().parents,'Use a fresh destination outside the build')
    full=inventory(root)
    watch=json.loads(Path(__file__).with_name('watch.json').read_text())
    watched=[p+'index.html' if not p or p.endswith('/') else p for p in watch]
    require(len(set(watched))==24,'Unexpected witness list')
    core=checked_core(full,selected,watched)
    output.mkdir(parents=True)
    for name in core:
        p=output/name
        p.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(root/name,p)
    copied=inventory(output)
    require(copied==core and {**copied,**selected}==full,'Copy or recombination failed')
    overlap={k:v for k,v in selected.items() if k in copied}
    store_only={k:v for k,v in selected.items() if k not in copied}
    summary={k:{'files':len(d),'bytes':sum(n for n,h in d.values())} for k,d in
             [('approved',full),('pages',copied),('store',selected),('retained',overlap),('store_only',store_only)]}
    summary['monitored_paths_retained']=len(watched)
    summary['spare_bytes']=LIMIT-summary['pages']['bytes']
    summary['verified_recombined_sha256']=sha256(json.dumps(sorted(full.items())).encode()).hexdigest()
    print('CAPACITY',json.dumps(summary,sort_keys=True),flush=True)
    if os.getenv('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'],'a',encoding='utf-8') as log:
            print('## Lessons package before the network check\n',file=log)
            print('| Location | Files | Bytes |\n| --- | ---: | ---: |',file=log)
            for key,label in [('approved','Complete build'),('pages','Pages candidate'),('store','Download store'),
                              ('retained','Included in both'),('store_only','Require separate delivery')]:
                info=summary[key]
                print(f"| {label} | {info['files']:,} | {info['bytes']:,} |",file=log)
            print(f"\n{summary['spare_bytes']:,} bytes remain below the 1 GB Pages ceiling in this build. "
                  f"If delivery bypasses the Worker, {len(store_only):,} files need another origin. "
                  "A successful rehearsal does not establish live failover.",file=log)
    return summary


def check_http(origin,selected,root):
    require(origin in (LOCAL,LIVE) or re.fullmatch(r'https://mbm-lesson-downloads\.[a-z0-9-]+\.workers\.dev',origin),'Unrecognised test host')
    u=urlsplit(origin)
    tls=threading.local()
    def send(method,path,headers,limit):
        for attempt in range(3):
            try:
                if not getattr(tls,'conn',None):
                    cls=http.client.HTTPSConnection if u.scheme=='https' else http.client.HTTPConnection
                    tls.conn=cls(u.hostname,u.port,timeout=35)
                tls.conn.request(method,path,headers={'Accept-Encoding':'identity','Cache-Control':'no-cache','User-Agent':'MBM-download-validation/1',**headers})
                req=tls.conn.getresponse()
                status=req.status
                if status==429 or 500<=status<600:
                    raise OSError('Temporary response '+str(status))
                require(status in (200,206,304,416),f'Unexpected status {status} for {path}')
                require(req.getheader('X-MBM-Store')==TREE,'Not served from the verified store: '+path)
                buf=req.read(limit+1)
                require(len(buf)<=limit,'Oversize response for '+path)
                return status,req,buf
            except (http.client.HTTPException,OSError):
                if getattr(tls,'conn',None):
                    tls.conn.close()
                tls.conn=None
                if attempt==2:
                    raise
                time.sleep(1+attempt)
    def one(item):
        name,(n,h)=item
        path=PREFIX+quote(name,safe='/')
        status,response,body=send('GET',path,{},n)
        require(status==200 and n==len(body) and sha256(body).hexdigest()==h,'Incorrect download '+name)
        require(response.getheader('Content-Type','').split(';')[0]==TYPES[Path(name).suffix],'Incorrect media type '+name)
        return n
    probes={}
    for p,(n,h) in selected.items():
        probes.setdefault(Path(p).suffix,p)
        if n>CHUNK:
            probes[p]=p
        if quote(p,safe='/')!=p:
            probes.setdefault('encoded',p)
    # Fail at the first header before attempting the complete check on a live host.
    for p in sorted(set(probes.values())):
        n,h=selected[p]
        path=PREFIX+quote(p,safe='/')+'?mbm_check='+TREE[:12]
        status,head,b=send('HEAD',path,{},0)
        require(status==200 and not b and int(head.getheader('Content-Length','0'))==n,'HEAD failed '+p)
        start=CHUNK-8 if n>CHUNK else 0
        end=min(n-1,start+31)
        status,r,b=send('GET',path,{'Range':f'bytes={start}-{end}'},end-start+1)
        with (root/p).open('rb') as inp:
            inp.seek(start)
            expected=inp.read(end-start+1)
        require(status==206 and r.getheader('Content-Range')==f'bytes {start}-{end}/{n}' and b==expected,'Incorrect range '+p)
        status,_,_=send('GET',path,{'If-None-Match':'"'+h+'"'},0)
        require(status==304,'ETag failed '+p)
    count=total=0
    with ThreadPoolExecutor(max_workers=5 if origin==LOCAL else 4) as pool:
        items=iter(selected.items())
        for base in range(0,len(selected),100):
            batch=[next(items) for _ in range(min(100,len(selected)-base))]
            total+=sum(pool.map(one,batch))
            count+=len(batch)
            if count%1000==0:
                print('Read and verified',count,flush=True)
    require(count==len(selected) and total==sum(n for n,h in selected.values()),'Transport incomplete')
    print('HTTP PASS',origin,count,total,'HEAD/ETag/range samples',len(set(probes.values())),flush=True)


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--store',required=True,type=Path)
    ap.add_argument('--full',type=Path)
    ap.add_argument('--out',type=Path)
    ap.add_argument('--origin',required=True)
    args=ap.parse_args()
    chosen=store_files(args.store)
    require(bool(args.out)==bool(args.full),'Specify both build paths, or neither for a remote audit')
    if args.out:
        prepare(args.full,chosen,args.out)
    check_http(args.origin,chosen,args.store/'downloads')


if __name__=='__main__':
    main()
