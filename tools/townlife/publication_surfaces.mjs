// Separate the source renderer, the built game shelf and the education front doors.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import http from 'node:http';
import path from 'node:path';

const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

export async function sourceServer(root) {
  const server = http.createServer((req, res) => {
    try {
      const route = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      // The cross-repository manifest is served from the byte-proved Site mirror.
      const relative = route === '/Games/games.json' ? 'data/source-manifests/games.json'
        : route.slice(1) + (route.endsWith('/') ? 'index.html' : '');
      const file = fs.realpathSync(path.join(root, relative));
      if (!file.startsWith(root + path.sep) || relative.split('/').some(v => v.startsWith('.'))) throw Error();
      const bytes = fs.readFileSync(file);
      res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
      res.end(bytes);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((ok, fail) => server.once('error', fail).listen(0, '127.0.0.1', ok));
  return { origin: 'http://127.0.0.1:' + server.address().port, close: () => server.close() };
}

export function assertInventory(routes, games, additions = []) {
  const normal = route => decodeURIComponent(route);
  const actual = routes.map(normal).sort();
  const expected = [...games.map(g => g.href), ...additions].map(normal).sort();
  assert(new Set(expected).size === expected.length && actual.length === expected.length
    && actual.every((route, i) => route === expected[i]),
    'Play must render exactly one launch link per canonical game and pinned addition');
}

function assertNoFetch(requests) {
  assert.equal(requests.length, 0, 'A static publication unexpectedly fetched a game manifest');
}

export function proveSurfaceControls(games, additions = []) {
  const routes = [...games.map(g => g.href), ...additions];
  const check = links => assertInventory(links, games, additions);
  check(routes);
  assert.throws(() => check(routes.slice(1)), /one launch link/);
  assert.throws(() => check([routes[1], ...routes.slice(1)]), /one launch link/);
  if (additions.length) {
    assert.throws(() => check(routes.slice(0, -1)), /one launch link/);
    assert.throws(() => check([...routes.slice(0, -1), routes[0]]), /one launch link/);
    assert.throws(() => check([...routes, '/not-in-play/']), /one launch link/);
  }
  assert.throws(() => assertNoFetch(['/games.json']), /unexpectedly fetched/);
}

export async function observePublished(map, viewport, games, checkTown, hashes, additions) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport, hasTouch: true, serviceWorkers: 'block',
      extraHTTPHeaders: { 'Cache-Control': 'no-cache' } });
    const page = await context.newPage();
    const requests = [];
    page.on('request', r => {
      if (/\/games\.json$/i.test(new URL(r.url()).pathname)) requests.push(r.url());
    });
    const address = route => new URL(route, map.originFor(route)).href;
    const complete = async (response, route) => {
      assert.equal(response?.status(), 200);
      assert.equal(page.url(), address(route));
      assert.equal(await response.finished(), null, 'Document transfer did not finish');
      const hash = createHash('sha256').update(await response.body()).digest('hex');
      assert.equal(hash, hashes[route], 'Browser document differs from deployed bytes');
      await page.waitForLoadState('load');
    };
    const visit = async route => {
      const response = await page.goto(address(route), { waitUntil: 'networkidle', timeout: 60_000 });
      await complete(response, route);
    };
    for (const [route, marker] of [['/main/', '#home-title'], ['/for/pupils/', '#pupil-search']]) {
      await visit(route);
      assert.equal(await page.locator(marker).isVisible(), true, 'Missing education front door');
      assert.equal(await page.locator('a[href="/townlife/"], [data-card], article.mf-pupil-game').count(), 0);
      assertNoFetch(requests);
    }
    await visit('/games/');
    const grid = page.locator('#game-grid [data-card]');
    const links = await grid.evaluateAll(cards => cards.map(card => {
      const links = card.querySelectorAll('a[data-play][href]');
      if (links.length !== 1) throw Error('Expected a single launch link per game card');
      return links[0].getAttribute('href');
    }));
    assertInventory(links, games, additions);
    await page.locator('#query').fill('Town Life');
    const launch = grid.locator('a[data-play][href="/townlife/"]');
    await launch.waitFor({ state: 'visible' });
    await launch.scrollIntoViewIfNeeded();
    const box = await launch.boundingBox();
    assert(box && box.width > 0 && box.height > 0 && box.x >= -1 && box.x + box.width <= viewport.width + 1,
      'The published launch link escapes the phone viewport');
    assert.equal(await launch.getAttribute('aria-label'), 'Play Town Life');
    assertNoFetch(requests);
    const [response] = await Promise.all([
      page.waitForResponse(r => r.request().isNavigationRequest() && r.url() === address('/townlife/')),
      launch.click(),
    ]);
    assert.equal(response.status(), 200);
    await page.waitForURL(address('/townlife/'), { waitUntil: 'load' });
    await complete(response, '/townlife/');
    const town = await checkTown(page);
    assertNoFetch(requests);
    return { ...town, cardBox: box, games: links.length, manifestRequests: requests.length };
  } finally { await browser.close(); }
}
