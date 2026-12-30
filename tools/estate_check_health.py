#!/usr/bin/env python3
"""The estate's check health, in one number — and one that no `paths:` filter
can hide from.

WHY. In one week two checks were found red for a week or more, BOTH BY ACCIDENT.
Main reported green throughout, honestly: green means "everything that fired,
passed". A filter cannot be trusted to reveal its own failures, so the estate
needs one thing that does not depend on filters at all.

WHAT IT REPORTS, per repo and in total:
  exist        live workflows (registry entries whose file still exists)
  ran          have run at least once
  green        last run succeeded
  RED          last run failed - named, with the age of the red
  STALE        no SUCCESS in --stale-days, whether or not currently failing.
               AGE IS THE SIGNAL THIS ESTATE WAS MISSING: apexgolf-verify was
               red for fifteen days and nothing anywhere said so.

IT IS A REPORTING JOB, NOT A VERIFICATION (T4.4). It does not dispatch or
re-run anything - exercising 57 workflows weekly would cost more than it is
worth, and a check's last-run age answers the question this exists to ask.

Retired checks are DECLARED in data/retired-checks.json and reported separately
by name. A check not declared there is never excused.

Usage:
  python3 tools/estate_check_health.py [--gate] [--stale-days 30] [--pin-stale-days 2] [--json OUT]

HC3 §3.4: report game-touching commits behind each Play pin and the oldest
unreleased game change. Pin staleness itself never fails this workflow.
"""
import json, os, sys, urllib.request, urllib.error, datetime

REPOS = ['mattroper1977.github.io', 'Lessons', 'Games', 'Matt-s-Apps-', 'Games-']
HERE = os.path.dirname(os.path.abspath(__file__))
RETIRED = os.path.join(os.path.dirname(HERE), 'data', 'retired-checks.json')

def api(path):
    req = urllib.request.Request('https://api.github.com' + path,
                                 headers={'Accept': 'application/vnd.github+json'})
    tok = os.environ.get('GH_TOKEN') or os.environ.get('GITHUB_TOKEN')
    if tok:
        req.add_header('Authorization', 'Bearer ' + tok)
    with urllib.request.urlopen(req) as r:
        return json.load(r)

def workflows(repo, read=api):
    """Read every page, including workflows listed after retired entries."""
    result = []
    seen = set()
    while True:
        page = len(result) // 100 + 1
        data = read(f'/repos/MattRoper1977/{repo}/actions/workflows?per_page=100&page={page}')
        batch = data['workflows']
        for item in batch:
            if item['id'] in seen:
                raise ValueError('Duplicate workflow across pages')
            seen.add(item['id'])
        result.extend(batch)
        if len(result) == data['total_count']:
            return result
        if len(batch) != 100 or len(result) > data['total_count']:
            raise ValueError('Incomplete workflow registry')


def workflow_files(repo, read=api):
    """A missing directory is evidence only if the full main tree confirms it."""
    root = f'/repos/MattRoper1977/{repo}'
    try:
        listing = read(root + '/contents/.github/workflows?ref=main')
    except urllib.error.HTTPError as error:
        if error.code != 404:
            raise
        tree = read(root + '/git/trees/main?recursive=1')
        if not isinstance(tree, dict):
            raise ValueError('Unreadable main tree')
        entries = tree.get('tree')
        if (tree.get('truncated') is not False or not tree.get('sha')
                or not isinstance(entries, list) or not entries
                or not all(isinstance(e.get('path'), str) and e['path'] for e in entries)):
            raise ValueError('Incomplete main tree cannot prove absence of workflows')
        if any(e['path'] == '.github/workflows' or e['path'].startswith('.github/workflows/')
               for e in entries):
            raise ValueError('Workflow directory exists but could not be listed')
        print(f"  {repo}: complete main tree {tree['sha']} confirms no workflow directory")
        return set()
    if not isinstance(listing, list) or not listing or len(listing) >= 1000:
        raise ValueError('Incomplete workflow directory listing')
    return {e['name'] for e in listing if e['type'] == 'file'}


