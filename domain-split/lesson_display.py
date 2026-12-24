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
    spec = _RULES['pages'].get(relative)
    if not spec:
        return text
    if spec.get('viewport'):
        if text.count('<head>') != 1 or 'name="viewport"' in text:
            raise ValueError('Viewport needs review: ' + relative)
        text = text.replace('<head>', '<head><meta name="viewport" content="width=device-width, initial-scale=1">')
    if spec.get('screen'):
        css = _RULES['screen'][spec['screen']]
        text = text.replace('</head>', '<style media="screen">\n'+css+'\n</style>\n</head>', 1)
    for key, label in spec.get('labels', {}).items():
        selector = r"""(<(?:input|select|textarea)\b[^<>]*?\sid=["']""" + re.escape(key) + r"""["'])(?=[\s/>])"""
        text, count = re.subn(selector, lambda m: m[1]+' aria-label="'+label+'"', text)
        if count != 1:
            raise ValueError('Expected one control: ' + relative + ' ' + key)
    if spec.get('quotes'):
        # Never decode JavaScript or CSS escapes. Preserve JSON step values.
        parts = re.split(r'(<(?:script|style)\b[^>]*>.*?</(?:script|style)>)', text, flags=re.S|re.I)
        for i in range(0, len(parts), 2):
            parts[i] = re.sub(r'\\u([0-9a-fA-F]{4})', lambda m: chr(int(m[1],16)), parts[i])
        text = ''.join(parts)
    for before, after, count in spec.get('edits', []):
        if text.count(before) != count:
            raise ValueError('Review changed lesson text: '+relative)
        text = text.replace(before, after)
    return text
