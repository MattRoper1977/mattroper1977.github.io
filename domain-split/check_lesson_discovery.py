"""Regression checks for current-source discovery and its audience boundary."""
import argparse
import json
import tempfile
from pathlib import Path
from urllib.parse import unquote, urlparse
from build_preview import ROOT, EDUCATION_OVERRIDES, current_lesson_entries

def identity(route):
    return unquote(urlparse(route).path).removesuffix('index.html').rstrip('/') or '/'

ap=argparse.ArgumentParser();ap.add_argument('--lessons',type=Path,required=True);args=ap.parse_args()
old=json.loads((ROOT/'data/mbm-search-index.json').read_text())['entries']
current=current_lesson_entries(old,args.lessons)
def pupils(rows):
    result=set()
    for entry in rows:
        role=EDUCATION_OVERRIDES.get(unquote(urlparse(entry['route']).path))
        if role=='pupil' or (not role and entry.get('safeForPupils') is True and entry.get('category') in {'lesson','resource'}):
            result.add(identity(entry['route']))
    return result
assert pupils(current)==pupils(old),'Audience eligibility changed while refreshing discovery'
for route in EDUCATION_OVERRIDES:
    assert sum(identity(e['route'])==identity(route) for e in current)==1,'Duplicate education override'
planning=[e for e in current if e['route'].startswith('https://github.com/mattroper1977/Lessons/tree/main/Planning/')]
# r1255 (19 Dec 2026): the Planning folder left the public tree, so no discovery row may point at it.
assert len(planning)==0,'Planning boundary changed: the retired Planning folder is linked again'
# r1258 (21 Dec 2026, option C): the Humanities cover pack left the public tree; no discovery row, and no
# row in the committed search index, may point at it.
COVER_FOLDER='_Cover_Autumn1_W3-W7/'
cover=[e for e in current+old if COVER_FOLDER in unquote(e['route'])]
assert len(cover)==0,'Cover boundary changed: the retired Humanities cover pack is linked again'
with tempfile.TemporaryDirectory() as directory:
    root=Path(directory)
    for route in ['https://example.com/lesson','../private.html','/absolute.html','folder\\lesson.html']:
        (root/'resources.json').write_text(json.dumps([{'file':route,'type':'teacher','title':'Control'}]))
        try:current_lesson_entries(old,root)
        except ValueError:pass
        else:raise AssertionError('Unsafe discovery route accepted: '+route)
print(json.dumps({'result':'PASS','retainedPupilRoutes':len(pupils(current)),'planningLinks':len(planning),'coverLinks':len(cover),'rejectedRouteControls':4}))

# Quick find and the older search feeds must agree after publication.
from quick_find import lesson_routes, local_route, refresh
import copy

pack = 'Science/Teaching_Packs/Week One.pptx'
base = 'https://github.com/MattRoper1977/Lessons/raw/' + 'a' * 40 + '/'
archive = {'base': base, 'files': {pack: 'b' * 64}}
download = base + pack.replace(' ', '%20')
row = {'file': pack, 'kind': 'pack', 'title': 'Week one',
       'files': [{'path': 'other.pdf', 'download': base + 'other.pdf'},
                 {'path': pack, 'download': base + pack}]}
for bad in ('', 'https://example.com/' + pack, base + 'other.pdf', base.replace('a'*40, 'main') + pack):
    changed = copy.deepcopy(row)
    changed['files'][1]['download'] = bad
    try: lesson_routes([changed], archive)
    except ValueError: pass
    else: raise AssertionError('Unverified pack download accepted: ' + bad)
for bad in ('//example.com/a', 'javascript:alert(1)', '/Lessons/https://example.com/',
            'https://github.com/mattroper1977/Lessons/tree/main/Planning/BUILD',
            'https://madebymatt.uk.example.com/a', '/Lessons/%2e%2e/a', '/%5cexample.com'):
    try: local_route(bad, '/Lessons/')
    except ValueError: pass
    else: raise AssertionError('Unreviewed quick find route accepted: ' + bad)
with tempfile.TemporaryDirectory() as directory:
    out = Path(directory)
    data = out / 'education-site/data'
    data.mkdir(parents=True)
    (out / 'education-lessons').mkdir()
    (out / 'education-lessons/resources.json').write_text(json.dumps([row, {'file': 'lesson.html#start'}]))
    stale = {'route': '/Lessons/' + pack, 'external': False, 'safeForPupils': False}
    (data / 'mbm-search-index.json').write_text(json.dumps({'entries': [stale]}))
    (data / 'domain-catalogue.json').write_text(json.dumps({
        'education': [{'route': stale['route'].replace(' ', '%20')}], 'pupils': [], 'externalRoutes': []}))
    (data / 'resource-collections.json').write_text(json.dumps([{'path': stale['route']}]))
    spring = {'route': '/spring-2/?lesson=ABC', 'kind': 'lessons', 'title': 'Spring board'}
    (data / 'mbm-unified-search.json').write_text(json.dumps({'entries': [stale, spring]}))
    counts = refresh(out, archive)
    assert counts == {'index': 1, 'quickFind': 1, 'education': 1, 'pupils': 0, 'collections': 1}
    entries = json.loads((data / 'mbm-unified-search.json').read_text())['entries']
    assert entries == [{**stale, 'route': download, 'external': True, 'kind': 'packs'}, spring]
    index = json.loads((data / 'mbm-search-index.json').read_text())
    assert index['entries'][0] == {**stale, 'route': download, 'external': True}
    domain = json.loads((data / 'domain-catalogue.json').read_text())
    assert domain['education'][0]['route'] == download and domain['externalRoutes'] == [download]
    assert not domain['pupils']
    assert json.loads((data / 'resource-collections.json').read_text())[0]['path'] == download
print('PASS Quick find archive, retired Planning, local links, pupil boundary and invalid destination controls')
