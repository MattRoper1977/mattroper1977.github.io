#!/usr/bin/env python3
"""Public words check: no school pathway word and no listed name shows on a
public page.

The education site's public pathway words are BASE, TRACK and SUMMIT. The
catalogue records keep the older internal pathway keys (they are data keys,
folder names and link values, so they stay), and some records carry real
names of bodies, places or products. assets/mbm-public-words.js maps what a
visitor reads; this check proves that mapping covers everything shown.

Rules come from the block between the markers in assets/mbm-public-words.js
(one source). Names are held there only as 16-hex keys; this file holds no
names.

What fails (exit 1):
  P1  a public page's <title>, meta description or social title/description
      shows a school pathway word, a listed name or listed shorthand (these
      are read by search engines and link previews before any script runs);
  P2  a public page's visible text would still show one after the mapping
      (raw text where the page does not load the mapper);
  P3  a public page that renders catalogue text does not load the mapper;
  P4  a catalogue record's shown text would still show one after the mapping;
  P5  the Python and browser mappers disagree on the parity vectors (node);
  P6  a Lessons copy of the mapper differs from the Site copy;
  P7  the rules block is malformed or a name key is not 16 hex characters;
  P8  a working-file trace shows on a public page or shown record (after the
      mapping): a timetable period with a clock time, a spreadsheet cell
      reference ('Sheet'!C51, [Sheet]!E9), a "Trace:" label, "(unit
      unconfirmed)" or a raw 40-character commit hash. Checked on the hub
      pages, the shown catalogue records and LEAK_PAGES (pages already fixed).

  --leak-census prints P8 counts over every tracked public HTML page without
  failing, for planning a wider sweep.

Usage:
  python3 tools/check_public_words.py                 # Site checkout (cwd)
  python3 tools/check_public_words.py --lessons PATH  # also the Lessons hub
  python3 tools/check_public_words.py --self-test     # planted failures

Standard library only. Read-only. Primary Seedling/Sapling/Oak words are not
pathway words and are never touched.
"""
from __future__ import annotations

import argparse
import html.parser
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
MAPPER = 'assets/mbm-public-words.js'
LESSONS_MAPPER = 'assets/catalogue/public-words.js'
START, END = '/*MBM-PUBLIC-WORDS-RULES*/', '/*END-MBM-PUBLIC-WORDS-RULES*/'

# Public hub pages on the Site that show catalogue text. Each must load the mapper.
SITE_PAGES = [
    'index.html', 'main/index.html', 'resources/index.html', 'teach/index.html',
    'for/pupils/index.html', 'for/teachers/index.html', 'for/parents-carers/index.html',
    'for/schools-semh/index.html', 'for/trusts/index.html', 'for/partners/index.html',
    'for/councils-organisations/index.html', 'for/governors-trustees/index.html',
    'tools/index.html', 'uas/index.html', 'asdan/index.html', 'artsaward/index.html',
]
# Lessons hub pages that render catalogue text.
LESSONS_PAGES = ['index.html', 'subject.html', 'Science/index.html']

# Catalogue records read by those pages. Only shown fields are scanned.
SITE_DATA = [
    'data/mbm-search-index.json', 'data/source-manifests/lessons-resources.json',
    'data/resource-collections.json', 'data/resources.json',
]
LESSONS_DATA = ['resources.json', 'assets/catalogue/display-titles.json']
# Lessons pages fixed for P8 on 29 Nov 2026 (matched by pattern so no folder
# name is spelled here). They do not load the mapper, so only P8 applies.
LESSONS_LEAK_PAGES = [
    'Humanities/LAUNCH_W1-W8_2026-27/LAUNCH_HUM_W6_A_Structured_Account_From_Evidence.html',
    '*/PEQ_L2_Kitchen/Kitchen_Week_Shell.html',
    '*/PEQ_L2_Kitchen/Cooking_Handover.html',
]
LEAK_PATTERNS = {
    'timetable period and time': re.compile(r'\b(?:P|Period ?)[1-7]\b[^\n.;|]{0,25}?\b\d{1,2}:[0-5]\d\b'),
    'spreadsheet cell reference': re.compile(
        r"'[^'\n<>]{2,60}'!\$?[A-Z]{1,3}\$?\d{1,5}\b|\[[^\]\n<>]{1,60}\]!\$?[A-Z]{1,3}\$?\d{1,5}\b"
        r"|\b[A-Z][\w&+ -]{1,40}!\$?[A-Z]{1,3}\$?\d{1,5}\b"),
    'trace label': re.compile(r'\bTrace:'),
    'draft unit status': re.compile(r'\(unit unconfirmed\)', re.I),
    'raw commit hash': re.compile(r'(?<![0-9A-Fa-f])[0-9a-f]{40}(?![0-9A-Fa-f])'),
}
HIDDEN_KEYS = {
    'file', 'url', 'id', 'path', 'href', 'download', 'keywords', 'tags', 'slug', 'key',
    'route', 'src', 'image', 'img', 'icon', 'thumb', 'poster', 'sha256', 'digest', 'hash',
    'tier', 'pathway', 'card', 'family_key', 'aliases', 'alias', 'search', 'terms',
    'originalTitle', 'companionOf', 'kind', 'type', 'format', 'ext', 'lessonCode', 'code',
    'commit', 'sourceProvenance',
}

