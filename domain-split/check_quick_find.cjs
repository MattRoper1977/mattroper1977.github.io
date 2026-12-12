'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');

async function checkQuickFind(page, origin) {
  const file = 'Science/Teaching_Packs/Week One.pptx';
  const download = 'https://github.com/MattRoper1977/Lessons/raw/' + 'a'.repeat(40) + '/' + file;
  const plan = 'https://github.com/mattroper1977/Lessons/tree/main/Planning/BUILD';
  const rows = [
    { _path: file, title: 'Slides', kind: 'pack', files: [{ path: file, download }] },
    { _path: plan, title: 'Weekly plans', type: 'teacher' },
    { _path: 'lesson.html#start', title: 'Lesson' },
    { _path: 'https://example.com/bad', title: 'Wrong host' },
    { _path: 'bad.pptx', kind: 'pack', files: [{ path: 'bad.pptx', download }] },
  ];
  async function links() {
    await page.keyboard.press('Control+k');
    await page.waitForFunction(() => document.querySelector('#edu-cmd-status')?.textContent.includes('items indexed'));
    return page.locator('#edu-cmd-list a').evaluateAll(as => as.map(a => a.href));
  }
  const unified = origin + '/data/mbm-unified-search.json';
  await page.route(unified, route => route.fulfill({ json: { entries:
    [download, plan, '/Lessons/lesson.html#start', '//example.com', 'javascript:bad', '/Lessons/https://example.com']
      .map(route => ({ route, title: route })) } }));
  await page.goto(origin + '/');
  const expected = [encodeURI(download), plan, origin + '/Lessons/lesson.html#start'];
  assert.deepEqual(await links(), expected, 'Quick find accepts only reviewed link forms');
  await page.unroute(unified);
  await page.route(unified, route => route.abort());
  await page.goto(origin + '/');
  await page.evaluate(rows => {
    window.MBM_HUB = { state: { rows } };
    document.querySelector('main').innerHTML = '<a href="//example.com/">Bad link</a>';
  }, rows);
  assert.deepEqual(await links(), expected, 'Offline hub uses the matching download and retains Planning');
  await page.unroute(unified);
  const domain = origin + '/data/domain-catalogue.json';
  const lesson = { route: '/Lessons/lesson.html', title: 'Pupil lesson', safeForPupils: true };
  await page.route(domain, route => route.fulfill({ json: {
    education: [{ route: plan, title: 'Staff' }], pupils: [lesson, { route: plan, safeForPupils: false }],
  } }));
  await page.goto(origin + '/for/pupils/');
  assert.deepEqual(await links(), [origin + lesson.route], 'Pupil Quick find keeps reviewed pupil routes only');
  await page.unroute(domain);
}

module.exports = {checkQuickFind};

// Run these cases before the full education build as well. Supply a small local
// page and the real shared script, with no real account, live endpoint or backend.
async function preflight() {
  const origin = 'https://example.test';
  const {chromium} = require('playwright');
  const browser = await chromium.launch({headless: true});
  try {
    for (const viewport of [{width: 390, height: 844}, {width: 1366, height: 768}]) {
      const page = await browser.newPage({viewport});
      page.setDefaultTimeout(6500);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.context().route('**/*', route => {
        const u = new URL(route.request().url());
        if (u.origin !== origin) return route.abort();
        if (u.pathname === '/assets/shared-navigation.js') {
          return route.fulfill({path: path.join(__dirname, 'shared-navigation.js'), contentType: 'text/javascript'});
        }
        if (u.pathname !== '/' && u.pathname !== '/for/pupils/') return route.abort();
        return route.fulfill({contentType: 'text/html', body:
          '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><body>' +
          '<header data-mbm-navigation="education"><details class="mbm-unified-menu">' +
          '<summary>Menu</summary></details></header><main></main>' +
          '<script src="/assets/shared-navigation.js"></script></body></html>'});
      });
      await checkQuickFind(page, origin);
      assert.deepEqual(errors, []);
      await page.close();
      console.log('Quick find passed', viewport);
    }
  } finally {
    await browser.close();
  }
}

if (require.main === module) preflight().catch(err => { console.error(err); process.exitCode = 1; });
