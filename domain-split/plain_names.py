"""Plain wording for lesson pages: general words instead of listed names.

Lesson files keep the wording they were written with. This module changes only
what a reader of the published page sees or hears: text, a few text attributes
and sentences held in the page's own scripts. Addresses, file names, ids,
storage keys and links are never changed.

The names are held only as 16-hex keys (FNV-1a, two bases, over the lower-case
words joined by one space), the same way as assets/mbm-public-words.js. To add
one, add its key and kind to NAMES and the key of its first word to FIRST.
Standard library only.
"""
import re

NAMES = {
    '01fae6ab8d377e81': 'code',
    '09172186da1d94e0': 'code',
    '146cb07236d056c0': 'board',
    '1606d5593097dcff': 'artsbody',
    '1dfebd7345006505': 'code',
    '1ed3267e541d21b8': 'code',
    '35b421b0799d97aa': 'unit',
    '3d49369cbc6e498e': 'juniorbody',
    '3f1c6c7741c98991': 'exam',
    '4e1fdd6a5ecbec1c': 'arts',
    '509374eb63c6557d': 'code',
    '522f1767a9682ac1': 'junior',
    '6d9bad752f63bcc3': 'effect',
    '6e4b925d90ada5ab': 'effect',
    '74b812ff3da96ce5': 'junior',
    '7adfb6ad65f44333': 'code',
    '7da5d17baaf8ba79': 'code',
    '7eb615592d87be93': 'certificate',
    '8616ea2f32069119': 'arts',
    '9545ab7b325a31e5': 'exam',
    'ad3f7973c9cbd5f1': 'exam',
    'b9f9af765e616664': 'code',
    'c95d9ee68dde37d8': 'junior',
    'e946039a8a0706e0': 'junior',
    'f5e848d018c8811e': 'life',
}
FIRST = {
    '01fae6ab8d377e81',
    '09172186da1d94e0',
    '146cb07236d056c0',
    '1ed3267e541d21b8',
    '340ca71c6983777a',
    '35b421b0799d97aa',
    '3f1c6c7741c98991',
    '48b46887f666471d',
    '509374eb63c6557d',
    '58446843c37dc1ed',
    '6d9bad752f63bcc3',
    '6e4b925d90ada5ab',
    '7adfb6ad65f44333',
    '7da5d17baaf8ba79',
    '8b9449989707ef4a',
    '96e0a6ec8e111e2a',
    'a4e5e2fbbd3bcf25',
    'ad3f7973c9cbd5f1',
    'b9f9af765e616664',
    'e946039a8a0706e0',
    'f5e848d018c8811e',
}
MAX_WORD = 7
MAX_RUN = 3

_KINDS = {'life': '\ue001', 'board': '\ue002', 'unit': '\ue003', 'arts': '\ue004',
          'artsbody': '\ue005', 'exam': '\ue006', 'junior': '\ue007',
          'juniorbody': '\ue008', 'code': '\ue009', 'certificate': '\ue00a',
          'effect': '\ue00b'}
_MARK = re.compile('[\ue001-\ue00b]([\ue100-\uf8ff])')
_WORD = re.compile(r'\d+(?=[A-Z]{4})|[A-Za-z0-9]+')
_GAP = re.compile(r'(?:\s|&nbsp;|&#160;|/)+')
_PATHLIKE = re.compile(r'[\w.\-]_|_[\w.\-]|://|\.html?\b|\.org\b|\.com\b|\\/')
_NOT_AFTER = re.compile(r'[A-Za-z0-9_]|/[A-Za-z0-9]+(?:_|\.\w)|\.(?:html?|org|com|uk)|-[A-Z]{2,}')
_YEAR = re.compile(r'-YEAR-\d\b')
_seen = {}


def _fnv(text, basis):
    for ch in text:
        basis = ((basis ^ ord(ch)) * 16777619) & 0xFFFFFFFF
    return '%08x' % basis


def key(words):
    text = ' '.join(words).lower()
    return _fnv(text, 2166136261) + _fnv(text, 3735928559)


