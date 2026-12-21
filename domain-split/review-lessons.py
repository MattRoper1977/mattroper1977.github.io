"""Review only. Emit totals, never text, names or paths."""
from pathlib import Path
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
import sys, json, logging, warnings, hashlib
sys.path.insert(0,'lessons/tools')
import check_download_metadata as gate
logging.disable(logging.CRITICAL)
warnings.filterwarnings('ignore')
rules = gate.load_house_rules()
tree = json.loads(Path('domain-split/education-publication-admission.json').read_text())['trees']['education-lessons']
paths = [p for p in gate.git('ls-files','-z').decode().split('\0') if p.lower().endswith(gate.OFFICE+('.pdf',))]
def scan(p):
    ext = Path(p).suffix.lower()
    if p not in tree:ext = 'other '+ext
    try:
        f = Path('lessons') / p
        if not f.is_file():return ext,['unavailable']
        data = f.read_bytes()
        allowed = tree.get(p,[])
        if p in tree and hashlib.sha256(data).hexdigest() not in (allowed if isinstance(allowed,list) else [allowed]):
            return ext,['different_bytes']
        text = gate.pdf_text(data) if ext.endswith('.pdf') else gate.office_read(data)[2]
        flags = set()
        if not text.strip():
            flags.add('no_extractable_text')
            if ext.endswith('.pdf') and p in tree:
                import subprocess, tempfile, os
                with tempfile.TemporaryDirectory() as tmp:
                    subprocess.run(['pdftoppm','-scale-to','1500','-gray',str(f),tmp+'/sheet'],check=True,stderr=subprocess.DEVNULL,timeout=180)
                    pages=sorted(Path(tmp).glob('*.pgm'))
                    if not pages: flags.add('missing_raster')
                    for page in pages:
                        result=subprocess.run(['tesseract',str(page),'stdout','-l','eng'],check=True,stderr=subprocess.DEVNULL,stdout=subprocess.PIPE,env=dict(os.environ,OMP_THREAD_LIMIT='1'),timeout=75)
                        text+='\n'+result.stdout.decode('utf8','replace')
                    flags.add('ocr_attempted')
                    if not text.strip():flags.add('no_ocr_words')

        if gate.staff_hits(text,rules['staff'],capital=True):
            flags.add('staff_key_candidate')
            family = 'cover' if gate.path_findings(p,rules,'item') else 'worksheet' if p.startswith('Science/Grow/resources/GS_W') else 'other'
            flags.add('candidate_'+family)
            if family=='other' and p in tree:
                flags.add('review_'+hashlib.sha256(p.encode()).hexdigest()[:16])
        if ext.endswith('.pdf') and text.strip()=='':
            import pypdf,io
            if any(len(page.images) for page in pypdf.PdfReader(io.BytesIO(data)).pages):flags.add('image_only')
        findings = gate.text_findings(text,rules,'item')
        flags.update('slot' if ': T ' in f else 'working_trace' for f in findings)
        if findings:
            flags.add('slot_or_trace')
            for family in ['slots','leftovers']:
                for k,rx in rules[family]:
                    if rx.search(text):flags.add('type_'+k)
        return ext,['read',*flags]
    except Exception as err:
        return ext,['unreadable_'+type(err).__name__]
if __name__=='__main__':
    tally = Counter()
    names = Counter()
    for path in tree:
        if any(': C ' in r for r in gate.path_findings(path,rules,'item')):
            names['primary' if path.startswith('Humanities/') else 'other']+=1
    print('COVER PATH COUNTS',dict(names))
    with ProcessPoolExecutor(max_workers=3) as pool:
        for i,(ext,flags) in enumerate(pool.map(scan,paths,chunksize=10),1):
            tally.update(ext+' '+flag for flag in flags)
            if i%1000==0:print('progress',i)
    print('BODY COUNTS',dict(sorted(tally.items())))
