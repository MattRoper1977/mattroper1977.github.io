"""Keyword rules that PROPOSE everyday-skill tags for the Spring 1 boards.

Usage: extract.py spring-1 OUT_DIR, then rules.py OUT_DIR raw.json.
The output is evidence for a person to read, never the final answer:
the decided tags live in skill-tags.json and are written by apply.py.
"""
import json,re,pathlib,collections,sys,csv
T=pathlib.Path(sys.argv[1])
RULES={
 'Money':[r'£\s?\d', r'\b\d+p\b', r'\b(price|prices|priced|cost|costs|costing|budget|budgets|wage|wages|salary|pay ?slip|payslip|profit|discount|refund|receipt|till|cash|coins?|change due|bank|saving|savings|interest|loan|debt|bill|bills|invoice|pence|pounds|afford|spend|spending|income|tax|rent)\b'],
 'Time':[r'\b\d{1,2}[:.]\d{2}\s?(am|pm)?\b', r'\b\d{1,2}\s?(am|pm)\b', r'\b(timetable|timetables|rota|schedule|deadline|timeline|calendar|o.clock|minutes late|how long|duration|shift starts|opening hours|24-hour|clock|stopwatch|countdown|sequence of dates|century|decade)\b'],
 'Measuring':[r'\b\d+(\.\d+)?\s?(cm|mm|m|km|g|kg|ml|l|litres?|metres?|grams?|°C|degrees|N|newtons?|V|volts?|A|amps?|ohms?|J|joules?|W|watts?|s|seconds|%)\b', r'\b(measure|measures|measured|measuring|measurement|measurements|ruler|scale|weigh|weighs|weighing|thermometer|temperature|volume|mass|length|width|height|ratio|proportion|reading on|meter reading|ammeter|voltmeter|balance|beaker|cylinder|tape measure|units?)\b'],
 'Vocabulary':[r'\b(key ?words?|word bank|glossary|definition|definitions|define|defines|meaning of|means the same|term|terms|label|labels|labelled|vocabulary|technical word|word that means|match (each|the) word|synonym)\b'],
 'Speaking':[r'\b(say|says|tell a partner|tell your partner|partner talk|talk|talks|talking|speak|speaks|speaking|spoken|discuss|discussion|debate|present|presentation|pitch|interview|role.?play|rehearse|aloud|out loud|voice|listen|listening|conversation|script|greet|greeting|phone call|announce|explain to)\b'],
 'Forms':[r'\b(form|forms|fill in|fill out|application|apply for|record sheet|record card|log sheet|log|checklist|check list|survey|questionnaire|booking|order form|order pad|order slip|register|sign and date|signature|CV|tick box|tick sheet|risk assessment|consent|report form|label card|ticket|template|tally|table to complete|complete the table|chart)\b'],
}
STOP={'Forms':re.compile(r'agreed format|in the form of|form of|formed|inform|uniform|platform|perform|transform|formal|former|format\b',re.I),
      'Speaking':re.compile(r'Spoken explanation|spoken response|or dictate|say or point|write or say|Say it\b',re.I),
      'Time':re.compile(r'^\s*$'),
      'Vocabulary':re.compile(r'in terms of|long.term|short.term|half.term',re.I),
      'Money':re.compile(r'change (it|the|one|your|a)\b|river bank|word bank|bank of',re.I),
      'Measuring':re.compile(r'full.scale|scale of 1|on a scale|large.scale|small.scale|unit of work|this unit|\b[1-9] s\b',re.I)}
out=[]
for f in sorted(T.glob('*.json')):
    r=json.loads(f.read_text())
    # pupil-facing lesson content: board (minus chrome) + cards
    lines=r['board']+r['cards']
    lines=[l for l in lines if not re.search(r'Made by Matt|Turn over|How to show it|Your teacher ticks|Keep covered|Use your book|Date ____',l)]
    row={'code':r['code']}
    for tag,pats in RULES.items():
        hits=[];terms=collections.Counter()
        for l in lines:
            l2=STOP[tag].sub(' ',l)
            for p in pats:
                for m in re.finditer(p,l2,flags=re.I if tag!='Measuring' else 0) if tag!='Measuring' else re.finditer(p,l2):
                    terms[m.group(0).lower().strip()]+=1; hits.append(l.strip())
        row[tag]={'n':sum(terms.values()),'distinct':len(terms),'lines':len(set(hits)),'terms':terms.most_common(6),'eg':list(dict.fromkeys(hits))[:3]}
    out.append(row)
json.dump(out,open(sys.argv[2],'w'),ensure_ascii=False,indent=1)
for tag in RULES:
    ns=sorted(x[tag]['lines'] for x in out)
    print(tag,'lines-hit distribution: zero',sum(n==0 for n in ns),'1-2',sum(1<=n<=2 for n in ns),'3-5',sum(3<=n<=5 for n in ns),'6+',sum(n>=6 for n in ns))
