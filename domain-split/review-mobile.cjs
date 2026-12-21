const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
(async()=>{
 const browser=await chromium.launch();
 let failures=0;
 try{
 for(const width of [390,1366,320,360,375,385,414,441,680,768,900,1280])for(const kind of ['home','play']){
 const p=await browser.newPage({viewport:{width,height:width===1366?768:844},serviceWorkers:'block'});
 const errors=[],seen=[];
 try{
 p.on('pageerror',e=>errors.push(e.message));
 const play=kind==='play';
 const base=play?'https://www.madebymatt-play.uk/':'https://madebymatt.uk/';
 for(const ext of ['css','js']){
 const name=kind+'.'+ext;
 await p.route('**/'+name+'*',r=>{
  if(!new URL(r.request().url()).pathname.endsWith('/'+name))return r.continue();
  seen.push(name);return r.fulfill({path:path.resolve(__dirname,kind,name)});
 });
 }
 await p.goto(base,{waitUntil:'domcontentloaded',timeout:40000});
 await p.waitForSelector(play?'.shelf-links':'#home-lesson-search',{state:'attached',timeout:10000});
 assert.equal(new Set(seen).size,2);
 const fit=async()=>{const d=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,document.querySelector('main').scrollWidth]);assert(d[1]<=d[0]+1&&d[2]<=d[0]+1,JSON.stringify(d));};
 await fit();
 if(play){
 assert(await p.locator('.shelf-links').isHidden());
 const header = await p.evaluate(()=>{
 const rect=s=>document.querySelector(s).getBoundingClientRect();
 return {brand:rect('.brand-text span').right, find:rect('#search-jump').left, bottom:rect('.brand-text strong').bottom};
 });
 assert(header.brand<=header.find && header.bottom<=56,JSON.stringify(header));
 const init=await p.evaluate(()=>{
 const ids=JSON.parse(document.getElementById('play-data').textContent).games.filter(x=>x.group==='games').map(x=>x.id);
 localStorage.setItem('mbm_play_recently_opened_v1',JSON.stringify(ids.slice(0,2)));
 localStorage.setItem('mbm_play_favourites_v1',JSON.stringify(ids.slice(2,4)));
 localStorage.setItem('untouched_save','fictional');
 return ids.length;
 });
 assert.equal(init,70); await p.reload({waitUntil:'domcontentloaded'});await p.locator('.shelf-links').waitFor();
 await fit();
 }
 if([390,1366].includes(width)){
 const bytes=await p.screenshot({type:'jpeg',quality:62});
 const b=bytes.toString('base64');
 for(let i=0;i<b.length;i+=6000)console.log('shot-'+kind+'-'+width+' '+b.slice(i,i+6000));
 }
 if(play){
 for(const [idx,id] of [[0,'again-heading'],[1,'saved-heading']]){
 const link=p.locator('.shelf-links a').nth(idx);assert((await link.boundingBox()).height>=44);
 await link.focus();await link.press('Enter');
 assert.equal(await p.evaluate(()=>document.activeElement.id),id);
 assert((await p.locator('#'+id).boundingBox()).y>=55);
 }
 await p.locator('#clear-again-btn').click();
 assert(await p.locator('.shelf-links a').first().isHidden());
 assert.equal(await p.locator('#saved-grid [data-favourite]').count(),2);
 assert.equal(await p.evaluate(()=>localStorage.getItem('untouched_save')),'fictional');
 await p.locator('#search-jump').click();await p.keyboard.type('Town Life');
 assert(await p.locator('#game-grid [data-card]:visible').count()>=1);
 }else{
 const gap=await p.evaluate(()=>{
 const rect=s=>document.querySelector(s).getBoundingClientRect();
 return rect('.mbm-unified-search').top>=rect('.mbm-unified-brand').bottom || rect('.mbm-unified-brand strong').right<=rect('.mbm-unified-search').left;
 });
 assert(gap,'Education brand overlap');
 assert.equal(await p.locator('.home-lesson-lookup a').last().getAttribute('href'),'/spring-1/');
 assert.equal(await p.locator('main form,main input').count(),0);
 assert.equal(await p.locator('#home-lesson-search').getAttribute('href'),'/resources/#rxSearch');
 const shape=()=>p.locator('nav[data-mbm-hub-links] a').evaluateAll(es=>es.map(e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height].map(Math.round)}));
 const atHome=await shape();assert.equal(atHome.length,3);
 await p.locator('#home-lesson-search').press('Enter');await p.waitForURL('**/resources/#rxSearch');
 await p.locator('nav[data-mbm-hub-links] a').first().waitFor();await p.waitForLoadState('networkidle');
 assert.equal(await p.evaluate(()=>location.hash),'#rxSearch');
 // The fragment scrolls the search field into view. Compare both headers at the top.
 await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
 await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 assert.equal(await p.evaluate(()=>scrollY),0);
 assert.deepEqual(await shape(),atHome);
 await p.fill('#rxSearch','colour of waiting');await p.press('#rxSearch','Enter');
 await p.locator('#lessonList a[href*="spring-1/"]').first().waitFor({timeout:12000});
 }
 assert.deepEqual(errors,[]);console.log('PASS',kind,width);
 }catch(e){console.log('FAIL',kind,width,String(e).slice(0,360),errors.slice(0,3),seen);failures++}
 finally{await p.close()}
 }
 }finally{await browser.close()}
 assert.equal(failures,0);
})().catch(e=>{console.error(e);process.exitCode=1});

