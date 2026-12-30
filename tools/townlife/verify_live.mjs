#!/usr/bin/env node

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { sourceServer, observePublished, proveSurfaceControls } from './publication_surfaces.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { EstateMap } from '../lib/estate-map.cjs';
import { fetchRoute as estateFetch, RouteMovedError } from '../lib/estate-fetch.cjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const REPOSITORY = 'MattRoper1977/mattroper1977.github.io';
const GAMES_REPOSITORY = 'MattRoper1977/Games';
// SW2-F W2. The origin is derived from the route, never written here.
//
// This file used to pin `const ORIGIN = 'https://madebymatt.uk'` and then ask it
// for /townlife/ and /games/. Both are Play routes, and the education tree
// answers a Play route with the "This game has moved" stub
// (build_education.moved_page). So the fetch returned 200 and the marker check
// failed, and the failure was read as a missing marker, then as a CDN race --
// two diagnoses of an origin that was simply wrong. estate-map.cjs answers
// "who serves this route" from the same predicate the publications are built
// with, and estate-fetch.cjs raises OffOriginError *before* any content
// assertion, so the next reader gets the cause rather than a symptom.
const ESTATE = EstateMap.load();
// The source manifest still describes the original preview. The game opens on the new player guidance.
const GUIDE = 'Pick a role, build a home or sort parcels for a quick payday.';
const STATUS = 'Gold Master v1.0 preview — verified in Chromium, Firefox and WebKit. Physical device checks (Chromebook, phone) are still pending.';
const VIEWPORT = { width: 390, height: 844 };
const POLL_LIMIT = 20;
const POLL_MS = 30_000;

const expectedIndex = process.argv.indexOf('--expected-sha');
const expectedSha = expectedIndex >= 0 ? process.argv[expectedIndex + 1] : '';
assert.match(expectedSha, /^[0-9a-f]{40}$/i, '--expected-sha must be a full commit SHA');

