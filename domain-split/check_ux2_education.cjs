#!/usr/bin/env node
'use strict';
// UX2 B5 — gates for the education surfaces order UX2 rebuilt, driven in the
// established CI browser against the assembled publication (the same mount
// domain-split-verify.yml serves). Everything read here is the served page or a
// committed fixture under domain-split/ux2/; nothing is typed into a gate.
//
//   reachability  every href the pre-order publication rendered on /, /for/pupils/,
//                 /for/teachers/ and /resources/ (ux2/pre-order-hrefs.json) is still
//                 rendered within two taps of /: a visible anchor on / (1 tap), a menu
//                 row (menu open = 1 tap, the row = 2), or an anchor on a page one tap
//                 away (2). A lost href must be a recorded relocation whose destination
//                 is itself within two taps, or a recorded retirement with a reason
//                 (ux2/menu-relocations.json); a recorded loss that is still reachable
//                 is a stale ledger and fails too.
//   money         0 "£", 0 ko-fi anchors, 0 mailto, 0 "donat" in the rendered text of /
//                 and every pupil route; the one allowed label is "Commission a resource".
//   third-party   0 requests off the education origin while those routes load (a link to
//                 Play is allowed; a request to it is not).
//   consent       the bar's two lines, the privacy anchor, "Allow" / "Keep off"; both
//                 choices driven: "Keep off" writes deny under the unchanged storage key
//                 and survives a reload; "Allow" is disabled while the served config says
//                 the service is inactive and the "not active" sentence is painted by the
//                 client only then — a positive control routes an enabled config and
//                 drives "Allow" to allow. The storage key and event names are read from
//                 the served usage-client.js and compared with the fixture.
//   copy          every Appendix A §HOME / §COMMISSION (and, as later parts land, §PUPILS,
//                 §TEACHERS, §RESOURCES) string renders on its route; "Learn • Build •
//                 Explore" exactly twice per route (header brand lock-up and footer,
//                 EDU-HEADER-BRAND-20260915); the vocabulary grep terms occur only
//                 where ux2/appendix-a-site.json lists a defect with a reason.
//   hrefs         every same-origin href on the gated routes answers 200 on the mount;
//                 off-origin hrefs are listed and must be the Play origin, an existing
//                 external destination the pre-order page already carried, or the
//                 download link of a member of the Lessons archive record (wg-2).
//
// Archived members (ruling wg-2, um-4 (a)): tools/catalogue/PUBLICATION_ARCHIVE.json in the
// mounted Lessons source is the one record of pack members kept in the repository but not
// published. Such a member is reached through its download link at the record's pinned
// commit, so reachability, hrefs and resources-packs accept that link in place of its old route.
//   claims        R3: no served audience route carries a banned absolute (data/banned-claims.json);
//                 R4: the teacher page carries the record's safety line verbatim.
//   brand mark    the header brand mark and the homepage emblem decode with naturalWidth > 0; the
//                 one picture in <main> is the approved brand mark the header carries (J93 replaces
//                 the EDU-HERO-20260915 hero artwork; data-hero-source/-sha are gone).
//   doors         J93 (uz-6 (h)): the four door cards that replaced the hero — the record's routes
//                 and labels (data/audience-homepages.json, by key), the owner's bylines of spec §6
//                 byte-equal, painted, each route answering 200.
//   pathways      J93: the three flagship cards that replaced the D-3 band and the Try-a-lesson
//                 slide — BUILD, GROW, LAUNCH, the owner's bylines byte-equal, the measured badge
//                 count, the lesson badge on its pathway's registry row (answering 200), the card
//                 link on that row's subject page, no placement instrument named.
//   tiles         the subject tiles equal the Lessons hub's own subject cards (slug for slug, in
//                 order), and each tile's count is the hub's own distinctLessons over that card,
//                 run by the hub's script on its own page — the same derivation, measured.
//   added         J93 (uz-6 (f)): / carries no update feed (no "Added this half-term" rail, no
//                 What's new); the rail is still the Lessons hub's own.
//   sitemap       the authored sitemap.xml carries /commission/ and every overlay route.
//
// Red proofs (--red-proof): each planted mutation below is applied through page.route
// and the run must fail on the case it targets, or the gate is MEASUREMENT INVALID:
//   drop-relocated-target   strips data-pathway from the subject page's tab templates, so the recorded
//                           Science pathway-tab control is not on its destination → reachability
//   inject-kofi             plants a Ko-fi anchor on /                     → money
//   inject-third-party      plants an off-origin script on /              → third-party
//   break-copy              rewrites the J93 homepage h1 (the masthead of record) → copy
//   strip-stats-everywhere  removes the relocated /stats/ link from every page that carries it
//                           (/privacy/ and the teacher page's account area)   → reachability
//   empty-flagship-byline   blanks the GROW flagship card's owner byline on /  → pathways
//   hide-maker-note         sets hidden on the byte-equal maker's note on /   → copy
//   drop-spring-board-links stops the hub's Spring 1 list matching board routes → Spring 1 boards
//   home-week-needs-suffix  puts back the week pattern that needed a trailing "_" (Week 2 BASE
//                           is SCI_BUILD_S1_W02), so the finder falls back to Week 1 → Front page by date
//   home-term-fixed         stops home.js marking the half-term by date → Front page by date
//   home-week-own-date      types the Spring 1 start back into shared-navigation.js, so the front page
//                           no longer follows the calendar → Term dates from the calendar
//   home-finder-loose-week  lets "week 3" match any lesson with a 3 in its details → Lesson finder
//   home-finder-all-or-none hides the whole finder when one hub tile is unreadable → Lesson finder
//   spring-hub-hidden       hides the Spring 1 list from search engines → Spring 1 boards are findable and joined up
//   spring-board-no-next    takes the next-lesson link off one board → the same
//   older-lessons-faint     drops the shared rule that darkens the older decks' accent colours → Older lesson text is dark enough
//   home-links-my-tools     puts the owner's class tool back in the finder's shortcuts → My tools is not linked
//   drop-pupil-spring-card  points the pupils' Spring 1 card away from /spring-1/ → Pupils' route to Spring 1
//
// env: MBM_EDUCATION_ORIGIN (default http://127.0.0.1:4173), MBM_DISCOVERY_SITE (repo root),
//      MBM_UX2_OUTPUT (report dir). Exit 1 on any FAIL.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const studioMove = require('./check_studio_move.cjs');
const fs = require('node:fs');
const path = require('node:path');

