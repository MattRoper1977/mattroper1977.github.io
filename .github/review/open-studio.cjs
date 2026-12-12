'use strict';
// Optional real browser test. Run with Playwright and a local browser installed.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');
const file=process.argv[2]||path.resolve(__dirname,'../../appfix/brief/Apps/Open_Studio.html');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{})});
 try{
  for(const width of [1280,375]){
   const page=await browser.newPage({viewport:{width,height:850},acceptDownloads:true,reducedMotion:'reduce'});
   const unexpected=[];
   page.on('pageerror',e=>unexpected.push(String(e)));
   page.on('request',req=>{if(/^https?:/.test(req.url()))unexpected.push(req.url())});
   const button=name=>page.locator('[data-action="'+name+'"]').first();
   const click=async name=>button(name).click({timeout:3000});
   await page.goto(pathToFileURL(file).href);
   assert(await button('sample').isDisabled());
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.locator('#line').fill('Wednesday 3.15');
   assert(await button('sample').isEnabled());
   await click('page-1');await click('reader');
   assert(await page.locator('#tools').isHidden());
   assert.equal(await page.locator('.brief').count(),0);
   await page.locator('#observation').fill('Private thought');
   await click('found');await click('page-2');
   await page.locator('#adaptTitle').fill('When?');await page.locator('#adaptLine').fill('At 3.15');
   await click('transfer');await click('found');await click('page-3');
   await page.locator('#selected').selectOption('strip');
   const save=page.waitForEvent('download');await click('save-project');const project=await save;
   const finish=page.waitForEvent('download');await click('share');const pageCopy=await finish;
   const publicText=fs.readFileSync(await pageCopy.path(),'utf8');
   assert(!publicText.includes('Private thought'));assert(publicText.includes('Wednesday 3.15'));
   await click('restart');await page.locator('#cancel').click();assert(await page.locator('#strip').isVisible());
   await click('restart');await page.locator('#proceed').click();assert(await button('sample').isDisabled());
   await page.locator('#inputFile').setInputFiles({name:'project.json',mimeType:'application/json',buffer:fs.readFileSync(await project.path())});
   await page.locator('#proceed').click();assert(await page.locator('#strip').isVisible());
   await click('start-clip');await page.locator('#proceed').click();
   await page.locator('#line').fill('Join now');await click('play');await click('play');
   await click('start-stage');await page.locator('#proceed').click();
   await click('left');await click('view-seat');
   assert((await page.locator('#asset').innerText()).includes('Clear view'));
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.deepEqual(unexpected,[]);await page.close();
   console.log('Browser smoke passed at '+width+'px.');
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
