'use strict';

// Usage: node original.cjs <directory containing the 29 lesson directories>
// Exercise the actual static distribution in Chromium, offline. Never echo page content.
const { chromium } = require('playwright');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

const codes = `
ART_BUILD_S1_W01_P1 ART_BUILD_S1_W01_P2 ART_GROW_S1_W01_P1 ART_GROW_S1_W01_P2
BUILD_RE_S1_W01 CAREERS_BUILD_S1_W01 CAREERS_LAUNCH_S1_W01 CHALLENGE_ALL_S1_W01
COMMUNITY_GROW_S1_W01_L1 COMMUNITY_GROW_S1_W01_L2 DT_LAUNCH_S1_W01 GROW_RE_S1_W01
HOSP_LAUNCH_S1_W01_L1 HOSP_LAUNCH_S1_W01_L2 HUM_BUILD_S1_W01 HUM_GROW_S1_W01
HUM_LAUNCH_S1_W01 ICT_LAUNCH_S1_W01 PSHE_GROW_S1_W01 RSE_LAUNCH_S1_W01
RSHE_BUILD_S1_W01 SCI_BUILD_S1_W01_P1 SCI_BUILD_S1_W01_P2 SCI_GROW_S1_W01_P1
SCI_GROW_S1_W01_P2 SCI_LAUNCH_S1_W01_L1 SCI_LAUNCH_S1_W01_L2 SCI_LAUNCH_S1_W01_L3
VOC_BUILD_S1_W01`.trim().split(/\s+/);
const examples = new Set(['ART_BUILD_S1_W01_P1', 'SCI_GROW_S1_W01_P1', 'SCI_LAUNCH_S1_W01_L1']);

