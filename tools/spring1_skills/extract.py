"""Pull the pupil-facing words out of each Spring 1 board and its cards (needs pdftotext).

Usage: extract.py spring-1 OUT_DIR
"""
import re,html,sys,subprocess,json,pathlib
hub=pathlib.Path(sys.argv[1]); out=pathlib.Path(sys.argv[2])
CHROME=re.compile(r'^(← All lessons|Print cards|First minute|Tools|▶ .*|Rule|Desk Ref|Type pad|Next step|Aa Display|Reset|Background tint.*|Stone|Cream|Sage|Blue|Board text size|Standard|Large.*|Calm .*|Focus mode.*|\d · .*|\d+–\d+m|Enlarge|🔍 Enlarge|Pen space|✎ Pen space|Board pen space|10s think|Show working|My working|Teacher model|Back|Close.*|Reference|Start|Turn off|Pace by the clock|Type the time this lesson.*|Lesson finishes at|.*·\s*\d+–\d+ min.*|← .*|.* →|Use the .* on your card.*|Follow the three steps on your card.*|Start in the Arrival box.*|Find your card|Start with your card|Use the Arrival box.*|Watch the first move.*|Watch the worked example|Finish with the exit ticket|Check your work|Make your first choice|My task|Try this step|📖 Everyday analogy|Missed the last lesson\?.*|Open board.*|Try the new case on your card)$')
def text(h):
    b=h[h.find('<body'):]
    t=re.sub(r'<(script|style)[\s\S]*?</\1>','',b)
    t=re.sub(r'<[^>]+>','\n',t)
    lines=[html.unescape(x).strip() for x in t.split('\n')]
    return [x for x in lines if x and not CHROME.match(x)]
for d in sorted(hub.iterdir()):
    if not (d/'index.html').is_file() or not d.is_dir(): continue
    rec={'code':d.name}
    rec['board']=text((d/'index.html').read_text(encoding='utf-8'))
    rec['sheets']=text((d/'sheets.html').read_text(encoding='utf-8')) if (d/'sheets.html').exists() else []
    rec['cards']=[x.strip() for x in subprocess.run(['pdftotext','-layout',str(d/'cards.pdf'),'-'],capture_output=True,text=True).stdout.split('\n') if x.strip()]
    (out/(d.name+'.json')).write_text(json.dumps(rec,ensure_ascii=False))
