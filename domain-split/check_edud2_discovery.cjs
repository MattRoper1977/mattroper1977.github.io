/* EDU-D2: verify the actual metadata filters and guarded public title map. */
'use strict';
const publicPathwayText = require('./expected_public_pathway.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
exports.verify = async ({page, origin}) => {
  const rows = await (await page.request.get(origin+'/Lessons/resources.json')).json();
  const mapResponse = await page.request.get(origin+'/Lessons/assets/catalogue/display-titles.json');
  const map = mapResponse.ok() ? await mapResponse.json() : null;
  const title = r => { const e = map?.schema === 1 && map.entries?.[r.file]; return publicPathwayText(e && e.id === (r.id||'') && e.originalTitle === r.title ? e.displayTitle : r.title); };
  const eligible = rows.filter(r => /^lesson$/i.test(r.type) && r.unit && r.file.includes('/Grow/'));
  assert(eligible.length, 'An existing GROW lesson supplies the unit filter journey');
  const lesson = eligible[0];
  for (const width of [320,390,900,1280]) {
    await page.setViewportSize({width,height:900});
    await page.goto(origin+'/resources/');
    await page.locator('#rxUnit option').nth(1).waitFor({state:'attached'});
    const actualUnits = await page.locator('#rxUnit option').evaluateAll(es=>es.map(e=>e.value).filter(Boolean));
    assert(actualUnits.includes(lesson.unit));
    await page.locator('#rxSubs').selectOption('science');
    await page.locator('#rxPath').selectOption('GROW');
    await page.locator('#rxUnit').selectOption(lesson.unit);
    assert.equal(new URL(page.url()).searchParams.get('unit'),lesson.unit);
    await page.locator('#lessonList a').first().waitFor();
    const links = await page.locator('#lessonList > li > a').evaluateAll(es=>es.map(e=>({href:e.getAttribute('href'),title:e.textContent})));
    assert(links.length);
    for (const link of links) {
      const r=rows.find(r=>'/Lessons/'+encodeURI(r.file)===link.href);
      assert(r && r.unit===lesson.unit && r.file.includes('/Grow/'), 'Subject/pathway/unit intersect on real records');
      assert.equal(link.title,title(r));
    }
    const geometry = await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth+1,small:[...document.querySelectorAll('.rx-filters select,.title-reference summary')].filter(e=>e.getClientRects().length).some(e=>e.getBoundingClientRect().height<44)}));
    assert.deepEqual(geometry,{overflow:false,small:false});
    fs.mkdirSync('audit-output/education-navigation/edud2-discovery',{recursive:true});
    await page.screenshot({path:`audit-output/education-navigation/edud2-discovery/resources-${width}.png`,fullPage:true});
    await page.locator('#rxSearch').fill('edud2-no-such-topic-9af68');
    await page.locator('#empty').waitFor({state:'visible'});
    await page.locator('#rxClear').click();
    assert.equal(new URL(page.url()).searchParams.get('unit'),null);
    assert.equal(await page.locator('#rxUnit').inputValue(),'');
    assert(await page.locator('#rxSearch').evaluate(e=>e===document.activeElement));
  }
  for (const q of [lesson.title,lesson.id]) {
    await page.goto(origin+'/resources/?q='+encodeURIComponent(q));
    const result=page.locator('#lessonList > li > a').filter({hasText:title(lesson)});
    await result.first().waitFor();
    assert((await result.first().getAttribute('href')).endsWith(encodeURI(lesson.file)));
  }
  await page.setViewportSize({width:390,height:844});
  // Spring 2 uses query-string links. Preserve every code, and keep Spring 1 Week 2 separate.
  const spring2 = '/spring-2/?lesson=';
  const entries = (await (await page.request.get(origin + '/data/mbm-unified-search.json')).json()).entries;
  const boardLinks = entries.filter(e => e.route.startsWith(spring2));
  assert.equal(boardLinks.length, 133);
  assert.equal(new Set(boardLinks.map(e => e.route)).size, 133);
  assert.deepEqual([1,2,3,4,5].map(n => boardLinks.filter(e =>
    e.route.includes('_S2_W0' + n) && e.meta.startsWith('Spring 2 · Week ' + n + ' · ')).length),
    [27,27,28,27,24]);
  const code = 'SCI_BUILD_S2_W02_L1';
  const directBoard = spring2 + code;
  await page.goto(origin + '/resources/?q=Spring+2');
  await page.locator('#lessonList a[href="' + directBoard + '"]').waitFor();
  assert.deepEqual(await page.locator('#lessonList a[href^="/spring-"]').evaluateAll(as =>
    as.map(a => a.getAttribute('href')).sort()), boardLinks.map(e => e.route).sort());
  await page.locator('#rxSubs').selectOption('science');
  await page.locator('#rxPath').selectOption('BUILD');
  await page.locator('#rxSearch').fill('Spring 2 Week 2');
  assert.deepEqual(await page.locator('#lessonList a[href^="/spring-"]').evaluateAll(as =>
    as.map(a => a.getAttribute('href')).sort()), [directBoard, spring2 + 'SCI_BUILD_S2_W02_L2']);
  await page.keyboard.press('Control+k');
  await page.locator('#edu-cmd-input').fill(code);
  await page.locator('#edu-cmd-list a[href="' + directBoard + '"]').waitFor();
  await page.keyboard.press('Escape');
  await page.goto(origin + '/for/pupils/');
  assert.equal(await page.locator('#pupil-spring a[href="/spring-2/"]:visible').count(), 1);
  await page.goto(origin + '/Lessons/');
  await page.locator('#hub-spring-boards').waitFor({state: 'attached'});
  await page.locator('#search').fill(code);
  const springLink = page.locator('#hub-spring-list a[href="' + directBoard + '"]');
  await springLink.waitFor();
  assert.equal(await page.locator('#hub-spring-heading').textContent(), 'Spring 2 boards');
  await springLink.click();
  await page.locator('#s2menu').waitFor();
  assert.equal(await page.locator('#title').textContent(), boardLinks.find(e => e.route === directBoard).title);
  // Week filters alone missed missing boards in the ordinary half-term list.
  await page.goto(origin+'/Lessons/');
  await page.locator('#scards a[data-spring-hub]').first().waitFor();
  assert.equal(await page.locator('#scards a[data-spring-hub]').count(), 10);
  assert.equal(await page.locator('[data-card="lifeskills"] a[data-spring-topic]').count(), 4);
  // Enter via the actual hub. A Spring search used to cancel every
  // Autumn week selection, even though the week buttons were still visible.
  const hubTerms = page.locator('#scards [data-card="science"] a[data-browse-term]');
  assert.deepEqual(await hubTerms.allTextContents(), ['Autumn 1','Autumn 2','Spring 1']);
  const destinations = await hubTerms.evaluateAll(links => links.map(a => a.href));
  for (const url of destinations) {
    const params = new URL(url).searchParams;
    const term = params.get('term');
    assert(!params.has('q'));
    await page.goto(url);
    await page.locator('#rows [data-group="unit|'+term+'"] a.go:visible').first().waitFor();
    assert.deepEqual((await page.locator('#term-nav button').allTextContents()).slice(0,3),
      ['Autumn 1','Autumn 2','Spring 1']);
  }
  await page.goto(origin+'/Lessons/subject.html?subject=science&pathway=BUILD&q=Spring+1');
  await page.locator('#term-nav button[data-term-open="unit|Autumn 1"]').waitFor();
  for (const term of ['Autumn 1','Autumn 2']) {
    await page.locator('#sci-weeks [data-week-filter="'+term+' · Week 1"]').click();
    await page.locator('#rows [data-group="unit|'+term+'"] a.go:visible').first().waitFor();
    assert.equal(await page.locator('#search').inputValue(), '');
  }
  for (const [subject, last] of [['science','SCI_BUILD_S1_W06_P2'],
      ['humanities-re','HUM_BUILD_S1_W06'], ['art-studio','ART_BUILD_S1_W06_P2']]) {
    await page.goto(origin+'/Lessons/subject.html?subject='+subject);
    await page.locator('#rows .teaching-week a[data-board]').first().waitFor({state:'attached'});
    const terms = await page.locator('#term-nav button').allTextContents();
    assert(terms.includes('Autumn 2') && terms[terms.indexOf('Autumn 2')+1] === 'Spring 1', subject);
    await page.locator('#term-nav button[data-term-open="unit|Spring 1"]').click();
    const weeks = page.locator('#rows [data-group="unit|Spring 1"] .teaching-week');
    assert.equal(await weeks.count(), 6, subject);
    for (let n=0; n<6; n++) {
      const week = weeks.nth(n);
      assert.match(await week.locator(':scope > button').innerText(), new RegExp('Spring 1 · Week '+(n+1)));
      assert.equal(await week.locator('a.go[data-board]').count(), 2, subject);
    }
    const sixth = weeks.last(), heading = sixth.locator(':scope > button');
    if (await heading.getAttribute('aria-expanded') !== 'true') await heading.click();
    const link = sixth.locator('a.go[data-board="'+last+'"]');
    assert(await link.isVisible() && await link.getAttribute('href') === '/spring-1/'+last+'/index.html', last);
  }
  // Spring 2 must appear inside each subject's own term list. A shortcut to
  // the whole collection cannot substitute for the individual week cards.
  for (const [slug, counts, subjects] of [
    ['science', [2, 2, 2, 2, 2], ['SCI']],
    ['humanities-re', [2, 2, 2, 2, 2], ['HUM', 'RE']]
  ]) {
    await page.goto(origin + '/Lessons/subject.html?subject=' + slug + '&pathway=BUILD');
    const term = page.locator('#rows > [data-group="unit|Spring 2"]');
    const weeks = term.locator('.teaching-week');
    await weeks.first().waitFor({state:'attached'});
    const toggle = term.locator(':scope > button');
    if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
    assert.equal(await weeks.count(), counts.length, slug);
    for (const [i, count] of counts.entries()) {
      const row = weeks.nth(i);
      const button = row.locator(':scope > button');
      assert((await button.textContent()).includes('Spring 2 · Week ' + (i+1)), slug);
      if (await button.getAttribute('aria-expanded') !== 'true') await button.click();
      const links = row.locator('a.go[data-board]:visible');
      assert.equal(await links.count(), count, slug);
      const codes = await links.evaluateAll(nodes => nodes.map(a => [a.dataset.board, a.getAttribute('href')]));
      for (const [code, href] of codes) {
        assert(code.includes('_BUILD_S2_W0' + (i+1)), code);
        assert.equal(href, '/spring-2/?lesson=' + code);
      }
      for (const prefix of subjects) assert(codes.some(([code]) => code.startsWith(prefix + '_')), prefix);
    }
    if (slug === 'science') assert(await term.locator('.retained-collection a.go').count() > 0);
  }
  // Individual subject views share the catalogue's lesson URLs. Follow
  // the actual hub links, including the weeks filed under another card.
  await page.goto(origin+'/Lessons/');
  await page.locator('#subject-finder').waitFor();
  const options = await page.locator('#subject-choice option').allTextContents();
  for (const subject of ['Challenge','Creative Arts','Enterprise','Hospitality','Independent Living',
      'Personal Effectiveness','PSHE','RE','Vocational','Design and Technology','ICT and Computing']) {
    assert(options.includes(subject), subject);
  }
  const direct = await page.locator('#scards [data-view-term]').evaluateAll(links =>
    links.map(a => [a.getAttribute('aria-label'),a.href]));
  const recovered = new Set();
  for (const [name, term, weeks, lessons] of [
      ['Careers','Autumn 1',7,28], ['Careers','Autumn 2',8,16], ['Food','Autumn 1',6,22],
      ['Community Projects','Autumn 1',7,25], ['Community Projects','Autumn 2',8,8],
      ['Creative Arts','Autumn 1',7,42], ['Creative Arts','Autumn 2',7,29],
      ['Challenge','Autumn 2',7,8], ['Hospitality','Autumn 2',7,11],
      ['Vocational','Autumn 1',7,15], ['Enterprise','Autumn 2',6,6],
      ['Personal Effectiveness','Autumn 1',7,13], ['Personal Effectiveness','Autumn 2',7,14],
      ['Independent Living','Autumn 1',7,24], ['Independent Living','Autumn 2',7,9],
      ['Challenge','Spring 1',6,6], ['Hospitality','Spring 1',6,12],
      ['PSHE','Autumn 1',7,7], ['PSHE','Spring 1',6,6], ['Vocational','Spring 1',6,6],
      ['Design and Technology','Autumn 2',8,8], ['ICT and Computing','Autumn 1',8,15],
      ['RE','Spring 1',6,12]]) {
    const label = name+' · '+term;
    const match = direct.find(([text]) => text === label);
    assert(match, label);
    await page.goto(match[1]);
    await page.locator('#rows .subject-week a.go:visible').first().waitFor();
    assert(!await page.locator('#chooser').isVisible(), label);
    assert.equal(await page.locator('#sub-name').textContent(), name);
    assert.equal(await page.locator('#term-nav [aria-current]').textContent(), term);
    assert(await page.locator('#rows .subject-week').count() >= weeks, label);
    assert(await page.locator('#rows .subject-week a.lrow-title').count() >= lessons, label);
    const links = await page.locator('#rows .subject-week a.go[href^="/autumn/"]').evaluateAll(as => as.map(a => a.href));
    for (const link of links) recovered.add(link);
    if (label === 'Hospitality · Autumn 2') {
      assert.match(await page.locator('.subject-week[open] summary').innerText(), /Week 4/);
      assert.match(await page.locator('#lead a').getAttribute('href'), /subject=x-vocational/);
      assert.match(await page.locator('.subject-week summary').first().innerText(), /Earlier plan/);
    }
  }
  assert(recovered.size >= 37, 'The recovered Autumn lessons are reachable through the subject cards');
  for (const link of recovered) {
    const response = await page.request.get(link);
    assert.equal(response.status(), 200, link);
    assert((await response.text()).includes('/Lessons/subject.html?subject='), link);
  }
  // Test the generated /main/ route separately from the root landing page.
  await page.goto(origin + '/main/');
  const picks = await page.locator('#pathways .home-start-btn').evaluateAll(links => links.map(a => a.pathname));
  assert.deepEqual(picks, ['/spring-1/SCI_BUILD_S1_W01_P1/', '/spring-1/SCI_GROW_S1_W01_P1/', '/spring-1/SCI_LAUNCH_S1_W01_L1/']);
  for (const pick of picks) {
    await page.goto(origin + pick + '#first-minute');
    assert(await page.locator('#minute[open]').count());
    await page.locator('#mqnext').click();
    assert.equal(await page.locator('main section.screen').count(), 8);
    assert.equal(await page.locator('main .opt-btn, main [data-tier], main .qtxt').count(), 0);
    assert.equal(await page.locator('#scr-wedo .source-panel svg').count() > 0, true);
    assert.equal(await page.locator('main section.screen').evaluateAll(s => s.every(el => !el.textContent.includes('?'))), true);
    await page.locator('nav.stages button').nth(2).click();
    for (const step of await page.locator('#idoTabs button').all()) {
      await step.click();
      await page.locator('#idoRevStep').click();
      assert(await page.locator('.ido-panel.on .wo.shown').count());
      assert(!(await page.locator('#scr-ido').innerText()).includes('?'));
    }
    assert.equal(await page.locator('a[href="sheets.html"]').count(), 1);
    const sheets = await page.request.get(origin + pick + 'sheets.html');
    assert.equal(sheets.status(), 200);
    assert((await sheets.text()).includes('Show it as (your teacher ticks one)'));
  }
  return {widths:[320,390,900,1280],unit:lesson.unit,legacyReferenceSearch:true,titleMap:map?'available':'compatible fallback'};
};
