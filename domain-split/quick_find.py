"""Resolve the published search feeds against the same Lessons pack catalogue."""
import json
import re
from urllib.parse import quote, unquote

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
        if path.startswith('/') or '://' in path:
            raise ValueError('Expected a relative Lessons file: ' + path)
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
        if path in routes and routes[path] != route:
            raise ValueError('Inconsistent pack download: ' + path)
        routes[path] = route
    return routes


def refresh(output, archive):
    """Use the primary catalogue download in every search, preserving IDs and audiences."""
    data = output / 'education-site' / 'data'
    rows = json.loads((output / 'education-lessons/resources.json').read_text(encoding='utf-8'))
    routes = lesson_routes(rows, archive)
    downloads = {'/Lessons/' + path: route for path, route in routes.items()
                 if path in archive.get('files', {})}

    # Run after the indexes have been generated with local identities, including
    # both Spring terms. Update destinations in place without adding or deduplicating rows.
    def load(filename):
        return json.loads((data / filename).read_text(encoding='utf-8'))

    index = load('mbm-search-index.json')
    unified = load('mbm-unified-search.json')
    domain = load('domain-catalogue.json')
    collections = load('resource-collections.json')
    approved = set(domain['externalRoutes'])
    counts = {}
    for name, entries, key in (
            ('index', index['entries'], 'route'), ('quickFind', unified['entries'], 'route'),
            ('education', domain['education'], 'route'), ('pupils', domain['pupils'], 'route'),
            ('collections', collections, 'path')):
        counts[name] = 0
        for entry in entries:
            route = entry[key]
            target = downloads.get(unquote(route))
            if not target:
                continue
            if name == 'pupils' and entry.get('safeForPupils') is not True:
                raise ValueError('Unreviewed pupil download: ' + route)
            if name in ('pupils', 'education'):
                approved.add(target)
            if 'external' in entry:
                entry['external'] = True
            if name == 'quickFind':
                entry['kind'] = 'packs'
            entry[key] = target
            counts[name] += 1
    domain['externalRoutes'] = sorted(approved)
    for filename, content, indent, newline in (
            ('mbm-search-index.json', index, None, True),
            ('mbm-unified-search.json', unified, None, False),
            ('domain-catalogue.json', domain, 2, True),
            ('resource-collections.json', collections, 2, True)):
        text = json.dumps(content, ensure_ascii=False, indent=indent)
        (data / filename).write_text(text + ('\n' if newline else ''), encoding='utf-8')
    return counts
