const {chromium}=require('playwright');
const {resolve}=require('node:path');
const {mkdirSync}=require('node:fs');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch();
 try{
  mkdirSync('previews',{recursive:true});
  const page=await browser.newPage({viewport:{width:1366,height:768},offline:true,serviceWorkers:'block'});
  page.setDefaultTimeout(5000);
  let errors=0,network=0;
  page.on('pageerror',()=>errors++);
  page.on('request',r=>{if(/^https?:/i.test(r.url()))network++});
  const base=pathToFileURL(resolve(process.argv[2],'index.html')).href;
  const goto=async url=>{try{await page.goto(url)}catch(e){if(!/ERR_ABORTED|interrupted by another navigation/i.test(e.message))throw e}};
  const shot=async label=>{await page.screenshot({path:'previews/'+label+'.png',animations:'disabled'})};
  const fit=async label=>{const delta=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);console.log('Width overflow',label,delta);return delta};
  await goto(base);
  const cards=await page.locator('a.tile').evaluateAll(list=>list.map(a=>({id:a.dataset.code,url:a.href,lane:a.dataset.lane,subject:a.dataset.subject})));
  assert.equal(cards.length,29);assert.equal(new Set(cards.map(c=>c.url)).size,29);
  await shot('shelf');
  for(const lane of ['BASE','TRACK','SUMMIT']){
   await page.locator('#paths button[data-value="'+lane+'"]').click();
   const group=cards.filter(c=>c.lane==='ALL'||c.lane===lane);
   assert.equal(await page.locator('a.tile:visible').count(),group.length);
   await page.locator('#topics button[data-value="Science"]').click();
   assert.equal(await page.locator('a.tile:visible').count(),group.filter(c=>c.subject==='Science').length);
  }
  await page.click('#reset');assert.equal(await page.locator('a.tile:visible').count(),29);
  await page.click('#size');await page.click('#calm');assert.equal(await page.locator('a.tile span:visible').count(),0);
  await page.click('a.tile[data-code="SCI_BUILD_S1_W01_P1"]');
  await page.waitForSelector('#scr-arrival.on');await shot('laptop');await fit('laptop');
  await page.click('#allLessons');assert.equal(page.url(),base);
  await goto(base+'?lesson=unknown');assert.equal(await page.locator('a.tile:visible').count(),29);
  for(const c of cards){
   await goto(base+'?lesson='+encodeURIComponent(c.id));
   await page.waitForURL(c.url);
   await page.waitForSelector('#scr-arrival.on');
   assert.equal(JSON.parse(await page.locator('#aaa-cfg').textContent()).code,c.id);
   assert.equal(await page.locator('nav.stages button:visible').count(),8);
  }
  console.log('PASS 29 direct links and pathway and subject filters');
  await page.setViewportSize({width:1920,height:1080});await goto(cards.find(c=>c.id==='SCI_LAUNCH_S1_W01_L1').url);
  await page.click('nav.stages button:nth-of-type(3)');await shot('projector');await fit('projector');
  await page.setViewportSize({width:390,height:844});await goto(base);await shot('mobile-shelf');
  assert.equal(await fit('mobile shelf'),0);
  await page.click('a.tile[data-code="SCI_GROW_S1_W01_P1"]');await page.waitForSelector('#scr-arrival.on');
  await shot('mobile-board');await fit('mobile board');
  await page.click('#kwBtn');await page.waitForSelector('#drTabs');await shot('mobile-reference');await page.click('#aaaModalClose');
  await page.click('#allLessons');assert.equal(page.url(),base);
  assert.equal(errors,0);assert.equal(network,0);
  console.log('PASS common classroom screen sizes and phone links, no network access or script errors');
 }finally{await browser.close()}
})().catch(err=>{console.error(err.message.slice(0,250),err.stack.split('\n').filter(x=>x.includes('shelf.cjs')).slice(-1));process.exitCode=1});
