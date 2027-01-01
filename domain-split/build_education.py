#!/usr/bin/env python3
"""Produce filtered Pages trees without changing any source lesson or game.

Run after build_publications.py. Each output belongs to its existing repository:
Site remains /, Lessons remains /Lessons/, Apps remains /Matt-s-Apps-/.
"""
from pathlib import Path, PurePosixPath
from html.parser import HTMLParser
from urllib.parse import unquote, urlparse, urljoin
import argparse, sys
import lesson_display
import plain_names
import hashlib
import json
import re
import shutil
import subprocess
from lxml import html as lhtml
from build_preview import EDUCATION_OVERRIDES
from education_discovery import refresh as refresh_resource_discovery
from audience_discovery import refresh as refresh_audiences
from governors_discovery import refresh as refresh_governors
from education_expansion import refresh as refresh_education_expansion
from primary_discovery import refresh as refresh_primary
from usage_discovery import refresh as refresh_usage
from shared_navigation import refresh as refresh_navigation
from education_support import refresh as refresh_support
from art_publication import reviewed_art_copy
from education_publication_admission import GROW_PROJECTS, check_grow_project
from education_policy import PLAY, MIGRATIONS, classifier, excluded_asset, filter_catalogue

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
LEARN = 'https://madebymatt.uk'
# Fixed historical redirects: the superseded Lessons game addresses as at
# 2026-09-05. This map is deliberately not the current shelf's membership.
LEGACY = {
    **MIGRATIONS,  # Historical aliases, fixed as at 6 September 2026.
    '/Lessons/Games/Off_Brand.html': '/offbrand/',
    '/Lessons/Games/Trail_Runner.html': '/trailrunner/',
    '/Lessons/Games/Voxel_Frontier.html': '/voxel/',
    '/Lessons/Games/Orbital_source.html': '/Lessons/Games/Orbital.html',
    '/Lessons/5_6 Local Choice/Trekkers_Trail_Runner (2).html': '/Lessons/Games/Trekkers_Trail_Runner_Tees_Coast.html',
}
SKIP = {'tools', 'reports', 'docs', 'domain-split', 'node_modules', 'supabase', 'schema'}
PUBLIC = {'.html', '.htm', '.css', '.js', '.mjs', '.json', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico', '.woff', '.woff2', '.ttf', '.mp4', '.webm', '.mp3', '.wav', '.ogg', '.pdf', '.zip', '.docx', '.pptx', '.xlsx', '.sb3', '.csv', '.txt', '.xml', '.webmanifest', '.wasm', '.bin', '.map', '.md'}
# Individually reviewed historical teacher guidance, 2026-09-06. These exact
# original documents are already linked from public hubs; other authoring
# directories remain excluded. Hashes bind preservation, not current approval
# of every historical policy/qualification statement.
REVIEWED_ARCHIVE_DOCUMENTS = {
    '_sciv3/build/POLICY_ALIGNMENT.md': '9d16fb2cbb314bd883ece6eb9249f268fa5bee0a82f48c3be229df551ad722d8',
    '_sciv3/launch/SOW_AND_POLICY_ALIGNMENT.md': '19695c68b5af03be7456741eb0a62ea9cebb986febca4547434c1017e4fe7e63',
    '_finish/build_estate/Art__SOW_POLICY_AND_AWARD_ALIGNMENT.md': 'b357278bbf285b8348a73a2b259710129d7b126145c618a88ba443eaa5802473',
    '_finish/build_estate/Art__ARTIST_IMAGE_PROVENANCE_GUIDE.md': '04ac1d4a351193171253a8e01125e7b4ae0172d177867759c0bb1afb404529de',
    '_finish/build_estate/BUILD_ASDAN__CLAIMS_AND_SAFETY_READBACK.md': '4135dd1c9f522881f4b9f3d2af39a2d712a1138003f99caad9533e11eb89f0da',
}

# um-4 (a), um add.1 answer B (2026-10-24): earlier-version pack members the Lessons repository
# keeps but does not publish. The list is the Lessons repository's own record; its pages link each
# file to the repository download at the pinned commit. A listed file whose bytes are not the
# recorded ones stops the build, so the download a page links is the file the record names.
LESSONS_ARCHIVE = 'tools/catalogue/PUBLICATION_ARCHIVE.json'
ARCHIVE_BASE = re.compile(r'https://github\.com/MattRoper1977/Lessons/raw/[0-9a-f]{40}/')

def lessons_archive(root):
    record = Path(root) / LESSONS_ARCHIVE
    if not record.is_file():
        return {}
    data = json.loads(record.read_text(encoding='utf-8'))
    if not ARCHIVE_BASE.fullmatch(data.get('base', '')) or data['base'] != f"https://github.com/MattRoper1977/Lessons/raw/{data.get('commit', '')}/":
        raise ValueError('Publication archive download is not pinned to a full commit: ' + str(data.get('base')))
    files = data['files']
    for relative, digest in files.items():
        p = Path(root) / relative
        if not p.is_file() or hashlib.sha256(p.read_bytes()).hexdigest() != digest:
            raise ValueError('Archived file changed or missing; review before publication: ' + relative)
    return files


def normal(value):
    return unquote(urlparse(value).path).removesuffix('index.html').rstrip('/') or '/'

def tracked(root):
    return subprocess.check_output(['git', '-C', str(root), 'ls-files', '-z'], text=True).split('\0')[:-1]

# The tools/ tree is excluded from every education publication (SKIP); these
# are the ONLY files inside it that a published page fetches at runtime, named
# one by one so a new tool never leaks by extension. HC3 §4.4: fourteen Art
# Teesside decks fetch ../../tools/artsaward/SLOTS.json for the staff slot panel
# and fell back to "Unconfirmed — preparation only" after the split.
PUBLIC_TOOL_FILES = {'tools/index.html', 'tools/artsaward/SLOTS.json'}

# AS1 build inputs, each reviewed by its generator/registry use site. These
# new files are inlined into the one Play pilot or consumed only by tooling;
# no education page fetches them. Existing published asset paths stay admitted.
SITE_GENERATOR_INPUTS = {
    'assets/arcade/cartridge.js',
    'assets/arcade/ghost.js',
    'assets/arcade/rally-hooks.js',
    'assets/arcade/shell.css',
    'assets/arcade/shell.js',
    'assets/arcade/vendor/pako-1.0.11.min.js',
    'assets/arcade/vendor/pako-LICENSE.txt',
    'data/as1-pilot.json',
    'data/as1-sizing.json',
    'data/as1-storage-registry.json',
    'data/as1-storage-census-play-renames.json.gz',
}


def public_file(path, public_tool_files=PUBLIC_TOOL_FILES):
    p = Path(path)
    if path in REVIEWED_ARCHIVE_DOCUMENTS: return True
    if path in public_tool_files: return True  # the teacher-tools hub and the runtime data a deck fetches
    return (not any(x.startswith(('.', '_')) for x in p.parts)
            and p.parts[0] not in SKIP
            and (p.suffix.lower() in PUBLIC or p.name in {'CNAME', 'LICENSE'}))


# Keep historical sources in version control. Exclude three identical copies
# and four internal notes from the website. Use digests to keep private paths
# out of new code and diagnostics. Changed sources need a fresh review.
PLANNING_SOURCE_ONLY = {
    "2a4e33f02363a0b67440241ae9d07f694ae6df91714566b266962e69499eb115": "68b3c5831db72014aee8acb2218da49ce7d20b92b7261345251da90748f4df44",
    "cdef3fee1c1ef7b7ad4bb672153be3a8a92538a07415b7620b966fbd92a1bfdd": "b2e4979f17db2ac9dcf2ed8eeb3461ffbdba19ad8713a40b33388132c18381ce",
    "5981b515c76d3e730603880a0f3696af97d2401ee5b4bfb1b252ca881f5b57df": "9c2c46c4ebfb56c1ae99c7c20ee2bb73a623a3525c8f3daedf718599b7e7cfc6",
    "a1554824cc2b37797fa3a46fb0843167c355dd217daaaa8e7a6083d0298d4f0e": "84aa743004ececee3d3e9aedc295f0afc0f686124dd1b2f2f422b38c7b282a61",
    "1dd78af3b4fe971493362866d95304d18d78c638aab2c5c1fab054f96aa192c1": "4539c31d5d3c04b858593fd1549c70f34c57fe8ae845e748baf5507efb1ea72a",
    "f30fffa45ae2a4edbfdb7f67c957e12a65ed68cddb991bb9f9056298f16733d6": "89826a88bcf37e85e1a4dc8b6a92101192407ae84f6d3cec6ab534b346b4d609",
    "70133927454f87bc47c6d278c0bb93f75ce7dcdd9c265e43a18e754bcc2b87f7": "6303a0b2ec2504fb3206800e941a9f42604fd89bad6a5bf2a5c2768fc0a7b7f5"
}


def planning_source_only(name, relative, path, reviewed=PLANNING_SOURCE_ONLY):
    if name != 'lessons':
        return False
    expected = reviewed.get(hashlib.sha256(relative.encode('utf-8')).hexdigest())
    if expected is None:
        return False
    if path.is_symlink() or hashlib.sha256(path.read_bytes()).hexdigest() != expected:
        raise ValueError('Excluded Planning source changed. Review before publication.')
    return True


def grow_project_controls(control):
    """Exercise member checks independently of the outer Git object pin."""
    from io import BytesIO
    from zipfile import ZipFile
    from education_publication_admission import _check_grow_archive

    svg = b'<svg xmlns="http://www.w3.org/2000/svg"/>'
    asset_id = hashlib.md5(svg, usedforsecurity=False).hexdigest()
    name = asset_id + '.svg'
    costume = {'assetId': asset_id, 'md5ext': name, 'dataFormat': 'svg'}
    target = {'costumes': [costume], 'sounds': []}

    def sample(files, extensions=()):
        stream = BytesIO()
        with ZipFile(stream, 'w') as archive:
            archive.writestr('project.json', json.dumps({'targets': [target], 'extensions': extensions}))
            for path, data in files.items():
                archive.writestr(path, data)
        return stream.getvalue()

    def refused(check, path, data):
        try:
            check(path, data)
        except ValueError:
            return True
        return False

    good = sample({name: svg})
    _check_grow_archive('fixture.sb3', good)
    control('GROW: reviewed set contains all 23 projects', len(GROW_PROJECTS) == 23)
    for label, data in [('missing costume', sample({})),
                        ('changed costume', sample({name: svg + b' '})),
                        ('extra member', sample({name: svg, 'extra.txt': b'extra'})),
                        ('extension', sample({name: svg}, ['pen'])),
                        ('invalid ZIP', b'not a ZIP')]:
        control('GROW: refused ' + label, refused(_check_grow_archive, 'fixture.sb3', data))
    control('GROW: matching assets do not authorize a replacement project',
            refused(check_grow_project, next(iter(GROW_PROJECTS)), good))


def self_test():
    """§0.4: the allowlist admits exactly what it names, and can be seen to refuse."""
    ok = True
    def control(name, passed, detail=''):
        nonlocal ok; ok = ok and passed
        print(f"  [{'ok' if passed else 'FAIL'}] {name}{'  — ' + detail if detail else ''}")
    control('run 1: tools/artsaward/SLOTS.json is public', public_file('tools/artsaward/SLOTS.json'))
    control('run 1: the teacher-tools hub is public', public_file('tools/index.html'))
    control('run 1: a lesson is public', public_file('Art/Launch/START_HERE.html'))
    control('run 2: a sibling tool file is NOT public by extension', not public_file('tools/artsaward/BRONZE_PLAN.json'))
    control('run 2: a tool script is NOT public', not public_file('tools/artsaward/build.py'))
    control('run 2: a tools directory index other than the hub is NOT public', not public_file('tools/artsaward/index.html'))
    control('run 3: with SLOTS.json removed from the allowlist the same path is refused (the rule, not the extension, admits it)',
            not public_file('tools/artsaward/SLOTS.json', public_tool_files={'tools/index.html'}))
    plain, kept = lesson_moved_page('a b/c.html'), lesson_moved_page('a b/c.html', True)
    control('moved lesson: the ordinary page has no script', '<script' not in plain and moved_page_is_sound(plain, False))
    control('moved lesson: the two pages differ by the fixed script and nothing else', kept.replace(KEEP_HASH_SCRIPT, '') == plain and moved_page_is_sound(kept, True))
    control('moved lesson: both keep the plain link', all('href="' + LEARN + '/Lessons/a%20b/c.html">Open the lesson</a>' in page for page in (plain, kept)))
    control('RED: the script on a page that is not listed is refused', not moved_page_is_sound(kept, False))
    control('RED: a listed page without the script is refused', not moved_page_is_sound(plain, True))
    control('RED: a second script on a listed page is refused', not moved_page_is_sound(kept.replace('</body>', '<script>1</script></body>'), True)
            and not moved_page_is_sound(kept.replace('</body>', KEEP_HASH_SCRIPT + '</body>'), True))
    control('moved lesson: only science FieldOps labs carry the part after the #',
            all('/v4_fieldops/' in old and old.endswith('_Lab.html') for old in moves_keeping_hash()))
    def move_refused(record, read=page_moves):
        try: read(record); return False
        except ValueError: return True
    here, tools = page_moved_page('site', 'new place/index.html'), page_moved_page('apps', 'New_Folder/Tool.html')
    kept_address = page_moved_page('apps', 'New_Folder/Tool.html', True)
    control('moved page: a folder page links to its folder, on this site', 'href="' + LEARN + '/new%20place/">Open the page</a>' in here)
    control('moved page: a tool page links into the tools store', 'href="' + LEARN + '/Matt-s-Apps-/New_Folder/Tool.html">Open the page</a>' in tools)
    control('moved page: one link, noindex, no refresh, under 2 KB', all(
        page.count('<a ') == 1 and 'content="noindex"' in page and 'http-equiv="refresh"' not in page and len(page.encode()) < 2048
        for page in (here, tools, kept_address)))
    control('moved page: the ordinary page has no script', '<script' not in (here + tools).lower())
    control('moved page: a listed page differs by the fixed script and nothing else',
            kept_address.count(KEEP_ADDRESS_SCRIPT) == 1 and kept_address.replace(KEEP_ADDRESS_SCRIPT, '') == tools)
    control('moved page: both kinds pass their own check', page_move_is_sound(tools, 'apps', 'New_Folder/Tool.html', False)
            and page_move_is_sound(kept_address, 'apps', 'New_Folder/Tool.html', True))
    control('RED: the script on a page that is not listed is refused', not page_move_is_sound(kept_address, 'apps', 'New_Folder/Tool.html', False))
    control('RED: a listed page without the script is refused', not page_move_is_sound(tools, 'apps', 'New_Folder/Tool.html', True))
    control('RED: a second script on a listed page is refused',
            not page_move_is_sound(kept_address.replace('</body>', '<script>1</script></body>'), 'apps', 'New_Folder/Tool.html', True))
    control('RED: a store that is neither the site nor the tools store is refused',
            all(move_refused({name: {'a.html': 'b.html'}}) for name in ('Apps', 'lessons')))
    control('RED: a path that is not in plain form is refused', all(
        move_refused({'site': {'old.html': bad}}) and move_refused({'site': {bad: 'new.html'}}) for bad in ('a/./b.html', 'x//b.html', './b.html')))
    listed = {'site': {'old.html': 'new.html'}, 'apps': {'tool.html': 'new.html'}}
    control('moved page: a moved page may be listed to keep its address',
            page_moves_keeping_address({**listed, 'keepsAddress': {'site': ['old.html']}}) == {'site': {'old.html'}, 'apps': set()})
    control('RED: keeping the address of a page that has not moved, twice, in the wrong store or as plain text is refused', all(
        move_refused({**listed, 'keepsAddress': bad}, page_moves_keeping_address)
        for bad in ({'site': ['new.html']}, {'site': ['old.html', 'old.html']}, {'apps': ['old.html']}, {'Apps': ['tool.html']}, {'site': 'old.html'})))
    control('moved page: the committed list is sound', set(page_moves()) == set(page_moves_keeping_address()) == {'site', 'apps'})
    control('RED: an old address that leads to another old address is refused', move_refused({'site': {'a.html': 'b.html', 'b.html': 'c.html'}}))
    control('RED: an address that leads to itself is refused', move_refused({'apps': {'a.html': 'a.html'}}))
    control('RED: a file that is not a page, a path outside the store and an unpublished folder are refused',
            all(move_refused({'site': {'old.html': bad}}) for bad in ('guide.pdf', '../x.html', '/x.html', '_private/x.html')))
    import tempfile
    with tempfile.TemporaryDirectory() as tmp:
        dest = Path(tmp); (dest / 'new.html').write_text('new'); (dest / 'kept.html').write_text('kept')
        done = write_page_moves(dest, 'site', {'old.html': 'new.html', 'kept.html': 'new.html', 'lost.html': 'missing.html'})
        control('moved page: written where the old page is gone and the new one is there', done == ['old.html'] and (dest / 'old.html').read_text() == page_moved_page('site', 'new.html'))
        control('RED: a page that still exists is never covered', (dest / 'kept.html').read_text() == 'kept')
        control('RED: nothing forwards to a missing page', not (dest / 'lost.html').exists())
        control('moved page: an empty list writes nothing', write_page_moves(dest, 'site', {}) == [])
        write_page_moves(dest, 'site', {'studio.html': 'new.html'}, {'studio.html'})
        control('moved page: only a listed page is written with the script',
                KEEP_ADDRESS_SCRIPT in (dest / 'studio.html').read_text() and '<script' not in (dest / 'old.html').read_text())
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp); (root / 'tools/catalogue').mkdir(parents=True); (root / 'a.pdf').write_bytes(b'archived')
        commit = '0' * 40
        def record(digest, base=f'https://github.com/MattRoper1977/Lessons/raw/{commit}/'):
            (root / LESSONS_ARCHIVE).write_text(json.dumps({'commit': commit, 'base': base, 'files': {'a.pdf': digest}}))
        def refused():
            try: lessons_archive(root); return False
            except ValueError: return True
        control('um-4 (a): no archive record archives nothing', lessons_archive(root) == {})
        record(hashlib.sha256(b'archived').hexdigest())
        control('um-4 (a): a listed file with its recorded bytes is archived', set(lessons_archive(root)) == {'a.pdf'})
        record('0' * 64)
        control('um-4 (a): a listed file whose bytes differ is refused', refused())
        record(hashlib.sha256(b'archived').hexdigest(), 'https://github.com/MattRoper1977/Lessons/raw/main/')
        control('um-4 (a): a download on a moving branch is refused', refused())

        sample = root / 'a.pdf'
        rule = {hashlib.sha256(b'a.pdf').hexdigest(): hashlib.sha256(b'archived').hexdigest()}
        control('Planning copy stays in source', planning_source_only('lessons', 'a.pdf', sample, rule))
        control('Other repositories and paths are unaffected',
                not planning_source_only('apps', 'a.pdf', sample, rule)
                and not planning_source_only('lessons', 'other.pdf', sample, rule))
        sample.write_bytes(b'changed')
        try:
            planning_source_only('lessons', 'a.pdf', sample, rule)
        except ValueError as exc:
            control('A changed copy stops the build without naming it', 'a.pdf' not in str(exc))
        else:
            control('A changed copy stops the build', False)
    grow_project_controls(control)
    from subject_slots import self_test as subject_slots_self_test
    control('J91: the subject-page slots pass their own self-test', subject_slots_self_test())
    print('self-test', 'PASS' if ok else 'FAIL')
    return ok