PATH_RE = re.compile(r'(^|[^A-Za-z0-9_/.=\-])(BUILD|GROW|LAUNCH)(?![A-Za-z0-9_\-])')
WORD_RE = re.compile(r'[A-Za-z][A-Za-z0-9]*')
MAX_RUN = 3
JOIN = '_/.=\\'
OPENERS = '.:;!?([|·—–-'


def fnv(text: str, basis: int) -> str:
    h = basis
    for ch in text:
        h ^= ord(ch)
        h = (h * 16777619) & 0xFFFFFFFF
    return '%08x' % h


def key(words) -> str:
    s = ' '.join(words).lower()
    return fnv(s, 2166136261) + fnv(s, 3735928559)


def load_rules(js_text: str) -> dict:
    a, b = js_text.find(START), js_text.find(END)
    if a < 0 or b < a:
        raise ValueError('P7 rules markers missing')
    rules = json.loads(js_text[a + len(START):b])
    if set(rules.get('pathway', {})) != {'BUILD', 'GROW', 'LAUNCH'} or \
            sorted(rules['pathway'].values()) != ['BASE', 'SUMMIT', 'TRACK']:
        raise ValueError('P7 pathway map must be exactly the three keys to BASE/TRACK/SUMMIT')
    for k in rules.get('names', {}):
        if not re.fullmatch(r'[0-9a-f]{16}', k):
            raise ValueError('P7 name key is not 16 hex: ' + k)
    for p in rules.get('phrases', []):
        re.compile(p[0])
    return rules


class Mapper:
    def __init__(self, rules: dict):
        self.rules = rules
        self.phrases = [(re.compile(p), re.sub(r'\$(\d)', r'\\\1', r)) for p, r in rules['phrases']]
        self.names = rules['names']

    def _tokens(self, text):
        return [(m.group(0), m.start(), m.end()) for m in WORD_RE.finditer(text)]

    def name_hits(self, text):
        """(start, end, n, value) for each listed name, longest run first."""
        hits, toks, i = [], self._tokens(text), 0
        while i < len(toks):
            hit = None
            for n in range(min(MAX_RUN, len(toks) - i), 0, -1):
                if any(text[toks[i + j - 1][2]:toks[i + j][1]] != ' ' for j in range(1, n)):
                    continue
                k = key([t[0] for t in toks[i:i + n]])
                s, e = toks[i][1], toks[i + n - 1][2]
                before = text[s - 1] if s else ''
                after = text[e] if e < len(text) else ''
                if after == '.' and not re.match('[A-Za-z0-9_]', text[e + 1:e + 2]):
                    after = ''  # a full stop that ends a sentence is not a join
                if k in self.names and (not before or before not in JOIN) and (not after or after not in JOIN):
                    hit = (s, e, n, self.names[k], toks[i][0])
                    break
            if hit:
                hits.append(hit)
                i += hit[2]
            else:
                i += 1
        return hits

    def names_map(self, text):
        if not re.search('[A-Z]', text):
            return text
        out, pos = '', 0
        for s, e, n, value, first in self.name_hits(text):
            out += text[pos:s]
            if value:
                lead = out.rstrip()[-1:]
                if first[0].isupper() and first[0].isascii() and (not lead or lead in OPENERS):
                    value = value[0].upper() + value[1:]
            else:
                if e < len(text) and text[e] == ' ':
                    e += 1
                elif out.endswith(' '):
                    out = out[:-1]
            out += value
            pos = e
        return out + text[pos:]

    def map(self, text):
        if text is None:
            return text
        s = str(text)
        if not re.search('[A-Za-z]', s):
            return s
        for rx, rep in self.phrases:
            s = rx.sub(rep, s)
        s = self.names_map(s)
        return PATH_RE.sub(lambda m: m.group(1) + self.rules['pathway'][m.group(2)], s)

    def leaks(self, text):
        """What would still show: school pathway words, listed names, listed shorthand."""
        found = []
        for m in PATH_RE.finditer(text):
            found.append('pathway word ' + m.group(2))
        for s, e, *_ in self.name_hits(text):
            found.append('listed name ' + key(WORD_RE.findall(text[s:e])))
        for rx, _ in self.phrases:
            if rx.search(text):
                found.append('shorthand /' + rx.pattern[:24] + '/')
        return found


