"""Check existing public witness addresses without downloading the 1.3 GB review ZIP."""
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path
import sys
from urllib.parse import quote
from urllib.request import Request,urlopen
from store import LIVE,PREFIX,digest,require
root=Path(sys.argv[1])
paths=json.loads(Path(__file__).with_name('watch.json').read_text())
require(len(paths)==len(set(paths))==24,'Incomplete witness list')
def check(p):
    name,sep,query=p.partition('?')
    path=name+'index.html' if not name or name.endswith('/') else name
    url=LIVE+PREFIX+quote(name,safe='/')+sep+query
    req=Request(url,headers={'Accept-Encoding':'identity','Cache-Control':'no-cache','User-Agent':'MBM-storage-readback/1'})
    with urlopen(req,timeout=45) as r:
        h=hashlib.sha256(r.read((root/path).stat().st_size+1)).hexdigest()
        require(r.status==200 and r.geturl()==url and h==digest(root/path),'Readback mismatch '+p)
    print('Verified',PREFIX+p)
    return 1
with ThreadPoolExecutor(max_workers=3) as pool:
    print('LIVE READBACK PASS',sum(pool.map(check,paths)),'paths')
    extra=['subject.html?subject=science','kits/class_tools/My_tools.html','resources.json']
    print('CLASSROOM READBACK PASS',sum(pool.map(check,extra)),'paths')