def write(root, relative, text):
    p = root / relative
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text, encoding='utf-8')


WRAPPED_LESSONS = {
    'Tutor_Time/Wk3_KCSIE_TRAP_Sextortion.html',
    'Tutor_Time/Week2_Fri_Values_MutualRespect_Respectful.html',
}
WRAPPED_NAVIGATION = '<style id="mbm-wrapped-lesson-navigation">' + """
@media screen{
body{display:block!important}
body>#mbm-lesson-tools{width:100%;min-height:59px;max-height:none;flex:none}
body>.wrap{margin-inline:auto;min-height:0;padding-top:18px;padding-bottom:24px;justify-content:flex-start}
body>.wrap>.toprail{position:static!important;inset:auto!important;justify-content:flex-end;flex-wrap:wrap;margin-bottom:18px}
body>.wrap>.toprail button{min-width:44px;min-height:44px}
body>.nav{position:relative!important;inset:auto!important;flex-wrap:wrap}
}
""" + '</style>'

def public_lesson_notes(text):
    """Keep internal readbacks and planning citations out of the published copy."""
    if 'Claims readback</a>' in text:
        text = re.sub(r'<a href="\.\./\.\./_[^"]+\.md">🛡 Claims readback</a>', '', text)
    if 'Autumn scheme of work — Textiles Weeks 5–7</a>' in text:
        # The two teacher guides and their source pages include the same note.
        # Keep the teaching sequence and its limits. Leave the original citation
        # in the repository without linking to an unpublished planning export.
        anchor = r'<a href="[^"]+\.json">[^<]*Autumn scheme of work — Textiles Weeks 5–7</a>'
        summary = ('Week 5 explores fabrics and joins. In week 6, pupils design an item. '
                   'In week 7, they make and evaluate it. The final lesson was written for this pack. '
                   'The adaptations draw on the shared materials for weeks 5 and 6. '
                   'Check the sequence against your own planning.')
        text = re.sub(r'<li>' + anchor + r' — Read reference/[^<]+</li>',
                      '<li><strong>Textiles, weeks 5–7.</strong> ' + summary + '</li>', text)
        text = re.sub(r'<h2>' + anchor + r'</h2>\s*<p>Read reference/[^<]+</p>',
                      '<h2>Textiles, weeks 5–7</h2>\n<p>' + summary + '</p>', text)
    return text