class Page(html.parser.HTMLParser):
    SKIP = {'script', 'style', 'noscript', 'textarea', 'code', 'pre', 'template', 'svg'}
    ATTRS = ('title', 'aria-label', 'placeholder', 'alt')

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.head, self.text, self.scripts = [], [], []
        self.stack, self.keep, self.in_title = [], 0, False

    def handle_starttag(self, tag, attrs):
        a = {k.lower(): (v or '') for k, v in attrs}
        if tag == 'script' and a.get('src'):
            self.scripts.append(a['src'])
        if tag == 'meta':
            name = (a.get('name') or a.get('property') or '').lower()
            if name in ('description', 'og:title', 'og:description', 'twitter:title', 'twitter:description'):
                self.head.append(a.get('content', ''))
            return
        if tag in ('link', 'img', 'input', 'br', 'hr', 'source', 'area', 'base', 'col', 'embed', 'param', 'track', 'wbr'):
            if not self.keep:
                self.text.extend(a[x] for x in self.ATTRS if a.get(x))
            return
        if tag == 'title':
            self.in_title = True
        hidden = bool(self.keep) or tag in self.SKIP or 'data-keep-words' in a
        self.stack.append((tag, hidden))
        if hidden:
            self.keep += 1
        elif tag != 'title':
            self.text.extend(a[x] for x in self.ATTRS if a.get(x))

    def handle_endtag(self, tag):
        if tag == 'title':
            self.in_title = False
        if not any(t == tag for t, _ in self.stack):
            return
        while self.stack:
            t, hidden = self.stack.pop()
            if hidden:
                self.keep -= 1
            if t == tag:
                break

    def handle_data(self, data):
        if self.in_title:
            self.head.append(data)
        elif not self.keep:
            self.text.append(data)


def parse(path: Path) -> Page:
    p = Page()
    p.feed(path.read_text(encoding='utf-8', errors='replace'))
    return p


def hidden_key(k: str) -> bool:
    """Record keys that hold ids, addresses, digests or search terms, never shown."""
    return k in HIDDEN_KEYS or k.startswith('_') or bool(re.search(r'(?:Id|Ids|Url|Urls|Path|Paths|Hash|Hashes|Sha|Key|Keys)$', k))


def shown_strings(obj, out, hidden=False):
    if isinstance(obj, str):
        if not hidden:
            out.append(obj)
    elif isinstance(obj, list):
        for x in obj:
            shown_strings(x, out, hidden)
    elif isinstance(obj, dict):
        for k, v in obj.items():
            shown_strings(v, out, hidden or hidden_key(str(k)))


def trace_leaks(text: str):
    return [name for name, pat in LEAK_PATTERNS.items() if pat.search(text or '')]


def expand(root: Path, patterns):
    out = []
    for pat in patterns:
        out.extend(sorted(p.relative_to(root).as_posix() for p in root.glob(pat) if p.is_file()))
    return out


def check_leak_pages(root: Path, patterns, label: str):
    errors = []
    for rel in expand(root, patterns):
        page = parse(root / rel)
        for line in page.head + page.text:
            for leak in trace_leaks(line):
                errors.append(f'P8 {label}:{rel}: shows a {leak}')
    return errors


def leak_census(root: Path):
    files = subprocess.run(['git', '-C', str(root), 'ls-files', '*.html'], capture_output=True, text=True,
                           check=True).stdout.split('\n')
    pages = {n: 0 for n in LEAK_PATTERNS}
    hits = {n: 0 for n in LEAK_PATTERNS}
    for rel in files:
        if not rel or rel.startswith(('_', '.')) or '/_' in rel or not (root / rel).is_file():
            continue
        page = parse(root / rel)
        text = '\n'.join(page.head + page.text)
        for name, pat in LEAK_PATTERNS.items():
            n = len(pat.findall(text))
            if n:
                pages[name] += 1
                hits[name] += n
    return pages, hits


