import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { assertInventory, proveSurfaceControls } from './publication_surfaces.mjs';

const read = file => JSON.parse(fs.readFileSync(new URL('../../' + file, import.meta.url)));
const canonical = read('data/source-manifests/games.json').games;
const additions = read('domain-split/play/additions.json').items.map(item => item.url);
const original = canonical.map(game => game.href);
const all = [...original, ...additions];

test('legacy shelves and the full Play grid have independent exact inventories', () => {
  proveSurfaceControls(canonical);
  proveSurfaceControls(canonical, additions);
  assertInventory([...all].reverse().map(route => encodeURI(decodeURIComponent(route))), canonical, additions);
  assert.throws(() => assertInventory(all, canonical), /one launch link/);
  assert.throws(() => assertInventory(original, canonical, additions), /one launch link/);
});

test('a missing saved route, duplicate, or foreign replacement must fail even at the correct count', () => {
  const retired = '/Lessons/Games/Trekkers_Trail_Runner_Tees_Coast.html';
  assert(original.includes(retired));
  for (const [from, to] of [[retired, additions[0]], [additions[0], additions[1]], [additions[0], '/unknown/']]) {
    const links = all.map(route => route === from ? to : route);
    assert.throws(() => assertInventory(links, canonical, additions), /one launch link/);
  }
});

test('a pinned addition cannot alias an existing canonical route', () => {
  const overlap = [...additions, '/townlife/'];
  assert.throws(() => assertInventory([...original, ...overlap], canonical, overlap), /one launch link/);
});
