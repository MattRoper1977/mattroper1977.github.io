"""Check five fixed public addresses for the 16 December delivery, using five HTTPS requests."""
import hashlib
import urllib.error
import urllib.request
from urllib.parse import quote
import sys
import http.client

from store import LIVE, PREFIX, TREE, TYPES
# Pinned 2026-12-16 from the reviewed Lessons download tree (TREE in store.py).
# SHA-256 covers the four complete files and 32 bytes across the 8 MiB boundary
# of the presentation. These expected bytes stay independent of the live server
# so this check can also run when the local build is unavailable.
FILES=[
    ('primary/year4/science/autumn/group-classify-living-things/Y4_GroupClassify_SoW_and_Plans.docx', 14607, 0, 14607, 'd1875c33dcc725d652d41e6e5fd4319f1eef41566f9c9c38700db247af3c17d0'),
    ('LundyLoop/2_leadership/Head_Office_Summary.pdf', 21311, 0, 21311, 'bd9fc7d82878968b2603ad8cc5dcc9c203dc8b5a804bdc94aee092ccfee4beb4'),
    ('5_6 Local Choice/Autumn_2_2026-27/local_choice_a2_w01/Public/Briefing_Slides.pptx', 36727, 0, 36727, '128265ac68dab77db7605769b6b7ce763e3c34e39c6bb91e410e1899d471f9b7'),
    ('Science/Teaching_Packs/GROW/downloads/GROW_Science_Autumn1_W3-W7_DOCX_Collection.zip', 934810, 0, 934810, '2482706e4f9c7e192287acfd02e7c09381597a1a9fc772c9d39fe630eba5a3aa'),
    ('LundyLoop/6_posters/source/LundyLoop_Sublime_Posters_EDITABLE_MASTER.pptx', 37403138, 8388592, 32, 'abd5a271030a45e1f6198b4a9b8a97036704e7dd30c61b0ce790ab9ee0174cfe'),
]

class DirectOnly(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None

def check(entry):
    name,full_size,start,length,expected=entry
    headers={'Accept-Encoding':'identity','User-Agent':'MadeByMatt-Storage-Rehearsal/1.0','Cache-Control':'no-cache'}
    is_part=length!=full_size
    end=start+length-1
    if is_part:headers['Range']=f'bytes={start}-{end}'
    address=LIVE+PREFIX+quote(name,safe='/')
    opener=urllib.request.build_opener(DirectOnly())
    with opener.open(urllib.request.Request(address,headers=headers),timeout=20) as r:
        if r.geturl()!=address or r.status!=(206 if is_part else 200):raise ValueError('Unexpected response')
        if is_part and r.headers.get('Content-Range')!=f'bytes {start}-{end}/{full_size}':raise ValueError('Incorrect byte range')
        if r.headers.get_content_type()!=TYPES['.'+name.rsplit('.',1)[-1]]:raise ValueError('Unexpected file type')
        b=r.read(length+1)
        if len(b)!=length or hashlib.sha256(b).hexdigest()!=expected:raise ValueError('Unexpected file contents or length')
        return r.headers.get('X-MBM-Store')==TREE

def main():
    ok=0
    store=0
    for item in FILES:
        name=item[0]
        flag='range' if item[1]!=item[3] else 'full'
        try:
            confirmed=check(item)
            store+=int(confirmed)
            print('MATCH',flag,name,'[reviewed store]' if confirmed else '[other or unconfirmed source]',flush=True)
            ok+=1
        except (ValueError,OSError,http.client.HTTPException) as error:
            print('CHECK',name,type(error).__name__,str(error)[:90],flush=True)
    print(f'Correct responses {ok}/{len(FILES)}. Reviewed store header {store}/{len(FILES)}.')
    return 1 if ok!=len(FILES) else 2 if store!=len(FILES) else 0

if __name__=='__main__':sys.exit(main())
