/* Post-merge production verification. Runs in CI, against madebymatt.uk.
 *
 * WHY THIS IS A CI JOB AND NOT A CLAIM
 * The sandbox this branch was built in gets 403 on CONNECT to madebymatt.uk,
 * so nothing in it can see production. Every production statement made during
 * the R4 run was therefore an inference from the deployed ref, not an
 * observation. This job is the observation, and it runs where egress is real.
 *
 * WHY IT RETRIES, AND WHY IT PRINTS THE FAILURES
 * GitHub Pages deploys after the merge, not with it. A 404 in the first
 * seconds means "not yet", not "broken" — and that exact confusion has already
 * cost this estate a false alarm once. So every attempt is reported, including
 * the ones that failed, and the report says which attempt succeeded. A run that
 * passes on attempt 4 is a pass with a visible deploy lag, not a silent pass.
 */
import { chromium } from 'playwright';

/* HC3 §1.1: games and the games home serve on the play origin; the pupil page
   and the education stubs live on the education origin. Both are passed in. */
const BASE = process.env.MBM_PROD_BASE || 'https://madebymatt-play.uk';
const EDU = process.env.MBM_EDU_BASE || 'https://madebymatt.uk';
const PLAY_HOSTS = ['madebymatt-play.uk', 'www.madebymatt-play.uk'];
const ATTEMPTS = Number(process.env.MBM_ATTEMPTS || 8);
const WAIT_MS = Number(process.env.MBM_WAIT_MS || 30000);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const rows = [];
const check = (ok, what, detail = '') => {
  rows.push({ ok: !!ok, what, detail });
  console.log(`  ${ok ? '[ ok ]' : '[FAIL]'} ${what}${detail ? '  — ' + detail : ''}`);
  return !!ok;
};

/* ---- the deploy-lag loop -------------------------------------------------- */
async function waitForDeploy(paths) {
  console.log(`Waiting for deployment. Up to ${ATTEMPTS} attempts, ${WAIT_MS / 1000}s apart.`);
  console.log(`Every attempt is reported, including the ones that fail.\n`);
  for (let i = 1; i <= ATTEMPTS; i++) {
    const results = [];
    for (const p of paths) {
      try {
        const r = await fetch(BASE + p, { redirect: 'follow' });
        results.push({ p, status: r.status });
      } catch (e) { results.push({ p, status: 'ERR ' + e.message.slice(0, 40) }); }
    }
    const allOk = results.every(r => r.status === 200);
    console.log(`  attempt ${i}/${ATTEMPTS}  ${allOk ? 'ALL 200' : 'not ready'}  ` +
      results.map(r => `${r.p} ${r.status}`).join(' · '));
    if (allOk) { console.log(`\n  deployment observed on attempt ${i}.\n`); return i; }
    if (i < ATTEMPTS) await sleep(WAIT_MS);
  }
  console.log(`\n  deployment NOT observed after ${ATTEMPTS} attempts.\n`);
  return null;
}

const NEW_ROUTES = ['/apexcurl/', '/apexvelodrome/'];
const attempt = await waitForDeploy(NEW_ROUTES);
check(attempt !== null, `both new routes serve 200 on ${BASE}`,
  attempt ? `first seen on attempt ${attempt}` : `still 404 after ${ATTEMPTS} attempts`);
if (attempt === null) { summarise(); process.exit(1); }