def with_lesson_navigation(text, relative=None):
    """Inject into the real document, never an HTML string in a print script."""
    if lesson_display.standalone(relative, text):
        return text
    class Document(HTMLParser):
        def __init__(self):
            super().__init__()
            self.body_ends = []
            self.adapters = 0
            self.offsets = [0]
            for line in text.splitlines(keepends=True):
                self.offsets.append(self.offsets[-1]+len(line))

        def handle_starttag(self, tag, attributes):
            src = dict(attributes).get('src', '')
            if tag == 'script' and re.search(r'(?:^|/)assets/catalogue/lesson-navigation\.js(?:[?#]|$)', src):
                self.adapters += 1

        def handle_endtag(self, tag):
            if tag == 'body':
                line, column = self.getpos()
                self.body_ends.append(self.offsets[line-1]+column)

    document = Document()
    document.feed(text)
    if document.adapters > 1:
        raise ValueError('Source already has duplicate lesson navigation adapters')
    if document.adapters:
        return text
    position = document.body_ends[-1] if document.body_ends else len(text)
    script = '<script defer src="/Lessons/assets/catalogue/lesson-navigation.js"></script>'
    extra = WRAPPED_NAVIGATION if relative in WRAPPED_LESSONS else ''
    if relative == 'Science/Build/v4_fieldops/01_Newport_Bridge_Lift_Permit_Lab.html':
        # The lab prints its dark simulation panels. Its original print rule
        # changes only the body text to black, making inherited headings and
        # readings illegible. Preserve the active theme's text colour; source
        # files, simulation behaviour and saved/offline archives stay intact.
        extra += '<style id="mbm-lab-print-contrast">@media print{body{color:var(--text)!important}}</style>'
    return text[:position]+extra+script+text[position:]

