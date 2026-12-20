#!/usr/bin/env node

// Exercise the shipped grid, including the cached path and the telemetry used by QA.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../../townlife/index.html', import.meta.url), 'utf8');
const definition = source.match(/^class SpatialHashGrid\{[\s\S]*?^\}/m);
assert.ok(definition, 'missing spatial grid');
const Grid = runInNewContext(`${definition[0]}\nSpatialHashGrid`);
const grid = new Grid(128);
const entries = [];
let queries = 0, candidates = 0;
function insert(item) {
  entries.push(item);
  grid.insert(item);
}

// Independent reference. Visit each cell in order and intersect all item spans,
// without using the game's buckets, key packing, or probe cache.
const cell = n => Math.floor(n / 128);
function check(x, y, radius) {
  const left = x - radius, top = y - radius;
  const expected = new Set();
  for (let j = cell(top); j <= cell(top + radius * 2); j++) {
    for (let i = cell(left); i <= cell(left + radius * 2); i++) {
      for (const item of entries) {
        if (i >= cell(item.x) && i <= cell(item.x + item.w)
          && j >= cell(item.y) && j <= cell(item.y + item.h)) expected.add(item);
      }
    }
  }
  const list = [...expected];
  for (const method of ['staticProbe', 'staticProbe', 'queryCircle']) {
    const actual = grid[method](x, y, radius);
    assert.equal(actual.length, list.length);
    list.forEach((item, index) => assert.equal(actual[index], item));
    queries++;
    candidates += list.length;
    if (method === 'queryCircle') actual.splice(0); // Ordinary callers own their result.
  }
  assert.equal(grid.stats().queries, queries);
  assert.equal(grid.stats().candidates, candidates);
}

check(0, 0, 9);
const shared = { x: -144, y: -5, w: 272, h: 144 };
insert(shared);
insert({ ...shared });
insert(shared);
insert({ x: -256, y: -256, w: 10, h: 128 });
insert({ x: 128, y: 1, w: 56, h: 368 });
for (const x of [-128.5, -128, -127, -24, -9, 0, 1, 9, 24, 104, 119, 127, 128, 256]) {
  for (const y of [-129, -128, -9, 0, 9, 104, 128, 151, 192]) {
    for (const r of [0, 9, 24, 64, 165]) check(x, y, r);
  }
}
for (const i of [-16385, -16384, -8193, -8192, 8191, 8192, 16383, 16384]) {
  insert({ x: i * 128, y: 0, w: 2, h: 2 });
  insert({ x: 0, y: i * 128, w: 2, h: 2 });
  check(i * 128, 0, 9);
  check(0, i * 128, 9);
  check(0, 0, 9);
}
check(128, 128, 24);
check(128, 128, 24);
const count = queries;
grid.clear();
queries = candidates = entries.length = 0;
assert.equal(grid.stats().insertions, 0);
check(128, 128, 24);
insert({ x: 120, y: 120, w: 10, h: 10 });
check(128, 128, 24);
console.log(`Passed ${count + queries} grid queries including exact edges, wide spans and invalidation.`);
