#!/usr/bin/env python3
"""Keep the Spring 1 lesson boards findable, joined up and at the top contrast level.

For every board in spring-1/ this writes the same small, reviewed parts:

  * search details: robots, a description, the canonical address and share-card details;
  * "Missed the last lesson?" on the first step, and "Next lesson" on the last step, taken from
    the order in spring-1/subject-boards.js (one sequence per subject and pathway, never typed);
  * text at 7:1 or better on the board and its three background tints, including the white
    writing on the subject colour (each subject colour is darkened only as far as it needs).

The print page beside each board stays out of search engines. sitemap.xml lists the hub and boards.

  python3 tools/spring_board_links.py --write    apply (running it twice changes nothing more)
  python3 tools/spring_board_links.py --check    fail when any board has drifted
"""
import json
import re
import sys
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HUB = ROOT / 'spring-1'
ORIGIN = 'https://madebymatt.uk'
LANES = {'BUILD': 'BASE pathway', 'GROW': 'TRACK pathway', 'LAUNCH': 'SUMMIT pathway', 'ALL': 'all pathways'}
# Text colours that missed 7:1 on a board, and the nearest shade of the same colour that meets it.
COLOURS = {'#126557': '#10584c', '#2d655b': '#2b6157', '#695173': '#674f71', '#485866': '#3e4c58'}
CODE = re.compile(r'([A-Z_]+)_S1_W0([1-6])(?:_[PL]([1-3]))?')

HEAD = re.compile(r'<meta name="robots" content="[^"]*">(?:\n<!-- find -->.*?<!-- /find -->)?', re.S)
LINK = re.compile(r'<nav class="lesson-link noprint [^>]*>.*?</nav>', re.S)
STYLE = re.compile(r'<style id="lesson-link-style">.*?</style>\n', re.S)
CSS = ('<style id="lesson-link-style">.lesson-link{margin:14px auto 0;max-width:1100px;display:flex;'
       'font-size:17px;line-height:1.35}.lesson-link.next{justify-content:flex-end}'
       '.lesson-link a{display:inline-flex;align-items:center;min-height:46px;padding:9px 16px;'
       'border:1px solid #6b7a86;border-radius:12px;background:#fffef9;color:#16222d;font-weight:700;'
       'text-decoration:none}.lesson-link a:hover{text-decoration:underline}</style>')

DRAWER = re.compile(r'<div class="(lo-drawer(?: open)? noprint)" id="loDrawer"[^>]*>')
ACCENT = re.compile(r'(?<=--ac:)#[0-9a-f]{6}(?=;)', re.I)


