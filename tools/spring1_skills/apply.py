#!/usr/bin/env python3
"""Write the reviewed everyday-skill tags onto the Spring 1 lesson list.

Reads skill-tags.json beside this file and edits spring-1/index.html in place:
each tagged tile gains data-skills and one visible line, and the page gains a
skills filter. Safe to run again: it removes its own earlier output first, and
it stops without writing if the page no longer has the shape it expects.
The lesson boards themselves are never touched.
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
PAGE = HERE.parents[1] / 'spring-1' / 'index.html'
TILE = re.compile(r'<a class="tile [a-z]+" href="\./([A-Z0-9_]+)/index\.html" data-code="\1"[^>]*>.*?</a>')

CSS = ('.tile em{font-style:normal;font-size:.8rem;font-weight:700;color:#274450;background:var(--pale);'
       'border-radius:30px;padding:.2em .75em}.big .tile em{font-size:.95rem}'
       '#skillsLabel{margin:.8rem 0 .4rem;font-size:.9rem;font-weight:700}'
       '#skills{display:flex;flex-wrap:wrap;gap:7px;padding-bottom:1rem;border-bottom:1px solid var(--border)}'
       '#skills button{font-size:.9rem;border-radius:30px;padding:.3em .85em}'
       '#topics{border-bottom:0;padding-bottom:0}'
       '@media(max-width:850px){#skills{flex-wrap:nowrap;overflow:auto;padding:6px 0 12px}'
       '#skills button{white-space:nowrap;flex-shrink:0;min-height:42px}}')
BAR = ('<p id="skillsLabel" hidden>Everyday skills pupils practise</p>'
       '<div id="skills" role="group" aria-labelledby="skillsLabel"></div>')
MARK_CSS = '/*skills*/'
EDITS = [
    ("lane = 'ALL', topic = '';", "lane = 'ALL', topic = '', skill = '';"),
    ("    k => k || 'All subjects', k => { topic = k; });",
     "    k => k || 'All subjects', k => { topic = k; });\n"
     "  const skills = buttons('skills', ['', {names}], k => k || 'Any skill', k => { skill = k; });\n"
     "  el('skillsLabel').hidden = false;"),
    ("    for (const b of topics) {",
     "    for (const b of skills) pressed(b, b.dataset.value === skill);\n    for (const b of topics) {"),
    ("|| !!topic && a.dataset.subject !== topic;",
     "|| !!topic && a.dataset.subject !== topic || !!skill && !(a.dataset.skills || '').split(' ').includes(skill);"),
    ("week = ''; lane = 'ALL'; topic = ''; update(); };",
     "week = ''; lane = 'ALL'; topic = ''; skill = ''; update(); };"),
]


def strip(text):
    """Remove everything an earlier run added."""
    text = re.sub(r' data-skills="[^"]*"', '', text)
    text = re.sub(r'<em>Skills: [^<]*</em>', '', text)
    text = text.replace(MARK_CSS + CSS, '').replace(BAR, '')
    return text


def apply(text, table, names):
    text = strip(text)
    listed = ', '.join("'" + n + "'" for n in names)
    for old, new in EDITS:
        new = new.replace('{names}', listed)
        if new in text:
            continue
        if text.count(old) != 1:
            raise SystemExit('The Spring 1 list has changed shape; review before tagging: ' + old)
        text = text.replace(old, new)
    seen = set()

    def tile(match):
        code = match.group(1)
        seen.add(code)
        tags = table[code]
        html = match.group(0)
        if not tags:
            return html
        if html.count('</span><b>') != 1:
            raise SystemExit('Unexpected tile for ' + code)
        html = html.replace('">', '" data-skills="' + ' '.join(tags) + '">', 1)
        return html.replace('</span><b>', '</span><em>Skills: ' + ' · '.join(tags) + '</em><b>')

    text = TILE.sub(tile, text)
    if seen != set(table):
        raise SystemExit('Tiles and skill table disagree: ' + ', '.join(sorted(seen ^ set(table))))
    for old, new in [('</style>', MARK_CSS + CSS + '</style>'),
                     ('<div class="results">', BAR + '<div class="results">')]:
        if text.count(old) != 1:
            raise SystemExit('Expected one ' + old)
        text = text.replace(old, new)
    return text


def main():
    data = json.loads((HERE / 'skill-tags.json').read_text(encoding='utf-8'))
    names = list(data['skills'])
    for code, tags in data['lessons'].items():
        if any(t not in names for t in tags) or len(set(tags)) != len(tags):
            raise SystemExit('Unknown or repeated skill on ' + code)
    before = PAGE.read_text(encoding='utf-8')
    after = apply(before, data['lessons'], names)
    if '--check' in sys.argv:
        raise SystemExit(0 if after == before else 'spring-1/index.html does not match skill-tags.json; run apply.py')
    PAGE.write_text(after, encoding='utf-8')
    print('Tagged', sum(bool(t) for t in data['lessons'].values()), 'of', len(data['lessons']), 'lessons')


if __name__ == '__main__':
    main()
