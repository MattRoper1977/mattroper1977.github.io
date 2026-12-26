#!/usr/bin/env python3
"""Measure the facts the trust pages quote, from a finished education build.

Usage: measure.py domain-split/output > facts.json   (then run build.py)

Counts only. No file path, page title or stored value is written out, so the
facts file is safe to keep in a public code store. The storage count reads
literal item names and simple constants; call sites it cannot resolve are
counted and reported, never guessed.
"""
import collections
import datetime
import json
import re
import sys
from pathlib import Path

from groups import GROUPS, OTHER

TREES = ('education-site', 'education-lessons', 'education-apps')
CALL = re.compile(r'(localStorage|sessionStorage)\s*\.\s*(getItem|setItem|removeItem)\(\s*([^,)]+)')
LITERAL = re.compile(r'''^(['"`])([^'"`$]+)\1$''')
CONST = re.compile(r'''(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(['"`])([^'"`$\n]{1,80})\2''')
FIELD = re.compile(r'''([A-Z_][A-Z0-9_]{2,})\s*:\s*(['"])([^'"\n]{1,80})\2''')
LOAD = re.compile(r'''(?:<script[^>]+src|<link[^>]+href|<img[^>]+src|<iframe[^>]+src|<video[^>]+src|<audio[^>]+src|<source[^>]+src|@import\s+url\(|url\()\s*=?\s*["']?(?:https?:)?//([a-z0-9.-]+\.[a-z]{2,})''', re.I)
OWN = ('madebymatt.uk', 'www.w3.org')


def main(output):
    keys = collections.defaultdict(lambda: {'writers': set(), 'trees': set(), 'tools': False})
    unresolved = 0
    pages = collections.Counter()
    hosts = collections.defaultdict(set)
    cookies = indexed = workers = 0
    for tree in TREES:
        for path in sorted((output / tree).rglob('*')):
            if not path.is_file() or path.suffix.lower() not in ('.html', '.js'):
                continue
            text = path.read_text(encoding='utf-8', errors='ignore')
            relative = tree + '/' + path.relative_to(output / tree).as_posix()
            if path.suffix.lower() == '.html':
                pages[tree] += 1
                for match in LOAD.finditer(text):
                    host = match.group(1).lower()
                    if not host.endswith(OWN):
                        hosts[host].add(relative)
                indexed += 'indexedDB.open' in text
                workers += 'serviceWorker.register' in text
            cookies += 'document.cookie' in text
            consts = {}
            for match in CONST.finditer(text):
                consts.setdefault(match.group(1), match.group(3))
            for match in FIELD.finditer(text):
                consts.setdefault(match.group(1), match.group(3))
            for match in CALL.finditer(text):
                store, operation, argument = match.group(1), match.group(2), match.group(3).strip()
                literal = LITERAL.match(argument)
                key = None
                if literal:
                    key = literal.group(2)
                elif argument in consts:
                    key = consts[argument]
                elif argument.split('.')[-1] in consts:
                    key = consts[argument.split('.')[-1]]
                if key is None:
                    unresolved += 1
                    continue
                if operation == 'setItem':
                    row = keys[(store, key)]
                    row['writers'].add(relative)
                    row['trees'].add(tree)
                    row['tools'] = row['tools'] or '/kits/class_tools/' in relative
    counts = {group[0]: {'items': 0, 'pages': set()} for group in GROUPS + [OTHER]}
    for (store, key), row in keys.items():
        group = next((g[0] for g in GROUPS if any(re.search(p, key) for p in g[4])), OTHER[0])
        counts[group]['items'] += 1
        counts[group]['pages'] |= row['writers']
    groups = {name: {'items': value['items'], 'pages': len(value['pages'])} for name, value in counts.items()}
    writers = set().union(*(row['writers'] for row in keys.values()))
    return {
        'measured': datetime.date.today().isoformat(),
        'pages': dict(pages),
        'storage': {'items': len(keys), 'pagesThatSave': len(writers), 'groups': groups, 'unresolvedCallSites': unresolved, 'indexedDbPages': indexed,
                    'offlineWorkerPages': workers, 'filesTouchingCookies': cookies},
        'outsideHosts': {host: len(found) for host, found in sorted(hosts.items())},
    }


if __name__ == '__main__':
    print(json.dumps(main(Path(sys.argv[1]).resolve()), indent=1))
