'use strict';
// Inspect the current published links and cards without adding classes or
// moving their contents. No account, register or lesson content is needed.
const assert = require('node:assert/strict');
const {audiences} = require('../data/audience-homepages.json');
const home = ['.home-door-card', '.home-pathway-card', '.home-subject-tile', '.home-tool-card'];
const routes = new Map([
  ['/', home], ['/main/', home],
  ['/teach/', ['.mbm-task-card', '.mbm-start-card']],
  ['/education-hub/', ['.mbm-start-card']],
  ...Object.values(audiences).map(({route}) => [route,
    ['/for/pupils/', '/for/teachers/'].includes(route) ? ['.fd-shortcut', '.fd-subject'] : ['.gv-card']])
]);

async function checkHubTiles(page, route) {
  if (!routes.has(route)) return;
  const result = await page.evaluate(selectors => {
    const issues = [];
    let nodes = 0, minimum = Infinity;
    function rgb(value) {
      const match = /^rgba?\(([^)]+)\)$/.exec(value);
      if (!match) throw Error('Unsupported tile colour ' + value);
      const [r, g, b, a = 1] = match[1].split(',').map(Number);
      return [r, g, b, a];
    }
    function luminance(channels) {
      const [r, g, b] = channels.map(n => n / 255).map(n =>
        n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4);
      return .2126*r + .7152*g + .0722*b;
    }
    function contrast(el) {
      const ink = rgb(getComputedStyle(el).color);
      // These cards use solid fills. Fail closed if a future design needs
      // gradient sampling or compositing instead of claiming a contrast pass.
      if (ink[3] !== 1) throw Error('Translucent tile text');
      for (let n = el; n; n = n.parentElement) {
        const s = getComputedStyle(n);
        if (s.backgroundImage !== 'none' || Number(s.opacity) !== 1)
          throw Error('Unmeasured tile layer on ' + n.className);
        const bg = rgb(s.backgroundColor);
        if (!bg[3]) continue;
        if (bg[3] !== 1) throw Error('Translucent tile background on ' + n.className);
        const a = luminance(ink), b = luminance(bg);
        return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
      }
      throw Error('No opaque tile background');
    }
    for (const selector of selectors) {
      const cards = [...document.querySelectorAll('main ' + selector)].filter(e => e.getClientRects().length);
      if (!cards.length) issues.push('Missing ' + selector);
      for (const card of cards) {
        const before = nodes;
        for (const el of [card, ...card.querySelectorAll('*')]) {
          if (!el.getClientRects().length || getComputedStyle(el).visibility !== 'visible') continue;
          const label = selector + ' ' + el.tagName + '.' + el.className;
          if (el.clientWidth && el.scrollWidth > el.clientWidth + 1 && !el.matches('.gv-sr'))
            issues.push('Overflow ' + label);
          if (el.matches('a[href], button')) {
            const box = el.getBoundingClientRect();
            if (box.width < 44 || box.height < 44) issues.push('Small target ' + label);
          }
          if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
          nodes++;
          const ratio = contrast(el);
          minimum = Math.min(minimum, ratio);
          if (!(ratio >= 7)) issues.push('Contrast ' + label + ' ' + ratio);
          if (parseFloat(getComputedStyle(el).fontSize) < 18) issues.push('Small text ' + label);
        }
        if (nodes === before) issues.push('Empty ' + selector);
      }
    }
    return {nodes, minimum, issues};
  }, routes.get(route));
  assert.deepEqual(result.issues, [], route + ' ' + result.issues.slice(0, 4).join(', '));
  return result;
}

async function proveTileChecks(page) {
  for (const [rule, reason] of [
    ['color: white !important; background: white !important', /Contrast/],
    ['font-size: 10px !important', /Small text/],
    ['display: block; width: 1px !important; white-space: nowrap !important', /Overflow/]
  ]) {
    const style = await page.addStyleTag({content: 'main .mbm-start-card strong {' + rule + '}'});
    try {
      await assert.rejects(checkHubTiles(page, '/education-hub/'), reason);
    } finally {
      await style.evaluate(el => el.remove());
    }
  }
  await checkHubTiles(page, '/education-hub/');
}

module.exports = {checkHubTiles, proveTileChecks, routes};