def check_tree(root: Path, pages, data, mapper_rel, mapper: Mapper, label: str):
    errors = []
    for rel in pages:
        path = root / rel
        if not path.is_file():
            continue
        page = parse(path)
        loads = any(s.split('?')[0].endswith(('mbm-public-words.js', 'catalogue/public-words.js')) for s in page.scripts)
        for line in page.head:
            for leak in mapper.leaks(line):
                errors.append(f'P1 {label}:{rel}: page title/description shows {leak}')
            for leak in trace_leaks(line):
                errors.append(f'P8 {label}:{rel}: page title/description shows a {leak}')
        if not loads:
            errors.append(f'P3 {label}:{rel}: renders catalogue text but does not load the public words mapper')
        for line in page.text:
            shown = mapper.map(line) if loads else line
            for leak in mapper.leaks(shown):
                errors.append(f'P2 {label}:{rel}: visible text shows {leak}')
            for leak in trace_leaks(shown):
                errors.append(f'P8 {label}:{rel}: visible text shows a {leak}')
    for rel in data:
        path = root / rel
        if not path.is_file():
            continue
        out = []
        shown_strings(json.loads(path.read_text(encoding='utf-8')), out)
        for s in out:
            shown = mapper.map(s)
            for leak in mapper.leaks(shown):
                errors.append(f'P4 {label}:{rel}: shown record text still shows {leak}')
            for leak in trace_leaks(shown):
                errors.append(f'P8 {label}:{rel}: shown record text shows a {leak}')
    return errors


PARITY = [
    'BUILD Science · Weeks 14-16', 'for the LAUNCH (GCSE Bridge) path', 'GROW · Autumn 2 · Week 4',
    '/Lessons/BUILD_X/page.html', 'BUILD_LIFE', 'BUILDING blocks', 'BASE TRACK SUMMIT', 'Seedling, Sapling and Oak',
    'Classic-chassis lesson from the reviewed 33-pack (LAUNCH · Autumn 2 · Week 1), served beside the existing lesson for the same week; the existing lesson keeps its standing.',
    '8 weekly plans + year plan: WellbLeE3 spine + six-slot Version A provision. Anonymised.',
    'Portfolio tracker — WellbLeE3 live.', 'plain text with no rule', '',
    'Careers & work — world of work; ABC (unit unconfirmed).', 'ABC enterprise (unit unconfirmed) · links',
]


def parity(js: Path, mapper: Mapper, extra=()):
    node = shutil.which('node')
    if not node:
        print('  note: node not found, parity vectors skipped')
        return []
    vectors = list(PARITY) + list(extra)
    prog = ("global.window={};global.document={readyState:'complete',body:null,title:''};"
            "require(process.env.MBM_MAPPER);const v=JSON.parse(require('fs').readFileSync(0,'utf8'));"
            "process.stdout.write(JSON.stringify(v.map(s=>window.MBM_PUBLIC_WORDS(s))));")
    env = dict(os.environ, MBM_MAPPER=str(Path(js).resolve()))
    got = json.loads(subprocess.run([node, '-e', prog], input=json.dumps(vectors), env=env,
                                    capture_output=True, text=True, check=True).stdout)
    return [f'P5 parity: browser {g!r} != python {mapper.map(v)!r}' for v, g in zip(vectors, got) if g != mapper.map(v)]


def name_vectors(rules):
    """Names are held only as keys, so the parity vectors cannot spell them.
    Instead the shown record text of the real catalogue is fed through both
    mappers (see run): every real name in it exercises both sides."""
    return []


def run(site: Path, lessons: Path | None):
    js = site / MAPPER
    mapper = Mapper(load_rules(js.read_text(encoding='utf-8')))
    sample = []
    for rel in SITE_DATA:
        if (site / rel).is_file():
            shown_strings(json.loads((site / rel).read_text(encoding='utf-8')), sample)
    sample = sorted({s for s in sample if re.search('[A-Z]', s)})
    errors = parity(js, mapper, sample)
    errors += check_tree(site, SITE_PAGES, SITE_DATA, MAPPER, mapper, 'site')
    if lessons:
        copy = lessons / LESSONS_MAPPER
        if not copy.is_file() or copy.read_bytes() != js.read_bytes():
            errors.append(f'P6 lessons:{LESSONS_MAPPER} is missing or differs from the Site copy')
        errors += check_tree(lessons, LESSONS_PAGES, LESSONS_DATA, LESSONS_MAPPER, mapper, 'lessons')
        errors += check_leak_pages(lessons, LESSONS_LEAK_PAGES, 'lessons')
    return errors