async function exerciseBoard(code) {
  const check = (ok, label) => { if (!ok) throw Error('CHECK[' + label + ']'); };
  const id = key => document.getElementById(key);
  const all = selector => [...document.querySelectorAll(selector)];
  const visible = e => !!e?.getClientRects().length && getComputedStyle(e).visibility === 'visible';
  const click = key => {
    check(id(key) && !id(key).disabled, 'button ' + key);
    id(key).click();
  };
  const cfg = JSON.parse(id('aaa-cfg').textContent);
  const tabs = all('nav.stages button');
  const stages = ['arrival', 'starter', 'ido', 'wedo', 'wedo2', 'solo', 'check', 'signoff'];
  const stage = i => {
    const active = all('section.screen').filter(visible);
    check(active.length === 1 && active[0].id === 'scr-' + stages[i] &&
      active[0].innerText.trim().length > 0, 'screen ' + i);
    check(all('nav.stages button.on').length === 1 && tabs[i].matches('.on'), 'tab ' + i);
    check(id('timer').textContent.trim() === '▶ ' + cfg.stageTimes[i] + ':00', 'timer ' + i);
  };
  check(code === cfg.code && !!cfg.title && cfg.stageTimes.length === 8, 'lesson identity');
  check(tabs.length === 8 && tabs.every(visible) && all('section.screen').length === 8, 'stage bar');
  check(!document.querySelector('dialog[open]') && document.documentElement.matches('.tkaf'), 'opening');
  for (const key of ['timer', 'ruleBtn', 'kwBtn', 'typeBtn', 'nsTopBtn', 'packsTopBtn',
    'dispBtn', 'playbookBtn', 'clearAll', 'tkaFitBtn', 'tkaPaceBtn', 'loToggle']) {
    check(visible(id(key)), 'visible ' + key);
  }
  stage(0);
  // Long-page view exposes every practice item, even on smaller displays.
  click('tkaFitBtn');
  check(!document.documentElement.matches('.tkaf'), 'fit off');
  click('loToggle');
  document.querySelector('#loDrawer input[data-sc="0"]').click();
  check(id('loDrawer').matches('.open') && id('scCount').textContent === '1', 'objectives');
  click('loToggle');
  click('arrClueBtn');
  click('arrRevAll');
  check(id('arrQWrap').matches('.show-clues') && all('#arrQWrap .qrow.shown').length === 4, 'arrival reveal');
  click('coverCatchBtn');
  check(id('catchCard').matches('.covered'), 'arrival retry');
  const next = () => document.querySelector('.screen.on [data-next]').click();
  const compare = (prefix) => {
    const opts = all('#' + prefix + 'Opts .opt-btn');
    opts[0].click();
    check(opts[0].matches('.show-why'), prefix + ' answer');
    click(prefix + 'CompareBtn');
    check(opts.length === 3 && opts.every(x => x.matches('.show-why')), prefix + ' compare');
  };
  next();
  stage(1);
  compare('st');
  click('stResetBtn');
  check(!document.querySelector('#stOpts .show-why'), 'starter reset');
  next();
  stage(2);
  check(cfg.idoSteps.length === 4 && all('#idoTabs .tab-btn').length === 4, 'model count');
  for (const [i, item] of cfg.idoSteps.entries()) {
    document.querySelector('[data-idotab="' + i + '"]').click();
    const panel = all('#idoPanels .ido-panel')[i];
    // Careers intentionally keeps the previous visual until the final reveal.
    const paused = panel.querySelector('[data-worked-last]');
    if (paused) {
      check(paused.hidden, 'worked pause');
      click('idoRevStep');
      await Promise.resolve();
      check(!paused.hidden, 'worked reveal');
    }
    check(panel.matches('.on') && id('idoSvg').childElementCount &&
      id('idoVisTitle').textContent === item.title, 'model ' + i);
  }
  click('idoAnalogyBtn');
  click('idoPenBtn');
  check(id('idoAnalogy').matches('.show') && id('idoPen').matches('.show'), 'model tools');

  const solve = group => {
    const items = cfg[group];
    check(items.length >= 2 && typeof window.__aaaOnWeDoSolve === 'function', group + ' activity');
    items.forEach((item, i) => {
      const card = id('wdi-' + group + '-' + i);
      const choices = card.querySelector('.wd-choices');
      check(choices.hidden, group + ' first attempt');
      card.querySelector('.letTry').click();
      check(!choices.hidden, group + ' compare');
      const opts = [...choices.querySelectorAll('.wd-btn')];
      const wrong = opts.find(b => +b.dataset.wdo !== item.ok_idx);
      const right = opts.find(b => +b.dataset.wdo === item.ok_idx);
      wrong.click();
      check(wrong.matches('.wrong') && !card.matches('.solved'), group + ' retry');
      right.click();
      check(right.matches('.right') && card.matches('.solved') &&
        id('fb-' + group + '-' + i).matches('.show.ok'), group + ' resolve');
      if (item.picture) check(id(group + 'Svg').childElementCount > 0, group + ' illustration');
      right.click();
      check(id(group + 'Score').textContent.startsWith((i + 1) + ' / ' + items.length), group + ' score');
    });
  };
  next();
  stage(3);
  solve('wd1');
  next();
  stage(4);
  click('useMore');
  check(!id('extraHinge').hidden, 'extra practice');
  solve('wd2');
  click('useMore');
  click('hingeNext');
  click('hingeBack');
  const sequence = (name, button, n) => {
    const items = all('.' + name);
    for (let i = 0; i < n; i++) {
      check(items.length === n && items.every((el, j) => el.hidden === (i !== j)), name + ' ' + i);
      click(button);
    }
  };
  sequence('hingeStep', 'hingeNext', 4);
  stage(5);
  sequence('mainStep', 'taskNext', 3);
  stage(6);
  compare('chk');
  next();
  stage(7);
  click('showB');
  click('respond');
  check(!id('partB').hidden && !id('reply').hidden, 'exit response');
  click('restartExit');
  check(id('partB').hidden && id('reply').hidden, 'exit retry');
  click('clearAll');
  stage(0);
  check(id('scCount').textContent === '0' && !document.querySelector('.wd-item.solved,.opt-btn.show-why,.qrow.shown') &&
    id('extraHinge').hidden && id('taskNext').dataset.step === '0' && id('hingeBack').dataset.step === '0' &&
    all('.wd-choices').every(el => el.hidden), 'clear all');
  click('tkaFitBtn');
  check(document.documentElement.matches('.tkaf'), 'fit restored');
  return cfg.wd1.length + cfg.wd2.length;
}

