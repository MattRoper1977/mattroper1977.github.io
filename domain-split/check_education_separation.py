from play.route_renames import project as project_game_routes
#!/usr/bin/env python3
"""Independently inspect emitted Education files after all transformations."""
import argparse
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.parse import unquote, urljoin, urlparse

HERE = Path(__file__).resolve().parent
LEARN = 'https://madebymatt.uk'
PLAY = 'https://www.madebymatt-play.uk'
# Explicit expectations are independent of the generator's exception list.
RETAINED = [
    '/Lessons/5 Intervention 10/Lesson_VIR_Intervention.html',
    '/Lessons/5 Intervention 10/Lesson_VIR_Pupil_App.html',
    '/Lessons/LundyLoop/5_staff_training/R_Gate_Calibration_Game.html',
    '/Matt-s-Apps-/orbit-vector-diagnostic.html',
    '/Matt-s-Apps-/enzyme-reactor-overdrive.html',
    '/Matt-s-Apps-/wave-interference-iridescence-engine-v2-3.html',
    '/Matt-s-Apps-/ohms-law-fault-finder-v2-3.html',
    '/Matt-s-Apps-/mbm-master-hub.html',
]
# Established historical migration contract, checked 6 September 2026.
ALIASES = {'/experiences/medevac-frontier/': '/medevac/',
           '/resources/medevac-frontier/': '/medevac/', '/next/games.html': '/',
           '/games/': '/', '/Games/': '/',
           '/Lessons/Games/Off_Brand.html': '/offbrand/',
           '/Lessons/Games/Trail_Runner.html': '/trailrunner/',
           '/Lessons/Games/Voxel_Frontier.html': '/voxel/',
           '/Lessons/Games/Orbital_source.html': '/Lessons/Games/Orbital.html',
           '/Lessons/5_6 Local Choice/Trekkers_Trail_Runner (2).html': '/Lessons/Games/Trekkers_Trail_Runner_Tees_Coast.html'}


def key(value):
    return unquote(urlparse(value).path).removesuffix('index.html').rstrip('/') or '/'


# <link> relations a browser never fetches: they annotate the document (HC3
# section 2.4 gives every moved page a canonical to its Play route). Every other
# non-anchor reference — stylesheet, preload, icon, script, img, iframe — is a
# request the page makes by itself, which a school filter on Play would break.
DOCUMENT_LINK_RELS = {'canonical', 'alternate'}


def automatic_request(tag, attrs):
    """True when the browser fetches this reference without a user action."""
    if tag == 'a': return False
    if tag == 'link':
        rels = set((attrs.get('rel') or '').lower().split())
        return not rels or not rels <= DOCUMENT_LINK_RELS
    return True


class Refs(HTMLParser):
    def __init__(self):
        super().__init__(); self.refs=[]; self.engines=[]; self.tags=[]; self.play_destination=None; self.automatic=set()
    def handle_starttag(self, tag, attrs):
        attrs=dict(attrs); self.tags.append(tag)
        if tag=='a' and attrs.get('id')=='play-game': self.play_destination=attrs.get('href')
        for attr in ['href','src','poster','data-src']:
            if attrs.get(attr):
                self.refs.append((tag,attr,attrs[attr]))
                if automatic_request(tag, attrs): self.automatic.add((tag,attr,attrs[attr]))
        if tag in {'canvas','iframe','embed','object','video','audio'}: self.engines.append(tag)


TEACHING_PACK_ADDITIONS = HERE/'teaching-packs-download-usage-additions.json'
# Pins the reviewed teaching-pack download rows above (424 rows over seven
# Teaching_Packs prefixes), accepted 7 September 2026 (HC6 §11). Re-pin only
# with a reviewed diff of that file. GC1 adds 128 rows on 12 September 2026;
# all 296 existing rows and all seven subject groups are retained unchanged.
# io-3 window W1 (ruling rd, rd-6 (b') and the decision under rd; jp-3 pin move ruled there; 12 October 2026): the 36
# download rows of the three Humanities Autumn 2 Week 1 lessons join the Humanities prefix (825 -> 861 rows, in the built
# order); all 825 reviewed rows are kept unchanged and in order, and no other prefix moves. 4b18739b -> de015e74.
# Humanities Spring 1 window W1 (rulings sb, sb-2, and sc, sc-3; 15 October 2026): the 15 lesson rows of the reviewed
# Spring 1 Humanities BUILD, GROW and LAUNCH Weeks 2-6 join the Humanities prefix (861 -> 876 rows, in the built order);
# all 861 reviewed rows are kept unchanged and in order, and no other prefix moves. de015e74 -> d56d0844.
# RE Spring 1 window W1 (ruling sr, sr-3 step 1; 17 October 2026): the 216 download rows of the three reviewed RE Spring 1
# pack roots join the Humanities prefix (876 -> 1092 rows, in the built order); all 876 reviewed rows are kept unchanged
# and in order, and no other prefix moves. d56d0844 -> 88870c0d.
# R-RAISE Humanities/RE window W1 (owner ruling R-RAISE, 6 November 2026; Lessons #807): the 282 download rows the 42 rebuilt
# Autumn 2 Humanities and RE lessons add under the six Autumn 2 pack roots join the Humanities prefix (1092 -> 1374 rows, in the
# built order); all 1092 reviewed rows are kept unchanged and in order (their titles too), and no other prefix moves.
# 9c808891 (M1) -> b220966b.
# ENG1 window W1 (Lessons #811 and #814, 7 November 2026): the 8 Slides download rows the ENG1 editions add beside the RE
# Autumn 2 pack pages (one per RE LAUNCH week plus RE BUILD W01) join the Humanities prefix (1374 -> 1382 rows, in the built
# order); all 1374 reviewed rows are kept unchanged and in order (their titles too: Lessons #814 restores the reviewed titles the
# ENG1 relabelling had moved), and no other prefix moves. b220966b -> 4defbcee.
# R-RAISE for Autumn 1, window W1 (ruling thread, 17 November 2026, on the owner's standing word of 16 November 2026; Lessons
# claude/lesson-swap-batch25 at 5d63e1e2): the 35 lesson rows of the RE and Humanities Autumn 1 pack lessons of weeks 1 to 7 rebuilt on
# the Week 8 model page (7 under each of five pack roots, one lesson_open row per new page, no download row) join the Humanities
# prefix at their built places (1382 -> 1417 rows); all 1382 reviewed rows are kept unchanged and in order, and no other prefix
# moves. Rows measured by the Lessons served digest census run 44075584336, never transcribed. 4defbcee -> eb042442.
# R-RAISE for Autumn 1, window W2 (ruling thread, 21 November 2026, flight 60 option A; Lessons claude/lesson-swap-batch60 at
# d979efcd): the 7 lesson rows of the Humanities lower pathway Autumn 1 local history lessons of weeks 1 to 7 rebuilt on the Week 8
# model page (HUM_BUILD_A1_Wnn.html under HUM_Autumn_1_BUILD_GROW_Fallback/BUILD, one lesson_open row per new page, no download
# row) join the Humanities prefix at their built places (1417 -> 1424 rows); all 1417 reviewed rows are kept unchanged and in
# order, and no other prefix moves. Rows measured by the Lessons served digest census run 44894561942, never transcribed. eb042442 -> f0d772b2.
TEACHING_PACK_ADDITIONS_SHA256 = 'f0d772b2a10df2b0b6191a08a4ae45a5854765533ef34fc18a71d46f38450ee3'
# RE Spring 1 window W1 (ruling ss, ss-2: option A, the io-3 shape of #471; 17 October 2026): the transition form of the
# reviewed list. While the RE Spring 1 landing is in flight the Site still builds its pinned Lessons (876 Humanities rows) and
# the Lessons publication builds the landing (1092), so a prefix with a declared pending set passes with EITHER its reviewed
# rows OR those rows minus exactly the pending set, and in no other state (while the pack index is installed). The pending
# set is the 216 download rows of the three reviewed RE Spring 1 pack roots (72 under each), pinned by digest below; a later
# collapse window removes it. R-RAISE Humanities/RE window W1 (owner ruling R-RAISE, 6 November 2026): the Site's pinned
# Lessons 9b2d03bb now carries the RE Spring 1 rows and lacks the 9 retired Humanities collections (it builds the reviewed rows
# minus the um retiring set, 1083 rows), so the RE Spring 1 pending rows collapse out. The pending set becomes the 282 rows the
# #807 landing adds plus those 9 retiring rows (291): the pin builds the reviewed rows minus the pending set, the landing builds
# them minus the retiring set, and no other state passes.
TEACHING_PACK_PENDING = HERE/'teaching-packs-download-usage-pending.json'
# R-RAISE for Autumn 1, window W1 (17 November 2026): the carrier Lessons pin and Lessons main both carry the Autumn 2 rebuild
# rows now, so those 290 collapse out of the pending set. It becomes the 35 Autumn 1 lesson rows the landing adds plus the 9 um
# retiring rows (44): the pin and main build the reviewed rows minus the pending set (1373), the landing builds them minus the
# retiring set (1408), and no other state passes.
# R-RAISE for Autumn 1, window W2 (21 November 2026): the carrier Lessons pin and Lessons main both carry the 35 window W1 rows
# now, so those collapse out of the pending set. It becomes the 7 lower pathway lesson rows the landing adds plus the 9 um
# retiring rows (16): the pin and main build the reviewed rows minus the pending set (1408), the landing builds them minus the
# retiring set (1415), and no other state passes.
TEACHING_PACK_PENDING_SHA256 = '4bfe468c1b665442ce55755178dc8f82ae6a2b3dee5d2e04c847732f69b3f497'  # R-RAISE for Autumn 1 window W2: the 7 lower pathway lesson rows and the 9 um retiring rows (16); the Site pin and Lessons main build 1408


# um window W1 (rulings um, um add.1 (ii) and answer B, um-4 (a); 24 October 2026): the io-3 transition form again, as a
# second declared set beside the RE one. The Lessons um landing removes the 42 format collections a unit ZIP fully contains
# and keeps the 336 earlier-version Science pack members in the repository but out of the publication, so their 378
# download rows retire: 42 ZIP rows over eight Teaching_Packs prefixes and 336 Science document rows. While um is in flight
# a prefix passes with its reviewed rows OR those rows minus exactly its retiring rows (and, for Humanities, OR minus the RE
# pending set), in no other state; a follow-up after the Lessons merge removes the rows from the reviewed lists and this set.
TEACHING_PACK_RETIRING = HERE/'teaching-packs-download-usage-retiring.json'
# Pinned by digest: the 378-row retiring set above, as measured from the um candidate build on 24 October 2026.
TEACHING_PACK_RETIRING_SHA256 = 'dcba31f7bed38b959e16a4ed48948a54d332c526f01a0a5120a31c4c1e882c0b'  # M1: the same rows with the folder paths renamed (every difference is the rename map)


def retiring_set_problems(retiring, approved):
    """Self-test helper (ruling um): the retiring set holds 378 distinct rows, 42 ZIP rows and 336 Science document rows,
    each present exactly once among its prefix's reviewed rows. Returns the problems found (empty = sound)."""
    problems = []
    rows = [r for rs in retiring.values() for r in rs]
    if len(rows) != 378: problems.append('retiring set holds %d rows, not 378' % len(rows))
    if sum(r['route'].endswith('.zip') for r in rows) != 42: problems.append('retiring set does not hold the 42 ZIP rows')
    for prefix, rs in retiring.items():
        if prefix not in approved: problems.append('retiring prefix is not reviewed: ' + prefix); continue
        keys = [json.dumps(r, sort_keys=True) for r in rs]
        if len(set(keys)) != len(keys): problems.append('retiring rows are not distinct: ' + prefix)
        reviewed = [json.dumps(r, sort_keys=True) for r in approved[prefix]]
        for k in keys:
            if reviewed.count(k) != 1: problems.append('a retiring row is present %d times among the reviewed rows' % reviewed.count(k))
        if not prefix.startswith('/Lessons/Science') and any(not r['route'].endswith('.zip') for r in rs):
            problems.append('a retiring row outside Science is not a ZIP: ' + prefix)
    return problems


# The exact 7 pending rows under the one Autumn 1 pack root they sit in (json.dumps(rows, sort_keys=True), in reviewed order), so
# no other row under that folder can stand in for one of them. Pinned 21 November 2026 on the Lessons claude/lesson-swap-batch60
# build d979efcd (ruling thread, R-RAISE for Autumn 1 window W2); it replaces the 35 Autumn 1 rows pinned 17 November 2026 (a51e7145),
# which every build now carries. Root named; weeks 1 to 7 of Autumn 1 only.
RAISE_PENDING_ROWS_SHA256 = '4792c7b65f3ad5ed6ecdd8811bf681e636960837c305483e7e6de006915198f1'
RAISE_PENDING_ROOTS = ('HUM_Autumn_1_BUILD_GROW_Fallback',)
RE_S1_PENDING_ROOTS = ('RE_Spring_1_BUILD_Reviewed', 'RE_Spring_1_GROW_Reviewed', 'RE_Spring_1_LAUNCH_Reviewed')

def pending_set_problems(pending, approved, retiring=None):
    """Self-test helper (ruling ss, ss-2; the io-3 helper of #471; owner ruling R-RAISE Humanities/RE window W1): the declared
    pending set must be one prefix of exactly 16 distinct rows: 7 under the Autumn 1 rebuild pack root's Autumn_1 week
    folders, plus exactly that prefix's 9 um retiring rows, each of them present exactly once among the reviewed rows, so that
    none is present in the reviewed rows minus the pending set. Returns the problems found (empty = sound)."""
    problems = []
    retiring = json.loads(TEACHING_PACK_RETIRING.read_text()) if retiring is None else retiring
    if len(pending) != 1: problems.append('pending set is not one prefix')
    for prefix, rows in pending.items():
        keys = [json.dumps(r, sort_keys=True) for r in rows]
        if len(rows) != 16: problems.append('pending set holds %d rows, not 16' % len(rows))
        if len(set(keys)) != len(keys): problems.append('pending rows are not distinct')
        raise_rows = [r for r in rows if any('/' + root + '/' in r['route'] for root in RAISE_PENDING_ROOTS)
                      and re.search(r'/Autumn_1/W0[1-7]/', r['route'])]
        if len(raise_rows) != 7: problems.append('%d R-RAISE pending rows, not 7 under Autumn_1' % len(raise_rows))
        if sha256(json.dumps(raise_rows, sort_keys=True).encode()).hexdigest() != RAISE_PENDING_ROWS_SHA256:
            problems.append('R-RAISE pending rows are not the reviewed 7')
        rest = [r for r in rows if r not in raise_rows]
        if rest != retiring.get(prefix, []) or len(rest) != 9: problems.append('pending rows outside R-RAISE are not exactly the 9 retiring rows')
        reviewed = [json.dumps(r, sort_keys=True) for r in approved.get(prefix, [])]
        for k in set(keys):
            if reviewed.count(k) != 1: problems.append('a pending row is present %d times among the reviewed rows' % reviewed.count(k))
        minus = [x for x in reviewed if x not in set(keys)]
        if len(minus) != len(reviewed) - len(set(keys)): problems.append('reviewed rows minus the pending set is not exactly the rest')
    return problems


GC1_PREFIX = '/Lessons/ICT/Teaching_Packs/GROW_Computing/'
GC1_HUB = 'ICT/Teaching_Packs/GROW_Computing/Start_Here_Weeks_01_02.html'
ICT_A2_PUBLIC_PREFIX = '/Lessons/ICT/Teaching_Packs/GROW_Computing_Autumn2/'


def installed_gc1_rows(approved, installed):
    """Keep the reviewed 36 ICT rows; require the 128 GC1 rows only with its hub.

    The shared subject index predates this second unit. Checking that index alone
    incorrectly requires Computing downloads on older, still-pinned source trees.
    An unexpected Computing row still fails registry_partition when absent.
    """
    return approved if installed else [r for r in approved if not r['route'].startswith(GC1_PREFIX)]


def registry_partition(rows, approved_by_prefix, installed_by_prefix, pending_by_prefix=None, retiring_by_prefix=None):
    """Pure rule, so the self-test can plant rows against it.

    Every reviewed Teaching_Packs prefix contributes exactly its approved rows
    when its pack index is installed and nothing when it is not; every other
    row is a frozen installed record. A prefix with a declared pending set (RE Spring 1 W1, ruling ss)
    may instead contribute its approved rows minus exactly that set, in order. A prefix with retiring rows (um) may
    likewise contribute its approved rows minus exactly those; the two sets are never subtracted together.
    Returns the error names."""
    errors = []
    retained = list(rows)
    pending_by_prefix = pending_by_prefix or {}
    retiring_by_prefix = retiring_by_prefix or {}
    for prefix, approved in approved_by_prefix.items():
        in_pack = lambda r, p=prefix: r['route'].startswith(p) and not r['route'].startswith(ICT_A2_PUBLIC_PREFIX)
        extensions = [r for r in rows if in_pack(r)]
        retained = [r for r in retained if not in_pack(r)]
        allowed = [approved if installed_by_prefix.get(prefix) else []]
        pending = pending_by_prefix.get(prefix)
        if pending and installed_by_prefix.get(prefix):
            allowed.append([r for r in approved if r not in pending])
        retiring = retiring_by_prefix.get(prefix)
        if retiring and installed_by_prefix.get(prefix):
            allowed.append([r for r in approved if r not in retiring])
        if extensions not in allowed:
            errors.append('Download additions differ from the reviewed installed pack: '+prefix)
    return errors, retained