def _starts(word):
    if len(word) > MAX_WORD:
        return False
    known = _seen.get(word)
    if known is None:
        known = _seen[word] = key([word]) in FIRST
    return known


def _candidate(text):
    return any(_starts(w) for w in set(_WORD.findall(text)))


def _inside_path(text, start, end):
    """Is the unbroken run of characters round a word an address or file name?"""
    a, b = start, end
    while a > 0 and start - a < 300 and not text[a-1].isspace():
        a -= 1
    while b < len(text) and b - end < 300 and not text[b].isspace():
        b += 1
    return bool(_PATHLIKE.search(text, a, b))


def _mark(text):
    """Swap each listed name for a private sign and keep the original beside it."""
    words, held, out, pos, i = list(_WORD.finditer(text)), [], [], 0, 0
    while i < len(words):
        if not _starts(words[i].group(0)):
            i += 1
            continue
        for n in range(min(MAX_RUN, len(words) - i), 0, -1):
            run = words[i:i+n]
            if any(not _GAP.fullmatch(text, a.end(), b.start()) for a, b in zip(run, run[1:])):
                continue
            kind = NAMES.get(key([w.group(0) for w in run]))
            start, end = run[0].start(), run[-1].end()
            before = text[start-1:start] if start else ''
            joined = before.isascii() and (before.isalpha() or before in ('_', '.', '-'))
            # an all-lower-case word against a slash is part of an address
            joined = joined or text[start:end].islower() and '/' in (before, text[end:end+1])
            blocked = _NOT_AFTER.match(text, end) and not (kind == 'effect' and _YEAR.match(text, end))
            if (kind and not joined and not blocked
                    and not _inside_path(text, start, end)):
                if len(held) >= 0x7f0:
                    raise ValueError('Too many listed names in one run of text')
                out += [text[pos:start], _KINDS[kind], chr(0xe100 + len(held))]
                held.append(text[start:end])
                pos, i = end, i + n
                break
        else:
            i += 1
    return ''.join(out) + text[pos:], held


