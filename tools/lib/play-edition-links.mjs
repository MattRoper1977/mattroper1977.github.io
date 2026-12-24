// The complete source list, the searchable editions and the expanded grid
// have different populations. Prove which routes survive every transition.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const retired = 'game-lessons-games-trekkers-trail-runner-tees-coast-html';
const secondary = new Map([
  ['game-lessons-games-cup-final-html','game-lessons-games-cup-showdown-html'],
  ['game-lessons-games-match-director-html','game-lessons-games-cup-showdown-html'],
  ['game-lessons-games-slipstream-gp-html','game-hyperdraft'],
  ['game-apexrally','game-apex-tennis'],
]);
const additions = JSON.parse(readFileSync(new URL('../../domain-split/play/additions.json', import.meta.url))).items;

export async function verifyEditionLinks(page, shelf) {
  const origin = new URL(page.url()).origin;
  const pathOf = value => {
    assert(value && typeof value === 'string', 'Missing game address');
    const u = new URL(value, origin);
    assert.equal(u.origin,origin,'Foreign game destination');
    assert(!u.search && !u.hash && !u.username && !u.password,'Game address changed');
    return decodeURIComponent(u.pathname);
  };
  const same = (a,b,reason) => assert.deepEqual([...a].sort(),[...b].sort(),reason);
  const data = await page.evaluate(()=>JSON.parse(document.querySelector('#play-data').textContent));
  const games = data.games.filter(row=>row.group==='games');
  const byId = new Map(games.map(row=>[row.id,row]));
  const targets = games.map(row=>pathOf(row.route));
  assert.equal(additions.length,10);
  assert.equal(data.counts.games,shelf.length,'Canonical game count');
  assert.equal(data.catalogue,shelf.length+additions.length,'Complete catalogue count');
  assert.equal(byId.size,data.catalogue,'Unique catalogue ids');
  assert.equal(new Set(targets).size,data.catalogue,'Unique catalogue paths');
  same(targets,[...shelf.map(g=>pathOf(g.href)),...additions.map(g=>pathOf(g.url))],'Exact catalogue routes');
  for (const g of additions) assert.equal(pathOf(byId.get('game-'+g.id).route),pathOf(g.url));
  assert.equal(pathOf(byId.get(retired).route),'/Lessons/Games/Trekkers_Trail_Runner_Tees_Coast.html');
  const leads = games.filter(g=>g.id!==retired && !secondary.has(g.id));
  assert.equal(leads.length,data.catalogue-1-secondary.size,'Four editions and the retired runner');
  const links = async selector => page.locator(selector).evaluateAll(nodes=>nodes.map(a=>[a.dataset.play,a.href]));
  const controls = await links('#game-grid .game-card:visible a[data-play]:visible');
  same(controls.map(([id])=>id),leads.map(g=>g.id),'Visible lead cards and additions');
  const accessible = new Set();
  function verify([id,href]) {
    const path = pathOf(href);
    assert.equal(path,pathOf(byId.get(id).route),'Wrong game destination for '+id);
    accessible.add(path);
  }
  controls.forEach(verify);
  for(const lead of new Set(secondary.values())) {
    const button = page.locator('#game-grid [data-card="'+lead+'"] .edition-switch');
    await button.click({timeout:6000});
    const options = await links('#dialog-editions a[data-play]:visible');
    const expected = byId.get(lead).editions;
    same(options.map(([id])=>id),expected,'All edition choices rendered for '+lead);
    for (const [other,owner] of secondary) if(owner===lead)
      assert(options.some(([id])=>id===other),'Required edition missing '+other);
    options.forEach(verify);
    await page.keyboard.press('Escape');
    assert(await button.evaluate(el=>el===document.activeElement),'Return focus to edition selector');
  }
  // Exercise the bookmark on its own page, without starting a game or saving anything.
  const bookmark = await page.context().newPage();
  try {
    const response = await bookmark.goto(origin+'/?game='+retired,{waitUntil:'domcontentloaded'});
    assert.equal(response.status(),200);
    const play = bookmark.locator('#game-dialog #dialog-play');
    await play.waitFor({state:'visible',timeout:12000});
    assert.equal(await play.getAttribute('data-play'),retired);
    verify([retired,await play.getAttribute('href')]);
    assert.equal((await bookmark.request.get(origin+byId.get(retired).route,{maxRedirects:0,timeout:30000})).status(),200);
  } finally { await bookmark.close(); }
  same(accessible,targets,'Every original and added game has a usable destination');
  assert.equal(await page.locator('#result-count').innerText(),leads.length+' games','Expanded grid total');
  return {size:leads.length,has:href=>accessible.has(pathOf(href))};
}
