'use strict';
// From checkout parent: node <folder>/test.cjs [Site] [Lessons]
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const map = require('./map.json');
const site = path.resolve(process.argv[2] || 'Site');
const lessons = path.resolve(process.argv[3] || 'Lessons');
const preview = path.resolve('previews');
fs.mkdirSync(preview, { recursive: true });
const slugs=[...new Set(map.flatMap(x=>x.slugs))].sort((a,b)=>Number(b==='science')-Number(a==='science'));
const allCodes = map.map(x=>x.code).sort();
const codes = rows => rows.map(x => x.code).sort();
const done = new Set(), originals = new Set(), errors = [], failed = [];
const boardSelector='#spring-boards a[data-board]:visible';
const week='Spring 1 · Week 1';
const mime = {'.html':'text/html', '.css':'text/css', '.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const read = file => fs.readFileSync(file, 'utf8');
const shell = read(path.join(lessons,'subject.html')).replace('</head>','<script defer src="/assets/shared-navigation.js"></script></head>');
for (const f of ['spring-1/subject-boards.js','domain-split/shared-navigation.js']) assert(fs.existsSync(path.join(site,f)),f);
for (const f of ['resources.json','assets/catalogue/hub.js','assets/catalogue/lesson-order.json']) assert(fs.existsSync(path.join(lessons,f)),f);
assert.equal(new Set(allCodes).size,29);
assert.equal(map.length,29);
assert.equal(map.filter(x=>x.existingSpringRow).length,10);
assert.equal(slugs.length,10);
const server = http.createServer((req,res)=>{
  try {
    const url = decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    if(url==='/Lessons/subject.html') {
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}); res.end(shell); return;
    }
    const base = url.startsWith('/Lessons/') ? lessons : site;
    let rel = base===lessons?url.slice(9):url.slice(1);
    if(url==='/assets/shared-navigation.js')rel='domain-split/shared-navigation.js';
    if(!rel || rel.endsWith('/')) rel+='index.html';
    const file = path.resolve(base,rel);
    if (!file.startsWith(base+path.sep) || !fs.statSync(file).isFile()) throw Error();
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});
    res.end(fs.readFileSync(file));
  } catch { res.writeHead(404); res.end(); }
});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn, comment, ms=5500) {
  let miss;
  for(let i=0;i<=ms;i+=90){
    try {await fn();return;} catch(e){miss=e;}
    await pause(90);
  }
  throw new Error(comment+' — '+String(miss?.message||'missing').slice(0,450));
}
function observe(page){
  page.setDefaultTimeout(7000);
  page.on('pageerror',err=>errors.push([new URL(page.url()).pathname,err.name,err.message.slice(0,100)]));
  page.on('response',res=>{
    const p=new URL(res.url()).pathname;
    if(res.status()>=400 && (p.startsWith('/spring-1/')||p==='/assets/shared-navigation.js'||p==='/Lessons/subject.html')) failed.push([p,res.status()]);
  });
}
async function main(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const host='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true});
 let page,phase='setup';
 try{
  const context=await browser.newContext({viewport:{width:1366,height:768},serviceWorkers:'block'});
  await context.route('**/*',route=>new URL(route.request().url()).origin===host?route.continue():route.abort());
  context.on('page',observe);
  page=await context.newPage();
  const snap=label=>page.screenshot({path:path.join(preview,label+'.png'),animations:'disabled',timeout:8000});
  const screenCodes=()=>page.locator(boardSelector).evaluateAll(links=>links.map(a=>a.dataset.board).sort());
  const expected=(slug,pw)=>map.filter(x=>x.slugs.includes(slug)&&(x.pathway===pw||x.pathway==='ALL'));
  const subset=async (rows,label)=>{
    const want=codes(rows);
    await until(async()=>assert.deepEqual(await screenCodes(),want),label);
    const links=await page.locator(boardSelector).evaluateAll(aa=>aa.map(a=>({id:a.dataset.board,url:a.href})));
    for(const a of links)assert.equal(a.url,host+'/spring-1/'+a.id+'/index.html',label+' '+a.id);
  };
  async function visit(slug,extra={}){
    phase=slug+' '+JSON.stringify(extra);
    await page.goto(host+'/Lessons/subject.html?'+new URLSearchParams({subject:slug,...extra}),{waitUntil:'load'});
    await page.locator('#seg [role="tab"][aria-selected="true"]').first().waitFor({state:'attached'});
    await page.waitForLoadState('networkidle');
    return page.locator('#seg [role="tab"][aria-selected="true"]').getAttribute('data-pathway');
  }
  async function originalsCheck(rows){
    const matches=rows.filter(x=>x.existingSpringRow);
    const actual=await page.locator('#rows .lrow[data-resource-path] a[data-board]').evaluateAll(aa=>aa.map(a=>[a.closest('.lrow').dataset.resourcePath,a.dataset.board,a.href]));
    for (const a of actual)assert(matches.some(x=>x.code===a[1]&&x.existingSpringRow===a[0]),'Unexpected old catalogue match '+a[1]);
    for(const r of matches){
      const row=page.locator('#rows .lrow[data-resource-path="'+r.existingSpringRow+'"]');
      await until(async()=>{
        assert.equal(await row.count(),1,'missing original '+r.code);
        const links=await row.locator('a[href]').evaluateAll(aa=>aa.map(a=>[a.dataset.board||null,a.href]));
        assert(links.some(([code,url])=>code===r.code&&url===host+r.href),'missing new link '+r.code);
        assert(links.some(([,url])=>url===host+'/Lessons/'+r.existingSpringRow),'missing old link '+r.code);
        assert.equal(await row.locator('a.previous-board').count(),1,r.code+' original action');
        assert.equal(await row.locator('a.lrow-title').evaluate(a=>a.href),host+r.href,r.code+' updated title link');
      },'edition links '+r.code);
      originals.add(r.code);
    }
  }
  async function verifyBoard(r){
    // Open the actual anchor in a new tab so the original subject filters stay intact.
    phase='opening '+r.code;
    const link=page.locator('#spring-boards a[data-board="'+r.code+'"]:visible');
    const [board]=await Promise.all([context.waitForEvent('page',{timeout:8000}),link.click({modifiers:['Control']})]);
    try{
      await board.waitForURL(host+r.href);
      await board.waitForSelector('#scr-arrival.on');
      assert.equal(await board.locator('nav.stages button:visible').count(),8,r.code+' stages');
      const cfg=JSON.parse(await board.locator('#aaa-cfg').textContent());
      assert.equal(cfg.code,r.code);
      assert.equal(cfg.title,r.title);
      await board.click('nav.stages button:nth-of-type(2)');
      await board.waitForSelector('#scr-starter.on');
      done.add(r.code);
    }finally{await board.close();}
  }
  let placements=0;
  for(const slug of slugs){
    const selected=await visit(slug);
    let current=selected;
    const tabs=await page.locator('#seg [role="tab"]').evaluateAll(t=>t.map(b=>b.dataset.pathway));
    for(const r of map.filter(x=>x.slugs.includes(slug)&&x.pathway!=='ALL'))assert(tabs.includes(r.pathway),'Missing pathway for '+r.code);
    for(const pw of [selected,...tabs.filter(k=>k!==selected)]){
      phase=slug+' '+pw;
      if(current!==pw) await page.locator('#seg [role="tab"][data-pathway="'+pw+'"]').click();
      current=pw;
      await page.locator('#seg [data-pathway="'+pw+'"][aria-selected="true"]').waitFor({state:'attached'});
      const rows=expected(slug,pw);
      await subset(rows,phase);await originalsCheck(rows);
      if(rows.length&&(slug==='science'||(slug==='lifeskills'&&pw==='LAUNCH'))) {
        await page.locator('#spring-boards').scrollIntoViewIfNeeded();
        await snap(slug+'-'+pw);
      }
      console.log('PASS',slug,pw,rows.length,'Spring links');
      for(const r of rows){await verifyBoard(r);placements++;}
    }
  }
  assert.deepEqual([...done].sort(),allCodes);
  assert.equal(originals.size,10);
  phase='Week, pathway, search and format';
  const base=expected('science','BUILD'),grow=expected('science','GROW'),launch=expected('science','LAUNCH');
  assert.equal(await visit('science',{pathway:'BASE'}),'BUILD');
  await subset(base,'public pathway alias');
  const choose=async (selector)=>{await page.locator(selector).click();await pause(130)};
  await choose('[data-week-filter="'+week+'"]');
  await subset(base,'Spring 1 week 1');await originalsCheck(base);
  await choose('#seg [data-pathway="GROW"]');
  await subset(grow,'TRACK');await originalsCheck(grow);
  await choose('[data-week-filter="Spring 1 · Week 2"]');
  await subset([],'other week');
  await choose('[data-week-filter="'+week+'"]');
  await subset(grow,'week restored');
  await choose('#fchips [data-format="html"]');await subset(grow,'interactive');
  const format=page.locator('#fchips button[data-format="pdf"], #fchips button[data-format="packs"]').first();
  if(await format.count()){
    await format.click();await pause(130);await subset([],'other format');
    await choose('#fchips [data-format=""]');await subset(grow,'formats restored');
  } else {
    await visit('science',{pathway:'GROW',format:'pdf'});await subset([],'pdf filter');
    await visit('science',{pathway:'GROW',week});await subset(grow,'formats restored');
  }
  await page.fill('#search','zxqvnoresult123');await pause(160);await subset([],'unknown search');
  await page.fill('#search','');await subset(grow,'search cleared');
  await page.fill('#search','solubility');await pause(160);await subset(grow.filter(x=>x.title.toLowerCase().includes('solubility')),'title search');
  await page.fill('#search','');await subset(grow,'search restored');
  await page.setViewportSize({width:390,height:844});
  assert.equal(await visit('science',{pathway:'SUMMIT',week}),'LAUNCH');
  await subset(launch,'mobile SUMMIT');await originalsCheck(launch);
  await page.locator('#spring-boards').scrollIntoViewIfNeeded();await snap('mobile-science');
  const widths=await page.locator('#spring-boards').evaluate(b=>({viewport:innerWidth,right:b.getBoundingClientRect().right,left:b.getBoundingClientRect().left,overflow:b.scrollWidth-b.clientWidth,maxLink:Math.max(...[...b.querySelectorAll('a[data-board]')].map(a=>a.getBoundingClientRect().right))}));
  console.log('Mobile geometry',JSON.stringify(widths));
  assert(widths.right<=391&&widths.left>=-1&&widths.maxLink<=391&&widths.overflow<=1,'board panel at 390px');
  await page.locator('#spring-boards a[data-board="'+launch[0].code+'"]').click();
  await page.waitForURL(host+launch[0].href);
  await page.waitForSelector('#scr-arrival.on');
  await snap('mobile-open');
  assert.equal(await page.locator('nav.stages button:visible').count(),8);
  assert.deepEqual(errors,[],'Runtime errors '+JSON.stringify(errors.slice(0,3)));
  assert.deepEqual(failed,[],'Required assets '+JSON.stringify(failed.slice(0,3)));
  console.log('PASS',done.size,'unique boards,',placements,'placements,',originals.size,'paired originals,',slugs.length,'subjects, filters and mobile');
 }catch(e){
  console.error('FAIL',phase,e.name,e.message.slice(0,560),e.stack?.split('\n').filter(x=>x.includes('test.cjs')).slice(0,2),JSON.stringify({errors:errors.slice(0,2),failed:failed.slice(0,2)}));
  if(page)await page.screenshot({path:path.join(preview,'failure.png'),timeout:3500}).catch(()=>{});
  process.exitCode=1;
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e.name,e.message.slice(0,240));process.exitCode=1}).finally(()=>server.close());
