#!/usr/bin/env python3
"""Build the real games payload and an education front-page integration overlay.

No source-repository or DNS mutations. Outputs are deliberately separate.
"""
from __future__ import annotations
from play.route_renames import project as project_game_routes

import argparse
import hashlib
import html
import json
import re
import shutil
import subprocess
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote, unquote, urljoin, urlparse

import build_preview
from education_expansion import refresh_play
from usage_discovery import refresh_play as refresh_play_usage
from play.build import RETIRED_ID, refresh as refresh_play_discovery
from play.source_revisions import select as select_source_revision, registry as source_revision_registry
from play.manifest import verify as verify_play_manifest

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
PLAY_CANONICAL_ORIGIN = 'https://www.madebymatt-play.uk'
PLAY_UTILITY_ROUTES = ['/privacy/', '/game-saves/', '/stats/', '/stats/on-this-device/']
CENSUS = ROOT / "reports/v6fin/V6FIN_W7_69_ROUTE_CENSUS_2026-09-03.json"


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def put(root, path, data):
    target = root / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(data, encoding="utf-8")


def play_sitemap(games):
    """Index current public routes, including standalone games outside the migration census."""
    feed = json.loads((games / 'data/play-discovery.json').read_text(encoding='utf-8'))
    routes = ['/', '/games/'] + [r for r in PLAY_UTILITY_ROUTES if r != '/stats/']
    for entry in feed['games'] + feed['additions']:
        if entry['group'] not in ('games', 'activities') or entry['id'] == RETIRED_ID:
            continue
        route = unquote(entry['route'])
        target = games / route.lstrip('/')
        if route.endswith('/'):
            target /= 'index.html'
        if not route.startswith('/') or not target.resolve().is_relative_to(games.resolve()) or not target.is_file():
            raise ValueError('Missing Play sitemap target: ' + route)
        routes.append(quote(route, safe='/'))
    if len(routes) != len(set(routes)):
        raise ValueError('Duplicate Play sitemap route')
    return ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
            ''.join('<url><loc>' + html.escape(PLAY_CANONICAL_ORIGIN + r) + '</loc></url>' for r in routes) +
            '</urlset>')


def copy_file(source, output, relative):
    if not source.is_file():
        raise ValueError(f"Required file missing: {source}")
    destination = output / relative
    destination.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, destination)


def normal(route):
    path = unquote(urlparse(route).path)
    return path.removesuffix("index.html").rstrip("/") or "/"


def source_head(root):
    return subprocess.check_output(["git", "-C", str(root), "rev-parse", "HEAD"], text=True).strip()


def game_output_path(row):
    route = unquote(urlparse(row["normalizedDecodedRoute"]).path).lstrip("/")
    return route + "index.html" if route.endswith("/") else route