def moved_page(route):
    # HC3 §2.4 / HC4 §7.4: a stub is ≤2 KB of text, noindex, canonical → the play
    # URL, ONE link (the play destination) and nothing else. The former save-transfer
    # and back links are gone: the stub's only job is the handoff to Play, and the
    # bulk /game-saves/ pages stay reachable from the pupil hub, not from here.
    from html import escape
    from play.route_renames import destination as renamed_destination, RENAMES
    destination = PLAY + renamed_destination(LEGACY.get(route, route))
    if any(route in (m['old_route'], m['route'], m['old_route'].removesuffix('/'), m['route'].removesuffix('/')) for m in RENAMES):
        destination = destination.replace('https://madebymatt-play.uk/', 'https://www.madebymatt-play.uk/')
        return ('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="robots" content="noindex">'
                '<meta http-equiv="refresh" content="0; url='+escape(destination, quote=True)+'"><title>Page moved</title>'
                '<body data-game-moved><p>Made by Matt</p><p><a id="play-game" href="'+escape(destination, quote=True)+'">Open it on Made by Matt Play</a></p></body></html>')
    return ('<!doctype html><html lang="en-GB"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            '<meta name="robots" content="noindex"><title>This page has moved · Made by Matt</title>'
            '<link rel="canonical" href="'+escape(destination, quote=True)+'">'
            '<style>body{font:1.1rem/1.65 system-ui;max-width:42rem;margin:4rem auto;padding:0 1.25rem;color:#161d3d}a{color:#174e45}li{margin:1rem 0}a:focus-visible{outline:3px solid #e39129;outline-offset:4px}</style>'
            '</head><body data-game-moved><main><h1>This page has moved</h1>'
            '<p>It now lives on Made by Matt Play, a separate website.</p>'
            '<p><a id="play-game" href="'+escape(destination, quote=True)+'">Open it on Made by Matt Play</a></p></main>'
            '<script>const a=document.getElementById("play-game");const u=new URL(a.href);u.search=location.search;u.hash=location.hash;a.href=u.href;</script>'
            '</body></html>')

# M1 (rulings vr, vt, vt add.1, vu): Lessons folders renamed. Each old page route is served as a
# stub: "This lesson has moved." and ONE link to the new page, noindex, canonical to the new page,
# under 2 KB, no script, absent from the sitemap and the search index. The table lists only the
# old routes M1 moved; a stub is written only where the old file is gone and the new one is
# published, so an older Lessons checkout (the fallback pin) builds exactly as before.
LESSON_MOVES = HERE / 'lesson-moves.json'

def lesson_moves():
    if not LESSON_MOVES.is_file():
        return {}
    return json.loads(LESSON_MOVES.read_text(encoding='utf-8'))['routes']

# A teacher shares a FieldOps mission as a link whose part after the # IS the mission. A plain link
# to the new page drops it, so the lab opens with its own example instead. Only the old routes named
# in this list carry it across, with this one fixed script. The script only adds the # part to the
# link: it never opens the page by itself, and without it the link still opens the lab.
KEEP_HASH_SCRIPT = '<script>document.getElementById("lesson-moved").hash=location.hash</script>'

def moves_keeping_hash():
    if not LESSON_MOVES.is_file():
        return set()
    record = json.loads(LESSON_MOVES.read_text(encoding='utf-8'))
    keeping = record.get('keepsHash', [])
    if len(set(keeping)) != len(keeping) or set(keeping) - set(record['routes']):
        raise ValueError('keepsHash must name moved routes, each once')
    return set(keeping)

def moved_page_is_sound(text, keeps_hash):
    # The whole page is fixed text, so the one permitted script is matched exactly and nothing else runs.
    rest = text.replace(KEEP_HASH_SCRIPT, '', 1) if keeps_hash else text
    return ('data-lesson-moved' in text and len(text.encode()) < 2048 and '<script' not in rest.lower()
            and (not keeps_hash or KEEP_HASH_SCRIPT in text))

def lesson_moved_page(new_relative, keeps_hash=False):
    from html import escape
    from urllib.parse import quote
    brand = re.search(r' · (Made by [^<]+)</title>', moved_page('/')).group(1)
    destination = escape(LEARN + '/Lessons/' + quote(new_relative), quote=True)
    return ('<!doctype html><html lang="en-GB"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            '<meta name="robots" content="noindex"><title>This lesson has moved · ' + escape(brand) + '</title>'
            '<link rel="canonical" href="' + destination + '">'
            '<style>body{font:1.1rem/1.65 system-ui;max-width:42rem;margin:4rem auto;padding:0 1.25rem;color:#161d3d}a{color:#174e45}a:focus-visible{outline:3px solid #e39129;outline-offset:4px}</style>'
            '</head><body data-lesson-moved><main><h1>This lesson has moved.</h1>'
            '<p><a id="lesson-moved" href="' + destination + '">Open the lesson</a></p></main>'
            + (KEEP_HASH_SCRIPT if keeps_hash else '') + '</body></html>')

# Pages of this site and of the tools store that moved. The page is script-free. A few pages open on
# the part of the address after the ? or the # (which studio, which section); only those, listed one
# by one under keepsAddress, carry the one fixed script that adds both to the link. It never opens
# the page by itself, and the plain link works without it. A page that still exists is never
# covered, and an old address never leads to another old address.
PAGE_MOVES = HERE / 'page-moves.json'
PAGE_MOVE_PREFIX = {'site': '/', 'apps': '/Matt-s-Apps-/'}
KEEP_ADDRESS_SCRIPT = '<script>{const a=document.getElementById("page-moved");a.search=location.search;a.hash=location.hash}</script>'

def page_moves(record=None):
    if record is None:
        record = json.loads(PAGE_MOVES.read_text(encoding='utf-8')) if PAGE_MOVES.is_file() else {}
    unknown = set(record) - set(PAGE_MOVE_PREFIX) - {'schemaVersion', 'note', 'keepsAddress'}
    if unknown:
        raise ValueError('page-moves names something that is not one of its stores: ' + ', '.join(sorted(unknown)))
    moves = {name: dict(record.get(name, {})) for name in PAGE_MOVE_PREFIX}
    for name, routes in moves.items():
        for old, new in routes.items():
            for path in (old, new):
                if (not path.endswith('.html') or path.startswith('/') or '\\' in path or '..' in PurePosixPath(path).parts
                        or str(PurePosixPath(path)) != path or not public_file(path)):
                    raise ValueError('page-moves names a path that is not a published page: ' + name + ':' + path)
            if new in routes:
                raise ValueError('page-moves leads to another old address: ' + name + ':' + old)
    return moves

def page_moves_keeping_address(record=None):
    if record is None:
        record = json.loads(PAGE_MOVES.read_text(encoding='utf-8')) if PAGE_MOVES.is_file() else {}
    moves, listed = page_moves(record), record.get('keepsAddress', {})
    if set(listed) - set(PAGE_MOVE_PREFIX):
        raise ValueError('keepsAddress names something that is not one of its stores')
    for name, routes in listed.items():
        if not isinstance(routes, list) or len(set(routes)) != len(routes) or set(routes) - set(moves[name]):
            raise ValueError('keepsAddress must name moved pages of its own store, once each: ' + name)
    return {name: set(listed.get(name, [])) for name in PAGE_MOVE_PREFIX}

def page_move_is_sound(text, name, new_relative, keeps_address):
    return text == page_moved_page(name, new_relative, keeps_address) and ('<script' in text.lower()) == keeps_address

def page_moved_page(name, new_relative, keeps_address=False):
    from html import escape
    from urllib.parse import quote
    brand = re.search(r' · (Made by [^<]+)</title>', moved_page('/')).group(1)
    address = new_relative.removesuffix('index.html') if PurePosixPath(new_relative).name == 'index.html' else new_relative
    destination = escape(LEARN + PAGE_MOVE_PREFIX[name] + quote(address), quote=True)
    return ('<!doctype html><html lang="en-GB"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            '<meta name="robots" content="noindex"><title>This page has moved · ' + escape(brand) + '</title>'
            '<link rel="canonical" href="' + destination + '">'
            '<style>body{font:1.1rem/1.65 system-ui;max-width:42rem;margin:4rem auto;padding:0 1.25rem;color:#161d3d}a{color:#174e45}a:focus-visible{outline:3px solid #e39129;outline-offset:4px}</style>'
            '</head><body data-page-moved><main><h1>This page has moved.</h1>'
            '<p><a id="page-moved" href="' + destination + '">Open the page</a></p></main>'
            + (KEEP_ADDRESS_SCRIPT if keeps_address else '') + '</body></html>')