# The retained-registry digest this fence accepts: frozen from the built bytes and pinned here. io-3 window W1
# (ruling rd) held a transition pair while that landing was in flight; the io-3 collapse window (ruling rf-4) collapses
# it to its second half, the state every Site pin and every publication now builds (no refresh moves it). The
# re-freeze record, with its proof, is the comment block in registry_errors().
REGISTRY_BASELINES = (
    'da9965cec2648588615be3972125d43f00f9c0cb883a7c6607e1469fb2ce544e',   # M1 (vr, vt, vt add.1, vu): the 2001 rows of cf03cb20 with the Lessons folder paths renamed and every resource identity kept (usage-route-aliases.json); built by the Site fallback Lessons pin and Lessons main once both carry the rename
    '57d486394ba41bb3edad4ef7457a2e86a90d0d18d6c91324616acb3868e5ac29',   # ENG1 (2026-11-07, Lessons #811 and #814): the ENG1 editions and the new Autumn 2 subject pages, 3247 rows: d33d431c's 3201 rows with 32 Art W07 download titles following the ENG1 relabelling (no route, id or event moved), plus 46 rows for the new Careers, DT, PSHE, RSE, RSHE, Vocational and Art pages and packs. d33d431c (Lessons main a7664bed) retires because once #811 landed nothing builds it.
    'e5ad9a992c255ca8b224b6fb4617e81a6c1d6f0e942752449a682d164d50be0c',   # A2-LIST in flight (2026-11-07, Lessons #821): 3263 rows, the 3247 of 57d48639 kept in order and unchanged plus 16 lesson_open rows, one for each lesson the Autumn 2 list adds (source_ids a2list-*); measured from built bytes of this Site with the #821 branch. After #821 merges Lessons main builds e5ad9a99 and 57d48639 is retired by a follow-up.
    '2a3fd81a0994b00c7be47beefefc5ffdb764e729262f32ac2d25170c2aadece7',   # A1-AAA in flight (2026-11-08, Lessons #822): 3340 rows, the 3263 of e5ad9a99 kept in order and unchanged plus 77 lesson_open rows, one for each Science (35) and Art (42) Autumn 1 lesson the list adds (source_ids a1aaa-*); measured from built bytes of this Site with the #822 branch. After #822 merges Lessons main builds 2a3fd81a and e5ad9a99 is retired by a follow-up.
    '83c05fa90c49908eff0914fce206485f2444a5bef2d275c586d466375f467641',   # A1-LIST in flight (2026-11-08, Lessons #823): 3325 rows, the 3340 of 2a3fd81a kept in order and unchanged minus the 15 lesson_open rows of the SUMMIT Autumn 1 W3-W7 pages (source_ids a1aaa-sci-launch-*), which leave the lesson list until they are rebuilt on the Week 8 model; measured from built bytes of this Site with the #823 branch. After #823 merges Lessons main builds 83c05fa9 and 2a3fd81a is retired by a follow-up.
    'bfd867722e4fd8097f8c13871ac4c5f4c0b10ac6519ddcdac623ff0636b5efab',   # A1-PACKS in flight (2026-11-08, Lessons #828): 4069 rows, the 3325 of 83c05fa9 kept in order and unchanged plus 744 download rows, twelve companion files for each of the 62 Art and Science Autumn 1 pages that already link them; measured from built bytes of this Site with the #828 branch. After #828 merges Lessons main builds bfd86772 and 83c05fa9 is retired by a follow-up.
    '6d12b63f64507c11fae6294dc3675ef3b8e4a30729825323052cb71ad6577114',   # AAA-LANDING in flight (2026-11-08, Lessons #825, #829 and #830): 4113 rows, measured from built bytes of this Site (d7704757) with the #830 branch (Lessons main 7c4f9474 plus the two labelled RE scheme-of-work pages, which move no retained row): the rows of the 81858b3c build kept in order and unchanged plus 64 (36 lesson_open rows for the AAA small-subject pages: 10 Vocational, 8 Art, 7 Community Projects, 2 each Careers, DT, PSHE, RSE, RSHE, 1 ICT; 28 download rows for the rebuilt Art W02 lessons' files under their lesson-numbered titles) minus 29 (those 28 Art W02 files under their earlier titles and one ICT download the rebuilt ICT W02 page no longer links). The 81858b3c build (4078 rows) itself holds nine rows over bfd86772 that the #828 landing's final merge with main brought; the Site's pinned Lessons 9b2d03bb still builds da9965ce. After #830 merges Lessons main builds 6d12b63f and bfd86772 is retired by a follow-up.
    '20e3b7a5f79a64b5e11504d88b67c3d3b6d3190b175ad03f9edc22d696d3930a',   # TT-A2 in flight (2026-11-08, Lessons #824, #833 and #834): 4134 rows, the 4113 of 6d12b63f kept in order and unchanged plus 21 lesson_open rows, one for each Tutor Time Autumn 2 page #833 adds (source_ids tt-a2-*); the pathway relabel (#824, 515 published pages re-labelled) and the plain catalogue labels (#834) move no retained row. Measured from built bytes of this Site with the #834 branch tree (Lessons main after those three merges). The Site's pinned Lessons 9b2d03bb still builds the earlier digests; after the next pin move the earlier in-flight digests are retired by a follow-up.
    '0aa06c277516403d934ed3421e8de4a11ca04c66d07ddac7d176ca3edf1d1a6e',   # PLAY-RENAMES (2026-11-09, Site #607 with Lessons #810): 4134 rows, the rows of 20e3b7a5 with the six renamed Play games carrying their new titles, routes, resource ids and search-index source ids (re-sorted by resource id); every other row unchanged
    'dbc56eb13b927201190a293a68ff3035d56aa819d0221b6b62c1f5b13569eebe',   # SWAP-PILOT (2026-11-16, Lessons #861): 4134 rows, the rows of 0aa06c27 in the same order, with two download titles on one Science Autumn 2 Week 3 lesson following the link labels of its redesigned page ('Print sheets' becomes 'Pupil resources', 'Word pack' becomes 'Editable pack'); no route, resource id, event type, alias or source id moved and no row was added or removed; measured from built bytes of this Site (f9d464bc) by the Lessons served digest census, which listed all 4134 retained rows on both sides: run 43803261307 (Lessons 2134937d, before the pilot, 0aa06c27) and run 43803288246 (Lessons main 0f8de48e, with the pilot, this digest)
    '7031b1f9acbe8b449d6d1eb48e25adebe5e767fadc212c08df527d0cfb291a2c',   # A1-LIST-RETURN in flight (2026-11-17, lesson swap batch 21, Lessons claude/lesson-swap-batch21): 4149 rows, the 4134 of 0aa06c27 plus the 15 lesson rows of the top pathway Autumn 1 Science weeks 3 to 7, which return to the lesson list now that their pages are rebuilt; it mirrors the A1-LIST note of 2026-11-08 above (3340 minus the same 15 lesson rows). Added beside 0aa06c27, which stays; measured from built bytes of this Site (9862c2ef) by the Lessons served digest census: carrier pin and Lessons main 04ebd076 both give 0aa06c27 held, the batch branch gives this digest
    '2593e0a53fedd55ccadfc50549a00e16d62d269988b34f55f3fcf7252feb6e2c',   # A1-LIST Science weeks 1-2 in flight (2026-11-17, lesson swap batch 27, Lessons claude/lesson-swap-batch27): 4163 rows, the 4149 of 7031b1f9 plus the 14 lesson rows of the new Science Autumn 1 week 1 and 2 pages, one per page, which never had a website page before. Added beside 7031b1f9, which stays; measured from built bytes of this Site (9eaadbff) by the Lessons served digest census: carrier pin and Lessons main 46832dd5 both give 7031b1f9 held, the batch branch gives this digest
    'a96ead828f24e3924724348e2861c28f18aaf2e1ad1c826b5618a4fbd4d73142',   # A1-LIST Vocational in flight (2026-11-17, lesson swap batch 28, Lessons claude/lesson-swap-batch28): 4176 rows, the 4163 of 2593e0a5 plus the 13 lesson rows of the new Vocational Autumn 1 pages, one per page, which never had a website page before. Added beside 2593e0a5, which stays; measured from built bytes of this Site (b6134358) by the Lessons served digest census: Lessons main afdd11ff gives 2593e0a5 held, the carrier pin gives 7031b1f9 held, the batch branch gives this digest
    '92bdeb947544c7fd7714276ddb9a80ad389b546d34ab177d071e090a762db150',   # A1-LIST Careers in flight (2026-11-17, lesson swap batch 29, Lessons claude/lesson-swap-batch29): 4196 rows, the 4176 of a96ead82 plus the 20 lesson rows of the new Careers Autumn 1 pages, one per page, which never had a website page before. Added beside a96ead82, which stays; measured from built bytes of this Site (33a23e19) by the Lessons served digest census: Lessons main b9ca4dd7 gives a96ead82 held, the carrier pin gives 7031b1f9 held, the batch branch gives this digest
    'b336cca5ed05ba3a7b93d912467f19d3d787242c33806de024fb059a95803fb0',   # A1-LIST DT in flight (2026-11-17, lesson swap batch 46, Lessons claude/lesson-swap-batch46): 4208 rows, the 4196 of 92bdeb94 plus the 12 lesson rows of the new DT Autumn 1 pages, one per page, which never had a website page before. Added beside 92bdeb94, which stays; measured from built bytes of this Site (6c6e60ce) by the Lessons served digest census: Lessons main 6e5d9475 and the carrier pin baca32ab both give 92bdeb94 held, the batch branch gives this digest
    'fdfcf4a86651f4cfbcf8650bd6d8b77455cd763041df59306884c9497e24d7e7',   # A1-LIST Community Projects in flight (2026-11-18, lesson swap batch 47, Lessons claude/lesson-swap-batch47): 4232 rows, the 4208 of b336cca5 plus the 24 lesson rows of the new Community Projects Autumn 1 pages, one per page, which never had a website page before. Added beside b336cca5, which stays; measured from built bytes of this Site (d485ae9e) by the Lessons served digest census: Lessons main 1c245b48 gives b336cca5 held and the carrier pin baca32ab gives 92bdeb94 held (both stay in the tuple), the batch branch gives this digest
    'f620709a1020d8a34ccd9fb6c5d9ebcdab4b6622e3fb18b7e4f14f8671b279d4',   # A1-LIST Vocational strands in flight (2026-11-18, lesson swap batch 48, Lessons claude/lesson-swap-batch48): 4252 rows, the 4232 of fdfcf4a8 plus the 20 lesson rows of the new Vocational Autumn 1 pages, one per page, which never had a website page before. Added beside fdfcf4a8, which stays; measured from built bytes of this Site (d389ec4d) by the Lessons served digest census: Lessons main 3d411d9c gives fdfcf4a8 held and the carrier pin baca32ab gives 92bdeb94 held (both stay in the tuple), the batch branch gives this digest
    '49231cc5b87cbb326ad24df2ec91bf71463804228b16b65a6392f1069f2ebf15',   # A1-LIST Food pilot in flight (2026-11-18, lesson swap batch 49, Lessons claude/lesson-swap-batch49): 4255 rows, the 4252 of f620709a plus the 3 lesson rows of the new Food Autumn 1 pages, one per page, which never had a website page before. Added beside f620709a, which stays; measured from built bytes of this Site (0afb0dfe) by the Lessons served digest census: Lessons main bba7ad7d, which is also the carrier pin, gives f620709a held, the batch branch gives this digest
    '23f00463f02d33146a225de7a25ec7ae2b3152c9a8f16a8ff3eefcc3e2a46d0e',   # A1-LIST rest of Food in flight (2026-11-18, lesson swap batch 53, Lessons claude/lesson-swap-batch53): 4270 rows, the 4255 of 49231cc5 plus the 15 lesson rows of the remaining new Food Autumn 1 pages, one per page, which never had a website page before. Added beside 49231cc5, which stays; measured from built bytes of this Site (dec6c8d3) by the Lessons served digest census: Lessons main 05cc3592, which is also the carrier pin, gives 49231cc5 held, the batch branch gives this digest
    '34fa2530af107c1c956e0c68ce64fe671d49aab6bf51f23d305c3fee68325959',   # A1-LIST Life Skills in flight (2026-11-18, lesson swap batch 50, Lessons claude/lesson-swap-batch50): 4288 rows, the 4270 of 23f00463 plus the 18 lesson rows of the new Life Skills Autumn 1 pages, one per page, which never had a website page before. Added beside 23f00463, which stays; measured from built bytes of this Site (537f53dc) by the Lessons served digest census: Lessons main 90969df4 gives 23f00463 held and the carrier pin 05cc3592 gives 49231cc5 held (both stay in the tuple), the batch branch gives this digest
    '48a3db1e0bd19c2d8b3a915d698a19552ce74b849225fcb5ce16275c77301aba',   # A1-LIST Vocational personal skills in flight (2026-11-19, lesson swap batch 54, Lessons claude/lesson-swap-batch54): 4300 rows, the 4288 of 34fa2530 plus the 12 lesson rows of the new Vocational Autumn 1 pages, one per page, which never had a website page before. Added beside 34fa2530, which stays; measured from built bytes of this Site (57b73c27) by the Lessons served digest census: Lessons main a107eb5d gives 34fa2530 held and the carrier pin 09fcdbe0 gives 34fa2530 held (it stays in the tuple), the batch branch gives this digest
    'f07beb987301dbcd18e85589509e71ba7e7c1c66be360591334ebf2790b48d79',   # SIGNAL-HEIST (2026-11-20, Site claude/play-signal-heist): 4289 rows, the 4288 of 34fa2530 plus one game_launch row for the new Play game /signalheist/ (source play, id game-signalheist); measured by the Lessons served digest census run 44695082012 with this branch as builder on the carrier Lessons 09fcdbe0, which the Site-triggered publication builds.
    '8c5b40f5cd1a797a810c422af2f176c04798f82554826e5babe14f69eba25f0d',   # SIGNAL-HEIST (2026-11-20): 4301 rows, the 4300 of 48a3db1e plus the same one game_launch row; measured by run 44697931385 with this branch as builder on Lessons main 0d2853c8, so a Lessons build with a builder at or after this change stays held.
    'da9f87be27cf17aa1a3ad9b14a4092cc9b73edf530c0c9bc3757018341e74f23',   # LAYER-PRESS (2026-11-20, Site claude/play-layer-press): 4290 rows, the 4289 of f07beb98 plus one game_launch row for /layerpress/; measured on the carrier by served digest census run 44715175378
    '4ea5faba6958e6654b5716244594a92a7f4cee679b1595d9d45d2b7e845cae4a',   # LAYER-PRESS (2026-11-20): 4302 rows, the 4301 of 8c5b40f5 plus the same one game_launch row; measured on Lessons main a9498005 by run 44715221623 (0d2853c8, run 44715184945, builds the same digest)
    '6e79f19bc2a2d5376279b4f8cbdd9bc8f930fe50e89d52acb17cb7181d514b34',   # MAGNET-MATES (2026-11-20, Site claude/play-magnet-mates): 4291 rows, the 4290 of da9f87be plus one game_launch row for /magnetmates/; measured on the carrier by served digest census run 44726446614
    '841892c06a04820154cfb7fedba0c58455f22285a7adbea10b9f2915e96f10af',   # MAGNET-MATES (2026-11-20): 4303 rows, the 4302 of 4ea5faba plus the same one game_launch row; measured on Lessons main a9498005 by run 44726450066
    '5483b4ebf06c7c5c564b952236db76f1b5e56db409bb415d74f97c3ef385ebb6',   # HILL-HOUND (2026-11-20, Site claude/play-hill-hound): 4292 rows, the 4291 of 6e79f19b plus one game_launch row for /hillhound/; measured on the carrier by served digest census run 44755336602
    '0c84bbb078fc474a51ea4c5bf7c55f535fdc987b47e5c519c43af5ef07156ca5',   # HILL-HOUND (2026-11-20): 4304 rows, the 4303 of 841892c0 plus the same one game_launch row; measured on Lessons main a9498005 by run 44755342648
    '93bff9b633f0d20758166419b042a143c05498a3f5af4f4e2be6f8504d5f276c',   # A2-HOSP Vocational hospitality in flight (2026-11-20, lesson swap batch 56, Lessons claude/lesson-swap-batch56): 4312 rows, the 4304 of 0c84bbb0 plus the 8 lesson rows of the new Vocational Autumn 2 hospitality pages, one per page, which never had a website page before. Added beside 0c84bbb0, which stays; measured from built bytes of this Site (a6ee0af3) by the Lessons served digest census: Lessons main a9498005 gives 0c84bbb0 held and the carrier pin 09fcdbe0 gives 5483b4eb held (both stay in the tuple), the batch branch gives this digest
    '2be75a9528a44c45265c44efea265c03d631b01ff3acdec4b76124e23dcc503f',   # A2-LIST Life Skills money in flight (2026-11-20, lesson swap batch 57, Lessons claude/lesson-swap-batch57): 4316 rows, the 4312 of 93bff9b6 plus the 4 lesson rows of the new Life Skills Autumn 2 money pages, one per page, which never had a website page before. Added beside 93bff9b6, which stays; measured from built bytes of this Site (621cbf41) by the Lessons served digest census: Lessons main dbc74c06 gives 93bff9b6 held and the carrier pin 09fcdbe0 gives 5483b4eb held (both stay in the tuple), the batch branch gives this digest
    '5eeb5e9bdd475308186e2b6fc0a064dfc638ad8592c3b6565fc82ef4726d5d6b',   # A1-LIST Life Skills home in flight (2026-11-21, lesson swap batch 58, Lessons claude/lesson-swap-batch58): 4321 rows, the 4316 of 2be75a95 plus the 5 lesson rows of the new Life Skills Autumn 1 home pages, one per page, which never had a website page before. Added beside 2be75a95, which stays; measured from built bytes of this Site (e126e03a) by the Lessons served digest census: Lessons main c625117e gives 2be75a95 held and the carrier pin 09fcdbe0 gives 5483b4eb held (both stay in the tuple), the batch branch gives this digest
    'b08e57e0412739316a816069e86aa8f45899cacca4ae175aa088ce1c339957a5',   # SKY-SEEDER and LIFT-SHIFT (2026-11-22, Site claude/play-skyseeder-liftshift): 4294 rows, the 4292 of 5483b4eb plus one game_launch row each for /skyseeder/ and /liftshift/; measured on the carrier 09fcdbe0 by served digest census run 44976079402, builder 0307bfa8
    '04965a0b22f32c299f9c82a5986e8d42079fbcf87fc5e58fab2100798987d501',   # SKY-SEEDER and LIFT-SHIFT (2026-11-22): 4323 rows, the 4321 of 5eeb5e9b plus the same two game_launch rows; measured on Lessons main ed7cd6f6 by run 44976087490 (Site main 0ca70533 on the same Lessons main, run 44976096019, still builds 5eeb5e9b held)
    '83229a01c73e02168843fd7f1672a4478000abbaf19433296630630e5ddf2073',   # RUTLINE (2026-11-23, Site claude/play-rutline): 4295 rows, the 4294 of b08e57e0 plus one game_launch row for /rutline/; measured on the carrier 09fcdbe0 by served digest census run 45089453284, builder 3940306d
    'e856371d4e698737fb39c22fa0bd9b890554633aeb20a0fbdad47ed842da1d90',   # RUTLINE (2026-11-23): 4324 rows, the 4323 of 04965a0b plus the same game_launch row; measured on Lessons main 30653be7 by run 45089456190, builder 3940306d
    '6f4732e57663dfff10fce1552aaad13180f366404b23908f144ff26d47631ca3',   # MERIDIAN-BAY (2026-11-23, Site claude/play-meridian-bay, stacked on claude/play-rutline): 4295 rows, the same count as 83229a01 with the /neonmeridian/ game_launch row carrying the new display name; measured on the carrier 09fcdbe0 by served digest census run 45095870420, builder e9d9085
    'd784c2343c908c552345b77c4717c23a2d3cdaaa2ce3902445ea341525a12309',   # MERIDIAN-BAY (2026-11-23): 4324 rows, the same count as e856371d with the same renamed row; measured on Lessons main by run 45095872844, builder e9d9085
    '2d4eda132585365195aebe661854a093a1b85e0245941f3ac2d2297e7afb343d',   # SEARCH-REFRESH (2026-11-23, Site claude/search-index-refresh): 4295 rows, the same rows and resource_ids as 6f4732e5; metadata only (source_ids gain the refreshed index ids, 25 titles follow the index; no row added or removed; route, kind and event_types unchanged; lesson_swap/search_index_refresh_registry_delta_2026-11-23.md); measured on the carrier 09fcdbe0 by served digest census run 45148608714, builder f7b08f47
    'b3c36a9d83892fe93468044a8ca35ec10f9bf410103fe9ce670905cc49f57249',   # SEARCH-REFRESH (2026-11-23): 4324 rows, the same rows and resource_ids as d784c234 with the same metadata-only change; measured on Lessons main ba192b7a by run 45148621784, builder f7b08f47
    '8cb82fe1714a6f070116c3ef60c3032010b04e78e38149f08b35c27e12f340a7',   # SWEEP-B (2026-11-24, Site claude/sweep-b-awards-app-words): 4295 rows, the same count as 2d4eda13; the two course credits app pages take the public pathway words; measured on the carrier 09fcdbe0 by served digest census run 45338088227, builder fa7feb58; registry move ruled by v17, 24 Nov 06:3xZ, A1 pattern
    'c6a681fae6d29643b9dc0eae63ce88287852bc9a7ac974244bcce74e69063c83',   # SWEEP-B (2026-11-24): 4324 rows, the same count as b3c36a9d; the two course credits app pages take the public pathway words; measured on Lessons main 1c4f9d01 and on the flight 77 branch eead335a by served digest census runs 45343080214 and 45343061107, builder 55be34e6; registry move ruled by v17, 24 Nov 06:3xZ, A1 pattern, carried by the Site PR before the next Lessons pin move
    'c42a15fa59f28898379203e482823bf66d822a855480f97ba340edacdaee2550',   # GLASSWING-MANOR (2026-12-04, Site feat/publish-wrecking-crew-aaa-and-glasswing-manor): 4325 rows, the 4324 of c6a681fa plus one game_launch row for /glasswingmanor/; measured on both carrier e6fdd516 (run 47357399145) and Lessons main 22fd999e (run 47357405036), builder 85d9b91e
    '75e71585ac8e44453696741c5a7775230e8b59a0e2f8392825321177a7be68df',   # SPRING-1 W01+W02 (2026-12-13, Site claude/spring1-boards-w01-w02): 4441 rows, the 4325 of c42a15fa plus 116 download_request rows; extended by v17 (13 Dec 2026): +116 download_request rows from the Spring 1 W01+W02 board PDF anchors under /spring-1/ (cards.pdf, staff-sheet.pdf); measured, census run 49043348984; no other registry change. The Lessons-main and carrier builds measure the same digest (runs 49043971566, 49043978892).
    '73c2a8c2174f53235d34a84ff51dd5d27d3087907d56ec52630489e334049203',   # SPRING-1 W03-W06 (2026-12-13, Site claude/spring1-boards-w03-w06): 4673 rows, the 4441 of 75e71585 plus 232 download_request rows; extended by v17 ruling (13 Dec 2026, same shape as W01+W02): +232 download_request rows from the Spring 1 W03-W06 board PDF anchors under /spring-1/ (cards.pdf, staff-sheet.pdf); measured, census runs 49050013213 (Lessons main) and 49050020235 (carrier), same digest; no other registry change.
    '3429c76cbd03cdb25c1f02e01c7967c5c7cf3c95b4e1e48d2bc7af52694870ba',   # CHALLENGE-V2 (2026-12-17, Site claude/challenge-award-v2-site): 4667 rows, the 4673 of 73c2a8c2 minus the 6 download_request rows of the v1 Challenge award staff sheets (/spring-1/CHALLENGE_ALL_S1_W01..W06/staff-sheet.pdf), which leave the site because staff sheets for this unit are not public; v17 rule A (17 Dec 2026). Measured by the Lessons served digest census run 50043348751 (builder = this branch, Lessons main 72b234c4); no other registry change. 73c2a8c2 stays: the Lessons pin still builds it until it moves.
    '7b99b456240301e38f2d57747e9a812ff19937ac9572e4d3fc9964cbe21ff52d',   # Community Projects (19 December 2026). 4667 retained rows. Only the five Autumn 2 titles for Weeks 3 to 7 change. Every identifier, destination and other field matches 3429c76c in order.
    '89400146874c15a4764a2d8e422fde8c75f869685731085b4abf536a0f04e591',   # 20 December 2026. Same 4,667 retained rows. Only two enquiry titles differ from 7b99b456. All routes, identifiers and events are unchanged.
    'f0ca8f0bcc3a173e5bc91bda02ecdf9c37c4f3482d6e3e900383857cd55c4bae',   # 20 December 2026. Same 4,667 retained rows. Only the 28 accessible Art link titles differ from 89400146. Routes, identifiers and events are identical.
    'bc2c66d0dca9dd18e695b7c3571536d118779841dc444728b38801533f9c0006',   # 22 December 2026 (ruling 21 Dec (c)). Same 4,667 retained rows. The search index is now written in public words at the source, so registry text taken from it follows; measured by the Lessons served digest census run 50928016371 (builder = Site claude/lesson-swap-r1262c-search-words, Lessons pin 3039bd34). f0ca8f0b stays until this lands.
    'dec9efa53592c25697b2a89efd09cde6a7915b562aa7d9a5271bacf5aee248f4',   # COVER-RETIRE (22 December 2026, ruling option C, Lessons #1165): 4,573 retained rows, the 4,667 of bc2c66d0 minus the 94 rows of the retired Humanities cover pack (25 lesson_open, 69 download_request). Measured by served digest census run 51068435498. bc2c66d0 stays until this lands.
    '05aaebc9826cecc540d93f1362bbbb3e0bb19686e3cd172ed761992097270c46',   # PLAIN-WORDS (26 December 2026, Site #1068): the same 4,573 retained rows. Only titles that carried a listed name differ, because the search index is written in public words. Measured by served digest census run 51991947821. dec9efa5 stays until this lands.
    'c726c4b215404f177e82dc08ec476a763d0b2d8992f65af0fff84e6dbe2535e6',   # SPRING-1 COUNTED (26 December 2026, Site claude/usage-spring1): 4,747 retained rows, the 4,573 of 05aaebc9 kept in order and unchanged plus 174 lesson_open rows, one for each Spring 1 board, marked as counted by their link. 05aaebc9 stays until this lands.
    '7c0c7c8374b7f0c5de17ac7338670146b5718c662f3024a383cb15af337e1aff',   # GROW + LAUNCH LIFE SKILLS PATHS (27 December 2026, Site claude/rename-grow-launch-life-skills): the same 4,747 retained rows in the same order. 48 lesson_open rows take their new address and list the old one as an alias; every resource identity is kept (usage-route-aliases.json). Derived from the live registry, whose retained rows give c726c4b2 exactly. c726c4b2 stays until this lands.
    '110e618f134c16e44cdfe705e87eef9db598139f084e7c7b34d530bf464b8149',   # OLDER LIFE SKILLS PATHS (27 December 2026, Site claude/rename-older-life-skills): the same 4,747 retained rows in the same order. 3 lesson_open rows take their new address and list the old one as an alias; every resource identity is kept (domain-split/usage-route-aliases.json). Worked out from the live registries of both sites with the change before it applied. 7c0c7c83 stays until this lands.
    '385fea15057d4f84c49a0b347086dc2381f859d310bda3e2827afad0280bc189',   # BUILD LIFE SKILLS PATHS (27 December 2026, Site claude/rename-build-life-skills): the same 4,747 retained rows in the same order. 31 lesson_open rows take their new address and list the old one as an alias; every resource identity is kept (domain-split/usage-route-aliases.json). Worked out from the live registries of both sites with the changes before it applied. 110e618f stays until this lands.
)