def _rules():
    s = r'(?:\s|&nbsp;|&#160;)+'
    m = {k: v + '[\ue100-\uf8ff]' for k, v in _KINDS.items()}
    level = '(Discover|Explore|Bronze|Silver|Gold)'
    own = "(?:'|\u2019|&rsquo;|&#39;|&#x27;)s\\b"
    junior = m['junior'] + '(?:' + s + r'\(' + m['juniorbody'] + r'\))?'
    body = 'the awarding body'
    either = '(?:' + m['board'] + s + ')?'
    full = 'Personal' + s + 'Effectiveness'
    table = [
        # the personal effectiveness course, written once where its full title is beside it
        ('(?:' + m['life'] + s + ')?' + m['effect'] + s + r'\(' + full + '(' + s + r'Qualifications?)?\)', r'Personal Effectiveness\1'),
        (r'(?i:\b(' + full + '(?:' + s + r'Qualifications?)?))(?:' + s + r'(?:\u00b7|&middot;|\u2014|&mdash;|\u2013|&ndash;)|:)?' + s + r'(?:\((?:' + m['life'] + s + ')?' + m['effect'] + r'\)|(?:' + m['life'] + s + ')?' + m['effect'] + ')', r'\1'),
        ('(?:' + m['life'] + s + ')?' + m['effect'] + '(?=' + s + '(?i:' + full + '))' + s, ''),
        (m['effect'] + r'-YEAR-(\d)\b(?:' + s + r's\d\b)?', r'Personal Effectiveness year \1'),
        (m['effect'] + '(' + s + r'Level' + s + r'\d),' + s + 'the' + s + '(?:' + m['life'] + s + ')?' + full + s + r'Qualification\b', r'Personal Effectiveness\1'),
        (m['effect'] + s + '(?=applies' + s + 'personal' + s + 'effectiveness)', 'this strand '),
        (r'\b([Tt]he)' + s + m['effect'] + '(?=' + own + '|' + s + r'(?:wants?|asks?|needs|is|has|will)\b|[.,;:])', r'\1 Personal Effectiveness course'),
        ('(?:' + m['life'] + s + ')?' + m['effect'], 'Personal Effectiveness'),
        (m['life'] + s + '(?=(?i:' + full + '))', ''),
        # the junior challenge scheme
        (junior + s + '(?=(?:&amp;|&|and)' + s + '(?:Enterprise|Social))', 'Challenge '),
        (junior + s + r'(?=(?:(?:eco-)?challenges?|sign-off|evidence|year)\b)', 'award '),
        (junior + s + r'(?=(?:wall|cooking|skill|piece|Pledge|Launch)\b)', 'challenge '),
        (junior + s + r'award\b', 'challenge award'),
        (junior + '(?=/challenge)', 'award'),
        (junior, 'challenge award'),
        # specification codes, only straight after a subject or course name
        (r'\b(Science|Biology|Chemistry|Physics|I?GCSE|' + m['exam'] + ')' + s + m['code'] + '(?:/' + m['code'] + ')*', r'\1'),
        (m['code'] + s + r'(?=(?:Foundation|framing)\b)', ''),
        # arts
        (m['artsbody'], 'the arts awarding body'),
        (m['arts'] + s + level + s + r'(evidence|portfolio|log)\b', r'\1 arts \2'),
        (m['arts'] + s + level + r'\b', r'\1 arts evidence'),
        (r'\b' + level + s + m['arts'], r'\1 arts evidence'),
        (m['arts'] + s + r'(evidence|portfolio|log|advisers?|moderation|moderator)\b', r'arts \1'),
        (r'\b([Tt]he)' + s + m['arts'] + '(?=' + s + r'(?:counts|is|asks|needs|wants|has|will|does|works)\b)', r'\1 arts course'),
        (m['arts'] + s + r'(?=sharing\b)', 'arts '),
        (m['arts'] + r'/accreditation\b', 'arts accreditation'),
        (m['arts'], 'arts evidence'),
        # exam boards
        (m['exam'] + r'-aligned\b', 'exam-board-aligned'),
        (m['exam'] + s + '(?=[A-Za-z0-9(])', ''),
        (s + m['exam'] + '(?=[:;,.)])', ''),
        (m['exam'], 'the exam board'),
        # unit awards
        (m['certificate'], 'a personal effectiveness certificate'),
        (m['life'] + r'\s?/\s?' + either + m['unit'], 'Life Skills and unit award'),
        (m['life'] + r'(?:\s?/\s?|' + s + 'or' + s + ')' + m['board'], 'awarding body'),
        (m['board'] + s + 'Unit' + s + 'Award', 'Unit Award'),
        (either + m['unit'] + s + r'unit/version\b', 'unit award version'),
        (either + m['unit'] + s + r'unit(s?)\b', r'unit award\1'),
        (m['unit'] + s + 'means' + s + 'unit' + s + '[Aa]ward' + s + r'[Ss]cheme\b', 'unit award means a unit award scheme'),
        (m['board'] + s + m['unit'], 'unit award'),
        (m['board'] + r'-ready\b', 'Award-ready'),
        (m['board'] + '-(?=[a-z])', 'awarding-body-'),
        (m['board'] + s + r'(?=\d{5}\b)', 'unit '),
        (m['board'] + own, body + '\u2019s'),
        (m['board'] + s + r'(?=(?:would|wants?|asks?|rewards?|knows?|needs?|checks?|says?|expects?|requires?|to|will|is|has)\b)', body + ' '),
        (m['board'] + '(?=[.,;:!?)])', body),
        (m['board'] + s + '(?=[A-Za-z0-9(\u2018\'"])', ''),
        (m['board'], body),
        (m['unit'], 'unit award'),
        # life skills courses
        (r'(?<=\d)' + m['life'] + s + '(?=cross-strand)', ' \u00b7 '),
        (m['life'] + own, body + '\u2019s'),
        (r'\b(with|to|which|by|from)' + s + m['life'] + '(?=' + s + '(?:is|and' + s + r'their|at|or|\u2014|&mdash;)|[.,;:)]|$)', r'\1 ' + body),
        (m['life'] + '(?=' + s + '(?:is' + s + r'withdrawing|describes?|defines?|requires?|says?|states?|asks?|expects?)\b)', body),
        (m['life'] + '(?=:' + s + ')', 'awarding body'),
        (m['life'] + s + '(?=Life' + s + 'Skills)', ''),
        (m['life'], 'Life Skills'),
    ]
    return [(re.compile(pattern), wording) for pattern, wording in table]