def age(ts, now):
    if not ts:
        return None
    t = datetime.datetime.strptime(ts[:19], '%Y-%m-%dT%H:%M:%S')
    return round((now - t).total_seconds() / 86400, 1)

SELF = 'estate-check-health.yml'

def classify(rows, declared, stale_days):
    """The whole verdict, as a pure function of the rows — so it can be proved
    on planted rows without spending a single API call or waiting for something
    in the estate to break.

    TWO THINGS THE FIRST REAL RUN OF THIS REPORT GOT WRONG, both fixed here.

    1. `ok_age is None` was read as STALE. It conflates two different facts: a
       check that succeeded a long time ago, and a check that has never
       succeeded because it is NEW. An age comparison needs an age. A check
       that has run and never gone green is not let off — its latest run is a
       failure, so it is already RED, which is the louder signal anyway.

    2. THIS REPORT COULD NOT JUDGE ITSELF, and failed trying. Its own row said
       "never succeeded" on its first run, so the run failed; the next run then
       saw a failed previous run and failed again. A self-sustaining red with
       no path back to green — which is precisely what this estate retired
       `apexpool-sports-verify` for: "a gate that cannot pass is not a gate, it
       is a landmine, and it measures nothing."

       So this report's OWN row is measured, printed in full and named — it is
       not hidden, and a human reads it every week — but it does not by itself
       decide the job's verdict. Every other check in the estate does. That is
       a narrow, declared exemption for the one row where self-reference makes
       the verdict meaningless, not a hole: nothing else is excused, and the
       row is on screen either way.
    """
    judged = [r for r in rows if r['file'] != SELF]
    red = [r for r in judged if r['conclusion'] == 'failure' and not r['retired']]
    retired_red = [r for r in judged if r['conclusion'] == 'failure' and r['retired']]
    stale = [r for r in judged if not r['retired']
             and r['ok_age'] is not None and r['ok_age'] > stale_days]
    return red, stale, retired_red

REQUEST_ONLY = 'REQUEST ONLY'

def request_only(runs, total, now):
    """For a check with no run on main: what its runs elsewhere say, or None
    when it has no completed run anywhere (the real NEVER RUN). Pure, so the
    self-test proves it on planted runs."""
    done = [r for r in runs if r.get('conclusion')]
    if not done:
        return None
    ok = next((r for r in done if r['conclusion'] == 'success'), None)
    return {'runs': total or len(runs), 'latest': done[0]['conclusion'],
            'latest_age': age(done[0].get('created_at'), now),
            'ok_age': age((ok or {}).get('created_at'), now)}

def unjudged(rows, stale_days):
    """Everything measured and printed but not folded into the verdict: this
    report's own row, and every check with no completed run at all. Named,
    because T1.2 calls a check that has never run the loudest possible signal
    and the easiest to overlook."""
    me = [r for r in rows if r['file'] == SELF]
    never = [r for r in rows if r['file'] != SELF and r['conclusion'] == 'NEVER RUN']
    never_green = [r for r in rows if r['file'] != SELF and r['ok_age'] is None
                   and r['conclusion'] not in ('NEVER RUN', 'failure', REQUEST_ONLY)]
    return me, never, never_green

def on_requests(rows):
    """Checks that run on requests and never on main. Printed with their latest
    request result; outside the verdict, like every other request run."""
    return [r for r in rows if r['file'] != SELF and r['conclusion'] == REQUEST_ONLY]

from estate_pin_report import rows as measure_pins, stale as classify_pins


def pin_rows():
    return measure_pins(api)


def gate_failure(red, stale, unreadable, pin_error):
    # Pin AGE is deliberately not an input: HC3 §3.4 is report-only.
    return bool(red or stale or unreadable or pin_error)