def write_page_moves(dest, name, routes, keeping=frozenset()):
    # Written only where the old page is gone and the new one is published, so an older checkout of
    # either store builds exactly as before.
    written = []
    for old, new in routes.items():
        if (dest / old).exists() or not (dest / new).is_file():
            continue
        write(dest, old, page_moved_page(name, new, old in keeping)); written.append(old)
    return written

# QR-1 (5 Nov 2026): staff short links for printed QR codes. /go/<slug>/ forwards to one
# published lesson. The printed code holds only the short address (the house encoder stops at
# 106 bytes), so a lesson can be renamed or moved without reprinting: change the table, never
# the code. Each page is noindex, under 2 KB, no script, one link, and only ever points into
# /Lessons/ (never the evidence app). Targets are checked against Lessons main before they are added.
SHORT_LINKS = HERE / 'short-links.json'
SHORT_SLUG = re.compile(r'[a-z0-9]+(?:-[a-z0-9]+)*')
QR_LIMIT = 106
SLUG_MAX = 48  # keeps LEARN + "/go/" + slug + "/" well inside QR_LIMIT

def short_links():
    if not SHORT_LINKS.is_file():
        return {}
    links = json.loads(SHORT_LINKS.read_text(encoding='utf-8'))['links']
    for slug, target in links.items():
        assert SHORT_SLUG.fullmatch(slug) and len(slug) <= SLUG_MAX, 'Bad short-link slug: '+slug
        parts = PurePosixPath(target).parts
        assert target.endswith('.html') and not target.startswith('/') and '..' not in parts and '\\' not in target, 'Bad short-link target: '+target
        assert len(short_link_url(slug).encode()) <= QR_LIMIT, 'Short link too long for a QR code: '+slug
    return links

def short_link_url(slug):
    return LEARN + '/go/' + slug + '/'

def short_link_page(target):
    from html import escape
    from urllib.parse import quote
    brand = re.search(r' · (Made by [^<]+)</title>', moved_page('/')).group(1)
    destination = escape(LEARN + '/Lessons/' + quote(target), quote=True)
    return ('<!doctype html><html lang="en-GB"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            '<meta name="robots" content="noindex">'
            '<meta http-equiv="refresh" content="0;url=' + destination + '">'
            '<title>Opening the lesson · ' + escape(brand) + '</title>'
            '<link rel="canonical" href="' + destination + '">'
            '<style>body{font:1.1rem/1.65 system-ui;max-width:42rem;margin:4rem auto;padding:0 1.25rem;color:#161d3d}a{color:#174e45}a:focus-visible{outline:3px solid #e39129;outline-offset:4px}</style>'
            '</head><body data-short-link><main><h1>Opening the lesson</h1>'
            '<p><a id="short-link" href="' + destination + '">Open the lesson</a></p></main>'
            '</body></html>')

def make_classifier(lessons):
    games, directories, is_game = classifier(ROOT, lessons)
    games.update(normal(route) for route in LEGACY)
    return games, directories, is_game

def filter_data(obj, is_game, prefix):
    filtered = filter_catalogue(obj, is_game, prefix)
    # Preserve the established teacher/pupil roles for reviewed activities.
    def roles(value):
        if isinstance(value, list): return [roles(row) for row in value]
        if not isinstance(value, dict): return value
        out = {key: roles(item) for key, item in value.items()}
        dest = next((out[key] for key in ('route','href','file','url','path','f') if isinstance(out.get(key), str)), '')
        role = EDUCATION_OVERRIDES.get(unquote(urlparse(urljoin(LEARN+(prefix or '/'), dest)).path))
        if role:
            if 'category' in out: out['category'] = 'resource'
            if 'type' in out: out['type'] = role
            if 'safeForPupils' in out: out['safeForPupils'] = role == 'pupil'
        return out
    return roles(filtered)

def clean_shell(text, is_game, prefix):
    # Restrict DOM rewriting to site navigation/catalogue surfaces. Actual
    # educational activities, teacher tools and their scripts stay byte-exact.
    doc=lhtml.document_fromstring(text)
    for article in list(doc.xpath('//article[contains(concat(" ",normalize-space(@class)," ")," mf-feature ")]')):
        links=article.xpath('.//a[@href]')
        if links and any(is_game(a.get('href'),prefix) for a in links): article.drop_tree()
    for a in list(doc.xpath('//a[@href]')):
        if is_game(a.get('href'),prefix): a.drop_tree()
    for node in doc.iter():
        if node.tag in {'script','style'}: continue
        for attr in ['text','tail']:
            value=getattr(node,attr,None)
            if not value:continue
            for old,new in [('games, lessons','lessons'),('games and lessons','lessons'),('games, tools','tools'),('subject, game, pathway','subject, pathway')]:
                value=value.replace(old,new)
            setattr(node,attr,value)
    for inp in doc.xpath('//input[@placeholder]'):
        inp.set('placeholder',inp.get('placeholder').replace('subject, game, pathway','subject, pathway'))
    return lhtml.tostring(doc,encoding='unicode',doctype='<!doctype html>')

SPRING_SKILLS = ('Money', 'Time', 'Measuring', 'Vocabulary', 'Speaking', 'Forms')


def add_spring_two(site, data, lanes, lessons, quick):
    """Use only the seven public fields in the card table. Verify against the actual picker."""
    from ast import literal_eval
    from collections import Counter

    hub = site / 'spring-2'
    page = hub / 'index.html'
    if hub.is_symlink() or page.is_symlink() or not page.is_file():
        raise ValueError('Missing or linked Spring 2 picker')
    source = page.read_text(encoding='utf-8')
    if (source.count('const lessons=') != 1 or data.count('const springTwo = ') != 1
            or data.count('const springRoutes = ') != 1):
        raise ValueError('Expected one public Spring 2 table, route map and picker')
    # Read literals only. No script execution, board answers or activity text in either search index.
    picker, _ = json.JSONDecoder().raw_decode(source.split('const lessons=', 1)[1])
    rows, _ = json.JSONDecoder().raw_decode(data.split('const springTwo = ', 1)[1])
    routes = literal_eval(data.split('const springRoutes = ', 1)[1].split(';', 1)[0])
    if (len(rows) != 133 or len(picker) != len(rows) or {row[0] for row in rows} != set(picker)
            or Counter(row[-1] for row in rows) != {1: 27, 2: 27, 3: 28, 4: 27, 5: 24}
            or {row[1] for row in rows} != set(routes)):
        raise ValueError('Spring 2 search, subjects and five teaching weeks must agree')
    for code, subject, pathway, part, title, summary, week in rows:
        cards = routes[subject]
        board = picker[code]
        lane = lanes[pathway]
        match = re.fullmatch(r'[A-Z_]+_S2_W0([1-5])(?:_L([1-3]))?', code)
        if (not match or int(match[1]) != week or int(match[2] or 1) != part
                or (title, subject, summary, week) != (board['title'], board['subject'], board['goal'], board['week'])
                or board['lane'] != ('All pathways' if lane == 'ALL' else lane.title())
                or not isinstance(cards, list) or not cards
                or not all(re.fullmatch(r'[a-z0-9-]+', card) for card in cards)):
            raise ValueError('Invalid Spring 2 search entry or destination: ' + code)
        keys = [code, subject, pathway, lane, f'Lesson {part}', f'Week {week}', 'Spring 2', summary]
        route = f'/spring-2/?lesson={code}'
        lessons.append(dict(type='lesson', title=f'{title} · Spring 2 · Week {week}', subject=subject,
                            keywords=keys, _href=route, _fmt='html', _tier=pathway, _cards=cards))
        quick.append(dict(title=title, route=route, kind='lessons',
                          meta=f'Spring 2 · Week {week} · {subject} · {lane}',
                          hay=' '.join([title, *keys]).lower()))