_RULES = _rules()
_AN_TO_A = re.compile(r'\b([Aa])n((?:\s|&nbsp;)+)(?=(?:Life Skills|unit award|[Pp]ersonal|challenge|Challenge)\b)')
_A_TO_AN = re.compile(r'\b([Aa])((?:\s|&nbsp;)+)(?=(?:arts|award|awarding|exam-board|Award-ready)\b)')
_THE_THE = re.compile(r'\b([Tt])he(?:\s|&nbsp;)+the((?:\s|&nbsp;)+)(?=(?:awarding|exam|arts)\b)')


def plain_text(text):
    """General wording for one run of reader-visible text."""
    if not _candidate(text):
        return text
    work, held = _mark(text)
    if not held:
        return text
    for pattern, wording in _RULES:
        def swap(match, wording=wording):
            new = match.expand(wording) if '\\' in wording else wording
            before = match.string[:match.start()].rstrip().rstrip('"\u201c\u2018\'(').rstrip()
            if (new[:1].islower() and (not before or before[-1] in '.!?|')
                    and not re.search(r'\b(?:e\.g|i\.e|etc)\.$', before)):
                new = new[0].upper() + new[1:]
            return new
        work = pattern.sub(swap, work)
    work = _AN_TO_A.sub(r'\1\2', work)
    work = _A_TO_AN.sub(r'\1n\2', work)
    work = _THE_THE.sub(r'\1he\2', work)
    # A code or provider name that no rule spoke for stays exactly as written.
    return _MARK.sub(lambda m: held[ord(m.group(1)) - 0xe100], work)


_SPLIT = re.compile(r'(<!--.*?-->|<script\b[^>]*>.*?</script\s*>|<style\b[^>]*>.*?</style\s*>|<[^<>]+>)', re.S | re.I)
_ATTRIBUTE = re.compile(r'(\s(title|alt|aria-label|placeholder|data-title|data-page-title|data-label|data-tip|data-tooltip|data-explanation|data-ta\d|data-mbm-cal|content|value|label)\s*=\s*)("[^"]*"|\'[^\']*\')', re.I)
_JS = re.compile(r'//[^\n]*|/\*.*?\*/|"((?:\\.|[^"\\\n])*)"|\'((?:\\.|[^\'\\\n])*)\'|`((?:\\.|[^`\\])*)`', re.S)
_NOT_SHOWN = re.compile(r'(?:Error|console\.\w+|querySelector(?:All)?|getElementById|getItem|setItem|removeItem)\s*\(\s*$')
_BUTTON = re.compile(r'type\s*=\s*["\']?(?:button|submit|reset)', re.I)


def _tag(tag):
    if not _candidate(tag):
        return tag
    low = tag[:10].lower()

    def one(match):
        name, raw = match.group(2).lower(), match.group(3)
        if name == 'content' and not low.startswith('<meta'):
            return match.group(0)
        if name == 'value' and not (low.startswith('<input') and _BUTTON.search(tag)):
            return match.group(0)
        if name == 'label' and not low.startswith(('<optgroup', '<option', '<track')):
            return match.group(0)
        if ' ' not in raw.strip() and name not in {'title', 'alt', 'aria-label'}:
            return match.group(0)
        new = plain_text(raw[1:-1])
        return match.group(0) if raw[0] in new else match.group(1) + raw[0] + new + raw[0]
    return _ATTRIBUTE.sub(one, tag)