const browser = await chromium.launch();
try {
  /* ---- per-game: splash, exit control at 390px, no off-origin ------------- */
  for (const route of NEW_ROUTES) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const offOrigin = [];
    page.on('request', r => {
      const u = new URL(r.url());
      if (!PLAY_HOSTS.includes(u.hostname)) offOrigin.push(r.url());   // apex and www are one site
    });
    await page.goto(BASE + route, { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(2500);

    check(await page.locator('.mbm-splash').count() > 0 ||
          await page.evaluate(() => !!window.__mbmSplashStarted),
      `${route}: the Made by Matt splash rendered`);

    /* the exit control must be FOUND ON A PHONE, not merely present in source */
    const exit = await page.evaluate(() => {
      const e = document.querySelector('#mbmexit-back');
      if (!e) return null;
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      const mid = document.elementFromPoint(Math.round(r.left + r.width / 2),
                                            Math.round(r.top + r.height / 2));
      return { w: r.width, h: r.height, href: e.getAttribute('href'),
               vis: cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0,
               onTop: !!mid && (mid === e || e.contains(mid)) };
    });
    check(exit && exit.vis && exit.w >= 44 && exit.h >= 44 && exit.href === '/games/' && exit.onTop,
      `${route}: the exit control renders ≥44×44, resolves and is tappable at 390px`,
      exit ? `${Math.round(exit.w)}×${Math.round(exit.h)} href=${exit.href} onTop=${exit.onTop}` : 'absent');

    check(offOrigin.length === 0, `${route}: zero off-origin requests at load`,
      offOrigin.slice(0, 3).join(', '));
    await page.close();
  }

  /* ---- the shelf lists both, exactly once -------------------------------- */
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(BASE + '/games/', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(1500);
    for (const r of NEW_ROUTES) {
      const n = await page.evaluate(h =>
        [...document.querySelectorAll(`a[href="${h}"]`)].length, r);
      check(n === 1, `/games/ lists ${r} exactly once`, `${n} link(s)`);
    }
    /* HC3 §1.1. The "Top Picks" rail heading belonged to the education arcade,
       which no longer carries games by ruling; the games home is the play home,
       whose cards are static markup. Its heading must exist and be non-empty. */
    const heading = await page.evaluate(() => (document.querySelector('h1') || {}).textContent?.trim() || null);
    check(!!heading, `/games/ on the play origin serves a heading`, JSON.stringify(heading));
    await page.close();
  }
  /* ---- the education origin: stubs at the old addresses, learning links on the pupil page ---- */
  {
    for (const route of NEW_ROUTES) {
      const r = await fetch(EDU + route, { redirect: 'follow' });
      const body = await r.text();
      const host = (u) => { try { return new URL(u).hostname; } catch (_) { return ''; } };
      const canon = body.match(/<link\s+rel="canonical"\s+href="([^"]+)"/);
      const link = [...body.matchAll(/<a\s+id="play-game"\s+href="([^"]+)"/g)];
      const stub = r.status === 200 && body.length <= 2048 && body.includes('data-game-moved')
        && /<meta\s+name="robots"\s+content="noindex"/.test(body) && !/<canvas\b/i.test(body)
        && !!canon && PLAY_HOSTS.includes(host(canon[1])) && link.length === 1 && PLAY_HOSTS.includes(host(link[0][1]));
      check(stub, `${route}: the education origin serves a stub (<=2 KB, noindex, canonical -> play)`,
        `HTTP ${r.status}, ${body.length} B${canon ? '' : ', no canonical'}${link.length === 1 ? '' : ', link count ' + link.length}`);
    }
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const response = await page.goto(EDU + '/for/pupils/', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(800);
    // The learning-only pupil footer and menu have excluded Play since 23 November.
    // Require the working lesson entrances too, so an empty response cannot pass.
    const pupil = await page.evaluate((hosts) => {
      const urls = [...document.querySelectorAll('a[href]')].map(a => new URL(a.href, location.href));
      const learning = ['/Lessons/', '/Lessons/primary/', '/resources/'];
      return {
        play: urls.filter(u => hosts.includes(u.hostname)).length,
        games: urls.filter(u => /^\/(?:apexcurl|apexvelodrome|games|Lessons\/Games)(?:\/|$)/i.test(u.pathname)).length,
        missing: learning.filter(path => !urls.some(u => u.origin === location.origin && u.pathname === path))
      };
    }, PLAY_HOSTS);
    check(response?.ok() && new URL(page.url()).origin === new URL(EDU).origin &&
      new URL(page.url()).pathname === '/for/pupils/' && !pupil.missing.length && pupil.play === 0 && pupil.games === 0,
      '/for/pupils/ offers lessons, primary lessons and resources without linking to Play or game routes', JSON.stringify(pupil));
    await page.close();
  }
  /* ---- the play catalogue carries both, and the education index carries neither ---- */
  {
    const cat = await (await fetch(BASE + '/data/domain-catalogue.json')).json();
    for (const route of NEW_ROUTES) {
      const e = (cat.games || []).find(x => (x.href || x.route) === route);
      check(!!e, `the play catalogue carries ${route}`, e ? (e.title || e.id) : 'absent');
      if (e) {
        const hit = await fetch(BASE + route, { method: 'GET', redirect: 'follow' });
        check(hit.status === 200, `and ${route} resolves on the play origin`, `HTTP ${hit.status}`);
      }
    }
    const idx = await (await fetch(EDU + '/data/mbm-search-index.json')).json();
    const leaked = idx.entries.filter(x => NEW_ROUTES.includes(x.route) || x.category === 'game');
    check(leaked.length === 0, `the education search index lists no game`, leaked.length ? leaked.slice(0, 3).map(x => x.route).join(' ') : `${idx.entries.length} entries, none a game`);
  }
  /* ---- P2: NOT ASSERTED, AND SAID SO -------------------------------------
     §C6.3 lists "the rewritten copy is live on all five audience pages". P2 is
     held RED under §3.9 — the 20-pair swap test returned 19/20 twice, and the
     surviving pair (closing: councils <-> partners) is in the authorised copy
     itself. So the copy is NOT in the merge and asserting it would fail for the
     right reason at the wrong time. This block is the placeholder, and it
     REPORTS rather than silently omitting. Turn it on in the commit that lands
     P2, not before. */
  console.log(`\n  [ -- ] the five rewritten audience pages: NOT ASSERTED — P2 is not in this merge`);
  console.log(`         (held under §3.9; see .rescue/p2/ and PR #172 for the held work)`);
} finally { await browser.close(); }

function summarise() {
  const bad = rows.filter(r => !r.ok);
  console.log(`\nproduction: ${rows.length - bad.length}/${rows.length} passed`);
  if (bad.length) {
    console.error(`\n${bad.length} FAILED on production:`);
    for (const b of bad) console.error(`  - ${b.what}${b.detail ? '  — ' + b.detail : ''}`);
  }
}
summarise();
process.exit(rows.some(r => !r.ok) ? 1 : 0);