class RuntimeRefs(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in {"script", "img", "audio", "video", "source", "iframe"} and a.get("src"):
            self.refs.append(a["src"])
        if tag == "link" and a.get("rel") in {"stylesheet", "icon", "manifest", "preload"} and a.get("href"):
            self.refs.append(a["href"])


LESSONS_ROOT = None  # set by main(); the served Lessons catalogue the homepage tiles derive from


def slugify(value):
    """Port of assets/catalogue/hub.js slugify() (Lessons, UX2 A2)."""
    return re.sub(r'^-+|-+$', '', re.sub(r'[^a-z0-9]+', '-', str(value or '').lower().replace('&', ' and ')))


def card_of(row):
    """Port of assets/catalogue/hub.js cardOf() (Lessons, UX2 A2): the subject card a row belongs to."""
    s = str(row.get('subject') or ''); f = str(row.get('family') or '')
    if re.search(r'science|biology|chemistry|physics', s, re.I): return 'science'
    if re.search(r'humanities|religio|\bRE\b|history|geography', s, re.I): return 'humanities-re'
    if re.search(r'\bart\b|arts award|arts evidence', s, re.I): return 'art-studio'
    if re.search(r'ASDAN|PSHE|FoodWise|Personal development|D&T|life ?skills|Vocational|PfA', s + ' ' + f, re.I): return 'lifeskills'
    return 'x-' + slugify(s)


def tier_of(row):
    """Port of assets/catalogue/hub.js tierOf() (Lessons, UX2 A2): the pathway a row belongs to, or None."""
    f = str(row.get('file') or row.get('url') or '')
    for folder, tier in (('Build', 'BUILD'), ('Grow', 'GROW'), ('Launch', 'LAUNCH')):
        if re.search(r'(?:^|/)' + folder + '/', f): return tier
    base, first = f.split('/')[-1].upper(), (f.split('/')[0] if f else '').upper()
    for t in ('BUILD', 'GROW', 'LAUNCH'):
        if base.startswith(t + '_') or first.startswith(t + '_'): return t
    m = re.match(r'^(BUILD|GROW|LAUNCH)(?![A-Za-z])', str(row.get('title') or ''))
    if m: return m.group(1)
    if re.match(r'^BUILD(?![A-Za-z])', str(row.get('subject') or '')): return 'BUILD'
    return None


# Appendix A names for the four fixed subject cards (§HOME tiles, §LESSONS HUB browse links).
SUBJECT_CARDS = [('science', 'Science', 'Browse Science →'), ('humanities-re', 'Humanities & RE', 'Browse Humanities →'),
                 ('art-studio', 'Art Studio', 'Browse Art →'), ('lifeskills', 'Lifeskills', 'Browse Lifeskills →')]
# UX2 B4 pre-gate: the kind derivation scored below 18/20, so /resources/ offers no Type filter and
# the teacher page's Plan / Assess cards say so with the same sentence (one name per thing).
KIND_NOTE = json.loads((HERE / 'ux2/appendix-a-site.json').read_text())['derivedNotes']['kindDiscarded']


def subject_pathway_cards(lessons):
    """The four subject cards with only the pathways present in the served catalogue, in the hub's order."""
    rows = [] if lessons is None else [r for r in json.loads((lessons / 'resources.json').read_text()) if str(r.get('type', '')).lower() != 'game']
    cards = []
    for slug, name, browse in SUBJECT_CARDS:
        if not any(card_of(r) == slug for r in rows): continue
        tiers = {tier_of(r) for r in rows if card_of(r) == slug}
        cards.append({'slug': slug, 'name': name, 'browse': browse, 'pathways': [p for p in ('BUILD', 'GROW', 'LAUNCH') if p in tiers]})
    return cards


def extra_subject_tiles(lessons):
    """One extra tile per Part A extra slug ('x-…'), named by the first row's subject, A–Z — the hub's own rule.

    Game rows never reach the education catalogue (education_policy filters them), so they are not counted here.
    """
    if lessons is None: return []
    names = {}
    for row in json.loads((lessons / 'resources.json').read_text()):
        if str(row.get('type', '')).lower() == 'game': continue
        key = card_of(row)
        if key.startswith('x-') and key not in names: names[key] = str(row.get('subject') or key)
    # The hub orders these with localeCompare, which ignores case ('Rivers' before 'RSE'); a plain code-unit
    # sort put capitals first and the teacher and pupil tiles drifted from the hub's card order.
    return sorted(names.items(), key=lambda kv: (kv[1].casefold(), kv[1]))


AUDIENCE_RECORD = ROOT / 'data/audience-homepages.json'  # s16: audience routes come from the record, never a literal


def audience_rows(record_path=None):
    """Every audience route except teachers and pupils, label and order from the record; governors from the build."""
    from education_expansion import AUDIENCES as BUILD_AUDIENCES
    record = json.loads(Path(record_path or AUDIENCE_RECORD).read_text())['audiences']
    rows = [(a['route'], a['label']) for a in record.values() if a['route'] not in {record['teachers']['route'], record['pupils']['route']}]
    held = {r for r, _ in rows}
    for slug, label, _ in BUILD_AUDIENCES:
        if '/for/' + slug + '/' not in held: rows.append(('/for/' + slug + '/', label))
    return rows


def render_page(preview, kind, origin, config):
    if kind in {"home", "teachers", "pupils"}:
        import education_frontdoors
        import sys
        return education_frontdoors.render(kind, origin, sys.modules[__name__])
    start = preview.index('<section class="view' + (' game-view' if kind == "games" else '') + '" id="view-' + kind + '"')
    possible = [n for n in [preview.find('<section class="view', start + 20), preview.find('</main>', start)] if n >= 0]
    body = preview[start:min(possible)].strip()
    body = re.sub(r'(<section class="view[^>]+) hidden>', r'\1>', body, count=1)
    views = {"home": "/", "teachers": "/for/teachers/", "pupils": "/for/pupils/", "games": "/", "commission": "/commission/"}
    body = re.sub(r'href="#(home|teachers|pupils|games|commission)" data-view="\1"', lambda m: 'href="' + views[m[1]] + '"', body)
    body = re.sub(r'href="#[^"]*" data-search-link="(teachers|pupils)" data-query="([^"]*)"',
                  lambda m: 'href="' + views[m[1]] + '?q=' + m[2] + '#' + ('teacher-search' if m[1] == 'teachers' else 'pupil-search') + '"', body)
    body = re.sub(r' data-jump="[^"]*"', '', body)
    if kind == "commission":
        # Meet Matt opens a real introduction; the existing custom-resource
        # enquiry remains a separate section on this established route.
        marker = '<section class="section soft" id="custom-resources">'
        if body.count(marker) != 1:
            raise ValueError('Commission introduction boundary missing')
        about = ('<section class="section" id="about-matt" aria-labelledby="about-matt-title"><div class="wrap">'
                 '<p class="eyebrow">The teacher behind Made by Matt</p><h2 id="about-matt-title">About Matt</h2>'
                 '<p>I’m Matt, the teacher and creator behind Made by Matt. I make practical lessons, teaching resources and classroom tools for real classrooms.</p>'
                 '<p>The collection brings together adaptable teaching materials and interactive tools to support inclusive learning. Explore the existing resources, or get in touch about something your class needs.</p>'
                 '<div class="button-row"><a class="btn" href="/Lessons/">Explore the lessons</a>'
                 '<a class="btn amber" href="#custom-resources">Request a resource</a></div></div></section>')
        body = body.replace(marker, about + marker, 1)
    if kind == "teachers":
        # UX2 B3: "Choose a subject and pathway" — the four subject cards with only the
        # pathways present in the served catalogue (the hub's own cardOf/tierOf rules,
        # ported), the Plan/Assess cards' kind note, and the record's safety line (R4).
        cards = ''.join('<article class="route-card"><h3>' + html.escape(c["name"]) + '</h3>'
                        + ('<div class="chips">' + ''.join('<a href="/Lessons/subject.html?subject=' + c["slug"] + '&amp;pathway=' + p + '">' + p + '</a>' for p in c["pathways"]) + '</div>' if c["pathways"] else '')
                        + '<a class="text-link" href="/Lessons/subject.html?subject=' + c["slug"] + '">' + html.escape(c["browse"]) + '</a></article>' for c in subject_pathway_cards(LESSONS_ROOT))
        if body.count('<div class="cards-4" data-subject-pathways></div>') != 1:
            raise ValueError('Subject/pathway card boundary missing')
        body = body.replace('<div class="cards-4" data-subject-pathways></div>', '<div class="cards-4 subject-pathways">' + cards + '</div>', 1)
        note = json.loads(AUDIENCE_RECORD.read_text())['audiences']['teachers']
        if body.count('<div class="wrap" data-teacher-note></div>') != 1:
            raise ValueError('Teacher note boundary missing')
        body = body.replace('<div class="wrap" data-teacher-note></div>', '<div class="wrap"><h2 id="teacher-note-title">' + html.escape(note['noteTitle']) + '</h2><p>' + html.escape(note['note']) + '</p></div>', 1)
        if body.count('<p class="quiet-note" data-kind-note></p>') != 2:
            raise ValueError('Kind note boundary missing')
        body = body.replace('<p class="quiet-note" data-kind-note></p>', '<p class="quiet-note">' + html.escape(KIND_NOTE) + '</p>')
    body = body.replace('This preview uses the current website’s search catalogue. The final move will take the latest published lesson updates.', 'Choose the subject and pathway used by your class.')
    body = body.replace('Play on the current site ↗', 'Play game').replace('titles on the current games shelf', 'games on the shelf')
    body = body.replace('Play links open the current games. Your saved progress stays with the existing website.', 'Previously played on madebymatt.uk? Browser saves do not transfer automatically to this address. Your existing data remains in that browser at the old address.')
    if kind == "games":
        body = body.replace(config["source_origin"], origin)
        body = body.replace('</footer>', '<div class="wrap"><a href="/privacy/">Privacy and saved progress</a></div></footer>')
        body = body.replace('<footer class="footer">', '<div class="section"><div class="wrap"><h2>Classroom activities</h2><div class="results" id="classroom-activities"></div><h2>For staff</h2><p class="game-note">Professional development activities for teachers and education staff.</p><div class="results" id="staff-activities"></div></div></div><footer class="footer">')
    elif 'href="/privacy/"' not in body:
        body = body.replace('</footer>', '<div class="wrap"><a href="/privacy/">Privacy</a></div></footer>')
    for old, new in [("Learning homepage preview", "Learning homepage"), ("Teacher homepage preview", "Teacher homepage"), ("Pupil homepage preview", "Pupil homepage"), ("Games homepage preview", "Games homepage"), ("Commission a resource preview", "Commission a resource")]:
        body = body.replace(old, new)
    if kind == "home":
        # UX2 B2: the existing search control, one field, Appendix A §HOME label.
        search = ('<form class="education-home-search" action="/resources/" method="get" role="search">'
                  '<label for="home-resource-query">Search lessons, packs and tools</label>'
                  '<div><input id="home-resource-query" name="q" type="search" maxlength="200">'
                  '<button type="submit">Search</button></div></form>')
        if body.count('<div class="button-row home-ctas">') != 1:
            raise ValueError('Home search insertion boundary missing')
        body = body.replace('</div><div class="hero-art">', search + '</div><div class="hero-art">', 1)
        # "Go straight to your subject": a fifth tile per extra Part A slug, derived from the served catalogue.
        extras = ''.join('<a class="route-card" href="/Lessons/subject.html?subject=' + html.escape(slug, quote=True) + '"><h3>' + html.escape(name) + '</h3></a>' for slug, name in extra_subject_tiles(LESSONS_ROOT))
        if body.count('data-subject-tiles>') != 1:
            raise ValueError('Subject tile boundary missing')
        body = body.replace('</a></div></div></div>\n<div class="section" id="places">', '</a>' + extras + '</div></div></div>\n<div class="section" id="places">', 1)
        # "Here for someone else?": one row per audience route except teachers and pupils, from the record.
        rows = ''.join('<a class="audience-row" href="' + html.escape(route, quote=True) + '">' + html.escape(label) + '<span aria-hidden="true"> →</span></a>' for route, label in audience_rows())
        if body.count('<div class="audience-rows" data-audience-rows></div>') != 1:
            raise ValueError('Audience row boundary missing')
        body = body.replace('<div class="audience-rows" data-audience-rows></div>', '<div class="audience-rows" data-audience-rows>' + rows + '</div>', 1)
    titles = {"home": "Find your next lesson · Made by Matt", "teachers": "Teachers · Made by Matt Learning", "pupils": "Pupils · Made by Matt Learning", "games": "Made by Matt Games", "commission": "Commission a resource · Made by Matt"}
    css = re.search(r'<style>(.*?)</style>', preview, re.S)[1]
    path = views[kind]
    dataset = 'games' if kind == 'games' else 'education'
    return ('<!doctype html><html lang="en-GB"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            '<meta name="theme-color" content="#161d3d"><title>' + titles[kind] + '</title>'
            '<meta name="description" content="' + titles[kind] + '">'
            '<link rel="canonical" href="' + origin + path + '"><link rel="icon" href="/favicon.svg">'
            '<style>' + css + '</style>' + ('<link rel="stylesheet" href="/assets/education-navigation.css">' if kind != 'games' else '') + '</head><body data-site-kind="' + dataset + '" data-page="' + kind + '">'
            '<a class="skip" href="#content">Skip to content</a><main id="content">' + body + '</main>'
            '<noscript><p class="wrap">Search needs JavaScript. The subject, pathway and navigation links still work.</p></noscript>'
            '<script defer src="/assets/domain-site.js"></script>' + ('<script defer src="/assets/added-this-half-term.js"></script>' if kind == 'home' else '') + '</body></html>')


def games_privacy(origin):
    css = (
        '*{box-sizing:border-box}'
        'body{margin:0;padding:2rem 1rem 3.5rem;font:1rem/1.68 system-ui,-apple-system,Segoe UI,sans-serif;color:#f5f7fb;background:#090c12;'
        'background-image:radial-gradient(ellipse 60rem 30rem at 80% -4rem,rgba(94,242,214,.11),transparent 65%),radial-gradient(ellipse 50rem 28rem at 15% 4rem,rgba(139,92,246,.12),transparent 62%)}'
        'main{max-width:820px;margin:0 auto 1.5rem;padding:clamp(1.25rem,3vw,2.2rem);border-radius:20px;background:#121824;border:1px solid rgba(148,163,184,.22);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 20px 44px -16px rgba(0,0,0,.65)}'
        'a{color:#5ef2d6;text-underline-offset:3px;font-weight:700}'
        'main>a:first-child{display:inline-flex;align-items:center;min-height:44px;min-width:44px;padding:.45rem .95rem;margin-bottom:1rem;border-radius:11px;background:#1a2436;border:1px solid rgba(94,242,214,.35);text-decoration:none}'
        'main>a:first-child:hover{background:#223048;border-color:#5ef2d6}'
        'h1,h2{line-height:1.18;letter-spacing:-.02em;color:#f5f7fb}'
        'h1{font-size:clamp(1.85rem,4.5vw,2.6rem);margin:.2rem 0 1rem}'
        'h2{font-size:1.3rem;margin:1.6rem 0 .55rem;color:#88f9e4}'
        'p{color:#cbd5e1;overflow-wrap:anywhere}'
        '.mbm-usage{--usage-ink:#f5f7fb;--usage-muted:#cbd5e1;--usage-bg:#121824;--usage-line:rgba(148,163,184,.22);--usage-mint:#5ef2d6;max-width:820px;box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 18px 40px -16px rgba(0,0,0,.6)}'
        '.mbm-usage a{color:#5ef2d6;display:inline-flex;align-items:center;min-height:44px}'
        '.mbm-usage button,.mbm-usage select{background:#1a2436;color:#f5f7fb;border-color:rgba(148,163,184,.36);min-height:44px;min-width:44px}'
        '.mbm-usage button[data-usage-choice="allow"]{background:#5ef2d6;color:#051e19;border-color:#5ef2d6}'
        '.mbm-usage button[aria-pressed="true"]{outline:2.5px solid #5ef2d6;outline-offset:2px}'
        '.mbm-usage :focus-visible,a:focus-visible{outline:2.5px solid #5ef2d6;outline-offset:3px}'
        '.usage-note,.usage-status{background:#172133!important;border-color:rgba(94,242,214,.3)!important;color:#e2e8f0!important}'
    )
    return ('<!doctype html><html lang="en-GB"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            '<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\' \'unsafe-inline\' \'unsafe-eval\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: blob:; font-src \'self\' data:; connect-src \'self\' https://*.supabase.co; object-src \'none\'; base-uri \'self\'; form-action \'self\'">'
            '<meta name="theme-color" content="#090c12"><title>Privacy and saved progress · Made by Matt Games</title><link rel="canonical" href="' + origin + '/privacy/">'
            '<style>' + css + '</style>'
            '<main><a href="/">Back to games</a><h1>Privacy and saved progress</h1>'
            '<p>Games can store progress and preferences in this browser. The same game in another browser, on another device or at another website address can have a different save.</p>'
            '<h2>Moving from madebymatt.uk</h2><p>This games website uses a new address. Existing saves at madebymatt.uk do not transfer automatically. Publishing this site does not delete that browser data. Keep any exports or backups offered by your game.</p>'
            '<p>This website does not automatically read or transfer data from the education website.</p>'
            '<h2>Optional features</h2><p>Some games offer audio, microphone, camera, file import/export or local multiplayer controls. Use the individual game’s instructions and your browser’s permission controls.</p>'
            '<p>This migration adds no account registration or analytics. Hosting providers still receive the network requests needed to serve the website.</p>'
            '<p>Questions or bug reports: <a href="mailto:contactmadebymatt@gmail.com">contactmadebymatt@gmail.com</a>.</p></main></html>')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--lessons', required=True, type=Path)
    ap.add_argument('--output', type=Path, default=HERE / 'output')
    # Which publication this run is for. 'both' is the default and is what the education
    # publication and every existing caller get, so their output is unchanged.
    #
    # 'games' exists because the two publications have different source contracts. The
    # education front door binds Lessons files BY DIGEST (homepage-feature.json), so it is
    # only ever built against the Lessons checkout it was minted for. The Play publication
    # binds no such thing -- render_page() sends only 'home', 'teachers' and 'pupils' into
    # education_frontdoors, and try_lesson() runs only for 'home', so no Play-served page
    # reads a homepage feature at all.
    #
    # Building both together made that an accident waiting to happen: the Games pin release
    # builds new-Site-against-old-Lessons (and old-Site-against-new-Lessons) on purpose, to
    # compare the two trees, and every such build died on an education card Play does not
    # serve. That is what stalled the Play pin at 88c39cb7 while Site main moved four merges
    # past it. Scoping the run is the fix: the education binding stays hard, and a Play build
    # never evaluates it. Nothing is caught and dropped, and nothing degrades silently.
    ap.add_argument('--publication', choices=('both', 'games', 'education'), default='both',
                    help='which publication to build; games skips the education front doors')
    args = ap.parse_args()
    output = args.output.resolve()
    if output == ROOT or output == args.lessons.resolve() or output in ROOT.parents:
        raise ValueError('Output cannot replace a source repository')
    marker = output / '.mbm-domain-build'
    if output.exists() and any(output.iterdir()) and not marker.exists():
        raise ValueError('Refusing to replace an output directory not owned by this builder')
    if marker.exists():
        shutil.rmtree(output)
    output.mkdir(parents=True, exist_ok=True)
    marker.write_text('Made by Matt domain publication build\n')
    games = output / 'games'
    education = output / 'education-overlay'
    games.mkdir(); education.mkdir()
    config = json.loads((HERE / 'config.json').read_text())
    if config['education_origin'] != 'https://madebymatt.uk' or config['games_origin'] != 'https://madebymatt-play.uk':
        raise ValueError('Purchased-domain allocation has changed; update the deployment plan first')
    rows = project_game_routes(json.loads(CENSUS.read_text())['rows'])
    assert len(rows) == len({normal(r['normalizedDecodedRoute']) for r in rows}) == 77
    entries = json.loads((ROOT / 'data/mbm-search-index.json').read_text())['entries']
    search_by_route = {normal(e['route']): e for e in entries if e['category'] == 'game'}
    payloads = []
    roots = {'Site': ROOT, 'Lessons': args.lessons.resolve()}
    for row in rows:
        source = roots[row['source']['repository']] / row['source']['path']
        destination = game_output_path(row)
        copy_file(source, games, destination)
        if row['source']['repository'] == 'Site':
            # Preserve each game's own vendor/sprite/data directory in full.
            for child in source.parent.rglob('*'):
                if child.is_file() and child != source and not any(x.startswith('.') for x in child.relative_to(source.parent).parts):
                    copy_file(child, games, child.relative_to(ROOT))
        else:
            # Lessons games also use local vendors, including dynamically
            # requested A-Frame scripts. Preserve the full vendor directory
            # and its licences at the same relative URL.
            # RX2 P2.8: the Afterlight remasters keep their painted backdrops as
            # sibling files under Games/assets/ (CSS url() and Image().src are
            # runtime fetches, so RuntimeRefs cannot see them). Preserve that
            # directory the same way, at the same relative URL.
            for sibling in ('vendor', 'assets'):
                shared = source.parent / sibling
                if shared.is_dir():
                    destination_shared = Path(destination).parent / sibling
                    shutil.copytree(shared, games / destination_shared, dirs_exist_ok=True)
        payloads.append({'route': row['normalizedDecodedRoute'], 'path': destination,
                         'source_repository': row['source']['repository'], 'source_path': row['source']['path'],
                         'source_sha256': sha(source), 'class': row['populationClass']})
    # Legacy URLs remain script-free handoffs on the Play publication too.
    from play.route_renames import RENAMES
    for move in RENAMES:
        root = roots[move['repository']]
        prefix = 'Lessons/' if move['repository'] == 'Lessons' else ''
        copy_file(root / move['old'], games, prefix + move['old'])
        if move['repository'] == 'Site':
            for legacy_asset in (root / move['old']).parent.iterdir():
                if legacy_asset.is_file() and legacy_asset.suffix in {'.png','.jpg','.svg'}:
                    copy_file(legacy_asset, games, legacy_asset.relative_to(root))
    for directory in ['assets', 'images']:
        shutil.copytree(ROOT / directory, games / directory, dirs_exist_ok=True)
    # Root assets are not game routes. Keep their exact destination URLs in
    # a use-site registry, including Play's own manifest (not education's).
    root_assets = json.loads((HERE / 'play/root-assets.json').read_text())
    for name, source in root_assets.items():
        copy_file(ROOT / source, games, name)
    # Keep working records in source. Never drop licences or runtime data.
    for relative in json.loads((HERE / 'source-only-notes.json').read_text())['play']:
        note = games / relative
        if (not note.resolve().is_relative_to(games.resolve()) or
                note.is_symlink() or (note.suffix.lower() != '.md' and relative != 'fracture/tools/pick_hue.py')):
            raise ValueError('Unexpected working record path')
        note.unlink(missing_ok=True)
    # Keep engines exact except for literal first-party host changes. Changes
    # are measured per file and reversible byte-for-byte for source comparison.
    transformed = []
    for path in games.rglob('*'):
        if path.is_file() and path.suffix in {'.html', '.js', '.css', '.json', '.svg', '.webmanifest'}:
            try: text = path.read_text()
            except UnicodeDecodeError: continue
            n = text.count(config['source_origin'])
            if n:
                path.write_text(text.replace(config['source_origin'], config['games_origin']))
                transformed.append({'path': str(path.relative_to(games)), 'host_replacements': n})
    # A games-only home menu. Keep the existing HUD control implementation.
    hud = (games / 'hud.js').read_text()
    hud, n = re.subn(r'var HOMES = \{[^\n]*\};', 'var HOMES = {"games":{r:"/games/",l:"Games homepage"}};', hud)
    assert n == 1, 'HUD menu anchor changed'
    (games / 'hud.js').write_text(hud)
    build_preview.build(args.lessons.resolve())
    preview = (HERE / 'preview.html').read_text()
    preview_data = json.loads(re.search(r'<script type="application/json" id="preview-data">(.*?)</script>', preview, re.S)[1])
    extra = [build_preview.compact(search_by_route[normal(r['normalizedDecodedRoute'])]) for r in rows if r['populationClass'] != 'canonical-shelf']
    staff_route = '/Lessons/LundyLoop/5_staff_training/R_Gate_Calibration_Game.html'
    staff = [e for e in extra if unquote(urlparse(e['route']).path) == staff_route]
    for e in staff:
        e['safeForPupils'] = False
        e['subject'] = 'Staff training'
    game_data = {'games': preview_data['games'],
                 'activities': [e for e in extra if e not in staff],
                 'staff': staff, 'externalRoutes': []}
    learning_data = {k: preview_data[k] for k in ['education', 'pupils', 'externalRoutes']}
    put(games, 'data/domain-catalogue.json', json.dumps(game_data, ensure_ascii=False))
    put(education, 'data/domain-catalogue.json', json.dumps(learning_data, ensure_ascii=False))
    game_index = render_page(preview, 'games', config['games_origin'], config)
    for route in ['index.html', 'games/index.html', 'main/index.html', 'for/pupils/index.html', 'Games/index.html', 'Lessons/index.html']:
        put(games, route, game_index.replace('href="'+config['games_origin']+'/"', 'href="'+config['games_origin']+'/"', 1))
    put(games, 'privacy/index.html', games_privacy(PLAY_CANONICAL_ORIGIN))
    refresh_play(output)
    revision_specs = source_revision_registry()
    revisions = {}
    for item in payloads:
        revision = select_source_revision(item, roots, revision_specs)
        if revision:
            item['source_revision'] = revision
            revisions[item['path']] = revision
    refresh_play_discovery(output, source_revisions=revisions)
    refresh_play_usage(output, args.lessons.resolve(), ROOT)
    global LESSONS_ROOT
    LESSONS_ROOT = args.lessons.resolve()
    # The education front doors and their assets. Skipped entirely under --publication games:
    # these five pages are the only route into education_frontdoors.render(), and the only
    # thing that reads homepage-feature.json. Everything below this block writes to games as
    # well and still runs.
    if args.publication in ('both', 'education'):
        for kind, path in [('home','index.html'), ('home','main/index.html'), ('teachers','for/teachers/index.html'), ('pupils','for/pupils/index.html'), ('commission','commission/index.html')]:
            put(education, path, render_page(preview, kind, config['education_origin'], config))
        copy_file(HERE / 'education-frontdoors.css', education, 'assets/education-frontdoors.css')
        copy_file(HERE / 'education-navigation.css', education, 'assets/education-navigation.css')
        copy_file(HERE / 'added-this-half-term.js', education, 'assets/added-this-half-term.js')
        copy_file(HERE / 'try-a-lesson.js', education, 'assets/try-a-lesson.js')
        # J93: the homepage's own stylesheet and script (home.css r3, home.js), byte for byte.
        copy_file(HERE / 'home' / 'home.css', education, 'assets/home.css')
        copy_file(HERE / 'home' / 'home.js', education, 'assets/home.js')
        for image in json.loads((HERE / 'education-hero.json').read_text())['images'].values():
            copy_file(HERE / image['file'], education, image['published'])
    for target in [games, education]:
        copy_file(HERE / 'site-runtime.js', target, 'assets/domain-site.js')
        copy_file(ROOT / 'favicon.svg', target, 'favicon.svg')
        copy_file(HERE / 'game-saves.js', target, 'assets/game-saves.js')
        copy_file(HERE / 'game-saves.html', target, 'game-saves/index.html')
        copy_file(HERE / 'game-storage-allowlist.json', target, 'data/game-storage-allowlist.json')
    play_saves_css = (
        '<meta name="theme-color" content="#090c12"><style>'
        'body{color:#f5f7fb;background:#090c12;background-image:radial-gradient(ellipse 60rem 30rem at 78% -4rem,rgba(94,242,214,.11),transparent 65%),radial-gradient(ellipse 50rem 28rem at 15% 4rem,rgba(139,92,246,.12),transparent 62%);max-width:52rem;margin:2rem auto;padding:0 1.25rem 3rem}'
        'main>a:first-child{display:inline-flex;align-items:center;min-height:44px;padding:.45rem .95rem;margin-bottom:.75rem;border-radius:11px;background:#172032;border:1px solid rgba(94,242,214,.35);text-decoration:none;font-weight:700}'
        'section{background:#121824;border:1px solid rgba(148,163,184,.24);border-radius:18px;box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 18px 40px -16px rgba(0,0,0,.6)}'
        'h1,h2{color:#f5f7fb;letter-spacing:-.02em}h2{color:#88f9e4}p,label,small{color:#cbd5e1}'
        'button,a.button{background:linear-gradient(135deg,#74f8df 0%,#3adbb9 100%);color:#051e19;border-radius:12px;min-height:48px;font-weight:750}'
        'a{color:#5ef2d6;font-weight:650}input[type=file]{padding:.55rem;border-radius:10px;background:#0b1019;border:1px solid rgba(148,163,184,.3);color:#f5f7fb;min-height:44px}'
        '#save-status{background:#172133;border:1px solid rgba(94,242,214,.3);color:#f5f7fb;border-radius:12px}'
        'a:focus-visible,button:focus-visible,input:focus-visible{outline:2.5px solid #5ef2d6;outline-offset:3px}'
        '</style></head>'
    )
    play_saves = (games / 'game-saves/index.html').read_text().replace(
        '<title>Move your saved progress · Made by Matt</title>',
        '<link rel="canonical" href="'+PLAY_CANONICAL_ORIGIN+'/game-saves/"><title>Move your saved progress · Made by Matt</title>',
        1,
    ).replace('</head>', play_saves_css, 1).replace('https://madebymatt-play.uk/game-saves/', PLAY_CANONICAL_ORIGIN+'/game-saves/')
    # Play only: someone who saved on the education address starts there. The education copy is untouched.
    first_step = '<section><h2>1. Download your saves</h2>'
    if play_saves.count(first_step) != 1:
        raise ValueError('Play save page: the first step heading moved; the start-elsewhere step has no anchor')
    play_saves = play_saves.replace(first_step,
        '<p id="saves-start-elsewhere"><strong>Played on madebymatt.uk before?</strong> '
        '<a href="'+config['education_origin']+'/game-saves/">Open your old saves there first</a>, '
        'download them, then choose that file here.</p>' + first_step, 1)
    put(games, 'game-saves/index.html', play_saves)
    # Preserve the canonical shelf bytes for existing mirror consumers.
    for path in ['games.json', 'Games/games.json', 'data/source-manifests/games.json']:
        copy_file(ROOT / 'data/source-manifests/games.json', games, path)
    put(games, 'CNAME', 'madebymatt-play.uk\n')
    put(games, '.nojekyll', '')
    put(games, 'robots.txt', 'User-agent: *\nAllow: /\nSitemap: '+PLAY_CANONICAL_ORIGIN+'/sitemap.xml\n')
    # /stats/ stays served but out of the sitemap (noindex) until shared statistics are live.
    put(games, 'sitemap.xml', play_sitemap(games))
    not_found_html = (
        '<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        '<meta name="theme-color" content="#090c12"><title>Find a game · Made by Matt</title>'
        '<style>*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:1.5rem;font:1rem/1.6 system-ui,-apple-system,Segoe UI,sans-serif;color:#f5f7fb;background:#090c12;'
        'background-image:radial-gradient(ellipse 56rem 28rem at 50% 0,rgba(94,242,214,.14),transparent 65%)}'
        'main{max-width:32rem;width:100%;padding:2rem 1.75rem;border-radius:22px;background:#121824;border:1px solid rgba(148,163,184,.24);box-shadow:inset 0 1px 0 rgba(255,255,255,.09),0 24px 54px -16px rgba(0,0,0,.75);text-align:center}'
        'h1{margin:0 0 .75rem;font-size:clamp(1.5rem,4vw,2rem);line-height:1.18;letter-spacing:-.025em}p{margin:0;color:#cbd5e1}'
        'a{display:inline-flex;align-items:center;justify-content:center;min-height:46px;margin-top:.85rem;padding:.65rem 1.25rem;border-radius:12px;background:linear-gradient(135deg,#74f8df 0%,#3adbb9 100%);color:#051e19;font-weight:750;text-decoration:none}'
        'a:focus-visible{outline:2.5px solid #5ef2d6;outline-offset:3px}</style></head>'
        '<body><main><h1>That game address was not found.</h1><p><a href="/">Find your game on the games homepage</a></p></main></body></html>'
    )
    put(games, '404.html', not_found_html)
    # Verify every declared initial-load reference for the 70 payloads.
    missing = []
    external = []
    for item in payloads:
        path = games / item['path']
        parser = RuntimeRefs(); parser.feed(path.read_text())
        item['published_sha256'] = sha(path)
        original = roots[item['source_repository']] / item['source_path']
        assert path.read_text() == original.read_text().replace(config['source_origin'], config['games_origin']), item['route']
        for ref in parser.refs:
            if ref.startswith(('data:', 'blob:', '#')): continue
            resolved = urlparse(urljoin(config['games_origin']+'/'+item['path'], ref))
            if resolved.netloc != urlparse(config['games_origin']).netloc:
                external.append({'route':item['route'],'reference':ref}); continue
            target = games / unquote(resolved.path).lstrip('/')
            if not target.is_file(): missing.append({'route':item['route'],'reference':ref})
    assert not missing, f'Missing initial-load files: {missing}'
    assert not external, f'External initial-load references need review: {external}'
    report = {'status':'GAMES_BUILD_READY_HOSTING_NOT_CONFIGURED',
              'education_origin':config['education_origin'],'games_origin':config['games_origin'],
              'source_heads':{name:source_head(path) for name,path in roots.items()},
              'source_census_sha256':sha(CENSUS),
              'counts':{'canonical_games':70,'additional_classroom_activities':7,'game_payloads':len(payloads),
                        'game_output_files':sum(p.is_file() for p in games.rglob('*')),
                        'education_overlay_pages':5,'missing_initial_load_refs':len(missing),
                        'external_initial_load_refs':len(external)},
              'payloads':payloads,'literal_host_replacements':transformed,
              'remaining':['Configure independent games hosting and the purchased domain.',
                           'Complete full education publication exclusion and legacy-route treatment across Site and Lessons.',
                           'Integrate the education overlay with the existing source generators and the active lesson publication.',
                           'Review browser-save continuity before retiring old game routes.',
                           'Browser/gameplay and live cross-domain testing have not run.']}
    put(output, 'build-report.json', json.dumps(report, ensure_ascii=False, indent=2)+'\n')
    verify_play_manifest(games)
    print(json.dumps({'status':report['status'],'counts':report['counts'],'output':str(output)},indent=2))


if __name__ == '__main__':
    main()