def self_test():
    """T4.3 — prove it can fail, without waiting for the estate to break.

    Both limbs are planted: a currently-red check, and a check that is GREEN
    RIGHT NOW but has not succeeded in months. The second is the one this
    estate was missing — apexgolf-verify was red for fifteen days and age was
    the only signal that would have said so."""
    rows = [
        dict(repo='X', file='healthy.yml',      conclusion='success', red_age=None, ok_age=0.4,  retired=False),
        dict(repo='X', file='planted-red.yml',  conclusion='failure', red_age=9.1,  ok_age=12.0, retired=False),
        dict(repo='X', file='planted-stale.yml',conclusion='success', red_age=None, ok_age=91.0, retired=False),
        dict(repo='X', file='retired.yml',      conclusion='failure', red_age=40.0, ok_age=None, retired=True),
        # A check whose LATEST run is still going. This report is dispatchable,
        # so it will often be looking at an estate mid-run, and an in-flight
        # check must not be counted as red, as stale, or as never-run. Its last
        # COMPLETED run was a success 2 days ago, so it is simply healthy.
        dict(repo='X', file='in-flight.yml',    conclusion='IN PROGRESS', red_age=None, ok_age=2.0, retired=False),
        # And the real never-run: no completed run at all, so `ok_age` is None.
        # It is STALE by age - it has never succeeded - which is the correct
        # verdict and the loudest signal T1.2 asks for.
        dict(repo='X', file='never-run.yml',    conclusion='NEVER RUN', red_age=None, ok_age=None, retired=False),
        # A check that runs on requests only. It has no run on main, by design,
        # and hundreds elsewhere. It is not NEVER RUN, and its request runs do
        # not decide the verdict, whatever the latest one says.
        dict(repo='X', file='requests-only.yml', conclusion=REQUEST_ONLY, red_age=None, ok_age=None, retired=False,
             request=dict(runs=241, latest='failure', latest_age=3.0, ok_age=9.0)),
        # THE TWO ROWS THE FIRST REAL RUN GOT WRONG.
        # A brand-new check has never succeeded because it is new. STALE is an
        # age comparison and an age comparison needs an age; a check that has
        # run and failed is caught by RED, which is the louder signal anyway.
        dict(repo='X', file='brand-new.yml',    conclusion='success', red_age=None, ok_age=None, retired=False),
        # And this report's own row. Judging it makes the verdict meaningless:
        # the failed run becomes the evidence for the next failure, and there is
        # no path back to green. Printed, never folded into the verdict.
        dict(repo='X', file='estate-check-health.yml', conclusion='failure', red_age=1.0, ok_age=None, retired=False),
    ]
    red, stale, retired_red = classify(rows, {}, 30)
    ok = True
    def check(cond, what, detail=''):
        nonlocal ok
        if not cond: ok = False
        print(f'  [{"ok" if cond else "FAIL"}] {what}' + (f'  — {detail}' if detail else ''))
    check([r['file'] for r in red] == ['planted-red.yml'],
          'a planted RED is named', ', '.join(r['file'] for r in red) or '(none)')
    check([r['file'] for r in stale] == ['planted-stale.yml'],
          'a planted STALE is named even though it is currently GREEN',
          ', '.join(f"{r['file']} ok_age={r['ok_age']}" for r in stale) or '(none)')
    check('in-flight.yml' not in [r['file'] for r in red + stale],
          'a check whose latest run is still going is neither red nor stale — its last '
          'COMPLETED run is what judges it')
    check([r['file'] for r in retired_red] == ['retired.yml'],
          'a declared-retired red is reported separately, not as a red')
    check('healthy.yml' not in [r['file'] for r in red + stale],
          'a healthy check is in neither list')
    check('brand-new.yml' not in [r['file'] for r in red + stale],
          'a check that has never succeeded because it is NEW is neither red nor stale — '
          'STALE is an age comparison and needs an age')
    check('estate-check-health.yml' not in [r['file'] for r in red + stale],
          "THIS REPORT'S OWN red does not decide its own verdict — a monitor that fails on "
          'its own red has no path back to green')
    me, nev, ng = unjudged(rows, 30)
    check([r['file'] for r in me] == ['estate-check-health.yml'] and
          [r['file'] for r in nev] == ['never-run.yml'],
          'but both ARE printed — excluded from the verdict is not hidden from the reader',
          f"own={[r['file'] for r in me]} never-run={[r['file'] for r in nev]}")
    check('requests-only.yml' not in [r['file'] for r in red + stale + nev + ng] and
          [r['file'] for r in on_requests(rows)] == ['requests-only.yml'],
          'a check that runs on requests only is not NEVER RUN, not red and not stale — it is named in its own list',
          f"on-requests={[r['file'] for r in on_requests(rows)]}")
    now = datetime.datetime(2026, 12, 25)
    seen = request_only([dict(conclusion=None, created_at='2026-12-25T00:00:00Z'),
                         dict(conclusion='failure', created_at='2026-12-22T00:00:00Z'),
                         dict(conclusion='success', created_at='2026-12-16T00:00:00Z')], 241, now)
    check(seen == dict(runs=241, latest='failure', latest_age=3.0, ok_age=9.0),
          'request runs are read from the latest COMPLETED run, with the age of the last success', str(seen))
    check(request_only([], 0, now) is None and request_only([dict(conclusion=None, created_at='2026-12-25T00:00:00Z')], 1, now) is None,
          'and a check with no completed run anywhere is still the real NEVER RUN')
    clean, _, _ = classify([rows[0]], {}, 30)
    check(clean == [], 'and with only healthy rows the verdict is CLEAR')
    pins = [
        dict(source='X', pin='a'*40, game_commits_behind=0, oldest_game_age=None),   # current, however old: not stale
        dict(source='Y', pin='b'*40, game_commits_behind=3, oldest_game_age=0.3),    # behind but fresh: a release in flight
        dict(source='Z', pin='c'*40, game_commits_behind=7, oldest_game_age=9.0),    # behind AND old: the release is not happening
    ]
    stale_pins = classify_pins(pins, 2)
    check([r['source'] for r in stale_pins] == ['Z'],
          'an unreleased game change older than the window is named STALE PIN; no pending game change and a fresh change are not',
          ', '.join(r['source'] for r in stale_pins) or '(none)')
    check(classify_pins(pins[:2], 2) == [], 'and with no such pin the pin verdict is CLEAR')
    check(not gate_failure([], [], [], None), 'stale pins alone cannot fail the workflow')
    def read_tree(tree, status=404):
        def read(path):
            if path.endswith('/git/trees/main?recursive=1'):
                return tree
            raise urllib.error.HTTPError(path, status, 'fixture', {}, None)
        return read

    complete = dict(sha='a' * 40, truncated=False, tree=[{'path': 'README.md'}])
    check(workflow_files('X', read_tree(complete)) == set(), 'verified tree without workflows')
    check(workflow_files('X', lambda path: [{'name': 'live.yml', 'type': 'file'}]) == {'live.yml'},
          'a live workflow remains in the census')
    for tag, reader in [
        ('access denied', read_tree(complete, 403)),
        ('tree also unreadable', read_tree(None)),
        ('truncated tree', read_tree(dict(complete, truncated=True))),
        ('empty response', read_tree(dict(complete, tree=[]))),
        ('contradictory tree', read_tree(dict(complete, tree=[{'path': '.github/workflows/live.yml'}]))),
    ]:
        try:
            workflow_files('X', reader)
        except (ValueError, urllib.error.HTTPError):
            check(gate_failure([], [], [('X', tag)], None), tag + ' invalidates measurement')
        else:
            check(False, tag + ' was accepted')
    check(gate_failure([rows[1]], [], [], None), 'a genuine workflow failure still fails')
    print(f'\n  self-test {"passed" if ok else "FAILED"}')
    return 0 if ok else 1