def retained_admitted(retained, accepted):
    """Pure: the retained registry's digest is one of the accepted ones (one value, or a transition
    pair of exactly two). The digest covers every row and every field in order, so a removed, changed
    or reordered row gives a digest that is not accepted."""
    return sha256((json.dumps(retained, ensure_ascii=False, indent=2) + '\n').encode()).hexdigest() in accepted


def registry_errors(output):
    # Frozen installed records remain byte-equivalent, accepted 6 September.
    # Matt's new teaching downloads add only reviewed download metadata. No
    # historical events, counters, configuration or backend data are replayed.
    # HC6 §11: the reviewed additions now cover every Teaching_Packs prefix —
    # Science keeps its own file; the other subjects share one file keyed by
    # prefix. Both files are pinned by digest.
    # Re-frozen 7 September (HC6 §12): the catalogue mirror moved 663 → 751 rows,
    # which gives 51 existing records their search-index source_ids. Same rows,
    # same routes; proved identical between the pinned and the final builds.
    # Re-frozen 8 September (RX3 P3.4): the catalogue transaction (Lessons #399,
    # fdbf0ee6) catalogues the 26 beside classic lessons and the six FoodWise
    # chassis pages, so 32 lesson records join the registry and the two re-cut
    # Science lessons carry their catalogue titles: 894 -> 926 retained rows,
    # 0 removed. Proved on the fdbf0ee6 build; the a91780fc build no longer
    # matches, which is why this moves with the Lessons pin lines.
    # Re-frozen 8 September (UX2 B4): the catalogue mirror moved 737 → 848 rows and the
    # search index 821 → 932 entries; the retained registry keeps its 926 rows and routes
    # (0 added, 0 removed) while 32 classic-lesson records gain their new search-index
    # source_ids beside the old ones. Proved by diffing registry_partition() output between
    # the B3 and B4 builds (reports/B4_registry_refreeze.json in the lane report).
    # Re-frozen 16 September (CX2 §5 EDU-D3): the Lessons pin moves from 2c33266b to
    # the main that carries the EDU-Q1 companions (#551). Proved by diffing
    # registry_partition() output between a full build at 2c33266b (reproduces
    # d2439c61 exactly, 926 rows) and one at the new pin: 51 Science lesson
    # records join (the Spring/Summer batch and the CX2 pilots), 0 removed, and one
    # existing record changes in one field — the Sugar lesson's title after its
    # public-surface hygiene sweep (Lessons #547). Same digest the Lessons carrier
    # records for that state.
    # Re-frozen 19 September (ORDER SX3-PASSES, PASS 2): the Lessons pin moves to the
    # main that carries the SX3 science release -- 36 landed decks across BUILD, GROW
    # and LAUNCH, and the catalogue titles realigned to each deck's own <h1> under
    # ORDER SX3-S2 Option 1. Proved by diffing registry_partition() output between the
    # pre-release tree (Lessons 55bff167, which reproduces ec7dc075 exactly, 977 rows)
    # and the release build: 977 -> 977 retained rows, 0 joined, 0 removed, and 17
    # existing records change in exactly ONE field -- the title. No route, resource_id,
    # kind, event type, alias or source id moves. The 17 are the same 17 the catalogue
    # realigned, so this fence moved because the reviewed titles moved and for no other
    # reason. This is why it moves with the Lessons pin lines.
    # Re-frozen 21 September (SCI-COMPLETE PASS A): the Lessons pin moves and the retained
    # registry moves with it. Proved by diffing registry_partition() output between a full
    # build at the old pins (reproduces d0dc6b3e exactly, 977 rows) and this build:
    # 977 -> 977 retained rows, 0 joined, 0 removed, 32 existing
    # record(s) change in the field(s) ['title']. Derived by the window runner from the
    # built bytes, never transcribed.
    # Re-frozen 22 September (STOP-R2 explicit document tags, the one Site window): the
    # Lessons pin moves 0d4817de -> 1e668ee4 with its Apps companion 4e98e48f -> ad806305
    # (STANDING RULE L31, one pin pair), publishing the three Summer 1 Humanities pathway
    # trees. Proved by diffing registry_partition() output between a full build at the OLD
    # pins -- which reproduces 5a3adcc3 exactly, 977 rows, so the comparison base is the
    # real one -- and one at the NEW pins: 977 -> 1105 retained rows, 128 joined, 0 removed,
    # and 0 existing records changed in ANY field. Every joined row is a Summer 1 Humanities
    # route (BUILD 42, GROW 43, LAUNCH 43; 18 lesson rows, 110 resource rows); all 128 are
    # admitted by digest in education-publication-admission.json and their built bytes equal
    # the admitted digest on all 128. No download-hub row, no Science row and no
    # Teaching_Packs row moves, and the old retained list is an order-preserving subsequence
    # of the new one. Derived by the window runner from the built bytes, never transcribed.
    # LAND-A2 Science, window W1 (25 September, ruling R4 Q1) held a TRANSITION PAIR while the landing
    # was in flight: a6e96f29 (Lessons main 55eb2bd1, 1105 retained rows) and 2969dfef (the landing,
    # 1294 rows: 189 joined, all under /Lessons/Science/{Build,Grow,Launch}/Autumn_2_2026-27/).
    # Window W2 (25 September, ruling R6) collapses it to one digest, 632100c6, in the same change as
    # the search and provenance refresh that moves it. Proved by diffing registry_partition() output
    # between a full build of Site main 214749c0 with Lessons c0b9b51f (the landing's merge; reproduces
    # 2969dfef exactly) and the same build with this window's refreshed data: 1294 -> 1294 rows, 0
    # joined, 0 removed, the order unchanged, and exactly 90 rows changed, every one only in
    # source_ids, each gaining its own search-index entry id ("lesson-<resource id>"): the 21 landed
    # lessons and 69 lessons the index had not yet carried (18 Humanities Summer 1, 51 Science). Both
    # previous digests, a planted row, a removed row and a change to any other field are red (self_test).
    # Science Week 8, window W1 (4 October 2026, ruling ex item 2, Site #453) held a TRANSITION PAIR while the
    # landing was in flight: 632100c6 (Lessons main 7bb51069, 1294 retained rows) and 513399bc (the landing,
    # 1336 rows: 42 joined, all under /Lessons/Science/{Build,Grow,Launch}/Autumn_1_2026-27/).
    # Window W2 (4 October, ruling ex) collapses it to one digest, d283cc5e, in the same change as the search
    # and provenance refresh that moves it. Proved by diffing registry_partition() output between a full
    # build of Site main a71ee9d2 with Lessons 96620472 (the landing's merge, Lessons #683; reproduces
    # 513399bc exactly) and the same build with this window's refreshed data and pins: 1336 -> 1336 rows, 0
    # joined, 0 removed, the order unchanged, and exactly 7 rows changed, every one only in source_ids,
    # each gaining its own search-index entry id ("lesson-<resource id>"): the 7 landed Week 8 lessons.
    # Both previous digests, the pre-refresh registry, a planted row, a removed row, a reordering and a
    # change to any other field are red (self_test).
    # os-4 patch set A25, window W1 (11 October 2026, rulings os-4, pz, qb, qs and qw, Sites #467, #468, #469) held a TRANSITION PAIR while the
    # landing was in flight: d283cc5e (Lessons main ed55c3be, 1336 retained rows) and 824f12b3 (the landing,
    # 1357 rows: 21 joined).
    # Window W2 (12 October, ruling qx (qx-5)) collapses it to one digest, 59a81265, in the same change as the search
    # and provenance refresh that moves it. Proved by diffing registry_partition() output between a full
    # build of Site main 27f47031 with Lessons 52c99679 (the landing's merge, Lessons #694; reproduces
    # 824f12b3 exactly) and the same build with this window's refreshed data and pins: 1357 -> 1357 rows, 0
    # joined, 0 removed, the order unchanged, and exactly 21 rows changed.
    # Every previous digest, the pre-refresh registry, a planted row, a removed row, a reordering and a
    # change to any other field are red (self_test).
    # io-3, window W1 (12 October 2026, ruling rd, rd-6 (b') as decided under rd): a TRANSITION PAIR while the landing is in
    # flight: 59a81265 (Lessons main b0b214e7, 1357 retained rows) and 16195414 (the io-3 head add3051f, 1417 rows: the 60
    # download rows of the five Art Autumn 2 Week 1 lessons join, BUILD 24, GROW 24, LAUNCH 12; all 1357 kept, in order;
    # no row anywhere in the combined registry removed or changed). Measured from built bytes of Site main 04ed9252 with
    # each Lessons commit.
    # The io-3 collapse window (ruling rf-4, after the Lessons merge 127ad775, the publisher pair (c') and W2 put every Site
    # pin on 127ad775) collapses the pair to its second half, 16195414, with no refresh: proved by a full build of the
    # collapse base with Lessons 127ad775 (reproduces 16195414 exactly, 1417 rows) and red on the first half (a build of
    # Lessons b0b214e7: the Humanities prefix lacks the 36 io-3 rows, and its digest 59a81265 is no longer accepted).
    # The pending transition form (teaching-packs-download-usage-pending.json, its digest pin and both reads) is removed
    # in the same change.
    # RE Spring 1, window W1 (17 October 2026, rulings sr (sr-3) and ss (ss-2, option A)): a TRANSITION PAIR while the landing
    # is in flight: 16195414 (the Site's pinned Lessons 9ed44bdf) and the landing's digest (the Lessons candidate 018e8494),
    # measured from built bytes of Site main a82d4d5b with each Lessons commit; with the pending transition form above it.
    # It collapses in a later window.
    # tq in flight (22 October 2026, ruling tq add.3, tq-Q5 (a)): TQ Week 8 pack reachability adds 51 download rows (the
    # seven Week 8 Science pages now link all 12 pack members), so its candidate's retained registry is a third state,
    # 60e0cd4c (Lessons candidate f7bdebb8, 1468 rows: 1407 kept, 10 retitled by the labels of record, 51 joined),
    # measured from built bytes of
    # Site main 60383e2e with that candidate. Held beside the pair only while tq is in flight; after the Lessons merge a
    # follow-up on the same transaction drops 08c427b8 and the fence is a pair again. The collapse window is unchanged.
    # tq follow-up (22 October 2026, ruling tq add.4 note): Lessons #708 merged (262ae59b), so 60e0cd4c is what Lessons main
    # builds and 08c427b8 (the old RE Spring 1 half, built by nothing) is dropped; it joins the previous digests below. The
    # fence is the pair 16195414 (the Site fallback Lessons 9ed44bdf) and 60e0cd4c (Lessons main). The collapse window is unchanged.
    # uf in flight (23 October 2026, ruling uf add.3, uf-S3, the tq add.3 form): the two Assembly pages add 2 lesson
    # rows, so the candidate's retained registry is a third state, 1a358a41 (Lessons candidate 79258323, 1470 rows: the
    # 1468 of 60e0cd4c kept in order and unchanged, 2 joined), measured from built bytes of Site c85ff191 with that
    # candidate. Held beside the pair only while uf is in flight; after the Lessons merge a follow-up drops 60e0cd4c
    # and the fence is a pair again (16195414, 1a358a41). The collapse window is unchanged.
    # uf follow-up (23 October 2026, ruling uf add.3): Lessons #709 merged (6b6bbe9a), so 1a358a41 is what Lessons main builds and
    # 60e0cd4c (the tq state, built by nothing now) is dropped; it joins the previous digests below. The fence is the pair 16195414
    # (the Site fallback Lessons 9ed44bdf) and 1a358a41 (Lessons main). The collapse window is unchanged.
    # uj in flight (23 October 2026, rulings uj, uj add.1, uj add.2, the tq add.3 form): the GROW Community Project lessons 3-5
    # add 33 document rows, so the candidate's retained registry is a third state, 5c4fc989 (Lessons candidate e0372310, 1503
    # rows: the 1470 of 1a358a41 kept in order and unchanged, 33 joined), measured from built bytes of Site 9130f406 with that
    # candidate. Held beside the pair only while uj is in flight; after the Lessons merge a follow-up drops 1a358a41 and the
    # fence is a pair again (16195414, 5c4fc989). The collapse window is unchanged.
    # uj follow-up (23 October 2026, ruling uj add.4): Lessons #710 merged (f7d692cc), so 5c4fc989 is what Lessons main builds and
    # 1a358a41 (the uf state, built by nothing now) is dropped; it joins the previous digests below. The fence is the pair 16195414
    # (the Site fallback Lessons 9ed44bdf) and 5c4fc989 (Lessons main). The collapse window is unchanged.
    # up in flight (24 October 2026, rulings up and up add.1, the uj add.4 form): the GROW Community Project lessons 6-9 add 46
    # document rows, so the candidate's retained registry is a third state, dcc90960 (Lessons candidate abe70d13, 1549 rows: the
    # 1503 of 5c4fc989 kept in order and unchanged, 46 joined, every one a lesson 6-9 document), measured from built bytes of Site
    # f77103f5 with that candidate; Lessons main 72f1a991 on the same Site reproduces 5c4fc989 exactly. Held beside the pair only
    # while up is in flight; after the Lessons merge a follow-up drops 5c4fc989 and the fence is a pair again (16195414,
    # dcc90960). The collapse window is unchanged.
    # up follow-up (24 October 2026, ruling up add.1): Lessons #713 merged (6b74c533), so dcc90960 is what Lessons main builds and
    # 5c4fc989 (the uj state, built by nothing now) is dropped; it joins the previous digests below. The fence is the pair 16195414
    # (the Site fallback Lessons 9ed44bdf) and dcc90960 (Lessons main). The collapse window is unchanged.
    # us in flight (25 October 2026, rulings us add.4-1 and us add.4-2, the uj add.4 form): the GROW PSHE Autumn 2 Weeks 1-2
    # lessons add 22 document rows, so the candidate's retained registry is a third state, e8882f70 (Lessons candidate 662e35a4,
    # 1571 rows: the 1549 of dcc90960 kept in order and unchanged, 22 joined, every one a GROW PSHE Autumn 2 Weeks 1-2 document),
    # measured from built bytes of Site 38d38760 with that candidate; Lessons main 6b74c533 on the same Site reproduces dcc90960
    # exactly. Held beside the pair only while us is in flight; after the Lessons merge a follow-up drops dcc90960 and the fence
    # is a pair again (16195414, e8882f70). The collapse window is unchanged.
    # us follow-up (25 October 2026, rulings us add.4-1 and uz-3): Lessons #714 merged (b4e365ef), so e8882f70 is what Lessons main
    # builds and dcc90960 (the up state, built by nothing now) is dropped; it joins the previous digests below. The fence is the
    # pair 16195414 (the Site fallback Lessons 9ed44bdf) and e8882f70 (Lessons main). The collapse window is unchanged.
    # vg in flight (25 October 2026, ruling vg-1, the uj add.4 form): the Autumn 2 Public landing (Lessons #716) adds 430
    # document rows, so the candidate's retained registry is a third state, cf03cb20 (Lessons candidate 569e1229, 2001 rows:
    # the 1571 of e8882f70 kept in order and unchanged, 430 joined, every one a document the landing brings: 213 pdf, 170 docx,
    # 47 pptx), measured from built bytes of Site 0c1fd6c6 with that candidate; Lessons main c388aec1 on the same Site
    # reproduces e8882f70 and the pinned Lessons 9ed44bdf reproduces 16195414 exactly. Held beside the pair only while #716 is
    # in flight; after the Lessons merge a follow-up drops e8882f70 and the fence is a pair again (16195414, cf03cb20). The
    # collapse window is unchanged.
    # vg follow-up (ruling vg-1): Lessons #716 merged (aaed65a0), so cf03cb20 is what Lessons main builds and e8882f70 (the us
    # state, built by nothing now) is dropped; it joins the previous digests below. The fence is the pair 16195414 (the Site
    # fallback Lessons 9ed44bdf) and cf03cb20 (Lessons main). The collapse window is unchanged.
    # C in flight (28 October 2026, rulings xj-3 and xl-1, the uj add.4 form): the Careers, RSHE and Vocational BUILD Autumn 2
    # landing (Lessons #725) adds 234 document rows, so the candidate's retained registry is a second state, d8066b84 (Lessons
    # candidate a0822893, 2235 rows: the 2001 of da9965ce kept in order and unchanged, 234 joined, every one a document the
    # landing brings: 108 pdf, 108 docx, 18 pptx), measured from built bytes of Site 879a4105 with that candidate; the pinned
    # Lessons 9b2d03bb and Lessons main d2d4c243 on the same Site reproduce da9965ce exactly. The fence is the pair da9965ce
    # (the Site fallback Lessons 9b2d03bb) and d8066b84. After the Lessons merge, Lessons main builds d8066b84 and the Site's
    # pinned Lessons still builds da9965ce, so the pair stands as it is; it collapses when the Site pin moves past the landing.
    # B in flight (29 October 2026, rulings yh-4 and yk-4, the same form): chain B lands BUILD Vocational Autumn 2 Weeks 5-7
    # (the Lessons chain B candidate), which adds 39 document rows, so the candidate's retained registry is a third state,
    # 1dec49a1 (2274 rows: the 2235 of d8066b84 kept in order and unchanged, 39 joined, every one a document the landing
    # brings: 18 pdf, 18 docx, 3 pptx), measured from built bytes of Site a3b43c40 with that candidate; removing the 39 rows
    # from it reproduces d8066b84 exactly. The fence is da9965ce (the Site fallback Lessons 9b2d03bb), d8066b84 (Lessons main)
    # and 1dec49a1. After the Lessons merge, Lessons main builds 1dec49a1 and d8066b84 is retired by a follow-up.
    # B follow-up (ruling yl-1): Lessons #729 merged (34f4c955), so 1dec49a1 is what Lessons main builds and d8066b84 (the C
    # state, built by nothing now: the Site fallback Lessons 9b2d03bb builds da9965ce) is dropped; it joins the previous
    # digests below. The fence is the pair da9965ce (the Site fallback Lessons 9b2d03bb) and 1dec49a1 (Lessons main). The
    # collapse window is unchanged.
    baseline_shas = REGISTRY_BASELINES
    additions_path = HERE/'science-download-usage-additions.json'
    # This Science pin is TOOL-OWNED from 2026-09-22 (STOP-F3, option 1): move it only with
    # derive_science_download_additions.py --write, which derives every row from the education
    # build's emitted DOWNLOAD rows for files the publication registry admits by digest, and
    # re-pins here in the same pass. A hand edit still reds below, on this very comparison.
    # The sibling teaching-packs pin above is NOT tool-owned and keeps its own rule.
    if sha256(additions_path.read_bytes()).hexdigest() != 'aaf21a51dad89ef856c51005d9f8004fceadaa672c46272cab457f93e299b583':  # M1 (LD27): the same 910 rows with the folder paths renamed (proved = the reviewed file with the rename map); re-pinned by hand because --write would also drop the 342 rows the derivation already omits at Site main (unchanged by M1)
        return ['Unreviewed Science download registration metadata']
    if sha256(TEACHING_PACK_ADDITIONS.read_bytes()).hexdigest() != TEACHING_PACK_ADDITIONS_SHA256:
        return ['Unreviewed teaching-pack download registration metadata']
    approved = {'/Lessons/Science/Teaching_Packs/': json.loads(additions_path.read_text())}
    approved.update(json.loads(TEACHING_PACK_ADDITIONS.read_text()))
    if sha256(TEACHING_PACK_PENDING.read_bytes()).hexdigest() != TEACHING_PACK_PENDING_SHA256:
        return ['Unreviewed teaching-pack pending metadata']
    pending = json.loads(TEACHING_PACK_PENDING.read_text())
    for prefix, rows_pending in pending.items():
        if prefix not in approved or any(r not in approved[prefix] for r in rows_pending):
            return ['Pending teaching-pack rows are not all reviewed rows: '+prefix]
    if sha256(TEACHING_PACK_RETIRING.read_bytes()).hexdigest() != TEACHING_PACK_RETIRING_SHA256:
        return ['Unreviewed teaching-pack retiring metadata']
    retiring = json.loads(TEACHING_PACK_RETIRING.read_text())
    for prefix, rows_retiring in retiring.items():
        if prefix not in approved or any(r not in approved[prefix] for r in rows_retiring):
            return ['Retiring teaching-pack rows are not all reviewed rows: '+prefix]
    rows = json.loads((output/'usage-registry.json').read_text())
    lessons = output/'education-lessons'
    ict = '/Lessons/ICT/Teaching_Packs/'
    approved[ict] = installed_gc1_rows(approved[ict], (lessons/GC1_HUB).is_file())
    installed = {prefix: (lessons/prefix[len('/Lessons/'):]/'index.html').is_file() for prefix in approved}
    errors, retained = registry_partition(rows, approved, installed, pending, retiring)
    if not retained_admitted(retained, baseline_shas):
        errors.append('Installed combined registry records changed')
    return errors


