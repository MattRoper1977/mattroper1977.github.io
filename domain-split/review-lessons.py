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
paths = [p for p in tree if p.lower().endswith(gate.OFFICE+('.pdf',))]
def scan(p):
    ext = Path(p).suffix.lower()
    try:
        f = Path('lessons') / p
        if not f.is_file():return ext,['unavailable']
        data = f.read_bytes()
        allowed = tree[p]
        if hashlib.sha256(data).hexdigest() not in (allowed if isinstance(allowed,list) else [allowed]):
            return ext,['different_bytes']
        text = gate.pdf_text(data) if ext=='.pdf' else gate.office_read(data)[2]
        flags = set()
        if not text.strip():flags.add('no_extractable_text')
        if gate.staff_hits(text,rules['staff'],capital=True):flags.add('staff_key_candidate')
        findings = gate.text_findings(text,rules,'item')
        flags.update('slot' if ': T ' in f else 'working_trace' for f in findings)
        if findings:flags.add('slot_or_trace')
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