const siteRoot = path.resolve(process.env.MBM_DISCOVERY_SITE || path.join(__dirname, '..'));
const origin = new URL(process.env.MBM_EDUCATION_ORIGIN || 'http://127.0.0.1:4173').origin;
const out = path.resolve(process.env.MBM_UX2_OUTPUT || 'audit-output/ux2-education');
const RED = process.argv.includes('--red-proof');
const lessonsRoot = path.resolve(process.env.MBM_DISCOVERY_LESSONS || path.join(siteRoot, '.sources/Lessons'));
const archive = (() => {
  const file = path.join(lessonsRoot, 'tools/catalogue/PUBLICATION_ARCHIVE.json');
  if (!fs.existsSync(file)) return { files: {}, base: null };  // a Lessons tree from before the record archives nothing
  const record = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert(/^https:\/\/github\.com\/[^/]+\/[^/]+\/raw\/[0-9a-f]{40}\/$/.test(record.base) && record.base.endsWith('/raw/' + record.commit + '/'), 'The archive downloads from the repository at its pinned commit');
  return { files: record.files, base: record.base };
})();
// The download link of an archived member, from its decoded same-origin path; null when it is not archived.
archive.download = pathname => pathname.startsWith('/Lessons/') && Object.hasOwn(archive.files, pathname.slice(9)) ? new URL(archive.base + pathname.slice(9)).href : null;
// True when an href is the download link of an archived member.
archive.isDownload = href => {
  if (!archive.base) return false;
  try { const base = new URL(archive.base), u = new URL(href), p = decodeURIComponent(u.pathname); return u.origin === base.origin && p.startsWith(base.pathname) && Object.hasOwn(archive.files, p.slice(base.pathname.length)); }
  catch (_) { return false; }
};
const PLAY = 'https://www.madebymatt-play.uk';
const fixtures = {
  appendix: JSON.parse(fs.readFileSync(path.join(__dirname, 'ux2/appendix-a-site.json'), 'utf8')),
  preOrder: JSON.parse(fs.readFileSync(path.join(__dirname, 'ux2/pre-order-hrefs.json'), 'utf8')),
  relocations: JSON.parse(fs.readFileSync(path.join(__dirname, 'ux2/menu-relocations.json'), 'utf8')),
  consent: JSON.parse(fs.readFileSync(path.join(__dirname, 'ux2/consent-contract.json'), 'utf8')),
  pathways: JSON.parse(fs.readFileSync(path.join(__dirname, 'pathway-definitions.json'), 'utf8')),
};
// J93 (vb-3 (h), vc-4): the maker's note carries the region word, which is allowed in home/home.html
// and the two built pages only. So it is not listed in any fixture: the gate reads the draft's own
// note at run time and compares the rendered note to it by sha256, never retyping its words.
const HOME_DRAFT = fs.readFileSync(path.join(__dirname, 'home/home.html'), 'utf8');
const sha256 = text => require('node:crypto').createHash('sha256').update(text, 'utf8').digest('hex');
// Lessons hub rules (assets/catalogue/hub.js cardOf/tierOf, UX2 A2), used only to find the subject
// page and pathway segment a lesson row renders on.
fixtures.relocations.lessonRows = {
  cardOf(r) { const s = String(r.subject || ''), f = String(r.family || ''); if (/science|biology|chemistry|physics/i.test(s)) return 'science'; if (/humanities|religio|\bRE\b|history|geography/i.test(s)) return 'humanities-re'; if (/\bart\b|arts award|arts evidence/i.test(s)) return 'art-studio'; if (/ASDAN|PSHE|FoodWise|Personal development|D&T|life ?skills|Vocational|PfA/i.test(s + ' ' + f)) return 'lifeskills'; return 'x-' + String(s).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); },
  tierOf(r) { const f = r.file || r.url || ''; if (/(?:^|\/)Build\//.test(f)) return 'BUILD'; if (/(?:^|\/)Grow\//.test(f)) return 'GROW'; if (/(?:^|\/)Launch\//.test(f)) return 'LAUNCH'; const base = f.split('/').pop().toUpperCase(), first = (f.split('/')[0] || '').toUpperCase(); for (const t of ['BUILD', 'GROW', 'LAUNCH']) { if (base.indexOf(t + '_') === 0 || first.indexOf(t + '_') === 0) return t; } const m = (r.title || '').match(/^(BUILD|GROW|LAUNCH)(?![A-Za-z])/); if (m) return m[1]; if (/^BUILD(?![A-Za-z])/.test(r.subject || '')) return 'BUILD'; return null; },
};
// Routes whose surface this order has rebuilt so far; each later part appends its own.
const GATED = fixtures.appendix.gatedRoutes;
const PUPIL_ROUTES = GATED.filter(r => fixtures.appendix.pupilRoutes.includes(r));
const HEADER = '[data-mbm-navigation="education"]';
const MENU = HEADER + ' .mbm-unified-menu';
const PANEL = HEADER + ' .mbm-unified-panel';

fs.mkdirSync(out, { recursive: true });
const report = { schema: 1, origin, startedAt: new Date().toISOString(), redProof: RED, cases: [], pageErrors: [] };
const key = href => {
  try { const u = new URL(href, origin); return u.origin === origin ? u.pathname + u.search : u.href.replace(/#.*$/, ''); }
  catch (_) { return href; }
};
const isExternal = k => /^[a-z]+:/i.test(k) && !k.startsWith(origin);

async function settle(page) { await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(250); }
async function goto(page, route) { const r = await page.goto(origin + route, { waitUntil: 'load' }); await settle(page); return r; }
const anchorsIn = page => page.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => ({ href: a.getAttribute('href'), abs: a.href, text: (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 80), visible: (() => { const r = a.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(a).visibility !== 'hidden'; })(), inMenu: !!a.closest('.mbm-unified-panel') })));
const bodyText = page => page.evaluate(() => document.body.innerText || '');

// ---------- planted mutations for the red proofs ----------
const MUTATIONS = {
  // Site #650 (merge 536aeb74, 15 Nov 2026) linked /Lessons/?view=recommended from /for/teachers/ ("Recommended shelf"),
  // so that ledger entry was stale and is gone; the plant now removes a control another recorded relocation names.
  'drop-relocated-target': { target: 'reachability', route: '/Lessons/subject.html', apply: html => html.split('data-pathway="${esc(p)}"').join('data-pathway-removed="${esc(p)}"') },
  'inject-kofi': { target: 'money', route: '/', apply: html => html.replace('</footer>', '<p><a href="https://ko-fi.com/madebymattuk">Support Made by Matt</a></p></footer>') },
  'inject-third-party': { target: 'third-party', route: '/', apply: html => html.replace('</head>', '<script src="https://cdn.example.net/planted.js"></script></head>') },
  // J93: the one h1 is the masthead of record; drop its last character.
  'break-copy': { target: 'copy', route: '/', apply: html => html.replace('>' + fixtures.appendix.homeHeading + '</h1>', '>' + fixtures.appendix.homeHeading.slice(0, -1) + '</h1>') },
  'strip-teacher-safety': { target: 'claims', route: '/for/teachers/', apply: html => html.replace('Capability without unsupported claims', '') },
  'strip-stats-everywhere': { target: 'reachability', routes: ['/privacy/', '/for/teachers/'], apply: html => html.replace(/<a href="\/stats\/">[^<]*<\/a>/g, 'Shared activity') },
  // J93 (was D-3's empty-pathway-definition): blank the GROW flagship byline; the pathways case must red on it.
  'empty-flagship-byline': { target: 'pathways', route: '/', apply: html => html.replace('<p class="home-pathway-byline">' + fixtures.appendix.homePathways[1].byline + '</p>', '<p class="home-pathway-byline"></p>') },
  // M-AB: drop one flagship pack badge on /. The exact member check must catch it.
  'drop-flagship-badge': { target: 'pathways', route: '/', apply: html => html.replace(/<li class="home-pack-badge home-format-[^"]*"><a data-slot-attr="href:flagship\.0\.packMembers\.0\.path[^\n]*\n/, '') },
  // R3-1: the maker's note stays byte-equal but is hidden; the copy case must red on it (rendered, not just present).
  'hide-maker-note': { target: 'copy', route: '/', apply: html => html.replace(/<p(\b[^>]*data-slot="owner\.makerNote")/, '<p hidden$1') },
  // Ruling 21 Dec: the hub's Spring 1 list stops matching board routes; the Spring 1 case must red on it.
  // Ruling 21 Dec (evening (1)): the old week pattern; Week 2 must red on it.
  'home-week-needs-suffix': { target: 'Front page by date', route: '/assets/home.js', contentType: 'text/javascript; charset=utf-8', apply: js => js.replace('/_S1_W0([1-6])(?:_|\\/|$)/', '/_S1_W0([1-6])_/') },
  // Ruling 21 Dec (evening (2)): the half-term mark stays at its static value whatever the date.
  'home-term-fixed': { target: 'Front page by date', route: '/assets/home.js', contentType: 'text/javascript; charset=utf-8', apply: js => js.replace('    markCurrentTerm();\n', '') },
  // Ruling 21 Dec (22:10): one source for term dates. A typed date must red.
  'home-week-own-date': { target: 'Term dates from the calendar', route: '/assets/shared-navigation.js', contentType: 'text/javascript; charset=utf-8', apply: js => js.replace("Date.parse(spring + 'T00:00:00Z')", 'Date.UTC(2027, 0, 4)') },
  // Ruling 21 Dec (22:10): the finder's week words and its one-bad-tile behaviour.
  'home-finder-loose-week': { target: 'Lesson finder', route: '/assets/home.js', contentType: 'text/javascript; charset=utf-8', apply: js => js.replace('(!asked || b.week===asked[1]) &&', '').replace("const q = asked ? typed.replace(asked[0],' ').replace(/ +/g,' ').trim() : typed;", 'const q = typed;') },
  'home-finder-all-or-none': { target: 'Lesson finder', route: '/assets/home.js', contentType: 'text/javascript; charset=utf-8', apply: js => js.replace("'/index.html') continue;", "'/index.html') return;") },
  // Owner, 21 Dec 23:04: a board that hides from search, or loses its next lesson, must red.
  'spring-hub-hidden': { target: 'Spring 1 boards are findable and joined up', route: '/spring-1/', apply: html => html.replace('content="index, follow"', 'content="noindex, nofollow"') },
  'spring-board-no-next': { target: 'Spring 1 boards are findable and joined up', route: '/spring-1/SCI_BUILD_S1_W02/', apply: html => html.replace('lesson-link noprint next', 'noprint') },
  // Owner, 21 Dec 23:04: white or tinted text in the older decks must stay readable.
  'older-lessons-faint': { target: 'Older lesson text is dark enough', route: '/assets/usage.css', contentType: 'text/css; charset=utf-8', apply: css => css.replace('@supports (color:oklch(from red min(l,.5) c h))', '@supports (color:retired(red))') },
  // Owner, 21 Dec 22:41: My tools is for him only, so no public page links it.
  'home-links-my-tools': { target: 'My tools is not linked', route: '/assets/home.js', contentType: 'text/javascript; charset=utf-8', apply: js => js.replace('<a href="/resources/#rxSearch">Print packs</a>', '<a href="/resources/#rxSearch">Print packs</a><a href="/Lessons/kits/class_tools/My_tools.html">My Tools</a>') },
  // Ruling 21 Dec (evening (3)): the pupils' static Spring 1 card stops linking the boards.
  'drop-pupil-spring-card': { target: "Pupils' route to Spring 1", route: '/for/pupils/', apply: html => html.replace('<a class="fd-shortcut" href="/spring-1/">', '<a class="fd-shortcut" href="/spring-1-retired/">') },
  'drop-spring-board-links': { target: 'Spring 1 boards beside the hub search', route: '/assets/shared-navigation.js', contentType: 'text/javascript; charset=utf-8', apply: js => js.replace('&& /^\\/spring-1\\/[A-Z0-9_]+\\/$/.test(item.route)', '&& /^\\/spring-1-retired\\/$/.test(item.route)') },
};
async function plant(context, mutation) {
  if (!mutation) return;
  const routes = mutation.routes || [mutation.route];
  await context.route(u => new URL(u).origin === origin && routes.includes(new URL(u).pathname), async route => {
    const response = await route.fetch(); const html = await response.text();
    const mutated = mutation.apply(html); assert.notEqual(mutated, html, 'The planted mutation must change the served page');
    await route.fulfill({ response, body: mutated, headers: { ...response.headers(), 'content-type': mutation.contentType || 'text/html; charset=utf-8' } });
  });
}

// The published board table, read as data. One parser for every case that needs it.
function springRows() {
  const table = fs.readFileSync(path.join(siteRoot, 'spring-1/subject-boards.js'), 'utf8');
  const marker = 'const boards = ';
  assert.equal(table.split(marker).length, 2, 'MEASUREMENT INVALID: one Spring 1 board table');
  // The literal ends at its matching bracket (the table is followed by .map), so scan for it.
  const rest = table.split(marker)[1];
  let depth = 0, inString = false, end = -1;
  for (let i = 0; i < rest.length && end < 0; i++) {
    const c = rest[i];
    if (inString) { if (c === '\\') i++; else if (c === '"') inString = false; }
    else if (c === '"') inString = true;
    else if (c === '[') depth++;
    else if (c === ']' && --depth === 0) end = i + 1;
  }
  return JSON.parse(rest.slice(0, end));
}

