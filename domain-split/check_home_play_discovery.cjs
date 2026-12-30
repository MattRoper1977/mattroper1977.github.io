#!/usr/bin/env node
'use strict';

// Exercise assembled publications with the existing CI Playwright runtime.
// Canonical domain navigations are fulfilled from the corresponding local
// publication, so clicks retain their real URLs without contacting live games.
// J93 (rulings uz-6 (h), vb-3 (e)): / and /main/ are the bound J93 homepage. The "Here for someone else?" rows
// (#audiences, institutional routes from the record) are replaced by the four door cards (#doors), which are the
// record's pupils, teachers, parents and schools routes and labels in key order; the institutional routes remain
// menu rows and are each held to the same target rule there. /#audiences -> /#doors.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const education = new URL(process.env.MBM_EDUCATION_ORIGIN || 'http://127.0.0.1:4173').origin;
const play = new URL(process.env.MBM_PLAY_ORIGIN || 'http://127.0.0.1:4174').origin;
const siteRoot = path.resolve(process.env.MBM_DISCOVERY_SITE || path.join(__dirname, '..'));
const out = path.resolve(process.env.MBM_HOME_PLAY_OUTPUT || 'audit-output/home-play-discovery');
const canonicalEducation = 'https://madebymatt.uk';
const canonicalPlay = 'https://www.madebymatt-play.uk';
const audienceRoutes = ['/for/parents-carers/', '/for/schools-semh/', '/for/trusts/', '/for/councils-organisations/', '/for/partners/', '/for/governors-trustees/'];
// Independent expected destinations/media, not imported from the builder.
const featured = [
  { title: 'Apex Kick', route: '/apexkick/', poster: 'poster-apexkick.webp', clip: 'clip-apexkick.mp4', seconds: 18 },
  { title: 'Voxel Frontier', route: '/voxel/', poster: 'poster-voxelfrontier-play.webp', clip: 'clip-voxelfrontier-play.mp4', seconds: 13 },
  { title: 'Off-Brand', route: '/offbrand/', poster: 'poster-offbrand.webp', clip: 'clip-offbrand.mp4', seconds: 17 },
];
const report = { schema: 1, education, play, startedAt: new Date().toISOString(), cases: [], pageErrors: [], canonicalNavigations: [] };
fs.mkdirSync(out, { recursive: true });
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const url = (route, source = education) => new URL(route, source).href;
const errorText = error => error.stack || String(error);
async function check(name, action, page) {
  const row = { name, ok: false }; report.cases.push(row);
  try { row.evidence = await action(); row.ok = true; }
  catch (error) { row.error = errorText(error); if (page && !page.isClosed()) try { row.screenshot = await shot(page, 'FAIL-' + name); } catch (_) {} }
  console.log(`${row.ok ? 'PASS' : 'FAIL'} ${name}${row.error ? ': ' + row.error.split('\n')[0] : ''}`);
}
async function shot(page, name, locator) {
  const filename = name + '.png';
  await (locator || page).screenshot({ path: path.join(out, filename), animations: 'disabled' });
  return filename;
}
async function settle(page) { await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))); }
async function target(locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.evaluate(el => {
    const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return { width: r.width, height: r.height, left: r.left, right: r.right, viewport: innerWidth, clear: hit === el || el.contains(hit) };
  });
  assert(box.width >= 43.5 && box.height >= 43.5, 'Small target: ' + JSON.stringify(box));
  assert(box.left >= -.5 && box.right <= box.viewport + .5 && box.clear, 'Clipped or obscured target: ' + JSON.stringify(box));
  return box;
}
async function noOverflow(page) { assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Horizontal overflow'); }
async function goto(page, route, source = education) {
  const response = await page.goto(url(route, source), { waitUntil: 'domcontentloaded' });
  assert.equal(response && response.status(), 200, route + ' must return HTTP 200');
  await settle(page);
}
async function mappedContext(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
  await context.route(/^https:\/\/(?:www\.)?madebymatt(?:-play)?\.uk\//, async route => {
    const request = route.request(), original = new URL(request.url());
    if (!['GET', 'HEAD'].includes(request.method())) return route.abort('blockedbyclient');
    const isPlay = /madebymatt-play\.uk$/.test(original.hostname);
    const local = new URL(original.pathname + original.search, isPlay ? play : education);
    if (request.isNavigationRequest()) report.canonicalNavigations.push({ requested: original.href, mounted: local.href });
    const response = await context.request.fetch(local.href, { method: request.method(), failOnStatusCode: false });
    await route.fulfill({ response });
  });
  return context;
}
function watch(page) {
  const requests = [];
  page.on('request', request => requests.push({ url: request.url(), type: request.resourceType() }));
  page.on('pageerror', error => report.pageErrors.push({ url: page.url(), message: error.message }));
  return requests;
}
async function educationOnly(page, requests, start) {
  assert.equal(await page.locator('.mbm-play-showcase, .mbm-play-card, [data-play-resource]').count(), 0);
  assert.equal(await page.locator('video, iframe').count(), 0);
  assert(!/Apex Kick|Voxel Frontier|Off-Brand|Medevac Frontier/i.test(await page.locator('main').innerText()));
  assert(!requests.slice(start).some(r => new URL(r.url).hostname.endsWith('madebymatt-play.uk')), 'Education automatically requested Play');
  await noOverflow(page);
  return { recreationalPromotions: 0, recreationalMedia: 0, automaticPlayRequests: 0 };
}

