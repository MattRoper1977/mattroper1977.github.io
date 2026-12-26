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
        # Count only the places still waiting: a corrected line can contain the old one.
        waiting = text.count(before) - text.count(after) * after.count(before)
        if waiting == count:
            text = text.replace(before, after)
        elif waiting != 0:
            raise ValueError('Review changed lesson text: '+relative)
    return text