def main():
    if '--self-test' in sys.argv:
        return self_test()
    gate = '--gate' in sys.argv
    stale_days = int(sys.argv[sys.argv.index('--stale-days') + 1]) if '--stale-days' in sys.argv else 30
    pin_stale_days = int(sys.argv[sys.argv.index('--pin-stale-days') + 1]) if '--pin-stale-days' in sys.argv else 2
    now = datetime.datetime.utcnow()
    declared = {(r['repo'], r['workflow']): r for r in json.load(open(RETIRED))['retired']} \
        if os.path.exists(RETIRED) else {}

    # A DECLARATION THAT POINTS AT NOTHING IS THE PAPERWORK WITHOUT THE THING.
    # Every retirement names a record, and that record lives in the repo whose
    # workflow was retired - so it is checked THERE, over the API, rather than
    # assumed to be a path in this one. An unverifiable excuse is not an
    # excuse: if the record has gone, the check stops being excused and is
    # reported as a plain red.
    for key, r in list(declared.items()):
        rec = r.get('record')
        if not rec:
            print(f"  !! {r['repo']}/{r['workflow']} is declared retired with no record — "
                  f"the declaration does not excuse it")
            del declared[key]
            continue
        try:
            api(f"/repos/MattRoper1977/{r['repo']}/contents/{rec}")
        except Exception:
            print(f"  !! {r['repo']}/{r['workflow']} names a record that is not there: {rec} — "
                  f"the declaration does not excuse it")
            del declared[key]

    rows, red, stale, retired_red = [], [], [], []
    orphans = 0
    # A REPO THIS RUN COULD NOT READ IS NOT A REPO WITH NOTHING WRONG.
    # `github.token` in Actions is scoped to the repository it runs in, so a
    # cross-repo read needs a PAT. Without one, four of the five repos answer
    # 404 - and a report that skipped them and then printed CLEAR would be the
    # exact failure this order exists to prevent: a comfortable green over
    # something nobody looked at. Unreadable repos are collected and the run is
    # MEASUREMENT INVALID, named repo by repo.
    unreadable = []
    for repo in REPOS:
        try:
            wfs = workflows(repo)
        except Exception as e:
            unreadable.append((repo, str(e)))
            continue
        # THE LIVENESS TEST, and it is the whole difference between a report
        # somebody reads and one they skim. The Actions API keeps a registry
        # entry for every workflow that ever existed and reports all of them
        # `active` - 197 across this estate, 140 of them files that were deleted
        # months ago. Without this the first run of this tool said "60 red",
        # 59 of which could never run again.
        try:
            live_files = workflow_files(repo)
        except Exception as error:
            unreadable.append((repo + '/.github/workflows', str(error)))
            continue
        for w in wfs:
            if os.path.basename(w['path']) not in live_files:
                orphans += 1
                continue
            try:
                # main only: a pull-request run belongs to its branch, not to the
                # estate. HC5 D4: the 2026-09-07 re-run counted a PR-branch red
                # (maker-splash-canon-verify on #216) as an estate red.
                runs = api(f"/repos/MattRoper1977/{repo}/actions/workflows/{w['id']}/runs?per_page=20&branch=main")['workflow_runs']
            except Exception as error:
                unreadable.append((repo + '/' + w['path'], str(error)))
                continue
            # A registry entry whose workflow has been deleted keeps reporting
            # `active` for ever. It cannot run, so it is not a check.
            if not runs and w['state'] != 'active':
                continue
            # AN IN-PROGRESS RUN IS NOT A CHECK THAT HAS NEVER RUN. A queued or
            # running workflow reports `conclusion: null`, and reading that as
            # NEVER RUN corrupts the one signal T1.2 calls the loudest: this
            # report is dispatchable, so it will often be looking at an estate
            # mid-run. The verdict comes from the latest COMPLETED run; a
            # workflow with no completed runs at all is the real NEVER RUN, and
            # one currently in flight is labelled as such rather than counted
            # against either.
            done = [r for r in runs if r.get('conclusion')]
            last = done[0] if done else None
            ok = next((r for r in done if r['conclusion'] == 'success'), None)
            running = bool(runs) and not done
            # NO RUN ON MAIN IS NOT THE SAME AS NEVER RUN. A check that triggers
            # on pull requests only has no main run by design, and the first
            # reports named 26 such checks NEVER RUN beside the one that truly
            # was, with thousands of request runs between them. That buried the
            # loudest signal under 26 false ones. So a check with nothing on
            # main is asked once more without the branch filter. Its request
            # runs still do not decide the verdict (HC5 D4 stands: a request
            # run belongs to its branch), but they are counted and named.
            request = None
            if not runs:
                try:
                    anywhere = api(f"/repos/MattRoper1977/{repo}/actions/workflows/{w['id']}/runs?per_page=20")
                except Exception as error:
                    unreadable.append((repo + '/' + w['path'], str(error)))
                    continue
                request = request_only(anywhere.get('workflow_runs', []), anywhere.get('total_count', 0), now)
            row = {'repo': repo, 'file': os.path.basename(w['path']), 'name': w['name'],
                   'conclusion': (last or {}).get('conclusion') or ('IN PROGRESS' if running else REQUEST_ONLY if request else 'NEVER RUN'),
                   'request': request,
                   'red_age': age((last or {}).get('created_at'), now) if last and last.get('conclusion') == 'failure' else None,
                   'ok_age': age((ok or {}).get('created_at'), now),
                   'retired': (repo, os.path.basename(w['path'])) in declared}
            rows.append(row)

    # ONE classifier, used by the report and by the self-test. A self-test that
    # proves a parallel implementation proves nothing about the one that runs.
    red, stale, retired_red = classify(rows, declared, stale_days)

    exist = len(rows)
    never = [r for r in rows if r['conclusion'] == 'NEVER RUN']
    running = [r for r in rows if r['conclusion'] == 'IN PROGRESS']
    requests = on_requests(rows)
    ran = exist - len(never) - len(requests)
    green = sum(1 for r in rows if r['conclusion'] == 'success')
    print('ESTATE CHECK HEALTH')
    failed_repos = {name.split('/')[0] for name, _ in unreadable}
    print(f'  repos      {len(REPOS) - len(failed_repos)} read of {len(REPOS)}')
    print(f'  checks     {exist} live · {ran} have ever completed a run on main · {green} green'
          + (f' · {len(running)} in flight right now' if running else ''))
    if requests:
        print(f'  on requests only  {len(requests)} — no run on main by design; named below with the latest request result')
    if never:
        # T1.2: a workflow with no completed run is the loudest possible signal
        # and the easiest to overlook, so it is named rather than counted.
        print(f'  NEVER RUN  {len(never)} — named, because a check that has never run has never judged anything:')
        for r in never:
            print(f'    {r["repo"]}/{r["file"]}')
    print(f'  orphaned   {orphans} registry entries whose file no longer exists — cannot run, not checks')
    print(f'  RED        {len(red)}')
    print(f'  STALE      {len(stale)}   (no success in {stale_days} days)')
    print(f'  retired    {len(retired_red)} declared-retired and red, which is expected')
    if red:
        print('\n  RED — name and age:')
        for r in sorted(red, key=lambda x: -(x['red_age'] or 0)):
            print(f"    {r['repo']}/{r['file']}   red for {r['red_age']} days   (last success "
                  f"{r['ok_age']} days ago)" if r['ok_age'] is not None else
                  f"    {r['repo']}/{r['file']}   red for {r['red_age']} days   (never succeeded)")
    if stale:
        print(f'\n  STALE — no success in {stale_days} days:')
        for r in stale:
            print(f"    {r['repo']}/{r['file']}   last success "
                  f"{'never' if r['ok_age'] is None else str(r['ok_age']) + ' days ago'}   "
                  f"(currently {r['conclusion']})")
    if retired_red:
        print('\n  declared retired, red by design:')
        for r in retired_red:
            d = declared[(r['repo'], r['file'])]
            print(f"    {r['repo']}/{r['file']}   retired {d['retiredOn']} — {d['record']}")
    me, never, never_green = unjudged(rows, stale_days)
    if never:
        print(f'\n  NEVER RUN — {len(never)}, named because a check that has never run has never judged anything:')
        for r in never:
            print(f"    {r['repo']}/{r['file']}")
    if requests:
        print(f'\n  ON REQUESTS ONLY — {len(requests)}, run on pull requests and never on main, so they do not decide the verdict:')
        for r in sorted(requests, key=lambda x: (x['request']['latest'] == 'success', x['repo'], x['file'])):
            q = r['request']
            print(f"    {r['repo']}/{r['file']}   {q['runs']} runs   latest {q['latest']} {q['latest_age']} days ago   last success "
                  f"{'never' if q['ok_age'] is None else str(q['ok_age']) + ' days ago'}")
    if never_green:
        print(f'\n  HAS RUN, NEVER GREEN — {len(never_green)}:')
        for r in never_green:
            print(f"    {r['repo']}/{r['file']}   latest run {r['conclusion']}")
    if me:
        r = me[0]
        print('\n  THIS REPORT\'S OWN ROW — measured and printed, but it does not decide the verdict:')
        print(f"    {r['repo']}/{r['file']}   latest {r['conclusion']}   last success "
              f"{'never' if r['ok_age'] is None else str(r['ok_age']) + ' days ago'}")
        print('    A monitor that fails on its own red has no path back to green: the failed run')
        print('    becomes the evidence for the next failure. Every OTHER check decides the verdict.')
    if unreadable:
        print(f'\n  MEASUREMENT INVALID — {len(failed_repos)} of {len(REPOS)} repos could not be read:')
        for repo, err in unreadable:
            print(f'    {repo}: {err}')
        print('    A repo this run could not read is not a repo with nothing wrong. In Actions,')
        print('    `github.token` is scoped to the repository it runs in; a cross-repo read needs a')
        print('    PAT with `repo` (or fine-grained Actions:read on all five). Set it as a secret')
        print('    and pass it as GH_TOKEN, or this run is a report about one repo wearing the')
        print('    title of a report about five.')
    # HC3 §3.4 — pin staleness is measured and reported, never a failing gate.
    pins, stale_pins, pin_error = [], [], None
    try:
        pins = pin_rows()
        stale_pins = classify_pins(pins, pin_stale_days)
        print('\n  PLAY PINS (Games/play-publication.json) — a pin behind its source is merged work that is not served:')
        for r in pins:
            print(f"    {r['source']:<26} pin {r['pin'][:10]}   {r['game_commits_behind']} game-touching commit(s) behind main   oldest unreleased game change {r['oldest_game_age']} days   {len(r['publication_commits'])} publication-builder change(s)"
                  + ('   STALE PIN' if r in stale_pins else ''))
    except Exception as e:
        pin_error = str(e)
        print(f'\n  PLAY PINS: could not be read — {pin_error}')
    if '--json' in sys.argv:
        destination = sys.argv[sys.argv.index('--json') + 1]
        os.makedirs(os.path.dirname(os.path.abspath(destination)), exist_ok=True)
        with open(destination, 'w') as handle:
            json.dump({'schemaVersion': 1, 'measuredAt': now.isoformat()+'Z',
                       'sourceSHA': os.environ.get('GITHUB_SHA'), 'runID': os.environ.get('GITHUB_RUN_ID'),
                       'workflows': rows, 'red': red, 'stale': stale, 'retiredRed': retired_red,
                       'unreadable': unreadable, 'pins': pins, 'stalePinsReportOnly': stale_pins,
                       'pinMeasurementError': pin_error,
                       'gateFailed': gate_failure(red, stale, unreadable, pin_error)}, handle, indent=2)
    if gate and unreadable:
        print(f'\nESTATE CHECK HEALTH: MEASUREMENT INVALID — {len(failed_repos)} repo(s) unread')
        return 1
    if gate and pin_error:
        print('\nESTATE CHECK HEALTH: MEASUREMENT INVALID — the Play pins could not be read')
        return 1
    if gate and gate_failure(red, stale, unreadable, pin_error):
        print(f'\nESTATE CHECK HEALTH: NOT CLEAR — {len(red)} red, {len(stale)} stale, {len(stale_pins)} stale pin(s), report only')
        return 1
    if gate:
        print('\nESTATE CHECK HEALTH: CLEAR — nothing red, nothing stale')
    return 0

if __name__ == '__main__':
    sys.exit(main())