def on_white(colour):
    parts = [int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    r, g, b = (p / 12.92 if p <= .03928 else ((p + .055) / 1.055) ** 2.4 for p in parts)
    return 1.05 / (.2126 * r + .7152 * g + .0722 * b + .05)


def readable(colour):
    """The same subject colour, taken down one hundredth at a time until white reads at 7:1 on it."""
    parts = [int(colour[i:i + 2], 16) for i in (1, 3, 5)]
    for share in range(100, 0, -1):
        shade = '#' + ''.join('%02x' % round(p * share / 100) for p in parts)
        if on_white(shade) >= 7.05:
            return shade
    raise SystemExit(f'{colour}: no readable shade')


def boards():
    text = (HUB / 'subject-boards.js').read_text(encoding='utf-8')
    if text.count('const boards = ') != 1:
        raise SystemExit('spring-1/subject-boards.js: expected one board table')
    rows, _ = json.JSONDecoder().raw_decode(text.split('const boards = ', 1)[1])
    out = []
    for code, _cards, subject, pathway, _part, title, _x, _reserve, summary, week in rows:
        match = CODE.fullmatch(code)
        if not match or int(match[2]) != week:
            raise SystemExit(f'{code}: the code and its week disagree')
        out.append(dict(code=code, unit=match[1], order=(week, int(match[3] or 1)), subject=subject,
                        lane=LANES[pathway], title=title, summary=summary, week=week))
    if {b['code'] for b in out} != {p.parent.name for p in HUB.glob('*/index.html')}:
        raise SystemExit('spring-1: the board table and the board folders disagree')
    units = {}
    for board in sorted(out, key=lambda b: (b['unit'], b['order'])):
        units.setdefault(board['unit'], []).append(board)
    for unit, line in units.items():
        if len({b['order'] for b in line}) != len(line):
            raise SystemExit(f'{unit}: two boards share one place in the order')
        for before, after in zip(line, line[1:]):
            before['next'], after['last'] = after, before
    return out


def details(title, description, path):
    q = lambda value: escape(value, quote=True)
    return '\n'.join([
        '<meta name="robots" content="index, follow">', '<!-- find -->',
        f'<meta name="description" content="{q(description)}">',
        f'<link rel="canonical" href="{ORIGIN}{path}">',
        '<meta property="og:type" content="website">',
        '<meta property="og:site_name" content="Made by Matt">',
        f'<meta property="og:title" content="{q(title)}">',
        f'<meta property="og:description" content="{q(description)}">',
        f'<meta property="og:url" content="{ORIGIN}{path}">',
        f'<meta property="og:image" content="{ORIGIN}/assets/og-cover.png">',
        '<meta name="twitter:card" content="summary_large_image">', '<!-- /find -->'])


def once(pattern, value, text, where):
    text, count = pattern.subn(lambda _m: value, text)
    if count != 1:
        raise SystemExit(f'{where}: expected one place for {pattern.pattern[:40]!r}, found {count}')
    return text


def link(board, kind):
    other = board.get(kind)
    if not other:
        return ''
    name = escape(other['title'], quote=False)
    words = f'Missed the last lesson? {name}' if kind == 'last' else f'Next lesson: {name} →'
    return (f'<nav class="lesson-link noprint {kind}" aria-label="{"Last" if kind == "last" else "Next"} lesson">'
            f'<a href="../{other["code"]}/index.html">{words}</a></nav>')


def board_page(board, text):
    code = board['code']
    for old, new in COLOURS.items():
        text = re.sub(old, new, text, flags=re.I)
    text = once(ACCENT, readable(ACCENT.search(text)[0]), text, code)
    text = once(HEAD, details(
        f"{board['title']} · {board['subject']} · Spring 1 Week {board['week']}",
        f"{board['subject']} lesson board, {board['lane']}, Spring 1 Week {board['week']}. "
        f"{board['summary']} Free to use, with cards to print.",
        f'/spring-1/{code}/'), text, code)
    text = text.replace('<div id="goalline">', '<div id="goalline" role="region" aria-label="Goal">')
    drawer = DRAWER.search(text)
    if not drawer:
        raise SystemExit(f'{code}: no objective drawer')
    text = once(DRAWER, f'<div class="{drawer[1]}" id="loDrawer" role="region" aria-label="Objective and I can">',
                text, code)
    text = STYLE.sub('', LINK.sub('', text))
    text = once(re.compile('</head>'), CSS + '\n</head>', text, code)
    for section, kind in (('scr-arrival', 'last'), ('scr-signoff', 'next')):
        start = text.find(f'<section id="{section}"')
        end = text.find('</section>', start)
        if start < 0 or end < 0:
            raise SystemExit(f'{code}: no {section} step')
        text = text[:end] + link(board, kind) + text[end:]
    return text


def print_page(code, text):
    tag = '<meta name="robots" content="noindex, nofollow">'
    if tag in text:
        return text
    return once(re.compile('<meta name="referrer" content="no-referrer">'),
                tag + '\n<meta name="referrer" content="no-referrer">', text, code + '/sheets.html')


def hub_page(text):
    return once(HEAD, details(
        'Spring 1 lesson boards · Made by Matt',
        '174 free Spring 1 lesson boards with cards to print, week by week, for the BASE, TRACK and SUMMIT pathways.',
        '/spring-1/'), text, 'spring-1/index.html')


def sitemap(text, order):
    lines = [f'  <url><loc>{ORIGIN}{path}</loc></url>'
             for path in ['/spring-1/', *(f"/spring-1/{b['code']}/" for b in order)]]
    kept = [row for row in text.split('\n') if f'<loc>{ORIGIN}/spring-1/' not in row]
    end = kept.index('</urlset>')
    return '\n'.join(kept[:end] + lines + kept[end:])


def wanted():
    order = boards()
    pages = {HUB / 'index.html': hub_page, ROOT / 'sitemap.xml': lambda text: sitemap(text, order)}
    for board in order:
        folder = HUB / board['code']
        pages[folder / 'index.html'] = lambda text, b=board: board_page(b, text)
        if (folder / 'sheets.html').is_file():
            pages[folder / 'sheets.html'] = lambda text, c=board['code']: print_page(c, text)
    return pages


def main(argv):
    if argv not in (['--write'], ['--check']):
        raise SystemExit(__doc__)
    drift = []
    for path, change in wanted().items():
        # newline='' keeps every other byte of the page exactly as it was.
        with open(path, encoding='utf-8', newline='') as handle:
            before = handle.read()
        after = change(before)
        if after != before:
            drift.append(str(path.relative_to(ROOT)))
            if argv == ['--write']:
                with open(path, 'w', encoding='utf-8', newline='') as handle:
                    handle.write(after)
    if argv == ['--check'] and drift:
        print(f'{len(drift)} Spring 1 files have drifted, for example: ' + ', '.join(drift[:5]))
        print('Run: python3 tools/spring_board_links.py --write')
        return 1
    print(f'Spring 1 boards: {"wrote" if argv == ["--write"] else "checked"}, {len(drift)} changed')
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