def _script(block):
    opening = block.index('>') + 1
    if re.search(r'\ssrc\s*=', block[:opening], re.I) or not _candidate(block):
        return block

    def one(match):
        group = match.lastindex
        if not group:
            return match.group(0)
        literal, quote = match.group(group), match.group(0)[0]
        # One word on its own is a key or an id. Only sentences and labels change.
        if not re.search(r'\s', literal.strip()) or not _candidate(literal):
            return match.group(0)
        if _NOT_SHOWN.search(match.string[max(0, match.start()-40):match.start()]):
            return match.group(0)
        slots = []

        def hold(slot):
            slots.append(slot.group(0))
            return '\x01%d\x01' % (len(slots) - 1)
        work = re.sub(r'\$\{[^{}]*\}', hold, literal) if quote == '`' else literal
        if quote == '`' and '${' in work:
            return match.group(0)
        # A string can hold markup, so its tags are handled as tags.
        new = _markup(work) if '<' in work else plain_text(work)
        bare = r'(?<!\\)' + quote
        if len(re.findall(bare, new)) != len(re.findall(bare, work)):
            return match.group(0)
        return quote + re.sub('\x01(\\d+)\x01', lambda m: slots[int(m.group(1))], new) + quote
    return block[:opening] + _JS.sub(one, block[opening:])


def _markup(text):
    parts = _SPLIT.split(text)
    for i, part in enumerate(parts):
        if i % 2 == 0:
            parts[i] = plain_text(part) if part else part
        elif part[:7].lower() == '<script':
            parts[i] = _script(part)
        elif not part.startswith('<!--') and part[:6].lower() != '<style':
            parts[i] = _tag(part)
    return ''.join(parts)


def plain_page(text):
    """The published copy of one lesson page."""
    return _markup(text)


def self_check():
    """Prove the rules with made-up names, so no listed name is written here."""
    made = {('zorbit',): 'life', ('quaxel',): 'board', ('vimmer',): 'unit', ('plon', 'badge'): 'arts'}
    names, first, seen = dict(NAMES), set(FIRST), dict(_seen)
    try:
        for words, kind in made.items():
            NAMES[key(words)] = kind
            FIRST.add(key(words[:1]))
        _seen.clear()
        cases = [
            ('<p>Keep it in your Zorbit portfolio.</p>', '<p>Keep it in your Life Skills portfolio.</p>'),
            ('<p>an Zorbit course</p>', '<p>a Life Skills course</p>'),
            ('<b>Quaxel Vimmer: cells</b>', '<b>Unit award: cells</b>'),
            ('<p>registered with Zorbit, units entered</p>', '<p>registered with the awarding body, units entered</p>'),
            ('<p title="Plon Badge Bronze">Plon Badge Bronze portfolio</p>', '<p title="Bronze arts evidence">Bronze arts portfolio</p>'),
            ('<script>const a={id:"Zorbit",t:"Zorbit evidence"};/* Zorbit note */</script>',
             '<script>const a={id:"Zorbit",t:"Life Skills evidence"};/* Zorbit note */</script>'),
        ]
        same = ['<a href="BUILD_ZORBIT/Zorbit page.html" id="Zorbit">open</a>', '<p>BUILD_ZORBIT/W1/page.html</p>',
                '<p>https://www.zorbit.org/a</p>', '<style>.Zorbit{color:red}</style>',
                '<script>localStorage.getItem("Zorbit saved work")</script>', '<p>Christians believe in God.</p>']
        for before, after in cases + [(x, x) for x in same]:
            if plain_page(before) != after or plain_page(after) != after:
                raise ValueError('Plain wording check failed: ' + before + ' gave ' + plain_page(before))
    finally:
        NAMES.clear(); NAMES.update(names)
        FIRST.clear(); FIRST.update(first)
        _seen.clear(); _seen.update(seen)