# A made-up 40-character hash for the planted P8 controls (built, so it is not a pin).
PLANTED_HASH = ('0123456789abcdef' * 3)[:40]


def self_test():
    js = HERE / MAPPER
    text = js.read_text(encoding='utf-8')
    rules = load_rules(text)
    planted_key = key(['Zorblax'])
    rules['names'][planted_key] = 'a body'
    mapper = Mapper(rules)
    results = []

    def control(name, ok):
        results.append((name, ok))

    # mapper behaviour
    control('pathway words map to public words', mapper.map('BUILD Science · GROW · LAUNCH') == 'BASE Science · TRACK · SUMMIT')
    control('link values and keys are left alone', mapper.map('/Lessons/BUILD_X/?pathway=GROW') == '/Lessons/BUILD_X/?pathway=GROW')
    control('longer words are left alone', mapper.map('BUILDING GROWTH') == 'BUILDING GROWTH')
    control('primary words untouched', mapper.map('Seedling, Sapling and Oak') == 'Seedling, Sapling and Oak')
    control('planted name maps', mapper.map('Zorblax Register') == 'A body Register')
    control('planted name lower case mid-sentence', mapper.map('the Zorblax units') == 'the a body units')
    control('name inside a path is left alone', mapper.map('/x/Zorblax_y') == '/x/Zorblax_y')
    control('shorthand phrase mapped', 'WellbLeE3' not in mapper.map('plan: WellbLeE3 spine + six-slot Version A provision.'))
    # leaks
    control('leak: pathway word', bool(mapper.leaks('BUILD Science')))
    control('leak: planted name', bool(mapper.leaks('Zorblax')))
    control('no leak: public words', not mapper.leaks('BASE · TRACK · SUMMIT'))
    # page and data checks on planted trees
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / 'for/x').mkdir(parents=True)
        (root / 'data').mkdir()
        good = ('<!doctype html><title>Lessons · Made by Matt</title><meta name="description" content="BASE, TRACK and SUMMIT">'
                '<p>BUILD Science</p><span data-keep-words>Formerly BUILD</span><script>var BUILD=1</script>'
                '<script defer src="/assets/mbm-public-words.js"></script>')
        (root / 'a.html').write_text(good, encoding='utf-8')
        (root / 'b.html').write_text(good.replace('/assets/mbm-public-words.js', '/assets/other.js'), encoding='utf-8')
        (root / 'c.html').write_text(good.replace('BASE, TRACK', 'BUILD, TRACK'), encoding='utf-8')
        (root / 'd.html').write_text(good.replace('Lessons ·', 'Zorblax ·'), encoding='utf-8')
        (root / 'data/r.json').write_text(json.dumps([{'title': 'GROW Humanities', 'file': 'GROW_x', 'desc': 'Zorblax pack'}]), encoding='utf-8')
        (root / 'data/s.json').write_text(json.dumps([{'title': 'Plain', 'keywords': ['zorblax', 'BUILD']}]), encoding='utf-8')
        def codes(pages, data=()):
            return {e.split(' ')[0] for e in check_tree(root, pages, data, MAPPER, mapper, 't')}
        control('clean page with mapper passes', codes(['a.html']) == set())
        control('P3 page without mapper fails', 'P3' in codes(['b.html']))
        control('P2 raw visible word without mapper fails', 'P2' in codes(['b.html']))
        control('P1 school word in meta description fails', 'P1' in codes(['c.html']))
        control('P1 name in title fails', 'P1' in codes(['d.html']))
        control('P4 is clean once the mapper covers the record', codes([], ['data/r.json']) == set())
        control('hidden record keys are not scanned', codes([], ['data/s.json']) == set())
        # a mapper that forgot a pathway word must make the record check fail
        broken = dict(rules, pathway={'BUILD': 'BASE', 'GROW': 'TRACK', 'LAUNCH': 'SUMMIT'})
        bm = Mapper(broken)
        bm.map = lambda s: s
        control('P4 record fails when the mapper does not cover it',
                any(e.startswith('P4') for e in check_tree(root, [], ['data/r.json'], MAPPER, bm, 't')))
    # P8 working-file traces
    for name, sample in [('P8 period with time', 'Taught in: Wed P5 12:50-13:30'),
                         ('P8 quoted cell reference', "SoW: 'Weekly - Autumn'!C51"),
                         ('P8 bracketed cell reference', 'from [Staff Timetable]!E9'),
                         ('P8 trace label', 'Trace: workbook'),
                         ('P8 draft unit status', 'Enterprise (unit unconfirmed)'),
                         ('P8 raw commit hash', 'built at ' + PLANTED_HASH)]:
        control(name, bool(trace_leaks(sample)))
    for name, sample in [('P8 no leak: a price or a ratio', 'P3 costs 2.50, ratio 1:4'),
                         ('P8 no leak: plain exclamation', 'Well done! A1 grade'),
                         ('P8 no leak: a 64-hex digest is not a commit hash', 'f' * 64)]:
        control(name, not trace_leaks(sample))
    control('P8 mapper drops the draft unit status', not trace_leaks(mapper.map('Careers; ABC (unit unconfirmed).')))
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / 'x/PEQ_L2_Kitchen').mkdir(parents=True)
        (root / 'x/PEQ_L2_Kitchen/Kitchen_Week_Shell.html').write_text('<p><b>Taught in:</b> Mon P4 11:40-12:20</p>', encoding='utf-8')
        (root / 'x/PEQ_L2_Kitchen/Cooking_Handover.html').write_text('<p>Plain page</p><script>var t="Trace:"</script>', encoding='utf-8')
        found = check_leak_pages(root, ['*/PEQ_L2_Kitchen/Kitchen_Week_Shell.html', '*/PEQ_L2_Kitchen/Cooking_Handover.html'], 't')
        control('P8 leak page with a timetable line fails', any('Kitchen_Week_Shell' in e for e in found))
        control('P8 script text is not visible text', not any('Cooking_Handover' in e for e in found))
        (root / 'h.html').write_text('<title>Hub</title><p>Built ' + PLANTED_HASH + '</p>'
                                     '<script defer src="/assets/mbm-public-words.js"></script>', encoding='utf-8')
        control('P8 hub page with a commit hash fails', any(e.startswith('P8') for e in check_tree(root, ['h.html'], [], MAPPER, mapper, 't')))
    # rules validation
    for name, bad in [('P7 missing markers', text.replace(START, '')),
                      ('P7 bad name key', text.replace('"names":{', '"names":{"xyz":"a",')),
                      ('P7 pathway map changed', text.replace('"GROW":"TRACK"', '"GROW":"GROW"'))]:
        try:
            load_rules(bad)
            control(name, False)
        except (ValueError, json.JSONDecodeError):
            control(name, True)
    # parity proves itself: a wrong browser result is caught
    errs = parity(js, Mapper(load_rules(text)))
    control('parity vectors agree (real)', errs == [])
    with tempfile.TemporaryDirectory() as tmp:
        bad_js = Path(tmp) / 'm.js'
        bad_js.write_text(text.replace("return lead+RULES.pathway[word];", "return lead+word;"), encoding='utf-8')
        control('P5 parity catches a browser mapper that skips pathway words',
                not shutil.which('node') or bool(parity(bad_js, Mapper(load_rules(text)))))
    failed = [n for n, ok in results if not ok]
    for n, ok in results:
        print(('  ok   ' if ok else '  FAIL ') + n)
    print(f'SELF-TEST {"PASS" if not failed else "FAIL"} ({len(results) - len(failed)}/{len(results)})')
    return 1 if failed else 0


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--site', type=Path, default=HERE)
    ap.add_argument('--lessons', type=Path)
    ap.add_argument('--self-test', action='store_true')
    ap.add_argument('--leak-census', type=Path, metavar='ROOT', help='print P8 counts over ROOT (no failure)')
    args = ap.parse_args(argv)
    if args.self_test:
        return self_test()
    if args.leak_census:
        pages, hits = leak_census(args.leak_census)
        for name in LEAK_PATTERNS:
            print(f'{name:28} pages {pages[name]:5}  hits {hits[name]:6}')
        return 0
    errors = run(args.site, args.lessons)
    for e in errors:
        print(e)
    print(f'PUBLIC WORDS {"PASS" if not errors else "FAIL"}: {len(errors)} finding(s)')
    return 1 if errors else 0


if __name__ == '__main__':
    sys.exit(main())