// ---------- the suite ----------
async function suite(browser, mutation, cases = report.cases) {
  async function check(name, run) {
    try { const detail = await run(); cases.push({ name, status: 'PASS', detail }); console.log('PASS ' + name); }
    catch (error) { cases.push({ name, status: 'FAIL', error: String(error && error.stack || error) }); console.log('FAIL ' + name + ': ' + String(error).split('\n')[0]); }
  }
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await plant(context, mutation);
  const page = await context.newPage(); page.setDefaultTimeout(20000);
  page.on('pageerror', e => report.pageErrors.push({ url: page.url(), error: String(e) }));
  const requests = []; page.on('request', r => requests.push(r.url()));
  // The static catalogue and the Spring feature have different lesson links.
  // Exercise both versions, including the same planted defects on the fallback.
  const bare = await browser.newContext({ javaScriptEnabled: false, reducedMotion: 'reduce', viewport: page.viewportSize() });
  await plant(bare, mutation);
  const fallback = await bare.newPage();
  await fallback.goto(origin + '/');
  const springActive = async () => await page.locator('main #pathways[data-feature="spring-1"]').count() === 1;
  const rendered = {}; // route → anchors (closed), menu rows

  await check('reachability', async () => {
    // Depth 0: the homepage. One tap = a visible anchor on / or opening the menu.
    await goto(page, '/');
    const home = await anchorsIn(page);
    await page.locator(MENU + ' > summary').click(); await page.waitForTimeout(200);
    const menuRows = await page.locator(PANEL + ' a[href]').evaluateAll(nodes => nodes.map(a => a.href));
    await page.keyboard.press('Escape');
    const oneTap = new Set(home.filter(a => a.visible && !a.inMenu).map(a => key(a.abs)));
    const twoTap = new Set([...oneTap, ...menuRows.map(key)]);
    const pages = [...oneTap].filter(k => k.startsWith('/') && !/\.(pdf|pptx|docx|json|xml|zip)(\?|$)/i.test(k));
    const expanded = {};
    for (const route of pages) {
      const r = await page.goto(origin + route, { waitUntil: 'load' }).catch(() => null);
      if (!r || !/text\/html/.test(r.headers()['content-type'] || '')) continue;
      await settle(page);
      const links = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => a.href));
      expanded[route] = links.length; links.forEach(h => twoTap.add(key(h)));
    }
    rendered.twoTap = twoTap;
    const relocated = fixtures.relocations.relocated, retired = fixtures.relocations.retired;
    const problems = [], stale = [];
    const renamedPacks = fixtures.relocations.renamedPacks;
    const verifiedRenames = new Set();
    const seen = new Set();
    // UX2 B4: lesson rows left /resources/ for the subject pages, which show one pathway at a
    // time. A lesson of a non-default pathway is therefore three taps from / (tile → pathway
    // segment → row). That class is measured here — each such href must be rendered on its
    // subject page at its pathway with every accordion expanded — and reported, never hidden.
    const catalogue = await (await page.request.get(origin + '/Lessons/resources.json')).json();
    const lessonByHref = new Map(catalogue.filter(r => String(r.type || '').toLowerCase() === 'lesson').map(r => ['/Lessons/' + (r.file || r.url || ''), r]));
    const segmentCache = new Map(); const viaSegment = []; const linkedRelocations = []; const viaDownload = [];
    const renderedAt = async (slug, tier) => {
      const id = slug + '|' + (tier || 'ALL');
      if (!segmentCache.has(id)) {
        await page.goto(origin + '/Lessons/subject.html?subject=' + encodeURIComponent(slug) + (tier ? '&pathway=' + tier : ''), { waitUntil: 'load' }); await settle(page);
        // Collapsed groups already hold their first rows in the DOM; "Show n more" adds the rest
        // and re-renders, so each click takes a fresh locator.
        for (let i = 0; i < 200 && (await page.evaluate(() => { const b = document.querySelector('button[data-more]'); if (!b) return false; b.click(); return true; })); i++) { /* the page's delegated handler expands the group and re-renders */ }
        segmentCache.set(id, new Set(await page.locator('#rows a[href]').evaluateAll(n => n.map(a => decodeURIComponent(new URL(a.href).pathname)))));
      }
      return segmentCache.get(id);
    };
    for (const [route, hrefs] of Object.entries(fixtures.preOrder.routes)) for (const href of hrefs) {
      if (seen.has(href)) continue; seen.add(href);
      const k = key(href);
      // Match the exact pre-order href before URL normalisation. Keep private URLs out of the ledger and reports.
      // Ruling 21 Dec 2026 (d): a retired href whose path held a staff name is kept in the fixture only as its digest.
      const digest = href.startsWith('sha256:') ? href : 'sha256:' + sha256(href);
      const retirement = retired[href] || retired[digest];
      const replacement = renamedPacks[digest];
      const reference = isExternal(href) || replacement ? digest : href;
      if (href === studioMove.oldRoute) {
        await studioMove.verifyStudioMove(page, origin, twoTap);
        continue;
      }
      if (twoTap.has(k)) { if (relocated[href] || retirement || replacement) stale.push(reference); continue; }
      if (replacement) {
        // A rename must carry the same pack ID, a reachable primary link and the approved bytes.
        const row = catalogue.find(r => r.kind === 'pack' && r.id === replacement.id);
        const to = replacement.to;
        const member = row?.files?.find(f => f.role === 'lesson' && f.type === 'pptx' && f.path === row.file);
        if (retirement || relocated[href] || !member || to !== '/Lessons/' + row.file ||
            !to.startsWith('/Lessons/Humanities/Teaching_Packs/') || !twoTap.has(key(to))) {
          problems.push(reference + ' needs its reviewed replacement within two taps');
          continue;
        }
        const served = await page.request.get(origin + key(to), { maxRedirects: 0 });
        if (served.status() !== 200 || sha256(await served.body()) !== replacement.sha256) {
          problems.push(reference + ' replacement bytes do not match');
          continue;
        }
        verifiedRenames.add(to);
        continue;
      }
      if (retirement) continue;
      const lesson = lessonByHref.get(decodeURIComponent(k));
      if (lesson) {
        const slug = fixtures.relocations.lessonRows.cardOf(lesson), tier = fixtures.relocations.lessonRows.tierOf(lesson);
        const tilePage = '/Lessons/subject.html?subject=' + slug;
        if (!twoTap.has(tilePage)) { problems.push(`${href}: its subject page ${tilePage} is not within two taps of /`); continue; }
        const rows = await renderedAt(slug, tier || 'ALL');  // a lesson with no pathway lives in the subject page's ALL segment
        if (!rows.has(decodeURIComponent(k))) problems.push(`${href}: not rendered on ${tilePage} at pathway ${tier || 'ALL'} with every accordion expanded`);
        else viaSegment.push(href);
        continue;
      }
      const download = archive.download(decodeURIComponent(new URL(href, origin).pathname));
      if (download && twoTap.has(download)) { viaDownload.push(href); continue; }
      const entry = relocated[href];
      if (!entry) { problems.push(`${reference} (on ${route}) is no longer within two taps of / and is not a recorded relocation or retirement`); continue; }
      const dest = key(entry.to);
      if (!twoTap.has(dest)) { problems.push(`${href} → ${entry.to}: the recorded destination is not within two taps of /`); continue; }
      // ve-2: a relocation goes to "a page within two taps that really lists the link". For a relocated FILE (its
      // path has an extension) the destination must link that file, after the recorded control is clicked when
      // the entry names one; a page href keeps the existing destination and control checks.
      const target = decodeURIComponent(new URL(href, origin).pathname);
      const isFile = /\.[A-Za-z0-9]+$/.test(target);
      if (entry.selector || isFile) {
        const destRoute = new URL(entry.to, origin);
        await page.goto(destRoute.href, { waitUntil: 'load' }); await settle(page);
        const count = entry.selector ? await page.locator(entry.selector).count() : 0;
        if (entry.selector && !count) { problems.push(`${href} → ${entry.to} ${entry.selector}: the recorded control is not on that page`); continue; }
        // A directory index recorded under its canonical route (/x/index.html -> /x/) is that page itself: the
        // destination must serve the very same bytes (200), which is stricter than a link to it.
        const selfIndex = isFile && !entry.selector && /\/index\.html$/.test(target)
          && decodeURIComponent(destRoute.pathname) === target.slice(0, -'index.html'.length);
        if (selfIndex) {
          const [asFile, asRoute] = await Promise.all([page.request.get(origin + target), page.request.get(destRoute.href)]);
          if (asFile.status() !== 200 || asRoute.status() !== 200 || !(await asFile.body()).equals(await asRoute.body()))
            problems.push(`${href} → ${entry.to}: the canonical route does not serve that same file`);
          else linkedRelocations.push(href);
        } else if (isFile) {
          if (entry.selector) { await page.locator(entry.selector).first().click(); await settle(page); }
          const linked = await page.evaluate(([t, dl]) => [...document.querySelectorAll('a[href]')].some(a => { try { return decodeURIComponent(new URL(a.href).pathname) === t || (!!dl && new URL(a.href).href === dl); } catch (_) { return false; } }), [target, archive.download(target)]);
          if (!linked) problems.push(`${href} → ${entry.to}${entry.selector ? ' ' + entry.selector : ''}: the destination does not link it (ve-2: a page that really lists the link)`);
          else linkedRelocations.push(href);
        }
      }
    }
    assert.equal(Object.keys(renamedPacks).length, 2, 'Exactly two primary pack links were reviewed');
    assert.equal(verifiedRenames.size, 2, 'Both distinct replacements must be reachable with exact bytes');
    assert.deepEqual(problems, [], 'Pre-order hrefs lost within two taps of /: '+JSON.stringify(problems));
    assert.deepEqual(stale, [], 'Recorded relocations/retirements that are in fact still reachable (stale ledger): '+JSON.stringify(stale));
    return { oneTap: oneTap.size, twoTap: twoTap.size, expandedPages: Object.keys(expanded).length, preOrder: seen.size, lessonsViaPathwaySegment: viaSegment.length, relocatedFilesLinked: linkedRelocations.length, archivedViaDownload: viaDownload.length };
  });

  for (const route of GATED) {
    await check(`copy ${route}`, async () => {
      await goto(page, route);
      const text = await bodyText(page);
      const norm = s => s.replace(/\s+/g, ' ');
      const text1 = norm(text);
      const set = fixtures.appendix.routeStrings[route] || [];
      const spring = route === '/' && await springActive();
      const staticLabels = ['One topic, three pathways', 'INSPECT THE BOX', 'Interactive Lesson'];
      const staticCopy = spring ? norm(await fallback.locator('main #pathways').innerText()) : '';
      const missing = set.filter(s => !(spring && staticLabels.includes(s) ? staticCopy : text1).includes(norm(s)));
      if (spring) {
        const visible = norm(await page.locator('main #pathways').innerText());
        for (const label of ['Spring 1 science', 'LESSON MATERIALS', 'Board', 'Print cards', 'All Spring 1'])
          assert(visible.includes(label), 'Missing Spring 1 label: ' + label);
      }
      assert.deepEqual(missing, [], 'Appendix A strings missing on ' + route + ': ' + JSON.stringify(missing));
      // J93 (uz-6 (h)): the legacy h1 is replaced by the one J93 h1, the masthead of record.
      if (route === '/') assert.deepEqual(await page.locator('h1').evaluateAll(n => n.map(h => h.textContent.trim())), [fixtures.appendix.homeHeading], 'Exactly one h1 on /, and it is the J93 masthead of record');
      if (route === '/') {
        const drafted = await page.evaluate(tpl => [...new DOMParser().parseFromString(tpl, 'text/html').querySelectorAll('p[data-slot="owner.makerNote"]')].map(p => p.textContent), HOME_DRAFT);
        assert.equal(drafted.length, 1, 'MEASUREMENT INVALID: the draft of record (home/home.html) has exactly one maker\'s note');
        const served = await page.locator('p[data-slot="owner.makerNote"]').evaluateAll(n => n.map(p => p.textContent));
        assert.equal(served.length, 1, 'Exactly one maker\'s note on /');
        assert.equal(sha256(served[0]), sha256(drafted[0]), 'The maker\'s note on / is the draft\'s own note (sha256 of its text)');
        // R3-1: byte-equal is not enough, the note must also be rendered: a box, no hidden/display:none/
        // visibility:hidden on it or any ancestor, and its rendered innerText equal to the draft's note
        // (whitespace normalised), so a note present in the bytes but hidden from the reader fails.
        const shown = await page.locator('p[data-slot="owner.makerNote"]').evaluate(p => {
          const r = p.getBoundingClientRect(), hiddenBy = [];
          for (let e = p; e && e.nodeType === 1; e = e.parentElement) {
            const cs = getComputedStyle(e), tag = e.tagName.toLowerCase() + (e.id ? '#' + e.id : '');
            if (e.hidden) hiddenBy.push(tag + '[hidden]');
            if (cs.display === 'none') hiddenBy.push(tag + ' display:none');
            if (cs.visibility === 'hidden' || cs.visibility === 'collapse') hiddenBy.push(tag + ' visibility:' + cs.visibility);
            if (cs.contentVisibility === 'hidden') hiddenBy.push(tag + ' content-visibility:hidden');
            if (Number(cs.opacity) === 0) hiddenBy.push(tag + ' opacity:0');
          }
          const checked = typeof p.checkVisibility === 'function' ? p.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true }) : true;
          return { w: r.width, h: r.height, hiddenBy, checked, innerText: p.innerText || '' };
        });
        const normNote = s => s.replace(/\s+/g, ' ').trim();
        assert(shown.w > 0 && shown.h > 0 && shown.hiddenBy.length === 0 && shown.checked,
          'The maker\'s note on / is rendered (box ' + Math.round(shown.w) + 'x' + Math.round(shown.h) + (shown.hiddenBy.length ? ', hidden by ' + shown.hiddenBy.join('; ') : '') + (shown.checked ? '' : ', checkVisibility false') + ')');
        assert.equal(sha256(normNote(shown.innerText)), sha256(normNote(drafted[0])), 'The maker\'s note on / renders the draft\'s own note (sha256 of its normalised innerText)');
      }
      // Redesign choice 4 (Matt, 22 November 2026): the line is in the footer only; the header is one row without it.
      const lbe = (text.match(/Learn • Build • Explore/g) || []).length;
      assert.equal(lbe, 1, '"Learn • Build • Explore" exactly once on ' + route + ' (the footer)');
      assert.equal(await page.locator(HEADER + ' .mbm-unified-brand small').count(), 0, 'The header carries no tagline on ' + route);
      assert.equal(await page.locator('footer').evaluateAll(fs => fs.reduce((n, f) => n + (f.textContent.match(/Learn • Build • Explore/g) || []).length, 0)), 1, 'The one line is inside the footer on ' + route);
      // vocabulary grep: each occurrence is the surviving name or a listed defect
      const defects = (fixtures.appendix.vocabularyDefects.routes[route] || {});
      const counts = Object.fromEntries(fixtures.appendix.vocabularyDefects.terms.map(t => [t, text.split(t).length - 1]));
      const unlisted = Object.entries(counts).filter(([t, n]) => n !== (defects[t] ? defects[t].count : 0)).map(([t, n]) => `${t}: ${n} (listed ${defects[t] ? defects[t].count : 0})`);
      assert.deepEqual(unlisted, [], 'Vocabulary occurrences on ' + route + ' differ from the listed defects');
      // menu strings on every gated route
      await page.locator(MENU + ' > summary').click(); await page.waitForTimeout(150);
      const panelText = norm(await page.locator(PANEL).innerText());
      const menuMissing = fixtures.appendix.menu.filter(s => !panelText.includes(s) && !(PUPIL_ROUTES.includes(route) && fixtures.appendix.menuAdultOnly.includes(s)));
      await page.keyboard.press('Escape');
      assert.deepEqual(menuMissing, [], 'Appendix A §MENU strings missing on ' + route);
      return { strings: set.length, vocabulary: counts };
    });
    await check(`hrefs ${route}`, async () => {
      await goto(page, route);
      const anchors = await anchorsIn(page);
      const same = [...new Set(anchors.filter(a => new URL(a.abs).origin === origin).map(a => a.abs.replace(/#.*$/, '')))];
      const failed = [];
      for (const u of same) { const r = await page.request.get(u); if (!r.ok()) failed.push(u + ' → ' + r.status()); }
      assert.deepEqual(failed, [], 'Same-origin hrefs that do not resolve on ' + route);
      const external = [...new Set(anchors.filter(a => new URL(a.abs).origin !== origin).map(a => a.abs))];
      const preOrderExternal = new Set(Object.values(fixtures.preOrder.routes).flat().filter(isExternal));
      const unexpected = external.filter(u => !u.startsWith(PLAY + '/') && !u.startsWith('mailto:') && !preOrderExternal.has(u.replace(/#.*$/, '')) && !archive.isDownload(u));
      assert.deepEqual(unexpected.map(sha256), [], 'Off-origin hrefs that are neither Play nor a pre-order external destination on ' + route);
      return { sameOrigin: same.length, external: external.length };
    });
  }

  // J93 (uz-6 (h)): the three flagship cards replace the D-3 pathway band (.fd-pathways, one
  // definition per chip) and the Try-a-lesson slide. Measured on the served page: BUILD, GROW,
  // LAUNCH in the order pathway-definitions.json names them, the pathway badge, the owner's byline
  // of spec §6 byte-equal (ux2/appendix-a-site.json homePathways), painted, no overflow inside its
  // card, the badge count of record, the lesson badge first and on its pathway's registry lesson row
  // (or, vb-3 (a), on the card's subject page when that lesson file is not in the tree), answering
  // 200, the card link on that row's subject page, one subject for all three, and no placement
  // instrument named anywhere in the strip.
  await check('pathways /', async () => {
    await goto(page, '/');
    const spring = await springActive();
    const readCards = p => p.locator('main article.home-pathway-card[data-pathway-card]').evaluateAll(nodes => nodes.map(n => {
      const badge = n.querySelector('.home-pathway-badge'); const by = n.querySelector('.home-pathway-byline');
      const first = n.querySelector('.home-pack-badges > li:first-child'); const lesson = first ? first.querySelector('a[href]') : null;
      const link = n.querySelector('a.home-card-link');
      const box = n.getBoundingClientRect(); const bbox = by ? by.getBoundingClientRect() : { width: 0, height: 0 };
      return { key: n.getAttribute('data-pathway-card'), badge: badge ? badge.textContent.trim() : '', byline: by ? by.textContent.trim() : '',
        week: (n.querySelector('.home-pathway-week') || { textContent: '' }).textContent.trim(),
        members: [...n.querySelectorAll('.home-pack-badges > li.home-pack-badge')].slice(1).map(li => li.querySelector('a')?.getAttribute('href')),
        badges: n.querySelectorAll('.home-pack-badges > li.home-pack-badge').length, lessonFirst: !!(first && first.getAttribute('data-fixed') === 'true' && lesson),
        lesson: lesson ? lesson.getAttribute('href') : null, link: link ? link.getAttribute('href') : null,
        painted: box.width > 0 && box.height > 0 && bbox.width > 0 && bbox.height > 0, overflow: n.scrollWidth > n.clientWidth + 1 };
    }));
    const cards = await readCards(spring ? fallback : page);
    if (spring) {
      const gate = require('./check_sw2_frontdoors.cjs');
      await gate.springFeatureCheck(page, fallback, origin, {}, await gate.springBoards(page, origin));
      const appearance = ({key, badge, byline, painted, overflow, link}) => ({key, badge, byline, painted, overflow, link});
      assert.deepEqual((await readCards(page)).map(appearance), cards.map(appearance),
        'Both versions show the same named pathways, bylines and Science hub links without clipping');
    }
    const names = fixtures.pathways.pathways.map(p => p.name);
    const record = fixtures.appendix.homePathways;
    assert.deepEqual(record.map(r => r.key), names, 'MEASUREMENT INVALID: the byline record and pathway-definitions.json name the same pathways in the same order');
    assert.deepEqual(cards.map(c => c.key), names, 'the flagship strip carries BUILD, GROW, LAUNCH in that order');
    const catalogue = await (await page.request.get(origin + '/Lessons/resources.json')).json();
    const rows = new Map(catalogue.filter(r => String(r.type || '').toLowerCase() === 'lesson').map(r => [decodeURIComponent('/Lessons/' + (r.file || r.url || '')), r]));
    const rules = fixtures.relocations.lessonRows; const subjects = new Set(); const onHub = []; let order = null;
    // Count the lesson and every member of its own pack, including Classroom HTML.
    // Check the built files independently of the page, even when the lesson links to its hub.
    const checkPack = (card, row) => {
      const root = path.resolve(__dirname, 'output/education-lessons');
      const lesson = path.resolve(root, row.file || row.url);
      assert(lesson.startsWith(root + path.sep), 'The lesson belongs to the built Lessons tree');
      const folder = path.dirname(lesson), prefix = path.parse(lesson).name + '_';
      const files = fs.readdirSync(folder, { withFileTypes: true })
        .filter(e => e.isFile() && e.name.startsWith(prefix) && !/\.(jpe?g|png|gif|svg|webp)$/i.test(e.name))
        .map(e => '/Lessons/' + path.relative(root, path.join(folder, e.name)).split(path.sep).join('/')).sort();
      assert.ok(1 + files.length >= fixtures.appendix.homeFlagship.badgesPerCard, 'Incomplete flagship pack on ' + card.key);
      assert.equal(card.badges, 1 + files.length, 'Exact badge count on ' + card.key);
      assert.deepEqual(card.members.map(h => decodeURIComponent(h)), files, 'Exact pack links in order on ' + card.key);
    };
    for (const [i, c] of cards.entries()) {
      // Public pathway words (owner, 22 and 23 Nov 2026): the badge shows the display name, typed here, never the record name.
      assert.equal(c.badge, ['BASE', 'TRACK', 'SUMMIT'][i], 'pathway badge for ' + c.key + ' is its public display name');
      assert.notEqual(c.badge, names[i], 'pathway badge for ' + c.key + ' must not show the record name');
      assert.equal(c.byline, record[i].byline, 'byline for ' + c.key + ' is byte-equal to the owner words of record');
      assert.ok(c.painted, 'flagship card ' + c.key + ' and its byline are painted');
      assert.ok(!c.overflow, 'flagship card ' + c.key + ' does not overflow');
      assert.ok(c.lessonFirst, 'the lesson badge comes first on ' + c.key);
      assert.equal((await page.request.get(origin + c.lesson)).status(), 200, 'the lesson badge of ' + c.key + ' answers 200');
      if (c.lesson === c.link) {
        // vb-3 (a): the badge links the card's subject page ONLY when the lesson file is not in the tree. Find the card's
        // registry lesson independently (its subject page, its pathway, the card's week label in the lesson order)
        // and require that its file really answers 404.
        order = order || await (await page.request.get(origin + '/Lessons/assets/catalogue/lesson-order.json')).json();
        const slug = new URL(c.link, origin).searchParams.get('subject');
        const due = [...rows.values()].filter(r => rules.cardOf(r) === slug && rules.tierOf(r) === c.key
          && (((order.entries || {})[r.file || r.url] || {}).weeks || []).some(w => w && w.label === c.week));
        assert.equal(due.length, 1, 'MEASUREMENT INVALID: the ' + c.key + ' card of week ' + JSON.stringify(c.week) + ' has exactly one registry lesson on ' + slug);
        assert.equal((await page.request.get(origin + '/Lessons/' + encodeURI(due[0].file || due[0].url))).status(), 404,
          'vb-3 (a): the lesson badge of ' + c.key + ' links the card\'s subject page only when its lesson file answers 404');
        checkPack(c, due[0]);
        onHub.push(c.key); continue;
      }
      const row = rows.get(decodeURIComponent(new URL(c.lesson, origin).pathname));
      assert.ok(row, 'the lesson badge of ' + c.key + ' is a registry lesson row');
      assert.equal(rules.tierOf(row), c.key, 'the lesson badge of ' + c.key + ' is on that pathway');
      assert.equal(c.link, '/Lessons/subject.html?subject=' + rules.cardOf(row), 'the card link of ' + c.key + ' is its row\'s subject page');
      checkPack(c, row);
      subjects.add(rules.cardOf(row));
    }
    assert.ok(subjects.size <= 1 && new Set(cards.map(c => c.link)).size === 1, 'one topic, three pathways: the three cards are on one subject page');
    const stripText = ((spring ? await fallback.locator('main #pathways').innerText() + '\n' : '') +
      await page.locator('main #pathways').innerText()).toLowerCase();
    const hits = fixtures.pathways.forbidden.filter(w => stripText.includes(String(w).toLowerCase()));
    assert.deepEqual(hits, [], 'forbidden terms in the flagship strip');
    return { pathways: cards.length, badges: cards.map(c => c.badges), lessonOnHubPage: onHub, springFeature: spring };
  });

  for (const route of ['/', ...PUPIL_ROUTES.filter(r => r !== '/')]) {
    await check(`money ${route}`, async () => {
      await goto(page, route);
      const text = await bodyText(page);
      const money = { pound: (text.match(/£/g) || []).length, kofi: await page.locator('a[href*="ko-fi" i]').count(), mailto: await page.locator('a[href^="mailto:"]').count(), donate: (text.match(/donat/gi) || []).length };
      assert.deepEqual(money, { pound: 0, kofi: 0, mailto: 0, donate: 0 }, 'Money on ' + route);
      const commission = await page.locator('a[href^="/commission/"]').evaluateAll(n => n.map(a => a.textContent.trim()));
      assert.equal(commission.filter(t => t === 'Commission a resource').length, 0, 'SW2 H: the commission offer stays on its own page');
      if (route !== '/') assert.deepEqual(commission, [], 'No commission action on pupil pages');
      return money;
    });
    await check(`third-party ${route}`, async () => {
      const start = requests.length; await goto(page, route);
      await page.locator(MENU + ' > summary').click(); await page.waitForTimeout(300); await page.keyboard.press('Escape');
      const off = [...new Set(requests.slice(start).filter(u => !u.startsWith(origin + '/') && !u.startsWith('data:')))];
      assert.deepEqual(off, [], 'Requests off the education origin on ' + route);
      return { requests: requests.length - start };
    });
  }

  await check('consent /', async () => {
    const source = await (await page.request.get(origin + '/assets/usage-client.js')).text();
    const keyMatch = source.match(/KEY = '([^']+)'/); assert(keyMatch, 'usage-client.js names its storage key');
    assert.equal(keyMatch[1], fixtures.consent.storageKey, 'Storage key unchanged');
    for (const ev of fixtures.consent.events) assert(source.includes(ev + ':'), 'Event name present in usage-client.js: ' + ev);
    assert(source.includes("'" + fixtures.consent.endpoint + "'") || source.includes(fixtures.consent.endpoint), 'Ingest endpoint name unchanged');
    const raw = await (await page.request.get(origin + '/')).text();
    assert.match(raw, /<p data-usage-choice-status role="status"><\/p>/, 'The status line is empty in the static page; only the client paints it');
    const config = await (await page.request.get(origin + '/data/usage-config.json')).json();
    await context.clearCookies(); await goto(page, '/');
    await page.evaluate(() => localStorage.clear()); await page.reload({ waitUntil: 'load' }); await settle(page);
    const bar = page.locator('#usage-statistics');
    const lines = await bar.locator('.usage-bar-line').evaluateAll(n => n.map(p => p.textContent.trim()));
    assert.deepEqual(lines, ['Optional usage statistics — off until you allow it.', 'Read what is counted.'], 'Consent bar lines');
    assert.equal(await bar.locator('a').getAttribute('href'), fixtures.consent.privacyAnchor, 'Privacy anchor unchanged');
    const allow = bar.getByRole('button', { name: 'Allow', exact: true }), deny = bar.getByRole('button', { name: 'Keep off', exact: true });
    for (const b of [bar.locator('a'), allow, deny]) { const box = await b.boundingBox(); assert(box && box.width >= 44 && box.height >= 44, 'Consent control is 44px'); }
    await page.waitForFunction(() => (document.querySelector('[data-usage-choice-status]') || {}).textContent);
    const status = await bar.locator('[data-usage-choice-status]').innerText();
    if (!config.enabled) { assert.match(status, /not active/, 'Inactive service → the not-active sentence'); assert(await allow.isDisabled(), 'Allow disabled while inactive'); }
    else assert.doesNotMatch(status, /not active/, 'Active service → no not-active sentence');
    await deny.click();
    assert.equal(await page.evaluate(k => localStorage.getItem(k), fixtures.consent.storageKey), 'deny', 'Keep off writes deny');
    assert.equal(await deny.getAttribute('aria-pressed'), 'true');
    await page.reload({ waitUntil: 'load' }); await settle(page);
    assert.equal(await page.locator('[data-usage-choice="deny"]').getAttribute('aria-pressed'), 'true', 'Refusal persists');
    // Positive control: an enabled config makes Allow live and Allow writes allow.
    const enabled = { ...config, enabled: true, allowed_origins: [...(config.allowed_origins || []), origin] };
    await page.route(origin + '/data/usage-config.json', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(enabled) }));
    await page.reload({ waitUntil: 'load' }); await settle(page);
    await page.waitForFunction(() => !document.querySelector('[data-usage-choice="allow"]').disabled);
    const liveStatus = await page.locator('[data-usage-choice-status]').innerText();
    assert.doesNotMatch(liveStatus, /not active/, 'With an enabled config the not-active sentence is not painted');
    await page.locator('[data-usage-choice="allow"]').click();
    assert.equal(await page.evaluate(k => localStorage.getItem(k), fixtures.consent.storageKey), 'allow', 'Allow writes allow');
    await page.unroute(origin + '/data/usage-config.json');
    await page.evaluate(k => localStorage.removeItem(k), fixtures.consent.storageKey);
    return { serviceEnabled: !!config.enabled, status, liveStatus };
  });

  await check('claims (R3/R4) on every served audience route', async () => {
    // R3: no served audience page states an absolute the estate cannot hold — the list is
    // data/banned-claims.json and nowhere else (MEASUREMENT INVALID if it is empty).
    // R4: the teacher page carries the record's safety line (noteTitle + note) verbatim.
    const claims = JSON.parse(fs.readFileSync(path.join(siteRoot, 'data/banned-claims.json'), 'utf8'));
    const banned = (claims.banned || []).filter(Boolean);
    assert(banned.length > 0, 'MEASUREMENT INVALID: data/banned-claims.json declares no banned strings');
    const record = JSON.parse(fs.readFileSync(path.join(siteRoot, 'data/audience-homepages.json'), 'utf8')).audiences;
    const routes = [...Object.values(record).map(a => a.route), '/for/governors-trustees/'];
    const hits = [];
    for (const route of routes) {
      await goto(page, route);
      const text = (await bodyText(page)).toLowerCase();
      for (const b of banned) if (text.includes(b.toLowerCase())) hits.push(route + ': ' + b);
    }
    assert.deepEqual(hits, [], 'Banned absolutes on served audience routes');
    await goto(page, '/for/teachers/');
    const text = (await bodyText(page)).replace(/\s+/g, ' ');
    const t = record.teachers;
    assert(t.noteTitle && t.note, 'MEASUREMENT INVALID: the record has no teacher safety line');
    assert(text.includes(t.noteTitle) && text.includes(t.note.replace(/\s+/g, ' ')), 'The teacher page carries the record safety line and its title verbatim');
    return { routes: routes.length, banned: banned.length };
  });

  if (!mutation) await check('SW2 H/U front doors', async () => require('./check_sw2_frontdoors.cjs').verify({page, origin, rules: fixtures.relocations.lessonRows, record: JSON.parse(fs.readFileSync(path.join(siteRoot, 'data/audience-homepages.json'), 'utf8'))}));

  if (!mutation && GATED.includes('/resources/')) await check('edud2-discovery', async () => require('./check_edud2_discovery.cjs').verify({page, origin}));
  if (!mutation && GATED.includes('/resources/')) await check('resources-packs', async () => require('./check_sw2_resources.cjs').verify({page, origin, rules: fixtures.relocations.lessonRows, archive}));
  if (GATED.includes('/resources/')) await check('resources', async () => {
    // Appendix A §RESOURCES on the built page: pills (no Type pill — kind scored below 18/20),
    // replaceState params, "This half-term first", one card per key with its chips, the sheet
    // (focus trapped, Esc/× close, focus returns to the opener, drift note where flagged),
    // lessons in the search, the empty state, and 44px with the sheet open.
    const spine = await (await page.request.get(origin + '/Lessons/data/calendar-spine.json')).json();
    const HT = ['Autumn 1', 'Autumn 2', 'Spring 1', 'Spring 2', 'Summer 1', 'Summer 2'];
    const day = new Date().toISOString().slice(0, 10);
    const blocks = HT.map(l => spine.blocks[l]).filter(Boolean).map(b => ({ label: b.label, start: spine.weekStarts[String(b.abs[0])] }));
    let current = null; for (let i = 0; i < blocks.length; i++) { const end = blocks[i + 1] ? blocks[i + 1].start : '9999'; if (day >= blocks[i].start && day < end) current = blocks[i].label; }
    const catalogue = await (await page.request.get(origin + '/Lessons/resources.json')).json();
    const nonLessonKeyed = catalogue.filter(r => !/^(lesson|game)$/i.test(String(r.type || '')) && r.halfTerm);
    await goto(page, '/resources/'); await page.waitForFunction(() => document.querySelectorAll('#unitGrid .unit').length > 0);
    assert.equal(await page.locator('#rxTypes, select[name="type"]').count(), 0, 'No Type pill');
    for (const sel of ['#rxSubs', '#rxPath']) { const box = await page.locator(sel).boundingBox(); assert(box && box.height >= 44, sel + ' is 44px'); }
    const cards = await page.locator('#unitGrid .unit').count();
    assert.equal(await page.locator('#rxCount').innerText(), `${cards} unit packs`, 'Count is derived from the cards');
    assert(cards > 0 && cards <= nonLessonKeyed.length, 'One card per key present in the non-lesson rows');
    const firstHT = (await page.locator('#unitGrid .unit h3').first().innerText()).split(' · ')[0];
    if (current && (await page.locator('#orderNote').isVisible())) assert.equal(firstHT, current, 'This half-term first');
    for (const card of await page.locator('#unitGrid .unit').all()) {
      const chips = card.locator('.chips a.chip, .chips button.chip');
      assert((await chips.count()) >= 1, 'Every card carries a file chip or the sheet control');
      for (const c of await chips.all()) { const b = await c.boundingBox(); assert(b && b.height >= 44, 'Card chip is 44px'); }
      assert((await card.locator('.chips a.chip').count()) <= 3, 'At most three direct file chips');
    }
    // sheet: open the first card's control, focus on the close control, Esc returns focus to the opener
    const opener = page.locator('#unitGrid .unit .chip.more').first(); await opener.click();
    assert(await page.locator('#rxSheet').evaluate(d => d.open), 'Sheet opens');
    assert(await page.evaluate(() => document.activeElement === document.getElementById('sheetClose')), 'Focus lands on the close control');
    const heads = await page.locator('#rxSheet .sheet-sec h3').evaluateAll(n => n.map(h => h.textContent.trim()));
    assert(heads.includes('Lesson packs'), 'Companion files are grouped in Lesson packs'); assert(heads.every(h => fixtures.appendix.resourcesSheet.includes(h)), 'Only the ordered resource sheet sections render');
    const keyId = await opener.getAttribute('data-key'); const [card, tier, halfTerm, unit] = keyId.split('|');
    const flagged = nonLessonKeyed.filter(r => r.packRevisionDrift && r.halfTerm === halfTerm && fixtures.relocations.lessonRows.cardOf(r) === card && (fixtures.relocations.lessonRows.tierOf(r) || '') === tier && (r.unit || '') === unit).length;
    assert.equal(await page.locator('#rxSheet .drift').count(), flagged, 'Drift note exactly where flagged');
    if (flagged) assert.equal(await page.locator('#rxSheet .drift').first().innerText(), fixtures.appendix.resourcesDrift);
    const sheetSmall = await page.evaluate(() => [...document.querySelectorAll('#rxSheet a[href], #rxSheet button')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).filter(e => { const r = e.getBoundingClientRect(); return r.width < 44 || r.height < 44; }).map(e => e.textContent.trim().slice(0, 30)));
    assert.deepEqual(sheetSmall, [], '44px targets with the sheet open');
    await page.keyboard.press('Escape'); await page.waitForTimeout(100);
    assert(!(await page.locator('#rxSheet').evaluate(d => d.open)), 'Esc closes the sheet');
    assert(await opener.evaluate(el => el === document.activeElement), 'Focus returns to the opener');
    await opener.click(); await page.locator('#sheetClose').click(); assert(await opener.evaluate(el => el === document.activeElement), '× closes and returns focus');
    // pills drive replaceState
    await page.locator('#rxSubs').selectOption('science'); await page.waitForTimeout(150);
    assert.equal(new URL(page.url()).searchParams.get('subject'), 'science', 'Subject pill writes ?subject=');
    assert((await page.locator('#unitGrid .unit').evaluateAll(n => n.every(c => c.classList.contains('science')))), 'Subject pill filters the cards');
    await page.locator('#rxPath').selectOption('BUILD'); await page.waitForTimeout(150);
    assert.equal(new URL(page.url()).searchParams.get('pathway'), 'BUILD', 'Pathway pill writes ?pathway=');
    // Whole-school documents and lessons in the search
    await goto(page, '/resources/'); await page.waitForFunction(() => document.querySelectorAll('#unitGrid .unit').length > 0);
    assert((await page.locator('#documents h2').evaluateAll(n => n.map(h => h.textContent.trim()))).includes('Whole-school documents'), 'Whole-school documents rendered');
    const lesson = catalogue.find(r => String(r.type || '').toLowerCase() === 'lesson' && r.title && r.title.length > 12);
    await page.locator('#rxSearch').fill(lesson.title.slice(0, 12)); await page.waitForTimeout(400);
    assert(await page.locator('#lessons').isVisible() && (await page.locator('#lessonList a[href]').count()) > 0, 'Lessons stay in the search');
    // empty state
    await page.locator('#rxSearch').fill('zzqx-no-such-pack'); await page.waitForTimeout(400);
    assert(await page.locator('#empty').isVisible(), 'Empty state renders'); assert.equal(await page.locator('#empty p').innerText(), 'No packs match.');
    const clear = page.locator('#rxClear'); const cb = await clear.boundingBox(); assert(cb && cb.height >= 44, 'Clear filters is 44px');
    await clear.click(); await page.waitForTimeout(200);
    assert.equal(new URL(page.url()).search, '', 'Clear filters clears the params'); assert((await page.locator('#unitGrid .unit').count()) === cards, 'Cards return');
    // ?type= is read and ignored, and the page says why
    await goto(page, '/resources/?type=Teacher'); await page.waitForFunction(() => document.querySelectorAll('#unitGrid .unit').length > 0);
    assert.deepEqual(await page.locator('#pillars [data-kind-note]').allInnerTexts(), [fixtures.appendix.derivedNotes.kindDiscarded, fixtures.appendix.derivedNotes.kindDiscarded], 'The kind note is on the pillars');
    return { cards, current, firstHT, flaggedInFirstKey: flagged, keyedRows: nonLessonKeyed.length };
  });

  await check('brand mark /', async () => {
    await goto(page, '/');
    const images = await page.locator(HEADER + ' img, main img').evaluateAll(n => n.map(i => ({ src: (i.getAttribute('src') || '').slice(0, 40), w: i.naturalWidth, h: i.naturalHeight, complete: i.complete })));
    // J93 replaces the EDU-HERO-20260915 hero artwork: the one picture in <main> is the emblem, the same
    // approved brand mark the header carries (its bytes are pinned elsewhere); no hero is left behind.
    const headerMark = await page.locator(HEADER + ' img').evaluateAll(n => n.map(i => i.getAttribute('src')));
    const mainImages = await page.locator('main img').evaluateAll(n => n.map(i => i.getAttribute('src')));
    assert.equal(headerMark.length, 1, 'One brand mark in the header');
    assert.deepEqual(mainImages, headerMark, 'The one picture in <main> is the approved brand mark the header carries');
    assert.equal(await page.locator('[data-hero-source], [data-hero-sha]').count(), 0, 'The retired hero artwork is not on the homepage');
    for (const i of images) assert(i.complete && i.w > 0 && i.h > 0, 'Image decodes: ' + JSON.stringify(i));
    return images;
  });

  // J93 (uz-6 (h)): the four door cards replace the hero. The routes and labels are the record's
  // (data/audience-homepages.json, by the keys ux2/appendix-a-site.json homeDoors names, in order);
  // the bylines are the owner's words of spec §6, byte-equal; each door is painted and answers 200.
  await check('doors /', async () => {
    await goto(page, '/');
    const record = JSON.parse(fs.readFileSync(path.join(siteRoot, 'data/audience-homepages.json'), 'utf8')).audiences;
    const doors = await page.locator('main a.home-door-card').evaluateAll(n => n.map(a => { const r = a.getBoundingClientRect(); return { href: a.getAttribute('href'), label: ((a.querySelector('h3') || {}).textContent || '').trim(), byline: ((a.querySelector('.home-door-byline') || {}).textContent || '').trim(), painted: r.width > 0 && r.height > 0 }; }));
    const expected = fixtures.appendix.homeDoors;
    assert.equal(doors.length, expected.length, 'The homepage carries the ' + expected.length + ' doors of record');
    expected.forEach((d, i) => {
      const entry = record[d.key];
      assert(entry && entry.route && entry.label, 'MEASUREMENT INVALID: the audience record has no door entry ' + d.key);
      assert.equal(doors[i].href, entry.route, 'Door ' + (i + 1) + ' is the record route of ' + d.key);
      assert.equal(doors[i].label, entry.label, 'Door ' + (i + 1) + ' carries the record label of ' + d.key);
      assert.equal(doors[i].byline, d.byline, 'Door ' + (i + 1) + ' byline is byte-equal to the owner words of record');
      assert(doors[i].painted, 'Door ' + (i + 1) + ' is painted');
    });
    for (const d of doors) assert.equal((await page.request.get(origin + d.href)).status(), 200, 'Door route answers 200: ' + d.href);
    return { doors: doors.map(d => d.href) };
  });

  await check('tiles equal the Lessons hub cards', async () => {
    await goto(page, '/');
    // J93: the homepage tiles are a.home-subject-tile (the [data-subject-tiles] strip is gone from /).
    const homeTiles = await page.locator('main a.home-subject-tile').evaluateAll(n => n.map(a => ({ slug: new URL(a.href).searchParams.get('subject'), path: new URL(a.href).pathname,
      name: ((a.querySelector('h3') || {}).textContent || '').trim(), count: ((a.querySelector('.home-subject-count strong') || {}).textContent || '').trim(),
      halfTerms: [...a.querySelectorAll('.home-halfterm-strip li')].map(li => li.textContent.trim()) })));
    const tiles = homeTiles.map(t => t.slug);
    await goto(page, '/Lessons/');
    await page.waitForFunction(() => document.querySelectorAll('.scard[data-card]').length > 0);
    const cards = await page.locator('.scard[data-card]').evaluateAll(n => n.map(c => c.dataset.card));
    const cardNames = Object.fromEntries(await page.locator('.scard[data-card]').evaluateAll(n => n.map(c => [c.dataset.card, ((c.querySelector('h3') || {}).textContent || '').trim()])));
    // The hub's own rule, run by the hub's own script on its own page: distinctLessons over each card.
    const hub = await page.evaluate(async () => {
      const H = window.MBM_HUB; if (!H || typeof H.loadAll !== 'function' || typeof H.cardsFromRows !== 'function' || typeof H.distinctLessons !== 'function') return null;
      const state = await H.loadAll();
      return { counts: Object.fromEntries(H.cardsFromRows(state.rows).map(c => [c.slug, String(H.distinctLessons(c.rows))])), halfTerms: Array.isArray(H.HALF_TERMS) ? H.HALF_TERMS.slice() : null };
    });
    assert(hub && hub.halfTerms, 'MEASUREMENT INVALID: the Lessons hub exposes no MBM_HUB count rule');
    assert.deepEqual(tiles, cards.filter(slug => !slug.startsWith('x-')), 'Homepage features the four real subject groups; the full catalogue remains behind View all');
    assert(homeTiles.every(t => t.path === '/Lessons/subject.html'), 'Each homepage tile opens its subject page');
    assert.deepEqual(homeTiles.map(t => t.name.toUpperCase()), tiles.map(s => String(cardNames[s]).toUpperCase()), 'Each tile is named as its hub card');
    assert.deepEqual(homeTiles.map(t => t.count), tiles.map(s => hub.counts[s]), 'Each tile count is the hub\'s own distinctLessons over that card');
    for (const t of homeTiles) assert.deepEqual(t.halfTerms, hub.halfTerms, 'The half-term strip of ' + t.slug + ' is the hub\'s HALF_TERMS');
    // SW2 U supersedes the triad/pathway links with the same subject tiles.
    for (const route of ['/for/teachers/', '/for/pupils/']) {
      await goto(page, route);
      const audienceTiles = await page.locator('[data-subject-tiles] a').evaluateAll(n => n.map(a => new URL(a.href).searchParams.get('subject')));
      assert.deepEqual(audienceTiles, cards, 'Audience subject tiles equal the actual hub cards: ' + route);
    }
    return { tiles, counts: homeTiles.map(t => t.count) };
  });

  // J93 (uz-6 (f), LD3): there is no Education updated feed, so the homepage carries neither the
  // "Added this half-term" rail nor the draft's What's new section (the whole section is omitted, its
  // items are never bound to Play data). The rail the old case compared / with is still the Lessons
  // hub's own: present, under its Appendix A heading, with its rows.
  await check('added this half-term stays on the hub; / carries no update feed', async () => {
    await goto(page, '/');
    const home = await page.evaluate(() => ({ added: document.querySelectorAll('#added, #added-rail, #added-h').length, whatsNew: document.querySelectorAll('#whats-new, .home-update-item, [data-slot^="manifest.updated"]').length, script: [...document.scripts].filter(s => /added-this-half-term/.test(s.src || '')).length }));
    assert.deepEqual(home, { added: 0, whatsNew: 0, script: 0 }, 'No update feed on the homepage');
    await goto(page, '/Lessons/');
    await page.waitForFunction(() => document.querySelectorAll('.scard[data-card]').length > 0);
    const hub = await page.evaluate(() => { const a = document.getElementById('added'); return { present: !!a, hidden: a ? a.hidden : null, heading: ((document.getElementById('added-h') || {}).textContent || '').trim(), rows: document.querySelectorAll('#added-rail .acard').length }; });
    assert(hub.present, 'The Lessons hub still carries its Added this half-term rail');
    if (!hub.hidden) {
      assert([...fixtures.appendix.homeAdded, ...fixtures.appendix.homeAddedFallback].includes(hub.heading), 'The hub rail keeps its Appendix A heading');
      assert(hub.rows > 0, 'A shown hub rail has rows');
    }
    return { home, hub: { hidden: hub.hidden, rows: hub.rows } };
  });

  // Ruling 21 Dec (option A): the Lessons hub search also lists matching Spring 1 boards in their own
  // labelled list, from the Quick find rows. The board and title are read from the committed table
  // (spring-1/subject-boards.js), never typed here. Empty and nonsense queries show no list.
  await check('Spring 1 boards beside the hub search', async () => {
    const rows = springRows();
    assert(rows.length > 0 && Array.isArray(rows[0]), 'MEASUREMENT INVALID: the Spring 1 table has rows');
    const [code, , , , , title] = rows[0];
    const route = '/spring-1/' + code + '/';
    await goto(page, '/Lessons/');
    await page.waitForSelector('#hub-spring-boards', { state: 'attached' });
    assert.equal(await page.locator('#search').count(), 1, 'The hub keeps its one #search control');
    const body = page.locator('#hub-spring-boards .hub-spring-body');
    await page.fill('#search', title);
    const link = page.locator('#hub-spring-list a[href="' + route + '"]');
    await link.waitFor({ state: 'visible' });
    const shown = await page.evaluate(() => ({
      heading: (document.getElementById('hub-spring-heading') || {}).textContent,
      label: document.getElementById('hub-spring-list').getAttribute('aria-label'),
      live: document.getElementById('hub-spring-status').getAttribute('aria-live'),
      status: document.getElementById('hub-spring-status').textContent.trim(),
      items: document.querySelectorAll('#hub-spring-list li').length,
    }));
    assert.equal(shown.heading, 'Spring 1 boards', 'The list has its own heading');
    assert(shown.label, 'The list is labelled');
    assert.equal(shown.live, 'polite', 'Results are announced politely');
    assert(shown.status, 'The result count is announced');
    assert(shown.items >= 1 && shown.items <= 8, 'At most eight boards are listed');
    await link.focus();
    assert(await link.evaluate(a => document.activeElement === a), 'The board link takes keyboard focus');
    assert.equal((await page.request.get(origin + route)).status(), 200, 'The board answers 200: ' + route);
    await page.fill('#search', '');
    await body.waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#hub-spring-list li').count(), 0, 'An empty query shows no list');
    await page.fill('#search', 'zzqx nonesuch board');
    await page.waitForTimeout(900);
    assert(await body.isHidden(), 'A query with no match shows no list');
    assert.equal(await page.locator('#hub-spring-list li').count(), 0, 'A query with no match lists nothing');
    return { code, items: shown.items, status: shown.status };
  });

  // Ruling 21 Dec (evening (1), (2)): on / and /main/, with the clock pinned to each teaching week,
  // the Science feature (#pathways), the lesson finder's first board and the subject cards' half-term
  // all follow the date. Week 2 BASE (SCI_BUILD_S1_W02, no suffix) is the case that once fell back.
  await check('Front page by date', async () => {
    const dated = await context.newPage(); dated.setDefaultTimeout(20000);
    const weeks = [], terms = [];
    const termMarks = p => p.locator('main ul.home-halfterm-strip').evaluateAll(us => us.map(u => [...u.querySelectorAll('li')]
      .filter(li => li.hasAttribute('data-current-term') || li.hasAttribute('aria-current'))
      .map(li => [li.textContent.trim(), li.getAttribute('data-current-term'), li.getAttribute('aria-current')])));
    try {
      const wednesdays = ['2027-01-06', '2027-01-13', '2027-01-20', '2027-01-27', '2027-02-03', '2027-02-10'];
      for (const route of ['/', '/main/']) {
        for (let i = 0; i < wednesdays.length; i++) {
          const week = String(i + 1);
          await dated.clock.setFixedTime(new Date(wednesdays[i] + 'T10:00:00Z'));
          await dated.goto(origin + route);
          await dated.locator('main #pathways[data-feature="spring-1"]').waitFor({ state: 'attached' });
          const stamps = await dated.locator('main #pathways .home-pathway-week').evaluateAll(es => es.map(e => e.textContent.trim()));
          assert.deepEqual(stamps, Array(3).fill('Spring 1 · Week ' + week), '#pathways shows the teaching week: ' + route + ' ' + wednesdays[i]);
          const first = dated.locator('.fb-cards a').first();
          await first.waitFor({ state: 'visible' });
          const lead = await first.evaluate(a => ({ code: a.pathname.split('/')[2], week: (a.querySelector('div:last-child span') || {}).textContent }));
          assert.equal(lead.week, 'Week ' + week, 'The lesson finder leads with the #pathways week: ' + route + ' week ' + week + ' (' + lead.code + ')');
          assert.match(lead.code, new RegExp('_S1_W0' + week + '(?:_|$)'), 'The first board is from week ' + week + ': ' + route);
          weeks.push(route + ' W' + week + ' ' + lead.code);
        }
      }
      for (const [day, term] of [['2026-12-20', 'Autumn 2'], ['2027-01-05', 'Spring 1'], ['2027-01-20', 'Spring 1'], ['2027-02-24', 'Spring 2']]) {
        for (const route of ['/', '/main/']) {
          await dated.clock.setFixedTime(new Date(day + 'T10:00:00Z'));
          await dated.goto(origin + route);
          const marks = await termMarks(dated);
          assert.equal(marks.length, 4, 'Four subject cards carry a half-term strip: ' + route);
          assert.deepEqual(marks, Array(4).fill([[term, 'true', 'step']]), 'On ' + day + ' each subject card marks ' + term + ' only: ' + route);
          terms.push(route + ' ' + day + ' ' + term);
        }
      }
    } finally { await dated.close(); }
    for (const route of ['/', '/main/']) {
      await fallback.goto(origin + route);
      assert.deepEqual(await termMarks(fallback), Array(4).fill([['Spring 1', 'true', 'step']]), 'With no script each subject card marks Spring 1: ' + route);
    }
    return { weeks: weeks.length, terms };
  });

  // Ruling 21 Dec (22:10): the calendar spine is the one source of term dates. The build writes each start on
  // the page; the scripts read it. Moving the written start moves the week, no script types its own Spring date,
  // and the hub's own boundary (subject-boards.js) must agree with the calendar.
  await check('Term dates from the calendar', async () => {
    const start = await fallback.goto(origin + '/').then(() => fallback.locator('main ul.home-halfterm-strip').first()
      .locator('li', { hasText: 'Spring 1' }).getAttribute('data-term-start'));
    assert.match(start, /^\d{4}-\d{2}-\d{2}$/, 'The page carries the Spring 1 start');
    const day = 86400000, first = Date.parse(start + 'T00:00:00Z');
    const iso = ms => new Date(ms).toISOString().slice(0, 10);
    const typed = async path => [...(await (await fallback.request.get(origin + path)).text())
      .matchAll(/Date\.UTC\((\d{4}), ?(\d{1,2}), ?(\d{1,2})\)/g)].map(m => iso(Date.UTC(+m[1], +m[2], +m[3])));
    for (const path of ['/assets/shared-navigation.js', '/assets/home.js']) assert.deepEqual(await typed(path), [], 'No typed term date: ' + path);
    const hub = await typed('/spring-1/subject-boards.js');
    assert(hub.length > 0 && hub.every(d => d === start || d === iso(first + day)), 'The hub week boundary is the calendar start or the first teaching day: ' + hub);
    const moved = await context.newPage(); moved.setDefaultTimeout(20000);
    const stamp = async () => (await moved.locator('main #pathways[data-feature="spring-1"] .home-pathway-week').first().textContent()).trim();
    try {
      await moved.clock.setFixedTime(new Date(first + 16 * day + 36000000));
      await moved.goto(origin + '/');
      assert.equal(await stamp(), 'Spring 1 · Week 3', 'Sixteen days in is Week 3');
      await moved.route(u => u.origin === origin && u.pathname === '/', async route => {
        const response = await route.fetch();
        await route.fulfill({ response, body: (await response.text()).split('data-term-start="' + start + '"').join('data-term-start="' + iso(first + 7 * day) + '"') });
      });
      await moved.goto(origin + '/');
      assert.equal(await stamp(), 'Spring 1 · Week 2', 'A start one week later moves the front page back one week');
    } finally { await moved.close(); }
    return { start, hub };
  });

  // Ruling 21 Dec (22:10): "week 3" means Week 3, and one unreadable tile costs one lesson, not the finder.
  await check('Lesson finder', async () => {
    const finder = await context.newPage(); finder.setDefaultTimeout(20000);
    const box = finder.locator('#board-picker'), status = box.locator('[role=status]');
    const count = async text => { await box.locator('#board-query').fill(text); return Number((await status.innerText()).match(/^(\d+) lessons?$/)?.[1] || 0); };
    try {
      await finder.goto(origin + '/');
      await box.waitFor();
      const tiles = await finder.evaluate(async () => [...new DOMParser().parseFromString(await (await fetch('/spring-1/')).text(), 'text/html')
        .querySelectorAll('a.tile[data-code]')].map(a => ({ week: a.dataset.week, subject: a.dataset.subject })));
      assert.equal(await count(''), tiles.length, 'With nothing typed the finder offers every board on the hub');
      for (const n of ['1', '2', '3', '4', '5', '6']) {
        const due = tiles.filter(t => t.week === n).length;
        for (const text of ['week ' + n, 'Week ' + n, 'wk ' + n, 'w' + n, 'W0' + n]) {
          assert.equal(await count(text), due, '"' + text + '" finds that week only');
          const weeks = await box.locator('.fb-cards a > div:last-child span').allInnerTexts();
          assert(weeks.length && weeks.every(w => w === 'Week ' + n), '"' + text + '" shows ' + weeks);
        }
        assert.equal(await count('science week ' + n), tiles.filter(t => t.week === n && t.subject === 'Science').length, 'Subject and week together: ' + n);
      }
      assert.equal(await count('week 7'), 0, 'There is no Week 7');
      await finder.route(u => u.origin === origin && u.pathname === '/spring-1/', async route => {
        const response = await route.fetch();
        await route.fulfill({ response, body: (await response.text()).replace(/(<a\b[^>]*data-code=")[^"]+"/, '$1not a code"') });
      });
      await finder.goto(origin + '/');
      await box.waitFor();
      assert.equal(await count(''), tiles.length - 1, 'One unreadable tile leaves the rest');
      return { boards: tiles.length };
    } finally { await finder.close(); }
  });

  // Owner, 21 Dec 23:04: the 174 boards can be found, and each one leads to the lesson before and after it.
  // The order comes from the board table (spring-1/subject-boards.js), never typed here.
  await check('Spring 1 boards are findable and joined up', async () => {
    const rows = springRows();
    const units = new Map();
    for (const row of rows) {
      const [, unit, week, part] = /^([A-Z_]+)_S1_W0(\d)(?:_[PL](\d))?$/.exec(row[0]);
      if (!units.has(unit)) units.set(unit, []);
      units.get(unit).push({ code: row[0], order: week * 10 + Number(part || 1) });
    }
    const want = {};
    for (const line of units.values()) {
      line.sort((a, b) => a.order - b.order);
      line.forEach((b, i) => { want[b.code] = [line[i - 1], line[i + 1]].map(x => x ? '../' + x.code + '/index.html' : null); });
    }
    const joined = await context.newPage(); joined.setDefaultTimeout(20000);
    try {
      await joined.goto(origin + '/for/pupils/');
      const faults = await joined.evaluate(async ({ want, site }) => {
        const read = async route => new DOMParser().parseFromString(await (await fetch(route)).text(), 'text/html');
        const found = (doc, route) => [
          !/noindex/i.test(doc.querySelector('meta[name=robots]')?.content || 'noindex') || route + ' is hidden from search',
          (doc.querySelector('meta[name=description]')?.content || '').length >= 60 || route + ' has no description',
          doc.querySelector('link[rel=canonical]')?.getAttribute('href') === site + route || route + ' has the wrong address of record',
        ].filter(x => x !== true);
        const bad = found(await read('/spring-1/'), '/spring-1/');
        for (const [code, [last, next]] of Object.entries(want)) {
          const route = '/spring-1/' + code + '/', doc = await read(route);
          bad.push(...found(doc, route));
          const link = where => doc.querySelector(where + ' .lesson-link a')?.getAttribute('href') || null;
          if (link('#scr-arrival') !== last) bad.push(route + ' missed-lesson link');
          if (link('#scr-signoff') !== next) bad.push(route + ' next-lesson link');
        }
        return bad;
      }, { want, site: 'https://madebymatt.uk' });
      assert.deepEqual(faults, []);
    } finally { await joined.close(); }
    const map = fs.readFileSync(path.join(siteRoot, 'sitemap.xml'), 'utf8');
    const missing = ['', ...Object.keys(want).map(c => c + '/')].filter(c => !map.includes('/spring-1/' + c + '</loc>'));
    assert.deepEqual(missing, [], 'Boards missing from the sitemap');
    return { boards: rows.length, sequences: units.size };
  });

  // Owner, 21 Dec 23:04: the older decks share one theme (ten accent colours) and the publisher gives every one of
  // them /assets/usage.css. That sheet darkens each accent until white text on it, and the accent as text on white,
  // reach 7:1. Measured on three real decks as published, then on every accent of the three palettes they use.
  await check('Older lesson text is dark enough', async () => {
    const deck = await context.newPage(); deck.setDefaultTimeout(20000);
    const measure = () => {
      const pen = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
      const light = colour => {
        pen.clearRect(0, 0, 1, 1); pen.fillStyle = colour; pen.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...pen.getImageData(0, 0, 1, 1).data].map(v => v / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const ratio = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
      return [...document.querySelectorAll('[data-measure], .controls > button')].map(el => {
        const style = getComputedStyle(el);
        const back = el.dataset.measure === 'text' ? '#fff' : el.dataset.measure === 'dark' ? '#1e293b' : style.backgroundColor;
        return { name: el.dataset.name || el.textContent.trim().slice(0, 30), ratio: Math.round(ratio(style.color, back) * 100) / 100, dark: el.dataset.measure === 'dark' };
      });
    };
    try {
      const catalogue = await (await page.request.get(origin + '/Lessons/resources.json')).json();
      const decks = [];
      for (const row of catalogue.filter(r => String(r.type || '').toLowerCase() === 'lesson')) {
        const route = origin + '/Lessons/' + (row.file || row.url || '');
        const answer = await page.request.get(route); if (!answer.ok()) continue;
        const html = await answer.text();
        if (html.includes('--btn-bg:') && html.includes('class="controls"') && html.includes('/assets/usage.css')) decks.push(route);
        if (decks.length === 3) break;
      }
      assert.equal(decks.length, 3, 'MEASUREMENT INVALID: three older decks to read');
      for (const route of decks) {
        await deck.goto(route, { waitUntil: 'load' });
        const buttons = await deck.evaluate(measure);
        assert(buttons.length > 0, 'MEASUREMENT INVALID: no deck buttons on ' + route);
        const faint = buttons.filter(b => b.ratio < 7);
        assert.deepEqual(faint, [], 'Faint buttons on ' + route);
      }
      const names = ['lo-border', 'task-border', 'scaffold-border', 'aspire-border', 'sc-border', 'ido-border', 'wedo-border', 'btn-bg', 'success', 'error'];
      const palettes = [
        ['#9c27b0', '#eab308', '#38bdf8', '#22c55e', '#f97316', '#7c3aed', '#db2777', '#3b82f6', '#16a34a', '#dc2626'],
        ['#4F869C', '#E1AB32', '#38bdf8', '#22c55e', '#f97316', '#D06438', '#16877A', '#4F869C', '#16a34a', '#dc2626'],
        ['#7a5c9e', '#d8a63b', '#38bdf8', '#4E7A9B', '#D8A63B', '#c9803b', '#4d82a0', '#7a5c9e', '#16a34a', '#dc2626'],
      ];
      for (const palette of palettes) {
        await deck.setContent('<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>Accents</title><style>:root{' +
          names.map((n, i) => '--' + n + ':' + palette[i]).join(';') + '}</style><link rel="stylesheet" href="' + origin + '/assets/usage.css"></head><body><div class="slide">' +
          names.map(n => '<p data-measure="fill" data-name="white on ' + n + '" style="color:#fff;background:var(--' + n + ')">x</p><p data-measure="text" data-name="' + n + ' on white" style="color:var(--' + n + ')">x</p>').join('') +
          '<div class="timer-widget"><p data-measure="dark" data-name="timer on its dark panel" style="color:var(--task-border)">x</p></div></div></body></html>', { waitUntil: 'load' });
        const read = await deck.evaluate(measure);
        assert.equal(read.length, names.length * 2 + 1, 'MEASUREMENT INVALID: every accent is read');
        assert.deepEqual(read.filter(r => r.ratio < (r.dark ? 4.5 : 7)), [], 'Faint accents');
      }
      return { decks: decks.length, accents: names.length * palettes.length };
    } finally { await deck.close(); }
  });

  // Owner, 21 Dec 22:41: My tools is for him only. The main public pages carry no link to it, scripts included.
  await check('My tools is not linked', async () => {
    const open = await context.newPage(); open.setDefaultTimeout(20000);
    const routes = ['/', '/main/', '/tools/', '/teach/', '/resources/', '/for/teachers/', '/for/pupils/', '/Lessons/', '/spring-1/'];
    try {
      for (const route of routes) {
        await open.goto(origin + route);
        if (route === '/' || route === '/main/') await open.locator('#board-picker .fb-cards a').first().waitFor();
        await settle(open);
        const links = await open.locator('a[href*="My_tools" i]').evaluateAll(es => es.map(e => e.getAttribute('href')));
        assert.deepEqual(links, [], route + ' links My tools');
      }
    } finally { await open.close(); }
    return { routes: routes.length };
  });

  // Ruling 21 Dec (evening (3)): pupil search leaves out the Spring 1 boards, so /for/pupils/ carries one
  // static card to /spring-1/, readable with no script, and the boards answer 200.
  await check("Pupils' route to Spring 1", async () => {
    await fallback.goto(origin + '/for/pupils/');
    const card = fallback.locator('main a.fd-shortcut[href="/spring-1/"]');
    assert.equal(await card.count(), 1, 'One Spring 1 card on the pupils page');
    assert(await card.isVisible(), 'The card shows with no script');
    assert.equal((await card.locator('h3').textContent()).trim(), 'Spring 1 lessons', 'The card is named Spring 1 lessons');
    assert.equal((await fallback.request.get(origin + '/spring-1/')).status(), 200, '/spring-1/ answers 200');
    return { href: '/spring-1/' };
  });

  await check('sitemap carries the overlay routes', async () => {
    // The estate's authored sitemaps are the ones robots.txt names (sitemap.xml and
    // audience-sitemap.xml); the union is what a crawler is told about.
    const robots = fs.readFileSync(path.join(siteRoot, 'robots.txt'), 'utf8');
    const files = [...robots.matchAll(/^Sitemap:\s*(\S+)/gm)].map(m => new URL(m[1]).pathname.replace(/^\//, ''));
    assert(files.length >= 1, 'robots.txt names at least one sitemap');
    const locs = [];
    for (const file of files) {
      // Lessons is its own Pages project. Read the tree served by this test,
      // including during a planted fault run without a full Lessons checkout.
      let xml;
      if (file === 'Lessons/sitemap.xml') {
        const result = await page.request.get(origin + '/' + file, { maxRedirects: 0 });
        assert.equal(result.status(), 200, 'Missing published Lessons sitemap');
        xml = await result.text();
        assert(xml.includes('<loc>https://madebymatt.uk/Lessons/</loc>'), 'Wrong Lessons sitemap');
      } else {
        xml = fs.readFileSync(path.join(siteRoot, file), 'utf8');
      }
      for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) locs.push(new URL(m[1]).pathname);
    }
    const missing = fixtures.appendix.overlayRoutes.filter(r => !locs.includes(r));
    assert.deepEqual(missing, [], 'Overlay routes missing from the authored sitemap');
    return { sitemaps: files, locs: locs.length };
  });

  await bare.close();
  await context.close();
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    if (!RED) {
      await suite(browser, null);
    } else {
      // Each planted mutation must turn its target case red; nothing else is asserted.
      // Run complete negative controls in isolated pairs only on loopback.
      // Each browser context owns its results. Preserve mutation order in the report.
      const outcomes = [], mutations = Object.entries(MUTATIONS);
      const batch = new URL(origin).hostname === '127.0.0.1' ? 2 : 1;
      for (let i = 0; i < mutations.length; i += batch) {
        const results = await Promise.all(mutations.slice(i, i + batch).map(async ([name, mutation]) => {
          const cases = [];
          await suite(browser, mutation, cases);
          const failedCases = cases.filter(c => c.status === 'FAIL').map(c => c.name);
          return { mutation: name, target: mutation.target, red: failedCases.some(n => n.startsWith(mutation.target)), failedCases };
        }));
        for (const result of results) {
          outcomes.push(result);
          console.log((result.red ? 'RED  ' : 'GREEN(invalid) ') + result.mutation + ' → ' + result.target);
        }
      }
      report.redProofs = outcomes;
      report.cases.length = 0;
      for (const o of outcomes) report.cases.push({ name: 'red-proof ' + o.mutation, status: o.red ? 'PASS' : 'FAIL' });
    }
  } catch (error) { report.fatal = String(error && error.stack || error); console.error(error); }
  await browser.close();
  const failed = report.cases.filter(c => c.status === 'FAIL').length;
  report.finishedAt = new Date().toISOString(); report.result = failed || report.fatal ? 'FAIL' : 'PASS';
  fs.writeFileSync(path.join(out, RED ? 'ux2-education-red.json' : 'ux2-education.json'), JSON.stringify(report, null, 1));
  console.log(`${report.result}: ${report.cases.length - failed} passed, ${failed} failed; ${path.join(out, RED ? 'ux2-education-red.json' : 'ux2-education.json')}`);
  process.exitCode = failed || report.fatal ? 1 : 0;
})();