// Use real pointer and keyboard input on several variants of the board.
async function exerciseTools(page, mark) {
  const click = async selector => {
    mark('click ' + selector);
    await page.locator(selector).click();
  };
  const verify = async (selector, report = selector) => {
    mark('visible ' + report);
    await page.locator(selector).first().waitFor({ state: 'visible' });
  };
  await click('#timer');
  mark('timer tick');
  await verify('#timer:has-text("4:")');
  if (!await page.locator('#timerBar').evaluate(b => parseFloat(b.style.width) > 0)) throw Error('Timer bar');
  await click('#timer');
  await verify('#timer:has-text("▶")');
  mark('timer reset');
  await page.locator('#timer').dblclick();
  await verify('#timer:has-text("▶ 5:00")');
  await click('#ruleBtn');
  await verify('#ruleRail.show');
  await click('#ruleBtn');
  await click('#dispBtn');
  await click('#dispPop [data-tint="cream"]');
  await click('#dispPop [data-size="lg"]');
  await click('#motionBtn');
  await click('#focusBtn');
  await verify('body.focus-mode[data-size="lg"][data-tint="cream"][data-motion="off"]');
  await page.keyboard.press('f');
  await verify('body:not(.focus-mode)');
  // Reopen if the focus mode switch dismissed the popover.
  if (!await page.locator('#dispPop').isVisible()) await click('#dispBtn');
  await click('#dispPop [data-tint="default"]');
  await click('#dispPop [data-size="md"]');
  await click('#motionBtn');
  await click('#dispBtn');
  await click('#tkaPaceBtn');
  await verify('#tkaPace[open] #tkaEnd');
  await click('#tkaPaceGo');
  await verify('#tkaPaceBtn.tka-ok,#tkaPaceBtn.tka-late');
  await click('#tkaPaceBtn');
  await click('#tkaPaceOff');
  await verify('#tkaPaceBtn:not(.tka-ok):not(.tka-late)');
  await click('#kwBtn');
  await verify('#drContent .dict-item');
  for (const tab of ['sources', 'analogy', 'goal']) {
    await click('#drTabs [data-dr="' + tab + '"]');
    await verify('#drContent .ns-block');
  }
  await click('#aaaModalClose');
  await click('#typeBtn');
  await page.fill('#padInput', 'Draft');
  await page.keyboard.press('ArrowRight');
  await verify('#scr-arrival.on');
  await click('#aaaModalClose');
  await click('#typeBtn');
  mark('draft retained');
  if (await page.inputValue('#padInput') !== 'Draft') throw Error();
  await click('#padClear');
  if (await page.inputValue('#padInput')) throw Error();
  await click('#aaaModalClose');
  await click('#nsTopBtn');
  await click('[data-nsi="0"]');
  await click('#nsShowEdit');
  await verify('#nsEditPane');
  await click('#nsTryFresh');
  await click('#nsCheckFresh');
  await verify('#nsFreshAns');
  await click('#nsToPlus');
  await click('#plFlip');
  await click('#plRev');
  await verify('#plAns');
  await click('#aaaModalClose');
  await click('#playbookBtn');
  await verify('#privateTools[open] #continuePrivate');
  await click('#continuePrivate');
  await click('#markPlan');
  mark('plan selected');
  if (!await page.locator('#planCopy').evaluate(el => el.value.length && el.selectionEnd === el.value.length)) throw Error();
  await click('#closePriv');
  await page.keyboard.press('ArrowRight');
  await verify('#scr-starter.on');
  await page.keyboard.press('PageUp');
  await verify('#scr-arrival.on');
  for (let n = 1; n <= 8; n++) {
    await click('nav.stages button:nth-of-type(' + n + ')');
    await verify('nav.stages button:nth-of-type(' + n + ').on');
  }
  await click('#clearAll');
  await verify('#scr-arrival.on');
}