function sha256(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

function sleep(milliseconds) {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}

function apiHeaders() {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'townlife-live-closeout' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return headers;
}

async function api(url) {
  const response = await fetch(url, { headers: apiHeaders() });
  assert.equal(response.status, 200, `${url} returned ${response.status}`);
  return response.json();
}

async function waitForDeployment() {
  for (let attempt = 1; attempt <= POLL_LIMIT; attempt += 1) {
    const deployments = await api(`https://api.github.com/repos/${REPOSITORY}/deployments?environment=github-pages&per_page=20`);
    const deployment = deployments.find(item => item.sha === expectedSha);
    if (deployment) {
      const statuses = await api(`https://api.github.com/repos/${REPOSITORY}/deployments/${deployment.id}/statuses?per_page=20`);
      const success = statuses.find(item => item.state === 'success');
      if (success) return { deploymentId: deployment.id, statusId: success.id, environmentUrl: success.environment_url };
    }
    console.log(`DEPLOYMENT PENDING — ${expectedSha}; attempt ${attempt}/${POLL_LIMIT}`);
    if (attempt < POLL_LIMIT) await sleep(POLL_MS);
  }
  throw new Error(`PENDING — no successful github-pages deployment for ${expectedSha} after ${POLL_LIMIT} attempts`);
}

async function waitForCanonicalTown() {
  for (let attempt = 1; attempt <= POLL_LIMIT; attempt += 1) {
    const commit = await api(`https://api.github.com/repos/${GAMES_REPOSITORY}/commits/main`);
    const sha = commit.sha;
    const response = await fetch(`https://raw.githubusercontent.com/${GAMES_REPOSITORY}/${sha}/games.json`, { headers: { 'User-Agent': 'townlife-live-closeout' } });
    assert.equal(response.status, 200, `canonical games.json returned ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    const document = JSON.parse(bytes.toString('utf8'));
    if (document.games?.some(game => game.href === '/townlife/')) return { sha, bytes, document };
    console.log(`CANONICAL PENDING — Games/main ${sha} has no /townlife/; attempt ${attempt}/${POLL_LIMIT}`);
    if (attempt < POLL_LIMIT) await sleep(POLL_MS);
  }
  throw new Error('PENDING — Games/main did not acquire /townlife/ within the bounded poll');
}

// Every request goes through tools/lib/estate-fetch.cjs, which picks the origin
// from the route, asserts the final URL, and raises OffOriginError before any
// content assertion when the served page's canonical points off-origin. The
// header names below are preserved so the evidence file's shape is unchanged.
//
// AK10-AE add.1: the games shelf moved off the education origin.
// madebymatt.uk/Games/games.json now redirects to the Play origin's /games.json,
// so the host AND the path change. estate-fetch rightly raises RouteMovedError
// for that, so this file names the one move it accepts. Any other move, or this
// route landing anywhere else, still throws. The shelf is then fetched from its
// new URL with the same final-URL check, and the byte comparisons further down
// (Games main and the committed Site mirror) are unchanged.
const MOVED_ROUTES = { '/Games/games.json': new URL('/games.json', ESTATE.play).href };

function acceptedMove(route, error) {
  if (!(error instanceof RouteMovedError) || MOVED_ROUTES[route] !== error.finalUrl) throw error;
  return new URL(error.finalUrl);
}

function proveMovedRouteControl() {
  const elsewhere = new RouteMovedError('/Games/games.json', 'https://madebymatt.uk/Games/games.json',
    new URL('/games/', ESTATE.play).href);
  assert.throws(() => acceptedMove('/Games/games.json', elsewhere), RouteMovedError);
  const otherRoute = new RouteMovedError('/games/', 'https://madebymatt.uk/games/', MOVED_ROUTES['/Games/games.json']);
  assert.throws(() => acceptedMove('/games/', otherRoute), RouteMovedError);
  console.log('MOVED ROUTE NEGATIVE CONTROL RED — a move to any other URL, or of any other route, still throws');
}

async function fetchRoute(route) {
  let served;
  try {
    served = await estateFetch(route, { map: ESTATE, agent: 'townlife-live-closeout' });
  } catch (error) {
    const moved = acceptedMove(route, error);
    console.log(`ROUTE MOVED (accepted) — ${route} -> ${moved.href}`);
    served = await estateFetch(moved.pathname, { map: ESTATE, origin: moved.origin, agent: 'townlife-live-closeout' });
  }
  return {
    route,
    origin: served.origin,
    finalUrl: served.finalUrl,
    status: served.status,
    contentType: served.contentType,
    headers: {
      'Cache-Control': served.headers['cache-control'],
      ETag: served.headers.etag,
      Age: served.headers.age,
      'Last-Modified': served.headers['last-modified'],
    },
    bytes: served.bytes,
    sha256: served.sha256,
  };
}

function assertRouteMarker(served, marker) {
  assert(served.bytes.includes(Buffer.from(marker)), `${served.route} is missing marker ${JSON.stringify(marker)}`);
}

function proveRouteMarkerControl(localRelative, marker, root = ROOT) {
  const local = fs.readFileSync(path.join(root, localRelative));
  assert(local.includes(Buffer.from(marker)), `${localRelative} does not contain its declared live marker`);
  const withoutMarker = Buffer.from(local.toString('utf8').replace(marker, 'data-live-marker-control-removed="true"'));
  assert.throws(
    () => assertRouteMarker({ route: `${localRelative} CONTROL`, bytes: withoutMarker }, marker),
    /is missing marker/,
  );
  console.log(`LIVE MARKER NEGATIVE CONTROL RED — removed ${JSON.stringify(marker)} from ${localRelative}`);
}

function assertExactRoute(served, localRelative, marker, root = ROOT) {
  const local = fs.readFileSync(path.join(root, localRelative));
  assert.equal(served.status, 200, `${served.route} returned ${served.status}`);
  assertRouteMarker(served, marker);
  assert.deepEqual(served.bytes, local, `${served.route} differs from ${localRelative}`);
  return { localRelative, bytes: local.length, sha256: sha256(local), match: true };
}

function maxAge(cacheControl) {
  if (cacheControl === 'MISSING') return null;
  const shared = /(?:^|,)\s*s-maxage=(\d+)/i.exec(cacheControl);
  const ordinary = /(?:^|,)\s*max-age=(\d+)/i.exec(cacheControl);
  return Number(shared?.[1] ?? ordinary?.[1] ?? 0);
}

async function openShelf(page, route, townSelector, cardSelector, origin) {
  const requests = [];
  const listener = request => {
    if (/\/games\.json(?:\?|$)/i.test(new URL(request.url()).pathname + new URL(request.url()).search)) requests.push(request.url());
  };
  page.on('request', listener);
  const response = await page.goto(new URL(route, origin).href, { waitUntil: 'networkidle', timeout: 60_000 });
  assert.equal(response?.status(), 200, `${route} browser navigation failed`);
  const town = page.locator(townSelector).first();
  await town.waitFor({ state: 'attached', timeout: 30_000 });
  await town.evaluate(element => {
    const details = element.closest('details');
    if (details) details.open = true;
  });
  const card = cardSelector === townSelector
    ? town
    : page.locator(cardSelector).filter({ has: page.locator(townSelector) }).first();
  await card.scrollIntoViewIfNeeded();
  assert.equal(await card.isVisible(), true, `${route} Town Life card is not visible`);
  const text = await card.innerText();
  assert(text.includes(STATUS), `${route} Town Life card is missing the exact preview sentence`);
  const box = await card.boundingBox();
  assert(box && box.width > 0 && box.height > 0, `${route} Town Life card has no rendered box`);
  assert(box.x >= -1 && box.x + box.width <= VIEWPORT.width + 1, `${route} Town Life card escapes 390px: ${JSON.stringify(box)}`);
  page.off('request', listener);
  return { requests: [...new Set(requests)], cardBox: box };
}

async function checkTown(page) {
    const heading = page.locator('h1');
    assert.equal(await heading.count(), 1, 'live Town Life must have exactly one h1');
    assert.equal((await heading.innerText()).trim(), 'Town Life');
    const headingBox = await heading.boundingBox();
    assert(headingBox && headingBox.y >= 0 && headingBox.width > 0 && headingBox.height > 0, `live h1 geometry invalid: ${JSON.stringify(headingBox)}`);
    const status = page.getByText(GUIDE, { exact: true });
    assert.equal(await status.count(), 1, 'live Town Life must show the exact preview sentence once');
    const statusBox = await status.boundingBox();
    assert(statusBox && statusBox.y >= 0 && statusBox.y + statusBox.height <= VIEWPORT.height,
      `live preview sentence is outside the initial 390×844 viewport: ${JSON.stringify(statusBox)}`);

    return { headingBox, statusBox };
}

async function checkSourceCache(page) {
  const mode = await page.evaluate(() => window.MBM_STAMP('/Games/games.json').opts.cache);
  assert.equal(mode, 'no-cache', 'The source must revalidate the cross-repository manifest');
}

async function observeBrowser(origin) {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: VIEWPORT, hasTouch: true, serviceWorkers: 'block', extraHTTPHeaders: { 'Cache-Control': 'no-cache' } });
  const page = await context.newPage();
  try {
    let response = await page.goto(new URL('/townlife/', origin).href, { waitUntil: 'load', timeout: 60_000 });
    assert.equal(response?.status(), 200);
    const { headingBox, statusBox } = await checkTown(page);

    const games = await openShelf(page, '/games/', 'a.gcard[href="/townlife/"]', 'a.gcard[href="/townlife/"]', origin);
    await checkSourceCache(page);
    const gamesCount = await page.locator('a.pick, a.gcard').count();
    const pupils = await openShelf(page, '/for/pupils/', 'a[href="/townlife/"]', 'article.mf-pupil-game', origin);
    const pupilsCount = await page.locator('article.mf-pupil-game').count();

    const mainRequests = [];
    const mainListener = request => {
      if (new URL(request.url()).pathname.endsWith('/Games/games.json')) mainRequests.push(request.url());
    };
    page.on('request', mainListener);
    response = await page.goto(new URL('/main/', origin).href, { waitUntil: 'networkidle', timeout: 60_000 });
    assert.equal(response?.status(), 200, '/main/ browser navigation failed');
    await checkSourceCache(page);
    page.off('request', mainListener);
    return {
      headingBox,
      statusBox,
      games: { ...games, count: gamesCount },
      pupils: { ...pupils, count: pupilsCount },
      consumers: {
        '/games/': games.requests,
        '/for/pupils/': pupils.requests,
        '/main/': [...new Set(mainRequests)],
      },
    };
  } finally {
    await context.close();
    await browser.close();
  }
}

// Source renderers and deployed pages have different owners. Exercise both sets.
async function verifySource() {
  const server = await sourceServer(ROOT);
  try {
    const source = {};
    for (const [route, file, marker] of [
      ['/townlife/', 'townlife/index.html', GUIDE],
      ['/games/', 'games/index.html', 'id="genreSections"'],
      ['/for/pupils/', 'for/pupils/index.html', STATUS],
      ['/main/', 'main/index.html', '/Games/games.json'],
    ]) {
      const response = await fetch(new URL(route, server.origin));
      const bytes = Buffer.from(await response.arrayBuffer());
      source[route] = assertExactRoute({ route, status: response.status, bytes }, file, marker);
    }
    return { source, browser: await observeBrowser(server.origin) };
  } finally { server.close(); }
}

function verifyDeployed(root, routes, canonical) {
  const binding = JSON.parse(fs.readFileSync(path.join(root, 'binding.json')));
  const provenance = { ...binding };
  for (const [key, member, marker] of [
    ['townlife', 'games/townlife/index.html', GUIDE],
    ['games', 'games/games/index.html', 'id="game-grid"'],
    ['pupils', 'site/for/pupils/index.html', 'id="pupil-search"'],
    ['main', 'site/main/index.html', 'id="home-title"'],
    ['siteMirror', 'games/data/source-manifests/games.json', STATUS],
    ['manifest', 'games/games.json', STATUS],
  ]) {
    const route = routes[key];
    proveRouteMarkerControl(member, marker, root);
    provenance[key] = assertExactRoute(route, member, marker, root);
    // Retain the marker but alter a byte. The equality check must still fire.
    const altered = Buffer.concat([route.bytes, Buffer.from(' ')]);
    assert.throws(() => assertExactRoute({ ...route, bytes: altered }, member, marker, root), /differs from/);
  }
  assertExactRoute(routes.siteMirror, 'data/source-manifests/games.json', STATUS);
  assert(routes.manifest.bytes.equals(canonical.bytes), 'Live manifest differs from the canonical shelf');
  return provenance;
}

const deployment = await waitForDeployment();
const canonical = await waitForCanonicalTown();
proveRouteMarkerControl('games/index.html', 'id="genreSections"');
proveMovedRouteControl();
proveSurfaceControls(canonical.document.games);
const { source, browser } = await verifySource();
const archiveRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'townlife-review-'));
let provenance, gamesRoute, pupilsRoute, manifestRoute, mirrorRoute, townRoute, mainRoute;
try {
  execFileSync('python3', [path.join(ROOT, 'tools/townlife/publication_bytes.py'),
    archiveRoot, expectedSha, canonical.sha], { stdio: 'inherit' });
  [gamesRoute, pupilsRoute, manifestRoute, mirrorRoute, townRoute, mainRoute] = await Promise.all([
    fetchRoute('/games/'), fetchRoute('/for/pupils/'), fetchRoute('/Games/games.json'),
    fetchRoute('/data/source-manifests/games.json'), fetchRoute('/townlife/'), fetchRoute('/main/'),
  ]);
  provenance = verifyDeployed(archiveRoot, {
    games: gamesRoute, pupils: pupilsRoute, manifest: manifestRoute, siteMirror: mirrorRoute,
    townlife: townRoute, main: mainRoute,
  }, canonical);
} finally { fs.rmSync(archiveRoot, { recursive: true, force: true }); }
assert.equal(manifestRoute.status, 200, '/Games/games.json did not return 200');
assert.match(manifestRoute.contentType, /json/i, '/Games/games.json content type is not JSON');
assert.deepEqual(manifestRoute.bytes, canonical.bytes, 'served canonical differs from Games/main');
assert.deepEqual(manifestRoute.bytes, fs.readFileSync(path.join(ROOT, 'data/source-manifests/games.json')),
  'served canonical differs from the committed Site mirror');
provenance.canonical = { gamesMergeSha: canonical.sha, bytes: canonical.bytes.length, sha256: sha256(canonical.bytes), match: true };

const hashes = Object.fromEntries([gamesRoute, pupilsRoute, townRoute, mainRoute].map(r => [r.route, r.sha256]));
// Only the deployed Play grid includes the extra games. Its hidden cards still
// carry precise launch URLs, including grouped editions and saved Trekkers links.
const additions = provenance.playAdditions;
assert(Array.isArray(additions) && additions.length, 'Missing pinned Play additions');
proveSurfaceControls(canonical.document.games, additions);
const published = await observePublished(ESTATE, VIEWPORT, canonical.document.games, checkTown, hashes, additions);
const count = canonical.document.games.length;
// Ruling ug-4: both source Top Picks rails render from the featured flag, one card per featured game.
const rail = canonical.document.games.filter(game => game.featured === true).length;
assert(rail > 0, 'canonical manifest features no games, so the Top Picks rail would be empty');
assert.equal(browser.games.count, count + rail, `/games/ expected ${count + rail} cards`);
assert.equal(browser.pupils.count, count + rail, `/for/pupils/ expected ${count + rail} cards`);
assert(browser.consumers['/games/'].length > 0, '/games/ runtime manifest request was not observed');
assert(browser.consumers['/main/'].length > 0, '/main/ runtime manifest request was not observed');
assert.equal(browser.consumers['/for/pupils/'].length, 0, '/for/pupils/ unexpectedly fetched a games manifest');

const gameSource = fs.readFileSync(path.join(ROOT, 'games/index.html'), 'utf8');
const mainSource = fs.readFileSync(path.join(ROOT, 'main/index.html'), 'utf8');
assert(gameSource.includes('opts:{cache:"no-cache"}') && gameSource.includes('/Games/games.json'));
assert(mainSource.includes('opts:{cache:"no-cache"}') && mainSource.includes('/Games/games.json'));
const headerSets = {
  '/main/': mainRoute.headers,
  '/games/': gamesRoute.headers,
  '/for/pupils/': pupilsRoute.headers,
  '/Games/games.json': manifestRoute.headers,
  '/data/source-manifests/games.json': mirrorRoute.headers,
  '/townlife/': townRoute.headers,
};
function assertCacheHeader(value) {
  assert.match(value, /(?:^|,)[ ]*(?:(?:s-maxage|max-age)=[0-9]+|no-cache|no-store)(?:[ ]*,|$)/i,
    'Missing explicit response cache policy');
}
assert.throws(() => assertCacheHeader('MISSING'), /Missing explicit/);
for (const headers of Object.values(headerSets)) assertCacheHeader(headers['Cache-Control']);
const cache = {
  sourceRuntimeConsumers: browser.consumers,
  publishedRuntimeFetches: published.manifestRequests,
  renderer: 'tools/stamp-data.py emits MBM_STAMP; games/index.html and main/index.html own their fetch calls',
  manifestHeaderLifetimeSeconds: maxAge(manifestRoute.headers['Cache-Control']),
  gamesHtmlHeaderLifetimeSeconds: maxAge(gamesRoute.headers['Cache-Control']),
  sourceEffectiveManifestLifetimeSeconds: 0,
  reason: 'Both source runtime consumers call MBM_STAMP for an unstamped cross-repository URL, which supplies fetch cache:"no-cache" and forces revalidation.',
  verdict: 'CACHE HEADERS OK',
};

const routes = Object.fromEntries([gamesRoute, pupilsRoute, manifestRoute, mirrorRoute, townRoute, mainRoute].map(item => [item.route, {
  finalUrl: item.finalUrl,
  status: item.status,
  contentType: item.contentType,
  headers: item.headers,
  bytes: item.bytes.length,
  sha256: item.sha256,
}]));
const report = { expectedSha, deployment, routes, headerSets, provenance, source, browser, published, cache, counts: { canonical: count, rail, gamesCards: browser.games.count, pupilCards: browser.pupils.count } };
fs.mkdirSync(path.join(ROOT, 'artifacts/townlife'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'artifacts/townlife/live.json'), JSON.stringify(report, null, 2) + '\n');
console.log('LIVE_JSON ' + JSON.stringify(report));
for (const [route, headers] of Object.entries(headerSets)) console.log(`HEADERS ${route} ${JSON.stringify(headers)}`);
console.log(`B0 — source /games/ and /main/ fetch /Games/games.json at runtime; /for/pupils/ does not; owner: ${cache.renderer}`);
console.log(`B1 — manifest header lifetime ${cache.manifestHeaderLifetimeSeconds}s; /games/ HTML ${cache.gamesHtmlHeaderLifetimeSeconds}s; source effective manifest lifetime ${cache.sourceEffectiveManifestLifetimeSeconds}s (${cache.reason})`);
console.log(cache.verdict);
console.log(`PUBLICATION GREEN — deployment ${deployment.deploymentId}; Site ${expectedSha}; Games ${canonical.sha}; ${count}+${rail}=${count + rail} cards on both source shelves, ${published.games} on Play`);
