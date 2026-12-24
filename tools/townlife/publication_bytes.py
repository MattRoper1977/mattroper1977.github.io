#!/usr/bin/env python3
"""Select the two deployed trees independently and verify the active game pin."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import argparse
import base64
import json
import re
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lib.publication_artifacts import GitHub, REPOS, head, prepare_one, require

MEMBERS = {
    'site': {'main/index.html', 'for/pupils/index.html'},
    'games': {'games/index.html', 'townlife/index.html', 'games.json',
              'data/source-manifests/games.json', 'CNAME'},
}

# Pinned 2026-12-24. These published Site revisions predate Town Life's player guide. The third
# already has the new shelf, so the presence of additions cannot identify it.
PRE_GUIDE_PINS = {
    'f0921e3a64a8766b4c4ba5564db5b59a1ca138e8',
    'a38048c8c48dc8df82f451d980a58abee847b525',
    '4b01f12491ee991388188c5f52be6ba95f86e1aa',
}


def repository_bytes(client, kind, revision, file):
    require(re.fullmatch('[a-f0-9]{40}', revision), 'Expected a full source revision')
    row = client.read(f'/repos/{REPOS[kind]}/contents/{file}?ref={revision}')
    require(row['path'] == file and row['encoding'] == 'base64', 'Missing pinned source')
    content = base64.b64decode(''.join(row['content'].split()), validate=True)
    require(len(content) == row['size'], 'Incomplete pinned source')
    return content


def play_additions(client, site_pin):
    """Derive extra launch routes from the exact Site revision used by Play."""
    require(site_pin not in PRE_GUIDE_PINS,
            f'PENDING — deployed Play Site pin {site_pin} predates the Town Life guide')
    registry = json.loads(repository_bytes(client, 'site', site_pin,
                                           'domain-split/play/additions.json'))
    require(isinstance(registry, dict) and registry.get('schema') == 1,
            'Unexpected pinned Play additions registry')
    items = registry.get('items')
    require(isinstance(items, list) and items, 'Missing pinned Play additions')
    routes = []
    for item in items:
        require(isinstance(item, dict) and isinstance(item.get('id'), str)
                and re.fullmatch('[a-z0-9-]+', item['id'])
                and item.get('url') == f"/{item['id']}/", 'Invalid pinned Play addition')
        routes.append(item['url'])
    require(len(routes) == len(set(routes)), 'Duplicate pinned Play addition')
    return routes


def collect(root, site, games):
    require(head(Path(__file__).resolve().parents[2]) == site, 'Unexpected Site checkout')
    client = GitHub(time.monotonic() + 300)
    sources = {'site': site, 'games': games}
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks = {kind: pool.submit(prepare_one, kind, sha, root, client, members=MEMBERS[kind])
                 for kind, sha in sources.items()}
        publications = {kind: task.result() for kind, task in tasks.items()}
    for kind, members in MEMBERS.items():
        require(all((root / kind / member).is_file() for member in members), 'Missing deployed member')
    active = publications['games']['publication_sha']
    pin = json.loads(repository_bytes(client, 'games', active, 'play-publication.json'))
    require(pin['domain'] == (root / 'games/CNAME').read_text().strip(), 'Play domain mismatch')
    for key in ('site', 'lessons'):
        require(pin[key + '_repository'] == REPOS[key], 'Unexpected publication source')
        require(re.fullmatch('[a-f0-9]{40}', pin[key + '_commit']), 'Incomplete publication pin')
    # The exact game on Play is from the approved Play pin. The Site candidate
    # is exercised separately, even if Play has not yet adopted its revision.
    engine = repository_bytes(client, 'site', pin['site_commit'], 'townlife/index.html')
    require(engine == (root / 'games/townlife/index.html').read_bytes(), 'Play engine differs from its pin')
    evidence = {'publications': publications,
                'playAdditions': play_additions(client, pin['site_commit']),
                'playPins': {k: pin[k + '_commit'] for k in ('site', 'lessons')}}
    (root / 'binding.json').write_text(json.dumps(evidence))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('root', type=Path)
    parser.add_argument('site')
    parser.add_argument('games')
    options = parser.parse_args()
    collect(options.root, options.site, options.games)