async function exercisePrint(page, mark) {
  mark('print tools');
  await page.click('#packsTopBtn');
  await page.click('#continuePrivate');
  await page.click('#printView');
  if (await page.locator('#cardView').count()) throw Error();
  for (let route = 0; route < 4; route++) {
    mark('print route ' + route);
    await page.selectOption('#copyRoute', String(route));
    if (route === 1) {
      await page.check('#lgPrint');
      await page.check('#simplePrint');
      await page.selectOption('#paperTone', { index: 1 });
    }
    if (route === 2) {
      await page.check('#litePrint');
      await page.check('#showSteps');
    }
    await page.click('#printView');
    await page.locator('#paperGo:enabled').waitFor();
    // Stub only the native print dialog, after the actual card iframe has loaded.
    const valid = await page.evaluate(route => {
      const frame = document.getElementById('cardView');
      const doc = frame.contentDocument;
      const pages = [...doc.querySelectorAll('.pg')];
      frame.contentWindow.print = () => { frame.dataset.printed = '1'; };
      return pages.length === (route === 3 ? 1 : 2) &&
        pages.every(p => p.innerText.trim().length && p.getBoundingClientRect().height > 0) &&
        (route !== 1 || (doc.body.matches('.big.mono') && doc.body.style.getPropertyValue('--paper').trim() === '#e8f4fe')) &&
        (route !== 2 || [...doc.querySelectorAll('.core .cue')].some(el => el.textContent.includes('① Look')));
    }, route);
    if (!valid) throw Error();
    await page.click('#paperGo');
    if (await page.getAttribute('#cardView', 'data-printed') !== '1') throw Error();
    if (route < 3) await page.click('#backPrint');
  }
  await page.click('#closePriv');
}

async function run() {
  if (!process.argv[2]) throw Error();
  const browser = await chromium.launch({ headless: true });
  let failed = 0, activities = 0;
  try {
    for (const code of codes) {
      const page = await browser.newPage({ offline: true, serviceWorkers: 'block', viewport: { width: 1440, height: 900 } });
      page.setDefaultTimeout(4500);
      let phase = 'open', faults = 0, network = 0;
      const mark = text => { phase = text; };
      page.on('pageerror', () => faults++);
      page.on('request', req => { if (/^https?:/i.test(req.url())) network++; });
      try {
        await page.goto(pathToFileURL(resolve(process.argv[2], code, 'index.html')).href);
        mark('eight stages');
        activities += await page.evaluate(exerciseBoard, code);
        if (examples.has(code)) {
          await exerciseTools(page, mark);
        }
        await exercisePrint(page, mark);
        mark('mobile layout');
        await page.setViewportSize({width:390,height:844});
        const overflow = await page.evaluate(() => {
          const widths = [];
          const tabs = [...document.querySelectorAll('nav.stages button')];
          tabs.forEach((b, i) => {
            b.click();
            const excess = document.documentElement.scrollWidth - innerWidth;
            if (excess > 1) widths.push([i+1, excess]);
          });
          return widths;
        });
        if (overflow.length) console.log('Width review ' + code + ' ' + JSON.stringify(overflow));
        mark('runtime');
        if (faults || network) throw Error();
      } catch (err) {
        // Only controlled labels, never HTML, URLs, user data, or exception bodies.
        const check = /CHECK\[([a-zA-Z0-9 ]+)\]/.exec(err.message)?.[1];
        const line = /exerciseBoard [^(]*\([^)]*:(\d+):\d+\)/.exec(err.stack)?.[1];
        console.error(err.name, err.message.split('\n')[0].slice(0,120),code, check || phase, line ? 'line ' + line : '', 'errors=' + faults, 'requests=' + network);
        failed++;
      } finally {
        await page.close();
      }
      if (failed >= 3) break;
    }
  } finally {
    await browser.close();
  }
  if (failed) process.exitCode = 1;
  else console.log('PASS ' + codes.length + ' boards, ' + codes.length * 8 + ' stages, ' +
    activities + ' guided activities, ' + examples.size + ' toolbar sets, ' +
    codes.length * 4 + ' print previews, no network requests or page errors.');
}
run().catch(() => {
  console.error('Could not run offline board checks. Check Chromium installation and root argument.');
  process.exitCode = 1;
});
