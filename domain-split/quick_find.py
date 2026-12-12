"""Resolve the published search feeds against the same Lessons pack catalogue."""
import json
import re
from urllib.parse import quote, unquote

PLANNING = re.compile(r'https://github\.com/mattroper1977/Lessons/tree/main/Planning/(?:BUILD|GROW|LAUNCH)')
ARCHIVE_BASE = re.compile(r'https://github\.com/MattRoper1977/Lessons/raw/[0-9a-f]{40}/')


def local_route(value, prefix=''):
    """Accept local routes, including section anchors, without reinterpreting URLs as filenames."""
    if value.startswith('https://madebymatt.uk/'):
        value = value.removeprefix('https://madebymatt.uk')
    if not value:
        raise ValueError('Empty search destination')
    route = value if value.startswith('/') else prefix + value
    path = unquote(re.split(r'[?#]', route, 1)[0])
    if (not path.startswith('/') or '//' in path or ':' in path or '%' in path
            or any(part in {'.', '..'} for part in path.split('/'))
            or re.search(r'[\\\x00-\x1f\x7f]', unquote(route))):
        raise ValueError('Unreviewed search destination: ' + value)
    return route


def lesson_routes(rows, archive):
    """Only the matching pack member may override a file. Never use another member's download."""
    routes = {}
    for row in rows:
        path = row.get('file') or row.get('url')
        if not path:
            continue
        if PLANNING.fullmatch(path) and row.get('type') == 'teacher':
            routes[path] = path
            continue
        route = local_route(path, '/Lessons/')
        member = next((f for f in row.get('files', []) if f.get('path') == path), {})
        download = member.get('download')
        if download or path in archive.get('files', {}):
            base = archive.get('base', '')
            if (row.get('kind') != 'pack' or path not in archive.get('files', {})
                    or not ARCHIVE_BASE.fullmatch(base)
                    or download not in (base + path, base + quote(path))):
                raise ValueError('Missing or unreviewed pack download: ' + path)
            route = base + quote(path)
        routes[path] = route
    return routes


def refresh(output, archive, is_game):
    data = output / 'education-site' / 'data'
    lessons = output / 'education-lessons'
    rows = json.loads((lessons / 'resources.json').read_text())
    routes = lesson_routes(rows, archive)
    downloads = {'/Lessons/' + path: route for path, route in routes.items()
                 if path in archive.get('files', {})}
    index = json.loads((data / 'mbm-search-index.json').read_text())
    # Resolve original and URL-encoded catalogue routes together, after the
    # discovery generators have used their local identities. Leave source
    # manifests, saved IDs, reviewed pupil eligibility and pack files intact.
    domain = json.loads((data / 'domain-catalogue.json').read_text())
    collections = json.loads((data / 'resource-collections.json').read_text())
    for entries, key in ((index['entries'], 'route'), (domain['education'], 'route'),
                         (domain['pupils'], 'route'), (collections, 'path')):
        for entry in entries:
            target = downloads.get(unquote(entry[key]))
            if target:
                entry[key] = target
                if 'external' in entry:
                    entry['external'] = True
    domain['externalRoutes'] = sorted(set(domain['externalRoutes']) | set(downloads.values()))
    for filename, content, indent in (('mbm-search-index.json', index, None),
                                      ('domain-catalogue.json', domain, 2),
                                      ('resource-collections.json', collections, 2)):
        (data / filename).write_text(json.dumps(content, ensure_ascii=False, indent=indent) + '\n')

    unified = {}
    for entry in index['entries']:
        route = entry.get('route')
        if not route or entry.get('external') or entry.get('category') == 'external':
            continue  # Reviewed Planning and pack downloads come from the current manifest below.
        route = local_route(route)
        if is_game(route):
            continue
        kind = 'packs' if 'pack' in str(entry.get('contentType', '')).lower() else ('tools' if route.startswith(('/tools/', '/Matt-s-Apps-/', '/uas/', '/asdan/', '/artsaward/', '/evidence-binder/')) else 'lessons')
        unified[route] = {
            'title': str(entry.get('title') or route),
            'route': route,
            'kind': kind,
            'meta': ' · '.join(x for x in (entry.get('contentType'), entry.get('subject'), entry.get('year')) if x),
            'hay': ' '.join(str(x) for x in [entry.get('title', ''), entry.get('description', ''), entry.get('subject', ''), entry.get('family', ''), ' '.join(entry.get('keywords') or []), route]).lower(),
        }
    dt_path = lessons / 'assets' / 'catalogue' / 'display-titles.json'
    dt_entries = json.loads(dt_path.read_text()).get('entries', {}) if dt_path.is_file() else {}
    pw_names = {'BUILD': 'BASE', 'GROW': 'TRACK', 'LAUNCH': 'SUMMIT'}
    for r in rows:
        fpath = r.get('file') or r.get('url')
        route = routes.get(fpath)
        if not route or is_game(route) or route in unified:
            continue
        disp = dt_entries.get(fpath, {}).get('displayTitle') or r.get('displayTitle') or r.get('title') or fpath
        pw_raw = str(r.get('pathway') or '')
        for k, v in pw_names.items():
            if k in fpath.upper() or k in str(r.get('title', '')).upper():
                pw_raw = v
                break
        unified[route] = {
            'title': str(disp),
            'route': route,
            'kind': 'packs' if r.get('kind') == 'pack' else 'lessons',
            'meta': ' · '.join(x for x in (r.get('subject'), r.get('halfTerm'), pw_raw) if x),
            'hay': ' '.join(str(x) for x in [disp, r.get('title', ''), r.get('subject', ''), r.get('family', ''), r.get('halfTerm', ''), r.get('unit', ''), r.get('desc', '') or r.get('description', ''), ' '.join(r.get('keywords') or []), pw_raw, fpath]).lower(),
        }
    apps = json.loads((output / 'education-apps' / 'apps.json').read_text())
    for space in apps.get('spaces', []):
        cat = space.get('cat', '')
        for item in space.get('items', []):
            key = str(item.get('f') or '').strip()
            if not key:
                continue
            route = local_route(key, '/Matt-s-Apps-/')
            if is_game(route) or route in unified:
                continue
            name = item.get('n') or key
            desc = item.get('d') or ''
            unified[route] = {
                'title': str(name),
                'route': route,
                'kind': 'tools',
                'meta': cat,
                'hay': ' '.join([str(name), str(desc), str(cat), route]).lower(),
            }
    ordered = [unified[k] for k in sorted(unified)]
    (data / 'mbm-unified-search.json').write_text(json.dumps({'schema': 1, 'entries': ordered}, ensure_ascii=False) + '\n')
    return len(ordered)
