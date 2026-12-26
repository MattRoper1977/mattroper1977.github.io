"""Publish only the named standalone Play games and their captured stills.

These are not cross-domain migrations. Keep them out of the original game
manifest, lesson redirects, shared usage registry and save-transfer rules.
"""
from hashlib import sha256
from pathlib import Path
import re

GENRE_BY_MOOD = {
    'solve': 'Puzzles', 'plan': 'Strategy', 'mates': 'Action',
    'fast': 'Action', 'race': 'Action', 'sport': 'Sport',
    'explore': 'Creative', 'chill': 'Creative',
}

SLUGS = frozenset(('todaysfive', 'dueldeck', 'boardroom', 'keydash', 'meltpress',
                   'apexhoops', 'workshop', 'physicsplayground', 'lockedlab', 'rockpooltide', 'jumpworks', 'wordvault', 'logicdesk', 'crossroads', 'beatbench', 'twoshift'))


def publish(target, source, items, reserved, bands):
    if len(items) != len(SLUGS) or {item['id'] for item in items} != SLUGS:
        raise ValueError('The Play additions must list each standalone game once')
    rows = []
    for item in items:
        slug = item['id']
        gid = 'game-' + slug
        url = '/' + slug + '/'
        picture = '/assets/play/screens/' + slug + '.webp'
        if (item['url'] != url or item['picture'] != picture or
                any(r['route'].casefold().replace('index.html', '').rstrip('/') == url[:-1]
                    or r['id'] == gid or (r.get('displayTitle') or r['title']).casefold() == item['title'].casefold()
                    for r in reserved)):
            raise ValueError('Invalid or conflicting Play addition: ' + slug)
        if (item['band'] not in bands or item['band'] == 'unstated' or
                not isinstance(item['two_player'], bool) or item['whole_class'] is not False or
                not item['words'].strip() or not all(item['details'][field].strip()
                    for field in ('controls', 'players', 'accessibility', 'saves'))):
            raise ValueError('Missing Play details: ' + slug)
        page = (source / slug / 'index.html').read_bytes()
        card = (source / slug / 'card.webp').read_bytes()
        if sha256(page).hexdigest() != item['published_sha256'] or sha256(card).hexdigest() != item['picture_sha256']:
            raise ValueError('Recheck Play game and capture before publishing: ' + slug)
        text = page.decode('utf-8')
        if ('href="/"' not in text or 'mbm.' + slug + '.v1' not in text or
                re.search(r'\b(?:src|href)\s*=\s*["\'](?!/["\']|data:|#)|\b(?:fetch|import)\s*\(|\b(?:XMLHttpRequest|WebSocket|serviceWorker)\b', text, re.I)):
            raise ValueError('Expected standalone game with a Play link and scoped storage: ' + slug)
        # Chromium writes VP8X dimensions as little-endian width/height minus one.
        if (card[:4] != b'RIFF' or card[8:16] != b'WEBPVP8X' or
                int.from_bytes(card[24:27], 'little') != 639 or int.from_bytes(card[27:30], 'little') != 359):
            raise ValueError('Expected a 640x360 WebP capture: ' + slug)
        for dest, data in ((target / slug / 'index.html', page), (target / picture[1:], card)):
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data)
        modes = ['single'] + (['local'] if item['two_player'] else [])
        rows.append({'id': gid, 'route': url, 'title': item['title'], 'group': 'games',
                     'description': item['blurb'], 'details': item['details'], 'genre': item.get('genre') or GENRE_BY_MOOD[item['primary']],
                     'image': picture, 'imageCaption': 'Captured game screen.', 'media': {},
                     'sessionBand': item['band'], 'sessionBandLabel': bands[item['band']],
                     'controls': ['keyboard', 'touch'], 'inputs': ['Keyboard', 'Touch'], 'modes': modes,
                     'moods': [tag.capitalize() for tag in item['tags']]})
    return rows
