"""Read-only pin age from the canonical Play builder's actual source inputs."""
import ast
import base64
import datetime
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCES = {'site_commit': 'mattroper1977.github.io', 'lessons_commit': 'Lessons'}


def publication_inputs(root=ROOT, builder_text=None, census_loader=None):
    builder = ast.parse(builder_text if builder_text is not None else (root / 'domain-split/build_publications.py').read_text())
    census_assignment = next(n for n in builder.body if isinstance(n, ast.Assign)
                             and any(isinstance(t, ast.Name) and t.id == 'CENSUS' for t in n.targets))
    census_path = next(n.value for n in ast.walk(census_assignment.value)
                       if isinstance(n, ast.Constant) and isinstance(n.value, str))
    def read(path):
        return census_loader(path) if census_loader else json.loads((root / path).read_text())

    rows = read(census_path)['rows']
    inputs = {repo: {'files': set(), 'directories': set()} for repo in SOURCES.values()}
    site = inputs['mattroper1977.github.io']
    # Follow the actual builder in both checkouts. Old names are still copied
    # as redirects. A change under a new game name must count as well.
    loops = {}
    for node in ast.walk(builder):
        if not isinstance(node, ast.For):
            continue
        if isinstance(node.target, ast.Name) and node.target.id in {'directory', 'sibling', 'name'}:
            if not isinstance(node.iter, (ast.List, ast.Tuple)):
                raise ValueError('Play copied-input loop needs review')
            loops[node.target.id] = ast.literal_eval(node.iter)
        elif (isinstance(node.target, ast.Tuple) and ast.unparse(node.target) == '(name, source)'
              and ast.unparse(node.iter) == 'root_assets.items()'):
            assignments = [a for a in ast.walk(builder) if isinstance(a, ast.Assign)
                           and any(isinstance(t, ast.Name) and t.id == 'root_assets' for t in a.targets)]
            if len(assignments) != 1:
                raise ValueError('Expected one Play root asset register')
            call = assignments[0].value
            if ast.unparse(call) != "json.loads((HERE / 'play/root-assets.json').read_text())":
                raise ValueError('Play root asset register location changed')
            register = 'domain-split/play/root-assets.json'
            assets = read(register)
            if not isinstance(assets, dict) or not assets:
                raise ValueError('Missing Play root assets')
            loops['name'] = list(assets.values())
            site['files'].add(register)
    if not {'directory', 'name'} <= loops.keys():
        raise ValueError('Play copied-input loops changed; pin measurement needs review')
    for values in loops.values():
        if not values or any(not isinstance(v, str) or not v or Path(v).is_absolute()
                             or '..' in Path(v).parts for v in values):
            raise ValueError('Invalid Play input path')
    site['directories'].update(v + '/' for v in loops['directory'])
    site['files'].update(loops['name'])
    sources = [row['source'] for row in rows]
    if any(isinstance(n, ast.Call) and ast.unparse(n.func) == 'project_game_routes' for n in ast.walk(builder)):
        register = 'domain-split/play/route-renames.json'
        site['files'].add(register)
        for move in read(register)['renames']:
            if not any(s['repository'] == move['repository'] and s['path'] == move['old'] for s in sources):
                raise ValueError('Play rename missing from census')
            sources.append({'repository': move['repository'], 'path': move['new']})
    for source in sources:
        target = {'Site': site, 'Lessons': inputs['Lessons']}[source['repository']]
        path = Path(source['path'])
        target['files'].add(path.as_posix())
        if source['repository'] == 'Site':
            target['directories'].add(path.parent.as_posix() + '/')
        else:
            for sibling in loops.get('sibling', ['vendor']):
                target['directories'].add((path.parent / sibling).as_posix() + '/')
    return inputs


def touches(paths, inputs):
    return sorted({p for p in paths if p in inputs['files'] or any(p.startswith(d) for d in inputs['directories'])})


def file_paths(files):
    if not isinstance(files, list) or not all(row.get('filename') for row in files):
        raise ValueError('Incomplete changed-file evidence')
    return {row['filename'] for row in files} | {row['previous_filename'] for row in files if row.get('previous_filename')}