def index_spring_boards(site, ordered):
    """Add the same reviewed board routes to Resources and Quick find, without creating pack rows."""
    from collections import Counter

    hub = site / 'spring-1'
    tiles = lhtml.fromstring((hub / 'index.html').read_text(encoding='utf-8')).xpath('//a[@data-code]')
    by_code = {a.get('data-code'): a for a in tiles}
    if (hub.is_symlink() or len(tiles) != 174 or len(by_code) != len(tiles)
            or Counter(a.get('data-week') for a in tiles) != {str(n): 29 for n in range(1, 7)}
            or set(by_code) != {p.parent.name for p in hub.glob('*/index.html')}):
        raise ValueError('The published Spring 1 board list and six-week hub must agree')

    # Read only the declarative board data. Do not execute the subject script.
    data = (hub / 'subject-boards.js').read_text(encoding='utf-8')
    marker = 'const boards = '
    if data.count(marker) != 1:
        raise ValueError('Expected one Spring 1 board table')
    rows, _ = json.JSONDecoder().raw_decode(data.split(marker, 1)[1])
    if len(rows) != len(tiles) or {row[0] for row in rows} != set(by_code):
        raise ValueError('The Spring 1 subject links and hub must list the same boards')

    lessons, quick = [], []
    lanes = {'BUILD': 'BASE', 'GROW': 'TRACK', 'LAUNCH': 'SUMMIT', 'ALL': 'ALL'}
    for code, cards, subject, pathway, part, title, _, reserve, summary, week in rows:
        tile = by_code[code]
        lane = tile.get('data-lane')
        match = re.fullmatch(r'[A-Z_]+_S1_W0([1-6])(?:_[PL][1-3])?', code)
        if (not match or int(match[1]) != week or tile.get('data-week') != str(week)
                or tile.get('href') != f'./{code}/index.html' or lane != lanes[pathway]
                or tile.findtext('strong') != title or tile.findtext('span') != summary
                or not isinstance(cards, list) or not cards
                or not all(isinstance(card, str) and card for card in cards)
                or (hub / code).is_symlink() or (hub / code / 'index.html').is_symlink()
                or not (hub / code / 'index.html').is_file()):
            raise ValueError('Invalid Spring 1 search entry or destination')
        keys = [code, subject, tile.get('data-subject'), pathway, lane, f'Lesson {part}',
                f'Week {week}', 'Spring 1', summary]
        if reserve:
            keys.append('Reserve')
        # Reviewed everyday skills (tools/spring1_skills): search words only.
        skills = (tile.get('data-skills') or '').split()
        if any(s not in SPRING_SKILLS for s in skills) or len(set(skills)) != len(skills):
            raise ValueError('Unknown everyday skill on a Spring 1 tile')
        keys.extend(skills)
        route = f'/spring-1/{code}/'
        lessons.append(dict(type='lesson', title=f'{title} · Spring 1 · Week {week}', subject=subject,
                            keywords=keys, _href=route, _fmt='html', _tier=pathway, _cards=cards))
        quick.append(dict(title=title, route=route, kind='lessons',
                          meta=f'Spring 1 · Week {week} · {subject} · {lane}',
                          hay=' '.join([title, *keys]).lower()))

    add_spring_two(site, data, lanes, lessons, quick)

    # Leave the first twelve header suggestions and the existing sort order intact.
    if len(ordered) < 12 or {row['route'] for row in ordered} & {row['route'] for row in quick}:
        raise ValueError('Quick find defaults or spring routes have changed')
    page = (site / 'resources/index.html').read_text(encoding='utf-8')
    render = 'function render(){'
    selector = ('  const lessons=(q||unit)?S.rows.filter(r=>isLesson(r)&&(!sub||r._card===sub)'
                '&&(!pw||r._tier===pw)&&(!unit||r.unit===unit)&&matches(r,q)):[];')
    if page.count(render) != 1 or page.count(selector) != 1 or 'const boardLessons=' in page:
        raise ValueError('Review the Resources filters before adding spring search')
    payload = json.dumps(lessons, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    page = page.replace(render, 'const boardLessons=' + payload + ';\n' + render)
    # Search only. Keep the catalogue's default view and unit filters unchanged.
    # A term or week number must match the label. "Spring 2" must not match Spring 1 Week 2.
    extra = r"""  if(q&&!unit) {
    const labels=q.match(/\b(?:spring|week)\s+\d+\b/g)||[];
    lessons.unshift(...boardLessons.filter(r=>(!sub||r._cards.includes(sub))
      &&(!pw||r._tier===pw||r._tier==='ALL')
      &&labels.every(label=>r.keywords.some(k=>k.toLowerCase()===label.replace(/\s+/g,' ')))&&matches(r,q)));
  }"""
    write(site, 'resources/index.html', page.replace(selector, selector + '\n' + extra))
    ordered[12:12] = quick
    return len(quick)


def build(output, lessons, apps=None, allow_sparse=False):
    plain_names.self_check()
    games, game_dirs, is_game=make_classifier(lessons)
    site_moves, address_keepers=page_moves(), page_moves_keeping_address()
    roots={'site':(ROOT,''),'lessons':(lessons,'/Lessons/')}
    if apps: roots['apps']=(apps,'/Matt-s-Apps-/')
    report={'status':'STAGED_NOT_LIVE','sources':{},'publications':{},'legacy_aliases':LEGACY,'education_preserved':EDUCATION_OVERRIDES,'missing_source_files':[]}
    for name,(root,prefix) in roots.items():
        dest=output/('education-'+name)
        if dest.exists(): shutil.rmtree(dest)
        dest.mkdir(parents=True)
        report['sources'][name]=subprocess.check_output(['git','-C',str(root),'rev-parse','HEAD'],text=True).strip()
        migrated=[]; copied=[]; changed=[]
        archived=lessons_archive(root) if name == 'lessons' else {}
        source_notes = set(json.loads((HERE/'source-only-notes.json').read_text())[name])
        for relative in tracked(root):
            if relative in source_notes:
                continue
            if name == 'site' and relative in SITE_GENERATOR_INPUTS: continue
            if relative in archived: continue  # um-4 (a): kept in the repository, served from it
            if not public_file(relative) or excluded_asset((prefix or '/')+relative):continue
            p=root/relative
            if not p.is_file():
                report['missing_source_files'].append(name+':'+relative)
                continue
            route=('/'+relative if not prefix else prefix+relative)
            if (name=='site' and relative.split('/')[0] in game_dirs) or (name=='lessons' and relative.startswith('Games/')) or is_game(route):
                if p.suffix=='.html':
                    target=route.removesuffix('index.html')
                    from stub_handoff import ROUTE, decorate
                    stub = moved_page(target)
                    if target == ROUTE:
                        stub = decorate(target, stub)
                    write(dest,relative,stub);migrated.append(relative)
                continue
            if name == 'lessons' and relative in GROW_PROJECTS:
                if p.is_symlink():
                    raise ValueError('Unexpected linked Scratch project: ' + relative)
                check_grow_project(relative, p.read_bytes())
            if relative in REVIEWED_ARCHIVE_DOCUMENTS:
                assert name == 'lessons' and hashlib.sha256(p.read_bytes()).hexdigest() == REVIEWED_ARCHIVE_DOCUMENTS[relative], 'Historical guidance changed; review before publication: '+relative
            if planning_source_only(name, relative, p): continue
            target=dest/relative;target.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,target);copied.append(relative)
            if name=='lessons' and relative=='kits/class_tools/my_tools_sw.js':
                # Publish the companion digests for pages without external navigation.
                worker = {
                    '21aad8d700efbd1e7638b9f4bf81ee284318fc38d788d0149fb20aa90ca44e1e': 'class-tools-worker.js',
                    '7e9a98b3fae9059ab4dd230875156441c78f9d8eb59dcc603e1e0932bc0ba803': 'class-tools-worker-science.js',
                    'e9bded3229f4f8c122b2fd24655237e08b133ad4f1966e97bb5db13612306f4b': 'class-tools-worker-catchup.js',
                    '5f91c9ee2afcbb791959536b78a65f69d0f27da6df8048217d911a03b83389eb': 'class-tools-worker-levels.js',
                    'c263993a242c35f233ac1447ec0ef43a62a573602eb9ba63056cb8a24aaa5e13': 'class-tools-worker-codes.js',
                    'e8ad4b2d2eedc38a1cdd02988f545794b3e226e2535a1432162642e4e2ad1bd9': 'class-tools-worker-two-tabs.js',
                    # Pinned 1 January 2027: the offline worker of Lessons #1238, reviewed as class-tools-worker-set-periods.js.
                    'c61ffa44e796a9edb78cc3dffb19e06ac40873cab424e7fa906c26cdaa41cf22': 'class-tools-worker-set-periods.js',
                    # Pinned 1 January 2027: the offline worker of Lessons #1240, reviewed as class-tools-worker-pupil-left.js.
                    'adbf525eed7fc259730f2ea9641478ad7d2673174d1ebed40da2fda54ee17af4': 'class-tools-worker-pupil-left.js',
                }.get(hashlib.sha256(p.read_bytes()).hexdigest())
                if worker is None:
                    raise ValueError('Review changed offline worker before publication')
                shutil.copyfile(HERE/worker, target)
                changed.append(relative)
            if p.suffix in {'.json', '.webmanifest'} and relative != 'data/game-storage-allowlist.json':
                try:data=json.loads(p.read_text())
                except (ValueError,UnicodeError):continue
                filtered=filter_data(data,is_game,prefix)
                if relative=='site.webmanifest': filtered['description']='Lessons, learning resources and teaching tools.'
                if filtered != data:write(dest,relative,json.dumps(filtered,ensure_ascii=False,indent=2)+'\n');changed.append(relative)
            shell=(name=='site' and (relative.startswith(('for/','resources/','education-hub/','teach/','start/','next/')) or relative in {'index.html','tools/index.html'})) or (name in {'lessons','apps'} and relative=='index.html')
            if shell and p.suffix=='.html':write(dest,relative,clean_shell(p.read_text(),is_game,prefix));changed.append(relative)
            if name=='site' and relative in {'resources/index.html','tools/index.html'}:
                text=target.read_text()
                text=text.replace('</head>','<link rel="stylesheet" href="/assets/education-navigation.css"></head>',1)
                if relative=='tools/index.html':
                    bridge = '<div class="tx-wrap" style="padding:1rem 1rem 1.4rem"><div class="bridge"><span class="stamp">CROSS-ESTATE BRIDGE</span><h3>Looking for full-screen pupil &amp; teacher studios?</h3><p>Every classroom studio runs standalone in the browser with no sign-in, alongside printable teaching packs.</p><div class="acts"><a href="/Matt-s-Apps-/">Open Creative &amp; Classroom Studios \u2192</a><a href="/resources/">Browse Printable &amp; Editable Packs \u2192</a></div></div></div>'
                    text=text.replace('<section class="commit">', bridge + '<section class="commit">', 1)
                write(dest,relative,text)
            # One education-only navigation adapter for the published lesson
            # experience. Games were excluded above; raw teaching files and
            # offline archives remain unchanged.
            if name=='lessons' and p.suffix=='.html' and (lessons/'assets/catalogue/lesson-navigation.js').is_file():
                text=target.read_text()
                public_text=reviewed_art_copy(relative, p, text) if relative.startswith("Art/") else text
                # The original staff guidance is a source-only file. Keep the reviewed
                # checklist here so the public observation page has no missing destination.
                if relative == 'Humanities/Pupil_Voice_Loop_Humanities/specimens/START_HERE.html':
                    original_link = ' · <a href="SPECIMEN_ACCEPTANCE.md">Acceptance standard</a></p>'
                    if public_text.count(original_link) != 1:
                        raise ValueError('Review the Humanities checklist against the source page')
                    public_text = public_text.replace(original_link, """</p>
<details><summary>Acceptance standard</summary>
<p>Use these checks before trying the activity again.</p>
<ul>
<li>Keep the source lesson and the original pupil-written ending intact. Give pupils a real choice within clear limits.</li>
<li>Use evidence to decide what is historically accurate. Explain the source of each example and identify constructed material.</li>
<li>Ask the audience to listen and restate what they heard. Report back on what changed because of the pupils’ contribution.</li>
<li>Record one teaching change and one next step. Avoid extra codes, tallies, marks, copies or follow-up queues.</li>
<li>Change how pupils take part while keeping the same historical judgement. Keep the ideas and wording their own.</li>
<li>Keep personal or family disclosure optional. Follow school procedures for concerns and keep safeguarding details out of the record.</li>
<li>Make only claims supported by the evidence. Have pupil wording reviewed and approved before use.</li>
</ul>
<p>If a check fails, simplify the activity before using it again.</p></details>""")
                shown=public_lesson_notes(lesson_display.correct(public_text,relative))
                # Class tools match on their own word lists and keep offline copies by digest.
                if not relative.startswith('kits/'):
                    shown=plain_names.plain_page(shown)
                updated=with_lesson_navigation(shown, relative)
                if updated != text:
                    write(dest,relative,updated);changed.append(relative)
        moved_lessons=[]
        short_pages=[]
        if name=='lessons':
            present=set(tracked(root)); keeping=moves_keeping_hash()
            for old, new in lesson_moves().items():
                if old in present or new not in present or not public_file(new):
                    continue
                write(dest, old, lesson_moved_page(new, old in keeping)); moved_lessons.append(old)
            # The two original CSV bookmarks must still return CSV, never an HTML move page.
            # Copy only the reviewed public output, so there is one source for each file.
            for filename in ('SOURCE_PROVENANCE_TEMPLATE.csv', 'data/lesson_implementation_matrix.csv'):
                current = dest / 'Humanities/Pupil_Voice_Loop_Humanities' / filename
                previous = dest / 'Humanities/Lundy_Humanities' / filename
                if current.is_file() and not previous.exists():
                    previous.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(current, previous)
        if name=='site':
            # Released receiver proof is recorded in the HC3 handoff plan.
            # Only the reviewed Glitch stub uses this same-origin sender.
            shutil.copyfile(HERE/'stub-handoff.js', dest/'stub-handoff.js')
            for relative, route in {'next/index.html':'/', 'next/teachers.html':'/for/teachers/', 'next/pupils.html':'/for/pupils/', 'next/apps.html':'/Matt-s-Apps-/', 'next/lessons.html':'/Lessons/', 'next/resources.html':'/resources/', 'next/tools.html':'/tools/'}.items():
                if (dest/relative).exists():
                    write(dest,relative,'<!doctype html><html lang="en-GB"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Continue to Made by Matt Education</title><main><h1>Continue to Made by Matt Education</h1><p>This earlier design preview has been replaced by the published learning website.</p><p><a href="'+route+'">Open the current learning page</a></p></main></html>')
            overlay=output/'education-overlay'
            for p in overlay.rglob('*'):
                if p.is_file():
                    to=dest/p.relative_to(overlay);to.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,to)
            for route in ['games/index.html','Games/index.html']:
                write(dest,route,moved_page('/'))
            lesson_files=set(tracked(lessons))
            for slug, target in short_links().items():
                # The Lessons project site publishes from Lessons main, which can be ahead of the
                # Lessons pin this Site build reads, so a target missing here is reported, not dropped.
                if target not in lesson_files:
                    report.setdefault('short_links_ahead_of_pin', []).append(slug)
                relative='go/'+slug+'/index.html'
                assert not (ROOT/relative).exists(), 'Short link collides with a Site file: '+relative
                write(dest, relative, short_link_page(target)); short_pages.append(relative)
            # Search results and recently used resources read this filtered index.
            index=json.loads((dest/'data/mbm-search-index.json').read_text())
            if 'counts' in index:
                from collections import Counter
                index['counts']={'total':len(index['entries']),**dict(Counter(x['category'] for x in index['entries']))}
            write(dest,'data/mbm-search-index.json',json.dumps(index,ensure_ascii=False)+'\n')
            write(dest,'CNAME','madebymatt.uk\n')
            sitemap=dest/'sitemap.xml'
            if sitemap.exists():
                from lxml import etree
                tree=etree.fromstring(sitemap.read_bytes())
                for item in list(tree):
                    loc=item.find('{*}loc')
                    if loc is not None and is_game(loc.text or ''):tree.remove(item)
                sitemap.write_bytes(etree.tostring(tree,xml_declaration=True,encoding='utf-8'))
        moved_pages=write_page_moves(dest, name, site_moves[name], address_keepers[name]) if name in site_moves else []
        # These publication trees intentionally contain source assets only,
        # never code/report trees that Jekyll previously suppressed.
        write(dest,'.nojekyll','')
        for relative in migrated:
            assert 'data-game-moved' in (dest/relative).read_text()
        for relative in short_pages:
            text=(dest/relative).read_text()
            assert 'data-short-link' in text and len(text.encode()) < 2048 and '<script' not in text and '/Lessons/' in text, relative
        for relative in moved_lessons:
            text=(dest/relative).read_text()
            assert moved_page_is_sound(text, relative in keeping), relative
        for relative in moved_pages:
            assert page_move_is_sound((dest/relative).read_text(), name, site_moves[name][relative], relative in address_keepers[name]), relative
        report['publications'][name]={'root':str(dest),'source_files':len(copied),'archived_not_published':len(archived),'moved_game_pages':migrated,'moved_lesson_pages':len(moved_lessons),**({'moved_pages_listed':len(site_moves[name]),'moved_pages':len(moved_pages)} if site_moves.get(name) else {}),'short_link_pages':len(short_pages),'transformed_discovery_files':changed,'output_files':sum(p.is_file() for p in dest.rglob('*'))}
    if report['missing_source_files']:
        report['status']='PARTIAL_SPARSE_REVIEW_ONLY'
        if not allow_sparse:raise ValueError('Full source checkout required; missing '+str(len(report['missing_source_files']))+' files')
    if not apps:report['apps']='Not supplied; separate Apps output still required'
    # J91 (ug add.1 (a) and (d); ug add.11 (a) and (d)+(h)): the two slots of the published
    # /Lessons/subject.html, filled from the copied registry before any generator walks the
    # pages, so navigation, usage and the support walk see the page as it is published. A
    # page without the markers stays byte-exact and nothing is read.
    from subject_slots import fill_subject_page
    slots = fill_subject_page(output, ROOT)
    if slots: report['subject_slots'] = slots
    if apps and not report['missing_source_files']:
        refresh_resource_discovery(output, lessons, apps, ROOT)
        report['primary_discovery'] = refresh_primary(output, lessons, apps, ROOT)['counts']
        report['audience_discovery'] = refresh_audiences(output, lessons, apps, ROOT)
        report['governors_discovery'] = {'resources': len(refresh_governors(output, lessons, apps, ROOT)['resources'])}
        report['education_expansion'] = refresh_education_expansion(output, lessons, apps, ROOT)
        report['usage'] = refresh_usage(output, lessons, apps, ROOT)
        report['navigation'] = refresh_navigation(output, ROOT)
        from education_chrome_correction import refresh as refresh_chrome_icons
        refresh_chrome_icons(output)
        report['support'] = refresh_support(output, lessons, ROOT)
        unified = {}
        try:
            si = json.loads((output / 'education-site' / 'data' / 'mbm-search-index.json').read_text(encoding='utf8'))
            for entry in si.get('entries', []):
                route = str(entry.get('route') or '').strip()
                if not route or is_game(route) or entry.get('category') == 'external' or entry.get('external'):
                    continue
                # Spring 1 board rows come from index_spring_boards below (same table, Quick find wording).
                if re.fullmatch(r'/spring-1/[A-Z0-9_]+/', route):
                    continue
                kind = 'packs' if 'pack' in str(entry.get('contentType', '')).lower() else ('tools' if route.startswith(('/tools/', '/Matt-s-Apps-/', '/uas/', '/asdan/', '/artsaward/', '/evidence-binder/')) else 'lessons')
                unified[route] = {
                    'title': str(entry.get('title') or route),
                    'route': route,
                    'kind': kind,
                    'meta': ' · '.join(x for x in (entry.get('contentType'), entry.get('subject'), entry.get('year')) if x),
                    'hay': ' '.join(str(x) for x in [entry.get('title', ''), entry.get('description', ''), entry.get('subject', ''), entry.get('family', ''), ' '.join(entry.get('keywords') or []), route]).lower(),
                }
        except OSError:
            pass
        try:
            res_rows = json.loads((output / 'education-lessons' / 'resources.json').read_text(encoding='utf8'))
            dt_path = output / 'education-lessons' / 'assets' / 'catalogue' / 'display-titles.json'
            dt_entries = json.loads(dt_path.read_text(encoding='utf8')).get('entries', {}) if dt_path.is_file() else {}
            pw_names = {'BUILD': 'BASE', 'GROW': 'TRACK', 'LAUNCH': 'SUMMIT'}
            for r in res_rows:
                fpath = str(r.get('file') or r.get('url') or '').strip()
                if not fpath or is_game(fpath):
                    continue
                route = fpath if fpath.startswith('/') else '/Lessons/' + fpath.lstrip('/')
                if is_game(route) or route in unified:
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
        except OSError:
            pass
        try:
            ap = json.loads((output / 'education-apps' / 'apps.json').read_text(encoding='utf8'))
            for sp in ap.get('spaces', []):
                cat = sp.get('cat', '')
                for item in sp.get('items', []):
                    key = str(item.get('f') or '').strip()
                    if not key:
                        continue
                    route = key if key.startswith(('http://', 'https://', '/')) else '/Matt-s-Apps-/' + key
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
        except OSError:
            pass
        ordered = [unified[k] for k in sorted(unified)]
        report['spring_board_count'] = index_spring_boards(output / 'education-site', ordered)
        write(output / 'education-site', 'data/mbm-unified-search.json', json.dumps({'schema': 1, 'entries': ordered}, ensure_ascii=False))
        report['unified_search_count'] = len(ordered)
        # The source manifest and each archived file were verified by lessons_archive.
        from quick_find import refresh as refresh_quick_find
        archive = lessons / LESSONS_ARCHIVE
        if archive.is_file():
            report['archived_search_links'] = refresh_quick_find(output, json.loads(archive.read_text(encoding='utf-8')))
    # Enrichment must never reintroduce excluded discovery records. Run after
    # every generator, including overlays, Apps, audiences and usage metadata.
    for name, (_, prefix) in roots.items():
        dest = output/('education-'+name)
        for path in list(dest.rglob('*.json')) + list(dest.rglob('*.webmanifest')):
            # Migration provenance paths identify stores to export; they are
            # not search results. Preserve the exact accepted save rules.
            if path.relative_to(dest).as_posix() == 'data/game-storage-allowlist.json': continue
            try: data = json.loads(path.read_text())
            except (ValueError, UnicodeError): continue
            filtered = filter_data(data, is_game, prefix)
            if filtered != data: path.write_text(json.dumps(filtered, ensure_ascii=False, indent=2)+'\n')
    if slots.get('lessonIndex'):
        from subject_slots import confirm_subject_page
        confirm_subject_page(output)  # the index still equals the registry as finally published
    from education_publication_admission import verify as verify_admission
    report['executable_admission'] = verify_admission(output)
    report['education_policy'] = {'recreational_output': 'excluded', 'source_files_removed': 0,
                                  'play_payloads_modified': 0, 'final_catalogue_filter': True}
    for item in report['publications'].values():
        item['output_files'] = sum(p.is_file() for p in Path(item['root']).rglob('*'))
    write(output,'education-build-report.json',json.dumps(report,indent=2)+'\n')
    return report

if __name__=='__main__':
    if '--self-test' in sys.argv: raise SystemExit(0 if self_test() else 1)
    ap=argparse.ArgumentParser();ap.add_argument('--lessons',type=Path,required=True);ap.add_argument('--apps',type=Path);ap.add_argument('--output',type=Path,default=HERE/'output');ap.add_argument('--allow-sparse',action='store_true');a=ap.parse_args()
    r=build(a.output.resolve(),a.lessons.resolve(),a.apps.resolve() if a.apps else None,a.allow_sparse)
    print(json.dumps({'status':r['status'],'publications':{k:{a:b for a,b in v.items() if not isinstance(b,list)} for k,v in r['publications'].items()},'missing_source_files':len(r['missing_source_files'])},indent=2))