(async () => {
  // Preserve the original H.264 footage. The runner's Google Chrome includes
  // its media codecs; record the bundled headless browser's capability too.
  const bundled = await chromium.launch({ headless: true });
  try {
    const probe = await bundled.newPage();
    report.bundledH264 = await probe.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.64001f"'));
  } finally { await bundled.close(); }
  const browser = await chromium.launch({ headless: true, channel: 'chrome' });
  report.browser = { channel: 'chrome', version: browser.version() };
  try {
    const api = await browser.newContext();
    await check('existing-media-bytes-and-working-destinations', async () => {
      const media = [];
      for (const game of featured) {
        assert.equal((await api.request.get(url(game.route, play))).status(), 200, game.route);
        for (const name of [game.poster, game.clip]) {
          const response = await api.request.get(url('/assets/video/' + name, play));
          assert.equal(response.status(), 200, name);
          const published = await response.body(), source = fs.readFileSync(path.join(siteRoot, 'assets/video', name));
          assert.equal(sha(published), sha(source), 'Showcase media differs from the real existing asset: ' + name);
          media.push({ route: '/assets/video/' + name, bytes: source.length, sha256: sha(source) });
        }
      }
      for (const route of [...audienceRoutes, '/Lessons/primary/']) assert.equal((await api.request.get(url(route))).status(), 200, route);
      return { media, featuredDestinations: 3, audienceDestinations: 6, primaryDestination: true };
    });
    await api.close();
    for (const width of [320, 390, 1280]) {
      const context = await mappedContext(browser, width), page = await context.newPage();
      page.setDefaultTimeout(15000); const requests = watch(page);
      for (const home of ['/', '/main/']) await check(`${width}-${home === '/' ? 'home' : 'main'}-audiences-primary-and-play`, async () => {
        // UX2 B2: the homepage is Appendix A §HOME. Primary lessons and Play are
        // menu rows, Play is also the footer's last link, and the audience routes
        // were the "Here for someone else?" rows (#audiences); J93 replaces them with the four door cards (#doors).
        const start = requests.length; await goto(page, home);
        assert.equal(await page.locator('.mbm-explore-nav').count(), 0, 'No explore bar on the homepage');
        const menu = page.locator('.mbm-unified-menu > summary'); await menu.click();
        for (const [name, href] of [['Primary lessons', '/Lessons/primary/']]) {
          const link = page.locator('#mbm-navigation-panel').getByRole('link', { name, exact: true }); assert.equal(await link.getAttribute('href'), href); await target(link);
        }
        // No-games rule (23 Nov 2026): no Play row in the menu, no Play button in the masthead,
        // no games wording anywhere above the footer. The footer keeps the one Play link.
        assert.equal(await page.locator('#mbm-navigation-panel a[href*="madebymatt-play"]').count(), 0, 'No Play row in the menu');
        assert.equal(await page.locator('main a[href*="madebymatt-play"], header a[href*="madebymatt-play"]').count(), 0, 'No Play link above the footer');
        assert(!/\bgames?\b/i.test(await page.locator('main').innerText()), 'No games wording on the homepage');
        // J93: the institutional audience routes are not doors; they stay menu rows, each a clear target.
        for (const route of audienceRoutes) await target(page.locator(`#mbm-navigation-panel a[href="${route}"]`));
        await page.keyboard.press('Escape');
        const footerPlay = page.locator('footer').getByRole('link', { name: 'Made by Matt Play ↗', exact: true });
        assert.equal(await footerPlay.getAttribute('href'), canonicalPlay + '/'); await target(footerPlay);
        await noOverflow(page);
        const prefix = `${width}-${home === '/' ? 'home' : 'main'}`;
        const entry = await shot(page, prefix + '-entrances');
        await page.locator('#doors').scrollIntoViewIfNeeded();
        const record = JSON.parse(fs.readFileSync(path.join(siteRoot, 'data/audience-homepages.json'), 'utf8')).audiences;
        const expectedDoors = ['pupils', 'teachers', 'parents', 'schools'].map(key => [record[key].route, record[key].label]);
        const doors = await page.locator('#doors a.home-door-card').evaluateAll(nodes => nodes.map(a => [a.getAttribute('href'), (a.querySelector('h3')?.textContent || '').trim()]));
        assert.deepEqual(doors, expectedDoors, 'The four door cards are the record routes and labels, in key order');
        assert.equal(await page.locator('#audiences, .audience-row').count(), 0, 'The retired #audiences rows are gone');
        for (const [route] of expectedDoors) await target(page.locator(`#doors a.home-door-card[href="${route}"]`));
        const audiences = await shot(page, prefix + '-doors', page.locator('#doors'));
        const details = await educationOnly(page, requests, start);
        await page.goto(url('/#doors'));
        assert(await page.locator('#doors').isVisible(), 'The /#doors anchor resolves to the door cards');
        assert.equal(await page.locator('#doors a.home-door-card').count(), 4, 'The /#doors anchor shows four doors');
        return { inspectedRoute: home, doorShortcut: page.url(), doors: expectedDoors.map(d => d[0]), menuAudiences: audienceRoutes, primary: '/Lessons/primary/', ...details, screenshots: [entry, audiences] };
      }, page);
      await check(`${width}-parents-education-only`, async () => {
        const start = requests.length; await goto(page, '/for/parents-carers/');
        const result = await educationOnly(page, requests, start);
        // Education names no games: no Play line in the page body; the shared footer keeps the one quiet Play link.
        assert.equal(await page.locator('.mbm-external-play, #audience-play-showcase').count(), 0, 'Play line in the parents page body');
        assert.equal(await page.locator(`footer a[href="${canonicalPlay}/"]`).count(), 1, 'Footer keeps one Play link');
        return { ...result, screenshot: await shot(page, `${width}-parents-education-only`) };
      }, page);
      await check(`${width}-education-search-excludes-recreational-games`, async () => {
        const evidence=[];
        for(const [route,input,cards] of [['/resources/','#rxSearch','#rxOut .rx-cardx'],['/Matt-s-Apps-/','#search','#groups .card']]){
          await goto(page,route);
          await page.locator(cards).first().waitFor({state:'visible'});
          for(const query of ['Apex Kick','Voxel','Off-Brand','Medevac']){
            await page.locator(input).fill(query);
            await page.waitForFunction(selector=>[...document.querySelectorAll(selector)].every(el=>!el.getClientRects().length),cards);
            assert.equal(await page.locator(cards+':visible').count(),0);
            evidence.push({route,query,results:0});
          }
          await page.locator(input).fill('PDF');
          await page.locator(cards+':visible').first().waitFor({state:'visible'});
          assert((await page.locator(cards+':visible').first().innerText()).includes('PDF'),'Positive educational search control missing');
        }
        return evidence;
      }, page);
      await check(`${width}-teacher-and-pupil-explore-links`, async () => {
        // UX2 B3: the teacher and pupil pages are Appendix A — Primary lessons and Play are
        // menu rows (the pupil subset keeps both), Play is the footer's last link, and the
        // audience routes are the homepage's "Here for someone else?" rows.
        for (const route of ['/for/teachers/', '/for/pupils/']) {
          await goto(page, route);
          assert.equal(await page.locator('.mbm-explore-nav').count(), 0, 'No explore bar on ' + route);
          await page.locator('.mbm-unified-menu > summary').click();
          const panel = page.locator('#mbm-navigation-panel');
          await target(panel.getByRole('link', { name: 'Primary lessons', exact: true }));
          assert.equal(await panel.locator('a[href*="madebymatt-play"]').count(), 0, 'No Play row in the menu on ' + route);
          await page.keyboard.press('Escape');
          // No-games rule (23 Nov 2026): Play left the menu; the pupil footer is the approved learning subset.
          await noOverflow(page);
          // J93: the homepage anchor is #doors; no page relies on the retired #audiences anchor.
          assert.equal((await page.request.get(url('/#doors'))).status(), 200);
          assert.equal(await page.locator('a[href$="#audiences"]').count(), 0, 'No link to the retired /#audiences anchor on ' + route);
        }
        return { routes: ['/for/teachers/', '/for/pupils/'], visibleEntrances: ['Primary', 'Working with schools and organisations'] };
      }, page);
      await check(`${width}-preserved-play-media-native-control-fixture`, async () => {
        // The former Education preview UI is intentionally absent. Preserve
        // independent codec/manual-control coverage against unchanged Play bytes.
        // This temporary browser fixture is not a published page or gameplay.
        await page.route(url('/__media-acceptance/', play), route => route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Media regression fixture</title><video controls playsinline preload="none" style="width:100%" poster="/assets/video/poster-apexkick.webp"><source src="/assets/video/clip-apexkick.mp4" type="video/mp4"></video></html>'}));
        await goto(page, '/__media-acceptance/', play);
        const video=page.locator('video');
        assert(await video.evaluate(el=>el.paused && el.currentTime===0 && !el.autoplay && el.preload==='none'));
        const codec=await video.evaluate(el=>el.canPlayType('video/mp4; codecs="avc1.64001f"'));assert(codec);
        const box=await video.boundingBox();assert(box && box.width>100);
        await video.click({position:{x:24,y:box.height-48}});
        await page.waitForFunction(()=>{const v=document.querySelector('video');return v && !v.paused && v.currentTime>0;});
        const media=await video.evaluate(el=>({seconds:el.duration,currentTime:el.currentTime}));assert(Math.abs(media.seconds-featured[0].seconds)<=1.5);
        await goto(page,'/');return {fixtureOnly:true,publishedPlayMedia:true,codec,media};
      }, page);
      await check(`${width}-canonical-play-roundtrip`, async () => {
        await goto(page, '/');
        const link = page.locator('footer').getByRole('link', {name:'Made by Matt Play ↗',exact:true});
        await target(link);
        await Promise.all([page.waitForURL(canonicalPlay + '/'), link.click()]); await settle(page);
        assert.equal(page.url(), canonicalPlay + '/');
        // Exercise the current Play menu by its accessible name and destination.
        const menu = page.locator('header details').filter({has:page.locator('summary[aria-label="Menu"]')});
        const toggle = menu.locator('summary');
        await target(toggle);
        if (!(await menu.evaluate(el => el.open))) await toggle.click();
        const educationLink = menu.getByRole('link', {name:'Education site', exact:true});
        await educationLink.waitFor({state:'visible'});
        assert.equal(await educationLink.getAttribute('href'), canonicalEducation + '/');
        await target(educationLink); await noOverflow(page);
        const screenshot = await shot(page, `${width}-play-education-return`);
        await Promise.all([page.waitForURL(canonicalEducation + '/'), educationLink.click()]); await settle(page);
        assert.equal(page.url(), canonicalEducation + '/');
        assert.equal(await page.locator('#doors a.home-door-card').count(), 4, 'The Education return lands on the J93 homepage and its four doors');
        return { outbound: canonicalPlay + '/', returned: canonicalEducation + '/', screenshot };
      }, page);
      // The canonical-play cases route madebymatt-play.uk through this context's
      // own request API, so a card image can still be in flight when the context
      // closes. That fetch then rejects inside the route callback, unhandled,
      // and Node ends the process with a non-zero exit AFTER every case above has
      // already passed — which reads as a failing check but measures nothing.
      // Playwright's own remedy: drop the routes before closing. No case, no
      // assertion and no predicate changes, and report.ok still demands all 23
      // cases present and green, so this cannot hide a case that did not run.
      await context.unrouteAll({ behavior: 'ignoreErrors' });
      await context.close();
    }
    await check('no-browser-errors', async () => { assert.deepEqual(report.pageErrors, []); return { pageErrors: 0 }; });
  } finally {
    report.completedAt = new Date().toISOString();
    report.ok = report.cases.length === 23 && report.cases.every(row => row.ok) && report.pageErrors.length === 0;
    fs.writeFileSync(path.join(out, 'home-play-discovery.json'), JSON.stringify(report, null, 2) + '\n');
    await browser.close(); if (!report.ok) process.exitCode = 1;
  }
})().catch(error => { report.fatal = errorText(error); fs.writeFileSync(path.join(out, 'home-play-discovery.json'), JSON.stringify(report, null, 2) + '\n'); console.error(error); process.exitCode = 1; });
