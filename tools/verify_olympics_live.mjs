#!/usr/bin/env node
/* House Games live leg — Stage L1.
 *
 * Closes the live half of the House Games publish: the bytes the world is served
 * must be the bytes on main, the shelf must carry the entries main says it
 * carries, the NEW· marker must be held by /worldstage/ and by nothing else,
 * and the arcade must RENDER the whole shelf.
 *
 * Two rules this file exists to obey:
 *
 *   Derive, never pin. The expected entry count is read from the repo blob,
 *   not written here as 46. The day a game ships, this script needs no edit.
 *
 *   Measure rendered reality, not DOM nodes. A previous run reported two
 *   false defects off innerHTML counting. `appendChild` of 46 cards proves
 *   nothing about what a person sees: a card with a zero-height box, a
 *   display:none ancestor or a collapsed grid is not "rendered". This counts
 *   cards that actually take up space on the page, and cross-checks the count
 *   against the human-visible countline.
 *
 * Every assertion is a named limb so the negative-control job can name the
 * one it is knocking over.
 */

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const arg = (n, d = null) => {
  const i = process.argv.indexOf(n);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : d;
};

const sha = (b) => createHash('sha256').update(b).digest('hex');
const NEW_MARKER = /^NEW\s*·\s*/;

const results = [];
const check = (limb, ok, detail) => {
  results.push({ limb, ok, detail });
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${limb.padEnd(26)} ${detail}`);
  return ok;
};

const servedGames = arg('--served-games');
const repoGames = arg('--repo-games');
const servedOlympics = arg('--served-olympics');
const repoOlympics = arg('--repo-olympics');
const arcadeUrl = arg('--arcade-url');
/* HC3 §1.1: the arcade is the play home. Its grid also carries the classroom
   activities, so the rendered expectation starts from the play catalogue's
   route total (fetched from --catalogue-url), and every SHELF entry must have
   a rendered card.

   J92 (R5, F-shelf-count-drift). The play shelf collapses a series onto its
   LEAD card: the first catalogue (games-group) member of a series gets the
   card, the other catalogue members ride on it as edition links. So "one
   card per route" is the wrong expectation for this page — 69 routes render
   as 65 cards — and the right one is DERIVED at run time from the shelf's own
   dataset (#play-data: data.series, data.games[].group), never typed:

       expected cards = catalogue routes − non-lead catalogue series editions

   and the count line names the games-group count (data.counts.games, equal
   to data.catalogue), not the route total. Without --catalogue-url the old
   expectation stands: the shelf's own length, named in the count line. */
const catalogueUrl = arg('--catalogue-url');

// ---------------------------------------------------------------- A1 + A2
const sg = readFileSync(servedGames);
const rg = readFileSync(repoGames);

check('games.json-bytes', sha(sg) === sha(rg),
  `served ${sg.length}B ${sha(sg).slice(0, 12)} vs main ${rg.length}B ${sha(rg).slice(0, 12)}`);

let served, repo;
try {
  served = JSON.parse(sg.toString('utf8'));
  repo = JSON.parse(rg.toString('utf8'));
} catch (e) {
  check('games.json-parse', false, String(e));
  report();
}

const sEntries = served.games ?? [];
const rEntries = repo.games ?? [];

// Vacuous-pass guard: an empty shelf would satisfy an equality check trivially.
check('shelf-non-empty', sEntries.length > 0,
  `${sEntries.length} entries served`);

check('shelf-count', sEntries.length === rEntries.length,
  `served ${sEntries.length} === main ${rEntries.length} (derived, not pinned)`);

// ---------------------------------------------------------------- A3 marker
const holders = sEntries.filter((e) => NEW_MARKER.test(String(e.title || '')));
const hrefs = holders.map((e) => e.href);

check('marker-sole-holder', holders.length === 1,
  `${holders.length} entr${holders.length === 1 ? 'y' : 'ies'} carry NEW· ${JSON.stringify(hrefs)}`);

// RETARGETED 2026-08-13, commission 2. This asserted `=== '/worldstage/'`, an
// inline frozen holder. True when written, false from the moment the marker
// moved — Relicforge, then Nova Siege, then Rally Vector 3D by site commits
// 69c1d57 and 3e6deb0, landing on the canonical shelf in Games commit aa3e3bf,
// which transferred the marker off Nova Siege in the same commit. Unnoticed
// for the usual reason: this workflow fired only on a launch branch that had
// already merged.
//
// The holder is a declared shelf fact with one writer, so it is read from
// data/new-release-occupants.json rather than restated here. Reading the
// record is not trusting it: the served shelf is the other side of the
// comparison, so a record that disagrees with production is a red in whichever
// direction it disagrees. An unreadable or holder-less record is a failure of
// this harness, reported as its own limb — never a silent pass, and never
// counted as a rejection.
const RECORD_PATH = new URL('../data/new-release-occupants.json', import.meta.url);
let RECORD = null, recordError = null;
try { RECORD = JSON.parse(readFileSync(RECORD_PATH, 'utf8')); }
catch (e) { recordError = String((e && e.message) || e); }

check('holder-record-readable', RECORD !== null && typeof RECORD.newReleaseHolder === 'string',
  RECORD === null
    ? `data/new-release-occupants.json unreadable: ${recordError}`
    : `newReleaseHolder ${JSON.stringify(RECORD.newReleaseHolder ?? null)}`);

const declaredHolder = (RECORD && typeof RECORD.newReleaseHolder === 'string')
  ? `/${RECORD.newReleaseHolder}/`
  : null;

check('marker-matches-record',
  declaredHolder !== null && holders.length === 1 && holders[0].href === declaredHolder,
  `served holder ${JSON.stringify(hrefs[0] ?? null)} vs declared ${JSON.stringify(declaredHolder)}`);

// ---------------------------------------------------------------- A4 bytes
const so = readFileSync(servedOlympics);
const ro = readFileSync(repoOlympics);
check('olympics-bytes', sha(so) === sha(ro),
  `served ${so.length}B ${sha(so).slice(0, 12)} vs main ${ro.length}B ${sha(ro).slice(0, 12)}`);

// ---------------------------------------------------------------- A5 render
if (arcadeUrl) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  // Script faults and missing sub-resources are different failures and must
  // not share a limb. A thrown exception in the arcade is a defect this gate
  // should stop. A lazily-loaded card image returning 404 is a real thing
  // worth printing but it is not what L1 asked about, and gating on it makes
  // this instrument fail for reasons it cannot name — which is how the last
  // run produced two false defects. Scripts gate; resources are reported.
  const scriptErrors = [];
  const resourceErrors = [];
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    (/Failed to load resource/i.test(m.text()) ? resourceErrors : scriptErrors).push(m.text());
  });
  page.on('pageerror', (e) => scriptErrors.push(String(e)));

  await page.goto(arcadeUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });

  // The shelf's own dataset, read from the served page. Null when the page
  // carries none (the pre-#268 arcade) or it does not parse.
  const dataset = await page.evaluate(() => {
    const s = document.getElementById('play-data');
    if (!s) return null;
    try { return JSON.parse(s.textContent); } catch (_) { return null; }
  });

  const expected = sEntries.length;   // the shelf: every entry needs a card
  let total = expected;               // catalogue routes (games + activities + staff)
  let expectedCards = expected;       // what the browse structure must render
  let wantCount = null;               // what the count line must name
  const nonLead = new Set();
  let d2 = false;                     // the PLAY-D2 page shape, read from its dataset
  if (catalogueUrl) {
    try {
      const cat = await (await fetch(catalogueUrl, { cache: 'no-store' })).json();
      total = (cat.games || []).length + (cat.activities || []).length + (cat.staff || []).length;
      expectedCards = total;
      const catHrefs = new Set((cat.games || []).map((g) => g.href || g.route));
      const missing = sEntries.map((e) => e.href).filter((h) => !catHrefs.has(h));
      check('catalogue-carries-shelf', missing.length === 0,
        missing.length ? `shelf entries absent from the play catalogue: ${missing.slice(0, 5).join(' ')}` : `${sEntries.length} shelf entries all in the play catalogue (${total} rows)`);
    } catch (e) { check('catalogue-readable', false, String(e)); }

    // R5: the series rule, derived from #play-data. A series list names its
    // members in shelf order; the first games-group member leads and the rest
    // ride on its card. Members outside the games group keep their own card.
    const usable = dataset !== null && Array.isArray(dataset.games) && dataset.series !== null
      && typeof dataset.series === 'object' && dataset.counts && Number.isInteger(dataset.counts.games)
      && Number.isInteger(dataset.catalogue);
    check('shelf-dataset-readable', usable,
      usable
        ? `#play-data: ${dataset.games.length} rows, ${Object.keys(dataset.series).length} series, counts ${JSON.stringify(dataset.counts)}, catalogue ${dataset.catalogue}`
        : 'no parseable #play-data (games[], series, counts, catalogue) on the arcade page, so no card expectation could be derived');
    if (usable) {
      // PLAY-D2 (21 Nov 2026): the page that carries Pick-a-game packs and moods in its
      // dataset gives every catalogue game its own card (no series collapse) and lists the
      // classroom activities in its Teacher corner, not as cards; the staff row is not on it.
      d2 = Array.isArray(dataset.packs) && Array.isArray(dataset.moods);
      const group = new Map(dataset.games.map((g) => [g.id, g.group]));
      if (!d2) for (const ids of Object.values(dataset.series)) {
        const catalogueMembers = (Array.isArray(ids) ? ids : []).filter((id) => group.get(id) === 'games');
        for (const id of catalogueMembers.slice(1)) nonLead.add(id);
      }
      expectedCards = d2 ? dataset.counts.games : total - nonLead.size;
      wantCount = dataset.counts.games;
    }
  }

  // Poll, never single-sample: the shelf arrives by fetch and the grid is
  // empty until it resolves. A single sample here is the census bug that
  // recorded two branded splashes as unbranded.
  // The D2 grid opens collapsed to twelve once its script has run; show it whole, as a person does.
  if (d2) {
    await page.waitForFunction(() => !document.querySelector('#expand-btn') || document.documentElement.dataset.playReady === '1', null, { timeout: 15000 }).catch(() => {});
    await page.evaluate(() => { const b = document.querySelector('#expand-btn'); if (b && b.getAttribute('aria-expanded') === 'false' && b.getClientRects().length) b.click(); }).catch(() => {});
  }
  // Retain the pre-D2 and ungrouped controls. The current publication
  // requires independent evidence for every addition and grouped launch.
  const onPlay = ['madebymatt-play.uk','www.madebymatt-play.uk'].includes(new URL(page.url()).hostname);
  const grouped = onPlay || (d2 && (dataset.weekly || dataset.catalogue !== dataset.counts.games));
  const published = grouped ? await (await import('./lib/play-edition-links.mjs')).verifyEditionLinks(page,sEntries) : null;
  if (published) {
    expectedCards = published.size;
    wantCount = published.size;
  }
  let rendered = -1;
  for (let i = 0; i < 60; i++) {
    // The browse structure moved from one A-Z grid (#allGrid) to genre
    // accordions (#genreSections). This job reads the SERVED page, so across a
    // deploy it is genuinely either, and reading only the old one returns -1 —
    // "the selector matched nothing", which is indistinguishable from a shelf
    // that failed to render. Sections are opened first: a card inside a shut
    // <details> occupies no space, so a folded shelf would read as a short one.
    rendered = await page.evaluate(() => {
      document.querySelectorAll('details.gsec').forEach((d) => { d.open = true; });
      const roots = [...document.querySelectorAll('#allGrid, #genreSections, #game-grid')];
      if (!roots.length) return -1;
      return roots.flatMap((g) => [...g.querySelectorAll('a.gcard, .game-card')]).filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && el.offsetParent !== null;
      }).length;
    });
    if (rendered >= expectedCards) break;
    await page.waitForTimeout(250);
  }

  check('arcade-renders-shelf', rendered >= expected && rendered === expectedCards,
    catalogueUrl
      ? (d2 ? `${rendered} cards occupy real space in the browse structure, expected ${expectedCards} from the reviewed shelf and edition choices, shelf is ${expected} (rendered, not node-counted)`
            : `${rendered} cards occupy real space in the browse structure, expected ${expectedCards} = ${total} catalogue routes − ${nonLead.size} non-lead series editions (derived from #play-data), shelf is ${expected} (rendered, not node-counted)`)
      : `${rendered} cards occupy real space in the browse structure, shelf is ${expected} (rendered, not node-counted)`);
  const shelfMissing = published ? sEntries.map(e=>e.href).filter(h=>!published.has(h)) : await page.evaluate((hrefs) => hrefs.filter((h) => ![...document.querySelectorAll('a[href]')].some((a) => {
    const raw = a.getAttribute('href') || ''; let dec = raw; try { dec = decodeURIComponent(raw); } catch (_) {}
    return raw === h || dec === h; })), sEntries.map((e) => e.href));
  check('arcade-every-shelf-entry', shelfMissing.length === 0,
    shelfMissing.length ? `no rendered link for ${shelfMissing.slice(0, 5).join(' ')}` : 'every shelf entry has a rendered link');

  // #result-count is the play home's count line in every shape; PLAY-D2 also has an
  // (empty) storage status ahead of it, so the first [role=status] is no longer it.
  const countline = (await page.textContent('#countline', { timeout: 2000 }).catch(() => null))
    || (await page.textContent('#result-count', { timeout: 2000 }).catch(() => null))
    || (await page.textContent('[role="status"]').catch(() => '')) || '';
  // R5: with a catalogue, the count line names the games-group count and not
  // the route total; a whole number, so 62 is not found inside 162.
  const names = (n) => new RegExp('(^|\\D)' + n + '(\\D|$)').test(countline);
  if (catalogueUrl) {
    const consistent = wantCount !== null && wantCount === (published ? published.size : dataset.catalogue);
    check('arcade-countline', consistent && names(wantCount) && (wantCount === total || !names(total)),
      wantCount === null
        ? `countline reads ${JSON.stringify(countline.trim().slice(0, 80))}; no games-group count could be derived from #play-data`
        : `countline reads ${JSON.stringify(countline.trim().slice(0, 80))}, expected browse count ${wantCount}, catalogue ${dataset.catalogue}, source routes ${total}`);
  } else {
    check('arcade-countline', countline.includes(String(total)),
      `countline reads ${JSON.stringify(countline.trim().slice(0, 80))}, expected to name ${total}`);
  }

  check('arcade-no-script-error', scriptErrors.length === 0,
    scriptErrors.length ? JSON.stringify(scriptErrors.slice(0, 3)) : 'no thrown exceptions or script console errors');

  console.log(`  note  ${'sub-resource 404s'.padEnd(26)} ${resourceErrors.length} (reported, not gated — see comment)`);

  await browser.close();
}

report();

function report() {
  const failed = results.filter((r) => !r.ok);
  console.log(`\n  ${results.length - failed.length}/${results.length} limbs pass`);
  if (failed.length) {
    console.log(`  FAILING LIMBS: ${failed.map((f) => f.limb).join(', ')}`);
    process.exit(1);
  }
  process.exit(0);
}