def commit_paths(api, repo, sha):
    paths = set()
    for page in range(1, 32):
        result = api(f'/repos/MattRoper1977/{repo}/commits/{sha}?per_page=100&page={page}')
        rows = result['files']
        paths.update(file_paths(rows))
        if len(rows) < 100:
            return paths
    raise ValueError(f'{repo}/{sha}: GitHub changed-file pagination was not complete')


def unpublished_paths(api, repo, commit, ahead):
    """Exclude files inherited unchanged from a published merge parent."""
    sha = commit['sha']
    paths = commit_paths(api, repo, sha)
    # GitHub lists changes against the first parent. When a topic branch
    # brings in the already published main, those include the release itself.
    # A parent missing from the complete ahead set is in the pin's history.
    # Keep edits made in the merge, including rename sources and deletions.
    for parent in commit.get('parents', [])[1:]:
        base = parent['sha']
        if base in ahead:
            continue
        delta = api(f'/repos/MattRoper1977/{repo}/compare/{base}...{sha}?per_page=100&page=1')
        if delta['status'] != 'ahead' or delta['merge_base_commit']['sha'] != base:
            raise ValueError(f'{repo}/{sha}: unexpected merge base')
        # Compare only returns the first 300 files. At the limit keep the
        # paginated first-parent evidence rather than hiding a possible edit.
        if len(delta['files']) < 300:
            paths.intersection_update(file_paths(delta['files']))
    return paths


def rows(api, now=None, inputs=None):
    now = now or datetime.datetime.now(datetime.timezone.utc)
    supplied_inputs = inputs is not None
    inputs = inputs or publication_inputs()
    raw = api('/repos/MattRoper1977/Games/contents/play-publication.json')
    pins = json.loads(base64.b64decode(raw['content']))
    if not supplied_inputs:
        # A removed route must still count through the published pin's census.
        # Read its own builder and census so a later rename cannot erase it.
        def pinned_text(path):
            item = api(f'/repos/MattRoper1977/mattroper1977.github.io/contents/{path}?ref={pins["site_commit"]}')
            return base64.b64decode(item['content']).decode('utf-8')
        previous = publication_inputs(builder_text=pinned_text('domain-split/build_publications.py'),
                                      census_loader=lambda path: json.loads(pinned_text(path)))
        for repo in inputs:
            for field in inputs[repo]:
                inputs[repo][field].update(previous[repo][field])
    result = []
    for key, repo in SOURCES.items():
        pin = pins[key]
        head = api(f'/repos/MattRoper1977/{repo}/commits/main')['sha']
        commits = []
        page = 1
        while True:
            comparison = api(f'/repos/MattRoper1977/{repo}/compare/{pin}...{head}?per_page=100&page={page}')
            if comparison.get('status') not in {'identical', 'ahead'}:
                raise ValueError(f'{repo}: source is not descended from its published pin')
            part = comparison.get('commits', [])
            commits.extend(part)
            if len(part) < 100:
                break
            page += 1
        ahead = {c['sha'] for c in commits}
        if len(commits) != comparison['ahead_by'] or len(ahead) != len(commits):
            raise ValueError(f'{repo}: incomplete or duplicate compare history')
        game_commits, builder_commits = [], []
        for commit in commits:
            paths = unpublished_paths(api, repo, commit, ahead)
            selected = touches(paths, inputs[repo])
            stamp = datetime.datetime.fromisoformat(commit['commit']['committer']['date'].replace('Z', '+00:00'))
            entry = {'sha': commit['sha'], 'committedAt': stamp.isoformat(), 'ageDays': round((now-stamp).total_seconds()/86400, 3)}
            if selected:
                game_commits.append({**entry, 'paths': selected})
            builder_paths = sorted(p for p in paths if repo == 'mattroper1977.github.io' and
                                   (p.startswith('domain-split/') or p == 'data/source-manifests/games.json'))
            if builder_paths:
                builder_commits.append({**entry, 'paths': builder_paths})
        result.append({'source': repo, 'pin': pin, 'head': head, 'all_commits_behind': len(commits),
                       'game_commits_behind': len(game_commits),
                       'oldest_game_age': max((c['ageDays'] for c in game_commits), default=None),
                       'game_commits': game_commits, 'publication_commits': builder_commits})
    return result


def stale(rows, days):
    return [r for r in rows if r['game_commits_behind'] and r['oldest_game_age'] is not None and r['oldest_game_age'] > days]