def check(output):
    census = project_game_routes(json.loads((HERE.parent/'reports/v6fin/V6FIN_W7_69_ROUTE_CENSUS_2026-09-03.json').read_text())['rows'])
    excluded={key(row['normalizedDecodedRoute']) for row in census} - {key(route) for route in RETAINED}
    excluded.update(key(route) for route in ALIASES)
    excluded.update({'/games','/Games'})
    game_dirs={row['source']['path'].split('/')[0] for row in census if row['source']['repository']=='Site'}
    def excluded_path(value):
        path=key(value)
        return path in excluded or path.startswith('/Lessons/Games/') or path.strip('/').split('/')[0] in game_dirs
    payloads=json.loads((output/'build-report.json').read_text())['payloads']
    engine_hashes={row['published_sha256'] for row in payloads if key('/'+row['path']) in excluded}
    # Immutable overlooked Medevac engine, audited 6 September 2026.
    engine_hashes.add('5a408754c29ef65b1e35f192383c6115b7ea92ae97c778981251dfe3a0295b02')
    failures=[]; counts={'files':0,'html':0,'json_manifests':0,'references':0,'migrations':0,'sitemap_urls':0}
    def fail(where, reason): failures.append({'file':str(where),'reason':reason})
    def game(value, base):
        url=urlparse(urljoin(LEARN+base,value))
        if url.hostname in {'madebymatt-play.uk','www.madebymatt-play.uk'}:
            return key(url.path) not in {'/','/game-saves'}
        return url.hostname in {'madebymatt.uk','www.madebymatt.uk','mattroper1977.github.io'} and excluded_path(url.path)
    def asset(value, base):
        path=unquote(urlparse(urljoin(LEARN+base,value)).path)
        return (path in {'/data/source-manifests/lessons-resources.json','/data/mbm-search-editorial.json','/data/new-release-occupants.json','/data/tag-backfill.csv','/data/hud-coverage.json','/Lessons/data/hud-coverage.json','/data/audience-homepages.json'}
                or path.startswith('/assets/cards/') or path.startswith('/assets/brand/medevac_frontier_patch.')
                or path=='/images/apexkick-hub.jpg'
                or bool(re.match(r'/assets/video/(?:clip|poster)-(?:apexkick|glitchclash|neonbreach|neonsync|offbrand|voxelfrontier)(?:-play)?\.',path)))
    def records(value, path, base):
        if isinstance(value,list):
            for row in value: records(row,path,base)
        elif isinstance(value,dict):
            if value.get('category')=='game' or value.get('zone')=='games' or value.get('type')=='game': fail(path,'Recreational catalogue classification in Education')
            for field,item in value.items():
                if (field.startswith('/') or '.html' in field) and game(field,base): fail(path,'Excluded route used as catalogue key: '+field)
                if field in {'route','href','file','url','path','f','src','image','poster','thumbnail'} and isinstance(item,str):
                    counts['references']+=1
                    if game(item,base) or asset(item,base): fail(path,'Excluded catalogue/manifest destination: '+field+'='+item)
                records(item,path,base)
    offline_digests = {}
    for part,prefix in [('site','/'),('lessons','/Lessons/'),('apps','/Matt-s-Apps-/')]:
        root=output/('education-'+part)
        for path in sorted(root.rglob('*')):
            if not path.is_file(): continue
            counts['files']+=1; route=prefix+path.relative_to(root).as_posix()
            if route in COMPANION_PAIR or route in COMPANION_PAGES:
                offline_digests[route] = sha256(path.read_bytes()).hexdigest()
            if asset(route,'/'): fail(route,'Recreational asset deployed on Education')
            if path.relative_to(root).as_posix() == 'data/game-storage-allowlist.json':
                if path.read_bytes() != (HERE/'game-storage-allowlist.json').read_bytes(): fail(route,'Save-transfer rules changed')
                continue
            if path.suffix in {'.json','.webmanifest'}:
                counts['json_manifests']+=1
                try: records(json.loads(path.read_text()),route,prefix)
                except (ValueError,UnicodeError): fail(route,'Invalid JSON/manifest')
            if path.suffix in {'.html','.htm'}:
                counts['html']+=1
                if sha256(path.read_bytes()).hexdigest() in engine_hashes: fail(route,'Known recreational engine bytes at an Education route')
                text=path.read_text(errors='replace'); parser=Refs();parser.feed(text)
                moved='data-game-moved' in text
                if moved:
                    counts['migrations']+=1
                    if parser.engines or len(text.encode())>10000: fail(route,'Migration contains engine/media or excessive payload')
                    # HC4 §7.4: a stub carries exactly one link, the play destination.
                    anchors=[value for tag,attr,value in parser.refs if tag=='a' and attr=='href']
                    if len(anchors)!=1: fail(route,'Stub carries '+str(len(anchors))+' links; exactly one is allowed')
                    destinations=[value for tag,attr,value in parser.refs if tag=='a' and attr=='href' and 'madebymatt-play.uk' in value]
                    from play.route_renames import destination as renamed_destination, RENAMES
                    original_route=route.removesuffix('index.html')
                    renamed=any(original_route in (m['old_route'],m['route']) for m in RENAMES)
                    origin='https://www.madebymatt-play.uk' if renamed else PLAY
                    if not destinations or any(not value.startswith(origin+'/') for value in destinations): fail(route,'Migration must use canonical HTTPS Play')
                    expected=origin+renamed_destination(ALIASES.get(original_route,original_route))
                    if parser.play_destination != expected: fail(route,'Incorrect migration destination: '+str(parser.play_destination))
                    target=output/'games'/unquote(urlparse(parser.play_destination or '').path).lstrip('/')
                    if not target.is_file() and not (target/'index.html').is_file(): fail(route,'Migration destination missing from Play output')
                elif excluded_path(route): fail(route,'Known recreational route still serves content')
                for tag,attr,value in parser.refs:
                    counts['references']+=1
                    if asset(value,route): fail(route,'Recreational media reference: '+value)
                    if game(value,route) and not moved: fail(route,'Recreational navigation/embed: '+value)
                    if (tag,attr,value) in parser.automatic and 'madebymatt-play.uk' in value: fail(route,'Automatic Play request: '+value)
                if offline_cache_unreviewed(route,path.read_bytes()): fail(route,'New offline cache requires boundary review')
            elif path.suffix=='.js':
                if offline_cache_unreviewed(route,path.read_bytes()): fail(route,'New offline cache requires boundary review')
            elif path.suffix=='.xml':
                from lxml import etree
                for loc in etree.fromstring(path.read_bytes()).xpath('//*[local-name()="loc"]/text()'):
                    counts['sitemap_urls']+=1
                    if game(loc,'/'): fail(route,'Recreational sitemap URL: '+loc)
    for route in companion_mismatches(offline_digests):
        fail(route, 'Offline tools require the reviewed page, worker and all eleven public HTML copies together')
    for route in RETAINED:
        part='education-lessons' if route.startswith('/Lessons/') else 'education-apps'
        relative=route.split('/',2)[2]; path=output/part/relative
        if not path.is_file() or 'data-game-moved' in path.read_text(): fail(route,'Reviewed educational activity missing or migrated')
    for message in registry_errors(output): fail('usage-registry.json',message)
    report={'status':'FAIL' if failures else 'PASS','coverage':counts,'intentionally_retained_activities':len(RETAINED),'failures':failures,'scope':'Complete static emitted Education walk; does not guarantee school-filter acceptance.'}
    (output/'education-separation-check.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report,indent=2))
    return not failures


# Reviewed offline exception (owner's typed ruling on the Site PR that added it, 3 Dec 2026): My tools may keep one copy of its own
# page on the device, so it opens when the school network is slow. Exactly two routes are reviewed. The worker is pinned to
# its emitted bytes. The page may carry the reviewed registration call exactly once, and nothing else this rule matches.
# Any other route, the worker at any other bytes, a second registration, any other worker or any cache call on the page
# stays red. A change to the worker therefore needs its own boundary review; a change elsewhere in the page does not.
# Re-reviewed 5 Dec 2026 (owner's typed ruling on the Site PR that moves this pin): the worker moves 6c510d43 -> 4e67e10c.
# The only change saves the page copy when the worker installs (first visit) and answers a 'save-page' message from the page
# with ok true/false. Same cache name, same fetch handler, same scope; it still fetches only its own scope URL, same-origin.
# The two routes, the page call and every red case below are unchanged; the old bytes are no longer reviewed.
# Re-reviewed 7 Dec 2026 (owner's typed ruling on the Site PR that moves this pin): the worker moves 4e67e10c -> 9019c5c5.
# Once a page copy is saved it opens at once; a background fetch of its own URL (same-origin, cache 'no-cache') saves the
# fresh copy and, if its bytes differ, posts {type:'page-updated'} to the My tools window(s) so the page can offer a refresh.
# It never reloads the page. Same cache name, one page copy, same scope and routes, no new storage; the page call is unchanged.
# 7 Dec 2026, same ruling: 9019c5c5 -> 165ac233 only removes the extra blank line at the end of the file (git diff --check); code unchanged.
# 12 Dec 2026: moved to 47bbc1ae by v17 (12 Dec 2026): v2 cache name per page path, verified one-time migration from mbm-my-tools-page-v1 (left in place), ETag/byte-skip, shared fetch, redirect 'error', first copy saved at install; same scope and routes, one page copy, no pupil data.
# The two routes, the page call and every red case below are unchanged; the old bytes are no longer reviewed.
OFFLINE_CACHE_RE=r'(?:serviceWorker\s*\.\s*register|caches\s*\.\s*open)\s*\('
REVIEWED_OFFLINE_WORKER={'/Lessons/kits/class_tools/my_tools_sw.js':'47bbc1ae16d2d6dd4264f543a458c3a844f87d8d58f3535d4eeee3572fb66a46'}
REVIEWED_OFFLINE_PAGE={'/Lessons/kits/class_tools/My_tools.html':"navigator.serviceWorker.register('my_tools_sw.js', { scope: './My_tools.html' })"}


# 21 Dec 2026, Lessons #1168. Keep the original single-page rules for rollback.
# Only the two exact new files may register or implement optional offline tools.
# An opt-in saves the eleven public HTML responses with separate exact scopes.
# The worker omits credentials, rejects redirects, verifies SHA-256 on save and
# read, and respects 404s. No pupil records, downloads or query strings are saved.
# Check emitted bytes independently of both the worker and the admission file.
CLASS_ROOT = '/Lessons/kits/class_tools/'
# Pin the emitted page and worker from the 21 Dec 2026 review of Lessons 12244a96.
COMPANION_PAIR = {
    CLASS_ROOT + 'My_tools.html': 'ab9af323953c5308585c4d8179745d8a79f232e8c4610b6a94fc1c731f03617d',
    CLASS_ROOT + 'my_tools_sw.js': 'bc28294271d5a7d69f1394abaecc0c59a208a87e1b7bd2a765b4096547f27831',
}
# Lessons 3039bd34 changes setup export only. Both exact pages require all twelve other files.
SETUP_PAGE_SHA = '12ea7ebf746806b255f4443ed4f44d0dbeabbda5d09f56d772e3d02b91dbaaad'
# Lessons #1174 (keep, tweak or fix, 22 Dec 2026) adds 122 lines and changes no worker, cache or storage-manager line.
KEEP_TWEAK_PAGE_SHA = 'f62677fd86c3c16e1015ed4cc79595309f2a26d72dd8882a60663c4cb2248f48'
STANDALONE_PAGE_SHA = 'f6e22ecac119df5349c648e696860e6ed088edc0aeb628cdc1d5365276e89859'
REVIEWED_PAGE_SHAS = (SETUP_PAGE_SHA, KEEP_TWEAK_PAGE_SHA, STANDALONE_PAGE_SHA)
def companion_pair_for(page_digest):
    route = CLASS_ROOT + 'My_tools.html'
    return {**COMPANION_PAIR, route: page_digest} if page_digest in REVIEWED_PAGE_SHAS else COMPANION_PAIR

COMPANION_PAGES = {
    # Frozen 24 Dec 2026. Expected output without the blocked external navigation script. Keep this independent of the worker.
    CLASS_ROOT + 'Award_tracker.html': '707e892e1e377154287d962d6f51a72e424445dc8d15039e7c9360deb0d320c8',
    CLASS_ROOT + 'Catch_up_Tracker.html': '00bef8715fa9492c724057005d8759ecc7a77b071eec0bff808c7c391502e72f',
    CLASS_ROOT + 'Class_names.html': '998aa885d518f97ccf06b10663f570a44bf15d17f39051806c95375ab472e39c',
    CLASS_ROOT + 'Class_record.html': '1a177cb26f569c3ae4718718ed1e5cad4570f961a1e7e46accccf2d46b906324',
    CLASS_ROOT + 'Coverage_map.html': '02593f2a21cca71265ac57daa8fba2a48651eb000d544db44aa5373f7d174c3c',
    CLASS_ROOT + 'Missed_last_week.html': 'ac2e28476e9a02c519b2983c728ff70fbe776af70da56b3dc9bd9d47eea010b3',
    CLASS_ROOT + 'Practical_log.html': 'cc5b36c5c13b483890a59edcf2ff712500fbf022bf0b1d4f3e263ede3ff654d3',
    CLASS_ROOT + 'Pupil_overview.html': 'c00c35d3351e5897077c198e865ac607af3980ab9fdfac882dc3abb220e957c7',
    CLASS_ROOT + 'Quick_capture.html': 'd2e82ee231d200db45a53f943b50bfd1afea3580edc36f3085902685fa7446dd',
    CLASS_ROOT + 'Requests.html': 'bc4e8307fcd7fe6b14258d12bec5b406de2032096be03a626c3f6bf12f6f8bf3',
    CLASS_ROOT + 'Retrieval_builder.html': 'caeb0771af9339b512217b4b07df32ec21a500c4e76b55d0f4f72c2df6e297c0',
}


# Revised Science prompts, tracker and worker. A partial transition must never pass.
SCIENCE_UPDATES = {
    # Frozen 24 Dec 2026 for the Spring Science update. Pin the three emitted classroom pages
    # and their matching published worker independently of the admission file to prevent mixed releases.
    CLASS_ROOT + 'My_tools.html': 'f029b622375d80b726cb93c14cb591e7e2d07f0f28c901f2edcbf503a6331cc6',
    CLASS_ROOT + 'Award_tracker.html': '7b107a9b79a869285d85c9cb167ff53f7b27d61186f1e157fe9058298ff53696',
    CLASS_ROOT + 'Catch_up_Tracker.html': '3d553da4363fef1cd609c51e319707ac23ee3a424f2e4e055a0e06ffe3801aa4',
    CLASS_ROOT + 'my_tools_sw.js': '556da171b76af890a93514a612f66dc755432683ed1b85f0d63a688816768873',
}
SCIENCE_SET = {**COMPANION_PAIR, **COMPANION_PAGES, **SCIENCE_UPDATES}
# Lessons #1198 (Thursday Challenge folder link, 26 Dec 2026) changes one folder id in the page and
# no worker, cache or storage-manager line. It needs the same twelve other files as the page above.
CHALLENGE_LINK_PAGE_SHA = '2e340fc91f39412dfed07c227266511e323e42e3c927ac146ba514c6388bb4e4'
SPRING2_LINK_PAGE_SHA = '9cccfb68e41fd3b648748a08aa22e8fce9f375c507bd9c7fed0c7eb9a06547ed'
SCIENCE_PAGE_SHAS = (SPRING2_LINK_PAGE_SHA, CHALLENGE_LINK_PAGE_SHA)
# Catch-up links, Spring 2 printing and the paired opt-in Quick Capture cache.
# Require all thirteen pages and worker together. Reject either half alone.
CATCHUP_SET = {
    **SCIENCE_SET,
    # Frozen 28 Dec 2026. Pin the published catch-up pair and its matching offline worker.
    CLASS_ROOT + 'My_tools.html': 'e62ccac324d056f4163b3a78bcef9946fc6e5441f534b3426dc02bebcaa28934',
    CLASS_ROOT + 'Quick_capture.html': '703368f68331adce987b831627e40fe0277b67171d8dc6c4d215ecfb1b26be79',
    CLASS_ROOT + 'my_tools_sw.js': 'cc418f2a483e5b80048c9f3e3dfa46ba28d2af0340f7be6b3bd038b642beeaba',
}
CATCHUP_KEYS = tuple(k for k in CATCHUP_SET if CATCHUP_SET[k] != SCIENCE_SET[k])
# Lessons #1219 (30 Dec 2026) removes marking labels from the packed text of 31 Spring 1 lessons, starts
# once-a-week subjects on their first Spring lesson, and changes no worker, cache or storage-manager line. It needs the same twelve other files as the page above.
SPRING1_START_PAGE_SHA = '2c0533d3554df001ebfdebe96867c7ce2313009f547363d066d5ad1dd41979a5'
# Lessons #1220 (30 Dec 2026) opens the rebuilt boards for 16 carried lessons in Spring 1. No worker, cache or storage-manager line changes.
CARRIED_BOARDS_PAGE_SHA = '1148995739f309330564e60fc27289fd8b0179d266f2371c4303013a6f3a770c'
# Pinned 30 December 2026: the My tools page of Lessons #1221, which sets the agreed LAUNCH RSE order and opens three more rebuilt boards. No worker, cache or storage-manager line changes.
RSE_ORDER_PAGE_SHA = '191de8c26ff3a0e4fb9963cd4221c0d4babafb1c95db3a3394d3e346b29fe8f9'
# Pinned 30 December 2026: the My tools page of Lessons #1222, which rewords one board step and stops a lesson showing another lesson's steps. No worker, cache or storage-manager line changes.
STEP_WORDING_PAGE_SHA = 'c9aaaecca0766371ecb1588245b0134b4258975da27f28c24fcaeeef03a30813'
# Pinned 31 December 2026: the My tools page of Lessons #1225, which puts lesson and give-out card links on the opening screen. No worker, cache or storage-manager line changes.
OPENING_LINKS_PAGE_SHA = 'dbc08e81b27cc6b49ddfb79df712d5eb2c2a208cd9c66a5ef6f115cd3fecf790'
# Pinned 31 December 2026: the My tools page of Lessons #1226, which adds staff sheet rows for three lessons and rewords two print desk entries. No worker, cache or storage-manager line changes.
STAFF_ROWS_PAGE_SHA = 'ca3baf8b948720f7f4892e04fccee96a654b37a4153f47bd650184302549844e'
# Pinned 31 December 2026: the My tools page of Lessons #1228, whose print desk copies of 12 lessons take agreed wording fixes. No worker, cache or storage-manager line changes.
PRINT_DESK_WORDING_PAGE_SHA = 'fa8ea822cb2eefd7b2c0b64b2fb593f746eb4ef52d5c3f3a4c41f2846b94ff9b'
# Pinned 31 December 2026: the My tools page of Lessons #1230, where four carried lessons open their own Drive folder in Spring 1. Folder ids only. No worker, cache or storage-manager line changes.
DRIVE_FOLDERS_PAGE_SHA = 'eb8bfee6288acd068e4987cd8919bc50d7a756ac24b6ff52d3a85e4817eefa5d'
# Pinned 31 December 2026: the My tools page of Lessons #1231, whose print desk cards carry a finished-early task from week 2 of Spring 1. No worker, cache or storage-manager line changes.
FINISHED_EARLY_PAGE_SHA = 'b36a3c17ac376ea9bbad9083c188a84a5c6494a94dd54e555d41fe851ed9d231'
# Pinned 1 January 2027: the My tools page of Lessons #1232, whose finished-early tasks cover weeks 3 to 6 of Spring 1. Data only. No worker, cache or storage-manager line changes.
FINISHED_EARLY_WEEKS_PAGE_SHA = '7b5e9d6c83c7eca62760509cc02b123581ffecf13e80d6dc2e708b83a6ca0f19'
CATCHUP_PAGE_SHAS = (DRIVE_FOLDERS_PAGE_SHA, FINISHED_EARLY_PAGE_SHA, FINISHED_EARLY_WEEKS_PAGE_SHA)

def catchup_set_for(page_digest):
    route = CLASS_ROOT + 'My_tools.html'
    return {**CATCHUP_SET, route: page_digest} if page_digest in CATCHUP_PAGE_SHAS else CATCHUP_SET

def science_page_for(page_digest):
    route = CLASS_ROOT + 'My_tools.html'
    return {route: page_digest if page_digest in SCIENCE_PAGE_SHAS else SCIENCE_UPDATES[route]}


# Pinned 31 December 2026: Lessons #1229 stops Class names dropping each pupil's saved card level on save.
# The published Class names page and the matching reviewed worker (class-tools-worker-levels.js) move together
# and only beside the current My tools page. Either half alone, or with an older My tools page, is red.
LEVELS_UPDATES = {
    CLASS_ROOT + 'Class_names.html': '2bb7bb66acd9a26bb75fe16740b8dde780ce0415f48c40dd9603b239b9af26b8',
    CLASS_ROOT + 'my_tools_sw.js': '89d670a8fb1025d7793c7488c8a0d6aa37de532f5c369f69b5da776b07444611',
}
LEVELS_PAGE_SHAS = (DRIVE_FOLDERS_PAGE_SHA, FINISHED_EARLY_PAGE_SHA, FINISHED_EARLY_WEEKS_PAGE_SHA)

def levels_set_for(page_digest):
    # Any other My tools page beside a new half is reported as the mismatch.
    page_digest = page_digest if page_digest in LEVELS_PAGE_SHAS else LEVELS_PAGE_SHAS[0]
    return {**catchup_set_for(page_digest), **LEVELS_UPDATES}


# Pinned 1 January 2027: Lessons #1233 lets Requests, the catch-up tracker and quick capture read the two Spring 2
# lesson codes taught in Spring 1. The three published pages, the matching reviewed worker
# (class-tools-worker-codes.js) and the My tools page of that change move together, beside the current Class names
# page. Any one of them alone, or beside another My tools page, is red. The previous complete set stays accepted.
CODES_PAGE_SHAS = ('52ff179650fcc88ff7ac584baa63289e75c9c5588ca061d41be2925c9cf2f9d1',)
CODES_UPDATES = {
    CLASS_ROOT + 'Requests.html': '166a5a40c3131168a18a79f0f25528e5a54ee8a7079b3005ff4ab27b7372d0aa',
    CLASS_ROOT + 'Catch_up_Tracker.html': '2e3e329f329fa3136b088dcc1a74d8d652a981b529c2e8de66bbb041628ba967',
    CLASS_ROOT + 'Quick_capture.html': 'a2be632d81da2ab6efb4e120f8bdbefd44b1e7fd82b452e3e601d683af87a51c',
    CLASS_ROOT + 'my_tools_sw.js': 'dcfb570a1dac73e4043fc5c2c4dce5b3b67603fb4486378e902edbe6919a01e7',
}

def codes_set_for(page_digest):
    # Any other My tools page beside a new half is reported as the mismatch.
    page_digest = page_digest if page_digest in CODES_PAGE_SHAS else CODES_PAGE_SHAS[0]
    return {**levels_set_for(None), **CODES_UPDATES, CLASS_ROOT + 'My_tools.html': page_digest}


# Pinned 1 January 2027: Lessons #1236. Class names keeps a pupil added in a second open tab, and the private copy
# includes them.
# The published Class names page and the matching reviewed worker (class-tools-worker-two-tabs.js) move together,
# beside the Spring 2 code pages and their My tools page. Either half alone is red. The worker accepts no earlier
# Class names copy. The previous complete set stays accepted.
TABS_UPDATES = {
    CLASS_ROOT + 'Class_names.html': '6d8428865167c07fc2c1595eccebde712b6db7e65b379c12837f6242c9d7b742',
    CLASS_ROOT + 'my_tools_sw.js': '3096c5bb2d8bbd7de6d0d3b2de4c9ddf8f5a139c5eb2ac8c8615a8b74c2b9b5c',
}

def tabs_set_for(page_digest):
    return {**codes_set_for(page_digest), **TABS_UPDATES}


# Pinned 1 January 2027: Lessons #1238 opens two science papers and two core practicals on their own February days.
# Requests, the catch-up tracker, quick capture, the matching reviewed worker (class-tools-worker-set-periods.js)
# and the My tools page of that change move together, beside the current Class names page. Any one of them alone, or
# beside another My tools page, is red. The previous complete set stays accepted.
SET_PERIODS_PAGE_SHAS = ('06bb4e15cfe1b4d22a3c2dca9872891adf1439b4b327a355800167cc05cc64fe',)
SET_PERIODS_UPDATES = {
    CLASS_ROOT + 'Requests.html': '17c4459bd02a6f8a6aaf1652b0db1c57580a415d31fb44a2f361a894d111c149',
    CLASS_ROOT + 'Catch_up_Tracker.html': '057d1e3078ab9915e9f313199d9c13761740cfbbc24297b224c76e838fd7fa00',
    CLASS_ROOT + 'Quick_capture.html': '4765c6797da90efd23759a9ee51b4e7e3850dd5f06eeb3ada4d7fa9249fcbc86',
    CLASS_ROOT + 'my_tools_sw.js': '31b104de6bece16dd1e4eecfb90ff1426ec8957f7055c95d0ba0099cb0d3f017',
}

def set_periods_set_for(page_digest):
    # Any other My tools page beside a new half is reported as the mismatch.
    page_digest = page_digest if page_digest in SET_PERIODS_PAGE_SHAS else SET_PERIODS_PAGE_SHAS[0]
    return {**tabs_set_for(None), **SET_PERIODS_UPDATES, CLASS_ROOT + 'My_tools.html': page_digest}


# Pinned 1 January 2027: Lessons #1240 takes a pupil who has left off every class list and keeps their number,
# marks and notes. Class names, the award tracker, the catch-up tracker, missed last week, quick capture, the
# matching reviewed worker (class-tools-worker-pupil-left.js) and the My tools page of that change move together.
# Any one of them alone, or beside another My tools page, is red. The worker accepts no earlier Class names copy,
# because an earlier one can give a leaver's number to somebody else. The previous complete set stays accepted.
# Pinned 1 January 2027: the My tools page of Lessons #1242, on top of #1240. Another site can no longer read
# or push the sync file: the old companion app's message listener is removed, and My tools' own Drive sync is
# unchanged. No worker, cache or storage-manager line changes.
BRIDGE_CLOSED_PAGE_SHA = 'd92b64faa2d5eccff53bd437aace1c3ae63765cbd3ceb959b78b0b59b99114b1'
LEFT_PAGE_SHAS = ('20453f487e71c455554374ff3d07b41e1ee1f3fad744839b5c53919db19c61c7', BRIDGE_CLOSED_PAGE_SHA)
LEFT_UPDATES = {
    CLASS_ROOT + 'Award_tracker.html': '93801988fd4bae9de58cebabb5bc1fce7b82cb9672b8a5c3b576c18be2b88725',
    CLASS_ROOT + 'Catch_up_Tracker.html': '70560c324c81e9805409c52dd66069a52d7d0d61801903fa9d1f5ec4bf114680',
    CLASS_ROOT + 'Class_names.html': 'b06d62c7443d458ac968a90d7725d24b9ee042f8d11f2ccaffa7399f16d90689',
    CLASS_ROOT + 'Missed_last_week.html': '3cb2a5409e8759415ef5df746637522d9f1384d1b8ed52285c62aea621c912ad',
    CLASS_ROOT + 'Quick_capture.html': 'f90aa1058d1d9f6e59a3ad7c23f002833e54cf9bd0ac66a44a8f04ff51323bde',
    CLASS_ROOT + 'my_tools_sw.js': '354c810b8190c303658fc51f0dad7000b2eef1fa35e51e2a300ce69e1533ff1a',
}

def left_set_for(page_digest):
    # Any other My tools page beside a new half is reported as the mismatch.
    page_digest = page_digest if page_digest in LEFT_PAGE_SHAS else LEFT_PAGE_SHAS[0]
    return {**set_periods_set_for(None), **LEFT_UPDATES, CLASS_ROOT + 'My_tools.html': page_digest}


def companion_mismatches(found):
    page_digest = found.get(CLASS_ROOT + 'My_tools.html')
    if page_digest in LEFT_PAGE_SHAS or any(found.get(route) == value for route, value in LEFT_UPDATES.items()):
        wanted = left_set_for(page_digest)
        return [k for k, v in wanted.items() if found.get(k) != v]
    if page_digest in SET_PERIODS_PAGE_SHAS or any(found.get(route) == value for route, value in SET_PERIODS_UPDATES.items()):
        wanted = set_periods_set_for(page_digest)
        return [k for k, v in wanted.items() if found.get(k) != v]
    if any(found.get(route) == value for route, value in TABS_UPDATES.items()):
        wanted = tabs_set_for(page_digest)
        return [k for k, v in wanted.items() if found.get(k) != v]
    if page_digest in CODES_PAGE_SHAS or any(found.get(route) == value for route, value in CODES_UPDATES.items()):
        wanted = codes_set_for(page_digest)
        return [k for k, v in wanted.items() if found.get(k) != v]
    if any(found.get(route) == value for route, value in LEVELS_UPDATES.items()):
        wanted = levels_set_for(found.get(CLASS_ROOT + 'My_tools.html'))
        return [k for k, v in wanted.items() if found.get(k) != v]
    wanted = catchup_set_for(found.get(CLASS_ROOT + 'My_tools.html'))
    if any(found.get(k) == wanted[k] for k in CATCHUP_KEYS):
        return [k for k, v in wanted.items() if found.get(k) != v]
    page = science_page_for(found.get(CLASS_ROOT + 'My_tools.html'))
    if any(found.get(route) == value for route, value in {**SCIENCE_UPDATES, **page}.items()):
        return [route for route, value in {**SCIENCE_SET, **page}.items() if found.get(route) != value]
    # Seeing either reviewed half requires both halves and all eleven siblings.
    pair = companion_pair_for(found.get(CLASS_ROOT + 'My_tools.html'))
    if not any(found.get(route) == value for route, value in pair.items()):
        return []
    return [route for route, value in {**pair, **COMPANION_PAGES}.items()
            if found.get(route) != value]


def offline_cache_unreviewed(route,data,worker=None,page=None):
    """True when these bytes at this route register a service worker or open a cache outside the reviewed exception."""
    if worker is None and page is None and route in COMPANION_PAIR:
        digest = sha256(data).hexdigest()
        if digest in (catchup_set_for(digest)[route], companion_pair_for(digest)[route], {**SCIENCE_SET, **science_page_for(digest)}[route], LEVELS_UPDATES.get(route), CODES_UPDATES.get(route), TABS_UPDATES.get(route), SET_PERIODS_UPDATES.get(route), LEFT_UPDATES.get(route), *((*CODES_PAGE_SHAS, *SET_PERIODS_PAGE_SHAS, *LEFT_PAGE_SHAS) if route == CLASS_ROOT + 'My_tools.html' else ())):
            return False
    worker=REVIEWED_OFFLINE_WORKER if worker is None else worker; page=REVIEWED_OFFLINE_PAGE if page is None else page
    text=data.decode('utf-8',errors='replace')
    if not re.search(OFFLINE_CACHE_RE,text): return False
    if route in worker: return sha256(data).hexdigest()!=worker[route]
    if route in page: return text.count(page[route])!=1 or bool(re.search(OFFLINE_CACHE_RE,text.replace(page[route],'',1)))
    return True


def self_test():
    """The automatic-request rule, proved on planted references before it judges a tree."""
    play='https://www.madebymatt-play.uk/apexkick/'
    cases=[  # (markup, must be named as an automatic Play request)
        ('<link rel="stylesheet" href="%s">'%play, True),
        ('<link rel="preload" as="script" href="%s">'%play, True),
        ('<link href="%s">'%play, True),
        ('<script src="%s"></script>'%play, True),
        ('<img src="%s">'%play, True),
        ('<iframe src="%s"></iframe>'%play, True),
        ('<link rel="canonical" href="%s">'%play, False),
        ('<link rel="alternate" href="%s">'%play, False),
        ('<a id="play-game" href="%s">Play</a>'%play, False),
    ]
    ok=True
    # HC6 §11: the reviewed-additions partition, proved on planted rows.
    row=lambda r:{'route':r,'kind':'resource'}
    approved={'/Lessons/Careers/Teaching_Packs/':[row('/Lessons/Careers/Teaching_Packs/BUILD/downloads/a.zip')]}
    other=[row('/Lessons/Science/x.html')]
    reg_cases=[  # (rows, installed, expected error count)
        (other+approved['/Lessons/Careers/Teaching_Packs/'], {'/Lessons/Careers/Teaching_Packs/':True}, 0),
        (other, {'/Lessons/Careers/Teaching_Packs/':False}, 0),
        (other+approved['/Lessons/Careers/Teaching_Packs/']+[row('/Lessons/Careers/Teaching_Packs/BUILD/downloads/planted.zip')], {'/Lessons/Careers/Teaching_Packs/':True}, 1),
        (other, {'/Lessons/Careers/Teaching_Packs/':True}, 1),
        (other+approved['/Lessons/Careers/Teaching_Packs/'], {'/Lessons/Careers/Teaching_Packs/':False}, 1),
    ]
    for rows,installed,expected in reg_cases:
        errors,retained=registry_partition(rows,approved,installed)
        passed=len(errors)==expected and retained==other; ok=ok and passed
        print(f"  [{'ok' if passed else 'FAIL'}] registry partition: {len(rows)} rows, installed={list(installed.values())[0]} -> {len(errors)} error(s), retained {len(retained)}")
    # io-3 collapse (ruling rf-4): the pending transition form is gone. The reviewed rows minus a subset are red, on
    # planted rows and on the real list (the 876 Humanities rows minus the 36 io-3 rows). The 876 below pins the approved
    # list's length: it moves only by ruling, with the list (sc-3; 861 -> 876 with the Spring 1 window W1; ruling sr, sr-3:
    # 876 -> 1092 with the RE Spring 1 window W1; owner ruling R-RAISE: 1092 -> 1374 with the Humanities/RE window W1; ENG1
    # window W1: 1374 -> 1382 with the 8 ENG1 Slides rows; R-RAISE for Autumn 1 window W1: 1382 -> 1417 with the 35 lesson rows;
    # R-RAISE for Autumn 1 window W2: 1417 -> 1424 with the 7 lower pathway lesson rows).
    pp='/Lessons/Careers/Teaching_Packs/'; a,b,c,d=(row(pp+'BUILD/downloads/'+x+'.zip') for x in 'abcd')
    for label,rs,expected in [('the reviewed rows',[a,b,c,d],0),('the reviewed rows minus two (the retired form)',[a,b],1),
                              ('the reviewed rows reordered',[a,b,d,c],1),('a changed row',[a,{**b,'kind':'planted'},c,d],1)]:
        errors,retained=registry_partition(other+rs,{pp:[a,b,c,d]},{pp:True})
        passed=len(errors)==expected and retained==other; ok=ok and passed
        print(f"  [{'ok' if passed else 'FAIL'}] no transition form: {label} -> {'passes' if expected==0 else 'red'}")
    real_add=json.loads(TEACHING_PACK_ADDITIONS.read_text())
    hp=next(p for p in real_add if p.startswith('/Lessons/Humanities'))
    io3=[r for r in real_add[hp] if any('/'+s+'_' in r['route'] for s in ('HUM_BUILD_A2_W01','HUM_GROW_A2_W01','HUM_LAUNCH_A2_W01'))]
    errors,_=registry_partition([r for r in real_add[hp] if r not in io3],{hp:real_add[hp]},{hp:True})
    passed=len(io3)==36 and len(real_add[hp])==1424 and len(errors)==1; ok=ok and passed
    print(f"  [{'ok' if passed else 'FAIL'}] the real Humanities rows minus the 36 io-3 rows are red ({len(real_add[hp])} reviewed, {len(io3)} io-3)")
    # RE Spring 1 W1 (ruling ss, ss-2: option A): the pending transition form, proved on planted rows, as io-3's was. With
    # reviewed rows a, b, c, d and pending c, d, exactly two states pass: all four, and the reviewed rows minus the pending set.
    pp='/Lessons/Careers/Teaching_Packs/'; a,b,c,d=(row(pp+'BUILD/downloads/'+x+'.zip') for x in 'abcd')
    pend_cases=[  # (label, rows under the prefix, expected error count)
        ('the reviewed rows (the landing)', [a,b,c,d], 0),
        ('the reviewed rows minus exactly the pending set (the Site pin today)', [a,b], 0),
        ('a changed row', [a,{**b,'kind':'planted'},c,d], 1),
        ('a removed reviewed row', [a,c,d], 1),
        ('a removed reviewed row beside the pending ones', [a], 1),
        ('a third state: half the pending set', [a,b,c], 1),
        ('a third state: a planted row', [a,b,c,d,row(pp+'BUILD/downloads/planted.zip')], 1),
        ('the pending rows in another order', [a,b,d,c], 1),
    ]
    for label,rs,expected in pend_cases:
        errors,retained=registry_partition(other+rs,{pp:[a,b,c,d]},{pp:True},{pp:[c,d]})
        passed=len(errors)==expected and retained==other; ok=ok and passed
        print(f"  [{'ok' if passed else 'FAIL'}] pending transition: {label} -> {'passes' if expected==0 else 'red'}")
    errors,retained=registry_partition(other+[a,b],{pp:[a,b,c,d]},{pp:True})
    passed=len(errors)==1; ok=ok and passed
    print(f"  [{'ok' if passed else 'FAIL'}] without a pending set the shorter state is red (the form is opt-in per prefix)")
    real_pending=json.loads(TEACHING_PACK_PENDING.read_text())
    probs=pending_set_problems(real_pending, real_add)
    passed=sha256(TEACHING_PACK_PENDING.read_bytes()).hexdigest()==TEACHING_PACK_PENDING_SHA256 and not probs
    ok=ok and passed
    print(f"  [{'ok' if passed else 'FAIL'}] the pending set is one prefix, 16 distinct rows (the 7 lower pathway Autumn 1 lesson rows of R-RAISE for Autumn 1 window W2, plus the 9 um retiring rows), each once among the reviewed rows, at its pinned digest")
    errors,_=registry_partition([r for r in real_add[hp] if r not in real_pending[hp]],{hp:real_add[hp]},{hp:True},real_pending)
    passed=not errors and len(real_add[hp])-len(real_pending[hp])==1408; ok=ok and passed  # R-RAISE for Autumn 1 window W2: the Site pin's 1408 (was 1373)
    print(f"  [{'ok' if passed else 'FAIL'}] the real reviewed rows minus the pending set pass with the form ({len(real_add[hp])-len(real_pending[hp])} rows, the Site pin's)")
    earlier=[r for r in real_add[hp] if r not in real_pending[hp]]
    planted={hp:real_pending[hp][:-1]+[earlier[0]]}
    passed=bool(pending_set_problems(planted, real_add)); ok=ok and passed
    print(f"  [{'ok' if passed else 'FAIL'}] CONTROL: a pending set with one row from the earlier reviewed list is rejected")
    # um W1 (ruling um): the retiring form beside the pending one, on planted rows. Reviewed a, b, c, d, e; pending d, e;
    # retiring b, c. Exactly three states pass: all five, minus the pending set, minus the retiring set.
    rp='/Lessons/Careers/Teaching_Packs/'; ra,rb,rc,rd,re_=(row(rp+'BUILD/downloads/'+x+'.zip') for x in 'abcde')
    ret_cases=[
        ('the reviewed rows (the Site fallback Lessons)', [ra,rb,rc,rd,re_], 0),
        ('minus exactly the pending set', [ra,rb,rc], 0),
        ('minus exactly the retiring set (the um landing)', [ra,rd,re_], 0),
        ('minus both sets together', [ra], 1),
        ('half the retiring set', [ra,rc,rd,re_], 1),
        ('a retired row back beside a removed reviewed row', [rb,rd,re_], 1),
        ('a planted row beside the retiring state', [ra,rd,re_,row(rp+'BUILD/downloads/planted.zip')], 1),
    ]
    for label,rs,expected in ret_cases:
        errors,retained=registry_partition(other+rs,{rp:[ra,rb,rc,rd,re_]},{rp:True},{rp:[rd,re_]},{rp:[rb,rc]})
        passed=len(errors)==expected and retained==other; ok=ok and passed
        print(f"  [{'ok' if passed else 'FAIL'}] retiring transition: {label} -> {'passes' if expected==0 else 'red'}")
    real_retiring=json.loads(TEACHING_PACK_RETIRING.read_text())
    sci_add=json.loads((HERE/'science-download-usage-additions.json').read_text())
    real_all=dict(real_add); real_all[next(iter(k for k in real_retiring if k.startswith('/Lessons/Science')))]=sci_add
    probs=retiring_set_problems(real_retiring, real_all)
    passed=sha256(TEACHING_PACK_RETIRING.read_bytes()).hexdigest()==TEACHING_PACK_RETIRING_SHA256 and not probs and len(real_retiring)==8
    ok=ok and passed
    print(f"  [{'ok' if passed else 'FAIL'}] the retiring set is 378 distinct reviewed rows over 8 prefixes (42 ZIP, 336 Science documents), each once, at its pinned digest {probs[:2]}")
    passed=all(not registry_partition([r for r in real_all[p] if r not in rs],{p:real_all[p]},{p:True},None,{p:rs})[0] for p,rs in real_retiring.items()); ok=ok and passed
    print(f"  [{'ok' if passed else 'FAIL'}] each real prefix minus its retiring rows passes with the form")
    planted={k:list(v) for k,v in real_retiring.items()}; k0=next(iter(planted)); planted[k0]=planted[k0][:-1]+[row(k0+'planted.zip')]
    passed=bool(retiring_set_problems(planted, real_all)); ok=ok and passed
    print(f"  [{'ok' if passed else 'FAIL'}] CONTROL: a retiring set with a row the reviewed list does not hold is rejected")
    # LAND-A2 W2, Science Week 8 W2 and os-4 patch set A25 W2: the collapsed fence, proved on planted registries shaped like the real
    # change (both refreshes only add each landed lesson's own search-index entry id to source_ids). The
    # refreshed registry is admitted; the pre-refresh state (the second half of the old pair), a planted
    # row, a removed row, a reordering and a change to ANY other field of a row are red.
    digest=lambda rs: sha256((json.dumps(rs,ensure_ascii=False,indent=2)+'\n').encode()).hexdigest()
    # every field a real retained row carries (aliases, event_types, kind, resource_id, route, source, source_ids, title)
    full=lambda route,rid,title,kind: {**row(route),'aliases':[route],'event_types':['open'],'kind':kind,'resource_id':rid,
                                       'source':'lessons','source_ids':[rid[:8]],'title':title}
    pre=[full('/Lessons/Humanities/a.html','a'*64,'A','lesson'),
         full('/Lessons/Science/Build/Autumn_2_2026-27/X/X.html','b'*64,'X','lesson')]
    post=[pre[0],{**pre[1],'source_ids':['lesson-'+pre[1]['source_ids'][0],pre[1]['source_ids'][0]]}]
    one=(digest(post),)
    collapse_cases=[
        ('the refreshed registry (the one accepted digest)', post, True),
        ('the pre-refresh registry (the old pair\'s second half)', pre, False),
        ('a planted extra row', post+[row('/Lessons/Science/planted.pdf')], False),
        ('a row removed', post[1:], False),
        ('the same rows reordered', [post[1],post[0]], False),
    ]
    for field in sorted(set(post[1])-{'source_ids'}):
        changed=post[1][field]
        planted=[changed,'planted'] if isinstance(changed,list) else (changed+'-planted' if isinstance(changed,str) else 'planted')
        collapse_cases.append((f'a change to another field ({field})', [post[0],{**post[1],field:planted}], False))
    for label,rs,expected in collapse_cases:
        passed=retained_admitted(rs,one)==expected; ok=ok and passed
        print(f"  [{'ok' if passed else 'FAIL'}] collapsed fence: {label} -> {'admitted' if expected else 'red'}")
    # The previous digests are no longer accepted: both halves of the LAND-A2 W1 pair (25 September 2026), both
    # halves of the Science Week 8 W1 pair (4 October 2026), both halves of the os-4 patch set A25 W1 pair (11 October 2026)
    # and the first half of the io-3 W1 pair (12 October 2026; its second half is the one accepted digest).
    previous=('a6e96f297f62458dba23a71ed14e9dc4db06dad650ef602efb3050556620631a','2969dfef4f050cb1a6b1b5dba0a8e954e6efa49570d02fae7a7e1da4dbd00a17',
              '632100c64f6e596c833eb3e77b41f973a7ffbdeead3169d069c1afa82ff61476','513399bca2eee843a86f1702ba8577476fb6ac3eed3af3c29f0eee1ba09c530d',
              'd283cc5eeb6f679129e7283c1ca177653c84037e55859a96157bbfa102fe3c86','824f12b3fcb03edf036cb19d03f6ded2546e104201bf53d79b6ba976dd88c2cb',
              '59a81265a79d64068dd9c9c8c7eae4a1f807c093ed485e9f73c060a235339757','08c427b8ae323e8ffd06793b3a30924076e7d940cf8fc910a79d079b40a767fd','60e0cd4cdf10d08f64d6a5b15d78928963f5163da10bdc20afe3137b590e459b','1a358a41168f6d1205a3d3bd855753a6c6400855626c6660cf652e3947b89a57','5c4fc9892e60f5e50ae7712a1fe44f5c6ab355e7f0a872c8143d3e612af66c9b','dcc9096033c437337b4ee3014056d322292b600eebb4f9ea4b2cf0de717cfcd1','e8882f70613ab1301fe43a946e108a9a764128712ba8f1fdb6d3a7053406a76b')
    passed=REGISTRY_BASELINES==('da9965cec2648588615be3972125d43f00f9c0cb883a7c6607e1469fb2ce544e','57d486394ba41bb3edad4ef7457a2e86a90d0d18d6c91324616acb3868e5ac29','e5ad9a992c255ca8b224b6fb4617e81a6c1d6f0e942752449a682d164d50be0c','2a3fd81a0994b00c7be47beefefc5ffdb764e729262f32ac2d25170c2aadece7','83c05fa90c49908eff0914fce206485f2444a5bef2d275c586d466375f467641','bfd867722e4fd8097f8c13871ac4c5f4c0b10ac6519ddcdac623ff0636b5efab','6d12b63f64507c11fae6294dc3675ef3b8e4a30729825323052cb71ad6577114','20e3b7a5f79a64b5e11504d88b67c3d3b6d3190b175ad03f9edc22d696d3930a','0aa06c277516403d934ed3421e8de4a11ca04c66d07ddac7d176ca3edf1d1a6e','dbc56eb13b927201190a293a68ff3035d56aa819d0221b6b62c1f5b13569eebe','7031b1f9acbe8b449d6d1eb48e25adebe5e767fadc212c08df527d0cfb291a2c','2593e0a53fedd55ccadfc50549a00e16d62d269988b34f55f3fcf7252feb6e2c','a96ead828f24e3924724348e2861c28f18aaf2e1ad1c826b5618a4fbd4d73142','92bdeb947544c7fd7714276ddb9a80ad389b546d34ab177d071e090a762db150','b336cca5ed05ba3a7b93d912467f19d3d787242c33806de024fb059a95803fb0','fdfcf4a86651f4cfbcf8650bd6d8b77455cd763041df59306884c9497e24d7e7','f620709a1020d8a34ccd9fb6c5d9ebcdab4b6622e3fb18b7e4f14f8671b279d4','49231cc5b87cbb326ad24df2ec91bf71463804228b16b65a6392f1069f2ebf15','23f00463f02d33146a225de7a25ec7ae2b3152c9a8f16a8ff3eefcc3e2a46d0e','34fa2530af107c1c956e0c68ce64fe671d49aab6bf51f23d305c3fee68325959','48a3db1e0bd19c2d8b3a915d698a19552ce74b849225fcb5ce16275c77301aba','f07beb987301dbcd18e85589509e71ba7e7c1c66be360591334ebf2790b48d79','8c5b40f5cd1a797a810c422af2f176c04798f82554826e5babe14f69eba25f0d','da9f87be27cf17aa1a3ad9b14a4092cc9b73edf530c0c9bc3757018341e74f23','4ea5faba6958e6654b5716244594a92a7f4cee679b1595d9d45d2b7e845cae4a','6e79f19bc2a2d5376279b4f8cbdd9bc8f930fe50e89d52acb17cb7181d514b34','841892c06a04820154cfb7fedba0c58455f22285a7adbea10b9f2915e96f10af','5483b4ebf06c7c5c564b952236db76f1b5e56db409bb415d74f97c3ef385ebb6','0c84bbb078fc474a51ea4c5bf7c55f535fdc987b47e5c519c43af5ef07156ca5','93bff9b633f0d20758166419b042a143c05498a3f5af4f4e2be6f8504d5f276c','2be75a9528a44c45265c44efea265c03d631b01ff3acdec4b76124e23dcc503f','5eeb5e9bdd475308186e2b6fc0a064dfc638ad8592c3b6565fc82ef4726d5d6b','b08e57e0412739316a816069e86aa8f45899cacca4ae175aa088ce1c339957a5','04965a0b22f32c299f9c82a5986e8d42079fbcf87fc5e58fab2100798987d501','83229a01c73e02168843fd7f1672a4478000abbaf19433296630630e5ddf2073','e856371d4e698737fb39c22fa0bd9b890554633aeb20a0fbdad47ed842da1d90','6f4732e57663dfff10fce1552aaad13180f366404b23908f144ff26d47631ca3','d784c2343c908c552345b77c4717c23a2d3cdaaa2ce3902445ea341525a12309','2d4eda132585365195aebe661854a093a1b85e0245941f3ac2d2297e7afb343d','b3c36a9d83892fe93468044a8ca35ec10f9bf410103fe9ce670905cc49f57249','8cb82fe1714a6f070116c3ef60c3032010b04e78e38149f08b35c27e12f340a7','c6a681fae6d29643b9dc0eae63ce88287852bc9a7ac974244bcce74e69063c83','c42a15fa59f28898379203e482823bf66d822a855480f97ba340edacdaee2550','75e71585ac8e44453696741c5a7775230e8b59a0e2f8392825321177a7be68df','73c2a8c2174f53235d34a84ff51dd5d27d3087907d56ec52630489e334049203','3429c76cbd03cdb25c1f02e01c7967c5c7cf3c95b4e1e48d2bc7af52694870ba','7b99b456240301e38f2d57747e9a812ff19937ac9572e4d3fc9964cbe21ff52d','89400146874c15a4764a2d8e422fde8c75f869685731085b4abf536a0f04e591','f0ca8f0bcc3a173e5bc91bda02ecdf9c37c4f3482d6e3e900383857cd55c4bae','bc2c66d0dca9dd18e695b7c3571536d118779841dc444728b38801533f9c0006','dec9efa53592c25697b2a89efd09cde6a7915b562aa7d9a5271bacf5aee248f4','05aaebc9826cecc540d93f1362bbbb3e0bb19686e3cd172ed761992097270c46','c726c4b215404f177e82dc08ec476a763d0b2d8992f65af0fff84e6dbe2535e6','7c0c7c8374b7f0c5de17ac7338670146b5718c662f3024a383cb15af337e1aff','110e618f134c16e44cdfe705e87eef9db598139f084e7c7b34d530bf464b8149','385fea15057d4f84c49a0b347086dc2381f859d310bda3e2827afad0280bc189') and not set(previous+('d33d431c756daebbc4ebe1ba9354e7bdb9130a78f96d0d1703317dbd51f243b1','177dfeb25ce6e8e38274861507a259b1994e18df3663fa5d84c9dcba63e55197','161954144aee75594dfc94e37acfa726f6184a82d17f16358972e958062332f3','cf03cb20253c3b9817054e93377d9387c3a46b609aa0d326ecf246ab77ab0e16','d8066b840f2bf288555e737f78f06658d4f273b2ebd4aca401d1351bf8549b80','1dec49a1961fb51f5db28441f101501ccec7e9868f54f9c325a55cb8811357fc','f2c37ada70d6478536cba302426dfc43d25ecb3d056a1dbfa305dc3a2e3ac30a','7bc0642136adf3b03aae7e579ceda4a7b7c3dc85005aa6e10e8243c3c4a4dad5','dd4ede1a0e0b7dfbb874d1f12294d1033c6f1a4c2003228dfb4c24ded8152dab'))&set(REGISTRY_BASELINES); ok=ok and passed
    print(f"  [{'ok' if passed else 'FAIL'}] the fence includes 385fea15 (BUILD Life Skills paths), 110e618f (older Life Skills paths), 7c0c7c83 (GROW and LAUNCH Life Skills paths), c726c4b2 (the 174 Spring 1 boards counted), 05aaebc9 (listed names in public words), dec9efa5 (cover pack retired), bc2c66d0 (search index in public words), f0ca8f0b (Art link titles), 89400146 (two precise pack titles) and 7b99b456 (Community Projects title corrections) alongside exactly da9965ce (M1: cf03cb20's rows under the folder rename), 57d48639 (ENG1, Lessons #811 and #814: 3247 rows), e5ad9a99 (A2-LIST in flight, Lessons #821: 3263 rows) , 2a3fd81a (A1-AAA in flight, Lessons #822: 3340 rows) 83c05fa9 (A1-LIST in flight, Lessons #823: 3325 rows) and bfd86772 (A1-PACKS in flight, Lessons #828: 4069 rows) 6d12b63f (AAA-LANDING in flight, Lessons #825, #829 and #830: 4113 rows) and 20e3b7a5 (TT-A2 in flight, Lessons #824, #833 and #834: 4134 rows) with 0aa06c27 (PLAY-RENAMES: 4134 rows) and dbc56eb1 (SWAP-PILOT, Lessons #861: 4134 rows) and 7031b1f9 (A1-LIST-RETURN in flight, lesson swap batch 21: 4149 rows) and 2593e0a5 (A1-LIST Science weeks 1-2 in flight, lesson swap batch 27: 4163 rows) and a96ead82 (A1-LIST Vocational in flight, lesson swap batch 28: 4176 rows) and 92bdeb94 (A1-LIST Careers in flight, lesson swap batch 29: 4196 rows) and b336cca5 (A1-LIST DT in flight, lesson swap batch 46: 4208 rows) and fdfcf4a8 (A1-LIST Community Projects in flight, lesson swap batch 47: 4232 rows) and f620709a (A1-LIST Vocational strands in flight, lesson swap batch 48: 4252 rows) and 49231cc5 (A1-LIST Food pilot in flight, lesson swap batch 49: 4255 rows) and 23f00463 (A1-LIST rest of Food in flight, lesson swap batch 53: 4270 rows) and 34fa2530 (A1-LIST Life Skills in flight, lesson swap batch 50: 4288 rows) and 48a3db1e (A1-LIST Vocational personal skills in flight, lesson swap batch 54: 4300 rows) and 93bff9b6 (A2-HOSP Vocational hospitality in flight, lesson swap batch 56: 4312 rows) and 2be75a95 (A2-LIST Life Skills money in flight, lesson swap batch 57: 4316 rows) and 5eeb5e9b (A1-LIST Life Skills home in flight, lesson swap batch 58: 4321 rows), f07beb98 (SIGNAL-HEIST on the carrier: 4289 rows), 8c5b40f5 (SIGNAL-HEIST on Lessons main: 4301 rows); da9f87be (LAYER-PRESS on the carrier: 4290 rows), 4ea5faba (LAYER-PRESS on Lessons main: 4302 rows), 6e79f19b (MAGNET-MATES on the carrier: 4291 rows), 841892c0 (MAGNET-MATES on Lessons main: 4303 rows), 5483b4eb (HILL-HOUND on the carrier: 4292 rows), 0c84bbb0 (HILL-HOUND on Lessons main: 4304 rows), b08e57e0 (SKY-SEEDER and LIFT-SHIFT on the carrier: 4294 rows), 04965a0b (SKY-SEEDER and LIFT-SHIFT on Lessons main: 4323 rows), 83229a01 (RUTLINE on the carrier: 4295 rows), e856371d (RUTLINE on Lessons main: 4324 rows), 6f4732e5 (MERIDIAN-BAY on the carrier: 4295 rows), d784c234 (MERIDIAN-BAY on Lessons main: 4324 rows), 2d4eda13 (SEARCH-REFRESH on the carrier: 4295 rows) b3c36a9d (SEARCH-REFRESH on Lessons main: 4324 rows) 8cb82fe1 (SWEEP-B on the carrier: 4295 rows) c6a681fa (SWEEP-B on Lessons main: 4324 rows) and c42a15fa (GLASSWING-MANOR on carrier e6fdd516 and Lessons main: 4325 rows); 75e71585 (SPRING-1 W01+W02 on carrier e6fdd516 and Lessons main: 4441 rows); 73c2a8c2 (SPRING-1 W03-W06 on carrier e6fdd516 and Lessons main: 4673 rows), 3429c76c (CHALLENGE-V2: 4667 rows, the 6 Challenge staff-sheet rows removed); d33d431c retired at ENG1; 177dfeb2 retired at R-RAISE; dd4ede1a retired at M-AD; 7bc06421 retired at M-AB; f2c37ada retired at M-S; 1dec49a1 retired at M-N; d8066b84 retired at the B follow-up; 16195414 and cf03cb20 retired at M1; e8882f70 retired at the vg follow-up, dcc90960 at the us follow-up, 5c4fc989 at the up follow-up, 1a358a41 at the uj follow-up, 60e0cd4c at the uf follow-up and 08c427b8 at the tq follow-up; no half of any earlier W1 pair nor the io-3 pair's first half")
    # GC1 second unit: both current and historical source trees, plus firing controls.
    ict='/Lessons/ICT/Teaching_Packs/'
    legacy=row(ict+'GROW/old.pdf'); gc1=row(GC1_PREFIX+'Week_01/pupil.pdf'); ict_a2=row(ICT_A2_PUBLIC_PREFIX+'GROW_ICT_A2_W01/Public/ICT_GROW_A2_W01.html')
    reviewed=[legacy,gc1]
    gc1_cases=[
        ('absent unit',False,[legacy],0),
        ('installed unit',True,reviewed,0),
        ('missing new row',True,[legacy],1),
        ('unexpected absent-unit row',False,reviewed,1),
        ('extra new row',True,reviewed+[row(GC1_PREFIX+'planted.pdf')],1),
        ('changed new row',True,[legacy,{**gc1,'kind':'planted'}],1),
        ('missing old row',True,[gc1],1),
    ]
    for label,present,actual,expected in gc1_cases:
        errors,retained=registry_partition(other+actual,{ict:installed_gc1_rows(reviewed,present)},{ict:True})
        passed=len(errors)==expected and retained==other; ok=ok and passed
        print(f"  [{'ok' if passed else 'FAIL'}] GC1 {label}: {len(errors)} error(s)")
    errors,retained=registry_partition(other+[ict_a2]+reviewed,{ict:installed_gc1_rows(reviewed,True)},{ict:True})
    passed=len(errors)==0 and retained==other+[ict_a2]; ok=ok and passed
    print(f"  [{'ok' if passed else 'FAIL'}] ICT Autumn 2 Public rows stay in retained: {len(errors)} error(s), retained {len(retained)}")
    # The reviewed offline exception, proved on planted bytes and on the real tables. Only the reviewed worker bytes and the
    # reviewed page call pass; every other route, byte change, second call or cache call is red.
    wr,pr_='/Lessons/kits/class_tools/w.js','/Lessons/kits/class_tools/p.html'
    wb=b"self.addEventListener('fetch',e=>{caches.open('x')})"; call="navigator.serviceWorker.register('w.js', { scope: './p.html' })"
    tw,tp={wr:sha256(wb).hexdigest()},{pr_:call}
    off_cases=[  # (label, route, bytes, expected red)
        ('the reviewed worker at its pinned bytes', wr, wb, False),
        ('the reviewed worker with one byte added', wr, wb+b' ', True),
        ('the reviewed worker bytes at another route', '/Lessons/kits/class_tools/other.js', wb, True),
        ('the reviewed worker bytes on the Apps estate', '/Apps/w.js', wb, True),
        ('the reviewed page with the call once', pr_, ('<script>'+call+'</script>').encode(), False),
        ('the reviewed page with the call twice', pr_, ('<script>'+call+call+'</script>').encode(), True),
        ('the reviewed page with the call and a cache call', pr_, ('<script>'+call+";caches.open('x')</script>").encode(), True),
        ('the reviewed page registering another worker', pr_, b"<script>navigator.serviceWorker.register('evil.js')</script>", True),
        ('the reviewed call on another page', '/Lessons/Science/x.html', ('<script>'+call+'</script>').encode(), True),
        ('a page with no offline code', '/Lessons/Science/x.html', b'<p>plain</p>', False),
    ]
    for label,route,data,expected in off_cases:
        passed=offline_cache_unreviewed(route,data,tw,tp)==expected; ok=ok and passed
        print(f"  [{'ok' if passed else 'FAIL'}] offline exception: {label} -> {'red' if expected else 'passes'}")
    real_page=next(iter(REVIEWED_OFFLINE_PAGE.values()))
    passed=(list(REVIEWED_OFFLINE_WORKER)==['/Lessons/kits/class_tools/my_tools_sw.js'] and list(REVIEWED_OFFLINE_PAGE)==['/Lessons/kits/class_tools/My_tools.html']
            and REVIEWED_OFFLINE_WORKER['/Lessons/kits/class_tools/my_tools_sw.js']=='47bbc1ae16d2d6dd4264f543a458c3a844f87d8d58f3535d4eeee3572fb66a46'
            and offline_cache_unreviewed('/Lessons/Science/x.html',('<script>'+real_page+'</script>').encode())
            and offline_cache_unreviewed('/Lessons/kits/class_tools/my_tools_sw.js',b"caches.open('x')")
            and not offline_cache_unreviewed('/Lessons/kits/class_tools/My_tools.html',('<script>'+real_page+'</script>').encode()))
    ok=ok and passed
    print(f"  [{'ok' if passed else 'FAIL'}] the real exception is two My tools routes, the worker pinned at 47bbc1ae; CONTROL: the real call on another page and other worker bytes are red")
    complete = {**COMPANION_PAIR, **COMPANION_PAGES}
    passed = (set(COMPANION_PAIR) == set(REVIEWED_OFFLINE_WORKER) | set(REVIEWED_OFFLINE_PAGE)
              and len(complete) == 13 and len(set(complete.values())) == 13
              and not companion_mismatches(complete) and not companion_mismatches(REVIEWED_OFFLINE_WORKER))
    passed = (passed and len(SCIENCE_SET) == 13 and len(set(SCIENCE_SET.values())) == 13
              and not companion_mismatches(SCIENCE_SET))
    passed = (passed and len(CATCHUP_KEYS) == 3 and len(CATCHUP_SET) == len(set(CATCHUP_SET.values())) == 13
              and not companion_mismatches(CATCHUP_SET))
    for catchup in (CATCHUP_SET, *(catchup_set_for(page_sha) for page_sha in CATCHUP_PAGE_SHAS)):
        passed = (passed and len(set(catchup.values())) == 13 and not companion_mismatches(catchup))
        for route in catchup:
            missing = catchup.copy()
            del missing[route]
            passed = (passed and companion_mismatches(missing) == [route]
                      and companion_mismatches({**catchup, route: '0' * 64}) == [route])
        for route in CATCHUP_KEYS:
            passed = (passed and companion_mismatches({**catchup, route: SCIENCE_SET[route]}) == [route]
                      and bool(companion_mismatches({**SCIENCE_SET, route: catchup[route]})))
    passed = passed and all(catchup_set_for(page_sha) != CATCHUP_SET for page_sha in CATCHUP_PAGE_SHAS)
    for route in SCIENCE_SET:
        missing = SCIENCE_SET.copy()
        del missing[route]
        passed = (passed and companion_mismatches(missing) == [route]
                  and companion_mismatches({**SCIENCE_SET, route: '0' * 64}) == [route])
    for route in SCIENCE_UPDATES:
        passed = (passed and companion_mismatches({**SCIENCE_SET, route: complete[route]}) == [route]
                  and bool(companion_mismatches({**complete, route: SCIENCE_SET[route]})))
    page_route = CLASS_ROOT + 'My_tools.html'
    for page_sha in SCIENCE_PAGE_SHAS:
        updated = {**SCIENCE_SET, page_route: page_sha}
        passed = (passed and not companion_mismatches(updated) and len(set(updated.values())) == 13 and updated != SCIENCE_SET
                  and bool(companion_mismatches({**complete, page_route: page_sha})))
        for route in updated:
            missing = updated.copy()
            del missing[route]
            passed = (passed and companion_mismatches(missing) == [route]
                      and companion_mismatches({**updated, route: '0' * 64}) == [route])
        for route in set(SCIENCE_UPDATES) - {page_route}:
            passed = passed and companion_mismatches({**updated, route: complete[route]}) == [route]
    for page_sha in REVIEWED_PAGE_SHAS:
        updated = {**complete, CLASS_ROOT + 'My_tools.html': page_sha}
        passed = passed and not companion_mismatches(updated) and len(set(updated.values())) == 13 and updated != complete
        for route in updated:
            missing = updated.copy()
            del missing[route]
            passed = (passed and companion_mismatches(missing) == [route]
                      and companion_mismatches({**updated, route: '0' * 64}) == [route])
    for route in complete:
        missing = complete.copy()
        del missing[route]
        passed = (passed and companion_mismatches(missing) == [route]
                  and companion_mismatches({**complete, route: '0' * 64}) == [route])
    ok = ok and passed
    print(f"  [{'ok' if passed else 'FAIL'}] offline tools accept the complete set and reject each missing or altered file")
    worker_route = CLASS_ROOT + 'my_tools_sw.js'; names_route = CLASS_ROOT + 'Class_names.html'
    levels_worker = (HERE/'class-tools-worker-levels.js').read_bytes()
    passed = (sha256(levels_worker).hexdigest() == LEVELS_UPDATES[worker_route]
              and levels_worker.count(LEVELS_UPDATES[names_route].encode()) == 2
              and b'998aa885' not in levels_worker and b'660e8f23' not in levels_worker
              and not offline_cache_unreviewed(worker_route, levels_worker)
              and offline_cache_unreviewed(worker_route, levels_worker + b' ')
              and offline_cache_unreviewed(CLASS_ROOT + 'other.js', levels_worker))
    for page_sha in LEVELS_PAGE_SHAS:
        before = catchup_set_for(page_sha); levels = levels_set_for(page_sha)
        passed = (passed and levels != before and len(levels) == len(set(levels.values())) == 13
                  and not companion_mismatches(levels) and not companion_mismatches(before))
        for route in levels:
            missing = levels.copy()
            del missing[route]
            passed = (passed and companion_mismatches(missing) == [route]
                      and companion_mismatches({**levels, route: '0' * 64}) == [route])
        for route in LEVELS_UPDATES:
            passed = (passed and companion_mismatches({**levels, route: before[route]}) == [route]
                      and bool(companion_mismatches({**before, route: levels[route]})))
    for page_sha in (STAFF_ROWS_PAGE_SHA, CATCHUP_SET[CLASS_ROOT + 'My_tools.html']):
        passed = passed and page_sha not in LEVELS_PAGE_SHAS and companion_mismatches({**catchup_set_for(page_sha), **LEVELS_UPDATES}) == [CLASS_ROOT + 'My_tools.html']
    ok = ok and passed
    print(f"  [{'ok' if passed else 'FAIL'}] Class names and its worker move together beside the current My tools page; CONTROL: either half alone, an older My tools page and the old Class names digests in the worker are red")
    codes_worker = (HERE/'class-tools-worker-codes.js').read_bytes()
    page_route = CLASS_ROOT + 'My_tools.html'
    passed = (sha256(codes_worker).hexdigest() == CODES_UPDATES[worker_route]
              and all(codes_worker.count(value.encode()) == 1 for route, value in CODES_UPDATES.items() if route != worker_route)
              and all(codes_worker.count(levels_set_for(None)[route].encode()) == 1 for route in CODES_UPDATES if route != worker_route)
              and codes_worker.count(LEVELS_UPDATES[names_route].encode()) == 2
              and not offline_cache_unreviewed(worker_route, codes_worker)
              and offline_cache_unreviewed(worker_route, codes_worker + b' ')
              and offline_cache_unreviewed(CLASS_ROOT + 'other.js', codes_worker))
    for page_sha in CODES_PAGE_SHAS:
        codes = codes_set_for(page_sha)
        passed = (passed and page_sha not in CATCHUP_PAGE_SHAS and page_sha not in LEVELS_PAGE_SHAS
                  and len(codes) == len(set(codes.values())) == 13 and not companion_mismatches(codes))
        for route in codes:
            missing = codes.copy()
            del missing[route]
            passed = (passed and companion_mismatches(missing) == [route]
                      and companion_mismatches({**codes, route: '0' * 64}) == [route])
        for before_page in LEVELS_PAGE_SHAS:
            before = levels_set_for(before_page)
            passed = (passed and not companion_mismatches(before)
                      and companion_mismatches({**codes, page_route: before_page}) == [page_route]
                      and bool(companion_mismatches({**before, page_route: page_sha})))
            for route in CODES_UPDATES:
                passed = (passed and companion_mismatches({**codes, route: before[route]}) == [route]
                          and bool(companion_mismatches({**before, route: codes[route]})))
    ok = ok and passed
    print(f"  [{'ok' if passed else 'FAIL'}] the Spring 2 code pages, their worker and their My tools page move together; CONTROL: any one alone, another My tools page and a changed worker are red, and the previous complete set still passes")
    tabs_worker = (HERE/'class-tools-worker-two-tabs.js').read_bytes()
    passed = (sha256(tabs_worker).hexdigest() == TABS_UPDATES[worker_route]
              and tabs_worker.count(TABS_UPDATES[names_route].encode()) == 2
              and LEVELS_UPDATES[names_route].encode() not in tabs_worker
              and tabs_worker.replace(TABS_UPDATES[names_route].encode(), LEVELS_UPDATES[names_route].encode()) == codes_worker
              and not offline_cache_unreviewed(worker_route, tabs_worker)
              and offline_cache_unreviewed(worker_route, tabs_worker + b' ')
              and offline_cache_unreviewed(CLASS_ROOT + 'other.js', tabs_worker))
    for page_sha in CODES_PAGE_SHAS:
        before = codes_set_for(page_sha); tabs = tabs_set_for(page_sha)
        passed = (passed and len(tabs) == len(set(tabs.values())) == 13
                  and sorted(route for route in tabs if tabs[route] != before[route]) == sorted(TABS_UPDATES)
                  and not companion_mismatches(tabs) and not companion_mismatches(before))
        for route in tabs:
            missing = tabs.copy()
            del missing[route]
            passed = (passed and companion_mismatches(missing) == [route]
                      and companion_mismatches({**tabs, route: '0' * 64}) == [route])
        for route in TABS_UPDATES:
            other = next(r for r in TABS_UPDATES if r != route)
            passed = (passed and companion_mismatches({**tabs, route: before[route]}) == [route]
                      and companion_mismatches({**before, route: tabs[route]}) == [other])
        for before_page in LEVELS_PAGE_SHAS:
            passed = (passed and companion_mismatches({**tabs, page_route: before_page}) == [page_route]
                      and bool(companion_mismatches({**levels_set_for(before_page), **TABS_UPDATES})))
    ok = ok and passed
    print(f"  [{'ok' if passed else 'FAIL'}] the two-tab Class names fix and its worker move together beside the Spring 2 code pages; CONTROL: either half alone, an older My tools page, the earlier Class names digest in the worker and a changed worker are red")
    set_worker = (HERE/'class-tools-worker-set-periods.js').read_bytes()
    passed = (sha256(set_worker).hexdigest() == SET_PERIODS_UPDATES[worker_route]
              and all(set_worker.count(value.encode()) == 1 for route, value in SET_PERIODS_UPDATES.items() if route != worker_route)
              and all(set_worker.count(tabs_set_for(None)[route].encode()) == 1 for route in SET_PERIODS_UPDATES if route != worker_route)
              and set_worker.count(TABS_UPDATES[names_route].encode()) == 2
              and LEVELS_UPDATES[names_route].encode() not in set_worker
              and not offline_cache_unreviewed(worker_route, set_worker)
              and offline_cache_unreviewed(worker_route, set_worker + b' ')
              and offline_cache_unreviewed(CLASS_ROOT + 'other.js', set_worker))
    for page_sha in SET_PERIODS_PAGE_SHAS:
        periods = set_periods_set_for(page_sha)
        passed = (passed and page_sha not in (*CATCHUP_PAGE_SHAS, *LEVELS_PAGE_SHAS, *CODES_PAGE_SHAS)
                  and len(periods) == len(set(periods.values())) == 13 and not companion_mismatches(periods))
        for route in periods:
            missing = periods.copy()
            del missing[route]
            passed = (passed and companion_mismatches(missing) == [route]
                      and companion_mismatches({**periods, route: '0' * 64}) == [route])
        for before_page in CODES_PAGE_SHAS:
            before = tabs_set_for(before_page)
            passed = (passed and not companion_mismatches(before)
                      and sorted(route for route in periods if periods[route] != before[route]) == sorted((*SET_PERIODS_UPDATES, page_route))
                      and companion_mismatches({**periods, page_route: before_page}) == [page_route]
                      and bool(companion_mismatches({**before, page_route: page_sha})))
            for route in SET_PERIODS_UPDATES:
                passed = (passed and companion_mismatches({**periods, route: before[route]}) == [route]
                          and bool(companion_mismatches({**before, route: periods[route]})))
    ok = ok and passed
    print(f"  [{'ok' if passed else 'FAIL'}] the February set period pages, their worker and their My tools page move together; CONTROL: any one alone, another My tools page and a changed worker are red, and the previous complete set still passes")
    left_worker = (HERE/'class-tools-worker-pupil-left.js').read_bytes()
    old_set = set_periods_set_for(None)
    left_pages = [route for route in LEFT_UPDATES if route != worker_route]
    passed = (sha256(left_worker).hexdigest() == LEFT_UPDATES[worker_route]
              and all(left_worker.count(LEFT_UPDATES[route].encode()) == (2 if route == names_route else 1) for route in left_pages)
              and all(left_worker.count(old_set[route].encode()) == (0 if route == names_route else 1) for route in left_pages)
              and LEVELS_UPDATES[names_route].encode() not in left_worker
              and not offline_cache_unreviewed(worker_route, left_worker)
              and offline_cache_unreviewed(worker_route, left_worker + b' ')
              and offline_cache_unreviewed(CLASS_ROOT + 'other.js', left_worker))
    for page_sha in LEFT_PAGE_SHAS:
        left = left_set_for(page_sha)
        passed = (passed and page_sha not in (*CATCHUP_PAGE_SHAS, *LEVELS_PAGE_SHAS, *CODES_PAGE_SHAS, *SET_PERIODS_PAGE_SHAS)
                  and len(left) == len(set(left.values())) == 13 and not companion_mismatches(left))
        for route in left:
            missing = left.copy()
            del missing[route]
            passed = (passed and companion_mismatches(missing) == [route]
                      and companion_mismatches({**left, route: '0' * 64}) == [route])
        for before_page in SET_PERIODS_PAGE_SHAS:
            before = set_periods_set_for(before_page)
            passed = (passed and not companion_mismatches(before)
                      and sorted(route for route in left if left[route] != before[route]) == sorted((*LEFT_UPDATES, page_route))
                      and companion_mismatches({**left, page_route: before_page}) == [page_route]
                      and bool(companion_mismatches({**before, page_route: page_sha})))
            for route in LEFT_UPDATES:
                passed = (passed and companion_mismatches({**left, route: before[route]}) == [route]
                          and bool(companion_mismatches({**before, route: left[route]})))
    ok = ok and passed
    print(f"  [{'ok' if passed else 'FAIL'}] the pages for a pupil who has left, their worker and their My tools page move together; CONTROL: any one alone, another My tools page, an earlier Class names digest in the worker and a changed worker are red, and the previous complete set still passes")
    for markup,expected in cases:
        p=Refs(); p.feed(markup)
        named=any('madebymatt-play.uk' in v for (t,a,v) in p.automatic)
        passed=named==expected; ok=ok and passed
        print(f"  [{'ok' if passed else 'FAIL'}] {'named' if named else 'not named'}: {markup}")
    print('self-test','PASS' if ok else 'FAIL')
    return ok


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--output',type=Path,default=HERE/'output');parser.add_argument('--self-test',action='store_true');args=parser.parse_args()
    if args.self_test: raise SystemExit(0 if self_test() else 1)
    raise SystemExit(0 if check(args.output) else 1)
