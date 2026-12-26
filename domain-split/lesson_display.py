"""Screen and wording corrections for the public edition of archived lessons."""
import json
import re
from pathlib import Path

_RULES = json.loads(Path(__file__).with_name('lesson-display.json').read_text())
_TOOLS = 'kits/class_tools/'


def standalone(relative, text):
    # These tools have their own controls and explicitly prohibit external scripts.
    return bool(relative and relative.startswith(_TOOLS)
                and re.search(r"""<meta\s+http-equiv=["']Content-Security-Policy["'][^>]*?script-src\s+'(?:none|unsafe-inline)'\s*;""", text, re.I))


def correct(text, relative):
    # Every rule also accepts a page that already carries its correction, so a
    # lesson file can take a fix at source before its rule is retired here.
    spec = _RULES['pages'].get(relative)
    if not spec:
        return text
    if spec.get('viewport') and 'name="viewport"' not in text:
        if text.count('<head>') != 1:
            raise ValueError('Viewport needs review: ' + relative)
        text = text.replace('<head>', '<head><meta name="viewport" content="width=device-width, initial-scale=1">')
    if spec.get('screen'):
        css = _RULES['screen'][spec['screen']]
        block = '<style media="screen">\n'+css+'\n</style>\n</head>'
        if block not in text:
            text = text.replace('</head>', block, 1)
    for key, label in spec.get('labels', {}).items():
        selector = r"""(<(?:input|select|textarea)\b[^<>]*?\sid=["']""" + re.escape(key) + r"""["'])(?=[\s/>])"""
        done = ' aria-label="'+label+'"'
        found = list(re.finditer(selector, text))
        if len(found) != 1:
            raise ValueError('Expected one control: ' + relative + ' ' + key)
        if not text.startswith(done, found[0].end()):
            text = text[:found[0].end()] + done + text[found[0].end():]
    if spec.get('quotes'):
        # Never decode JavaScript or CSS escapes. Preserve JSON step values.
        parts = re.split(r'(<(?:script|style)\b[^>]*>.*?</(?:script|style)>)', text, flags=re.S|re.I)
        for i in range(0, len(parts), 2):
            parts[i] = re.sub(r'\\u([0-9a-fA-F]{4})', lambda m: chr(int(m[1],16)), parts[i])
        text = ''.join(parts)
    for before, after, count in spec.get('edits', []):
        text = _edit(text, before, after, count, relative)
    return text


def _edit(text, before, after, count, relative):
    """Apply one wording rule, or accept a page that already carries it.

    A corrected line can contain the old one, so only the places still waiting
    are counted. A page that holds neither form, or a mix of both, is refused."""
    nested = after.count(before)
    done = text.count(after) if after else 0
    waiting = text.count(before) - done * nested
    if waiting == count and not (nested and done):
        return text.replace(before, after)
    if waiting == 0 and (done >= count or not after):
        return text
    raise ValueError('Review changed lesson text: '+relative)


def _self_test():
    def refused(*args):
        try:
            _edit(*args)
        except ValueError:
            return True
        return False
    checks = [
        ('source form is corrected', _edit('a cut c. a cut c.', 'cut c.', 'cut clean.', 2, 'p') == 'a cut clean. a cut clean.'),
        ('corrected form is accepted unchanged', _edit('a cut clean. a cut clean.', 'cut c.', 'cut clean.', 2, 'p') == 'a cut clean. a cut clean.'),
        ('a corrected line that contains the old one is not corrected twice', _edit('one two three', 'one two', 'one two three', 1, 'p') == 'one two three'),
        ('neither form is refused', refused('a different line.', 'cut c.', 'cut clean.', 2, 'p')),
        ('a mixed page is refused', refused('a cut clean. a cut c.', 'cut c.', 'cut clean.', 2, 'p')),
        ('a mixed page is refused when the corrected line contains the old one', refused('one two three. one two', 'one two', 'one two three', 2, 'p')),
        ('too few corrected places are refused', refused('a cut clean.', 'cut c.', 'cut clean.', 2, 'p')),
        ('a wrong count in the source form is refused', refused('a cut c.', 'cut c.', 'cut clean.', 2, 'p')),
        ('a removal is applied', _edit('keep [drop] keep', ' [drop]', '', 1, 'p') == 'keep keep'),
        ('a removal already made is accepted', _edit('keep keep', ' [drop]', '', 1, 'p') == 'keep keep'),
    ]
    for name, passed in checks:
        print(('  [ok] ' if passed else '  [FAIL] ') + name)
    return all(passed for _, passed in checks)


if __name__ == '__main__':
    import sys
    if '--self-test' in sys.argv[1:]:
        ok = _self_test()
        print('lesson display self-test ' + ('PASS' if ok else 'FAIL'))
        sys.exit(0 if ok else 1)
