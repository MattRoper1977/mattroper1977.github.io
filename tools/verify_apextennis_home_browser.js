#!/usr/bin/env node
'use strict';
const fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const BASE=(process.env.APEXTENNIS_HOME_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const OUT=process.env.APEXTENNIS_HOME_ARTIFACT_DIR||path.join('artifacts','apextennis-home');
fs.mkdirSync(OUT,{recursive:true});
let pass=0,fail=0;const results=[];
function rec(name,ok,detail=''){results.push({name,ok,detail});console.log((ok?'  PASS  ':'  FAIL  ')+name+(detail?'   '+detail:''));ok?pass++:fail++;}

const ROOT=path.join(__dirname,'..');
const SITE=JSON.parse(fs.readFileSync(path.join(ROOT,'site.json'),'utf8'));
const HOME_PATH=fs.existsSync(path.join(ROOT,'main','index.html'))?path.join(ROOT,'main','index.html'):path.join(ROOT,'index.html');
const HOME_ROUTE=HOME_PATH.endsWith(path.join('main','index.html'))?'/main/':'/';
const HOME=fs.readFileSync(HOME_PATH,'utf8');
const rootHref=h=>{const s=String(h||'');return !s||s.startsWith('/')||/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(s)?s:'/'+s.replace(/^\.\//,'');};
// Public words, 29 Nov 2026: when the home page loads the display-only public words mapper, a door shows its
// title as the mapper writes it, so the expected title is that same exact string (checks stay exact).
const PUBLIC_WORDS=/\/assets\/mbm-public-words\.js/.test(HOME)?(()=>{const w={};new Function('window','document',fs.readFileSync(path.join(ROOT,'assets','mbm-public-words.js'),'utf8'))(w,{readyState:'complete',body:null,title:''});return w.MBM_PUBLIC_WORDS;})():(t=>t);
const EXPECT=(SITE.doors||[]).map(d=>({title:PUBLIC_WORDS(d.title),href:rootHref(d.href),sourceHref:d.href,zone:d.zone}));
const EXPECT_DOORS=EXPECT.length;
const EXPECT_GAMES=EXPECT.filter(d=>d.zone==='games').length;

// Sports is additive: protect established cards and derive the rendered count.
const ESTABLISHED_SPORTS=[['Apex Kick','/apexkick/'],['Apex Pool','/apexpool/'],['Apex Golf','/apexgolf/'],['Apex Tennis','/apextennis/']];
const SPORTS_IN_MARKUP=(HOME.match(/data-sport-game="[^"]+"/g)||[]).length;
function sportsContract(cards){
 const titles=cards.map(c=>c.title),href=new Map(cards.map(c=>[c.title,c.href]));
 const missing=ESTABLISHED_SPORTS.filter(([t])=>!titles.includes(t)).map(([t])=>t);
 if(missing.length)return'established card dropped: '+missing.join(', ');
 const pos=ESTABLISHED_SPORTS.map(([t])=>titles.indexOf(t));
 if(pos.some((v,i)=>i&&v<pos[i-1]))return'established order changed: '+titles.join(', ');
 if(new Set(titles).size!==titles.length)return'duplicate card: '+titles.join(', ');
 if(titles.length<ESTABLISHED_SPORTS.length)return'rail shrank to '+titles.length+' cards';
 const moved=ESTABLISHED_SPORTS.filter(([t,h])=>href.get(t)!==h).map(([t])=>t);
 if(moved.length)return'established href changed: '+moved.join(', ');
 if(titles.length!==SPORTS_IN_MARKUP)return`rendered ${titles.length} cards but the markup declares ${SPORTS_IN_MARKUP}`;
 return null;
}

// New Release is an additive stack. Do not pin the tenant list. The expected
// population is the committed markup; this browser gate proves every box renders
// once with its own derived destination. The static gate independently proves
// those destinations are same-site and resolve in-repo, while AGX-1 proves live
// occupants name real shelf games.
const relTags=HOME.match(/data-release="[^"]+"/g)||[];
const RELEASES=relTags.map(t=>/data-release="([^"]+)"/.exec(t)[1]);
const boxBounds=(name)=>{
  const start=HOME.indexOf(`data-release="${name}"`);
  if(start<0)return null;
  const nextBox=HOME.indexOf('<div class="dx-updbox"',start+1);
  const sectionEnd=HOME.indexOf('</div></section>',start);
  const end=nextBox>start&&(sectionEnd<0||nextBox<sectionEnd)?nextBox:sectionEnd;
  return end>start?HOME.slice(start,end):null;
};
const RELEASE_HREFS={};
for(const name of RELEASES){
  const seg=boxBounds(name);
  RELEASE_HREFS[name]=seg?(/class="dx-chip dx-main" href="([^"]+)"/.exec(seg)||[])[1]:undefined;
}
const RELEASE=RELEASES[0]||null;

const derivationProblems=[];
if(!EXPECT_DOORS)derivationProblems.push('site.json has no doors[]');
if(!EXPECT_GAMES)derivationProblems.push('site.json has no doors in the games zone');
if(!RELEASES.length)derivationProblems.push('New Release stack has no occupants');
const dupeRelease=[...new Set(RELEASES.filter((r,i)=>RELEASES.indexOf(r)!==i))];
if(dupeRelease.length)derivationProblems.push(`a game holds more than one homepage surface: ${dupeRelease.join(', ')}`);
const hrefless=RELEASES.filter(r=>!RELEASE_HREFS[r]);
if(hrefless.length)derivationProblems.push(`could not derive the main-chip href for: ${hrefless.join(', ')}`);
const external=RELEASES.filter(r=>!/^\/[a-z0-9-]+\/$/i.test(RELEASE_HREFS[r]||''));
if(external.length)derivationProblems.push(`New Release main link is not a same-site game route: ${external.join(', ')}`);
const missingTargets=RELEASES.filter(r=>{const h=RELEASE_HREFS[r]||'';return h&&!fs.existsSync(path.join(ROOT,h.replace(/^\//,'') ,'index.html'));});
if(missingTargets.length)derivationProblems.push(`New Release main link has no in-repo target: ${missingTargets.join(', ')}`);
if(new Set(EXPECT.map(d=>d.href)).size!==EXPECT_DOORS)derivationProblems.push('site.json doors[] contains duplicate hrefs');
if(derivationProblems.length){
  console.error('DERIVATION FAILED — the expectations this harness checks against could not be read:');
  for(const p of derivationProblems)console.error('  '+p);
  process.exit(1);
}
console.log(`derived from the repo: ${EXPECT_DOORS} doors (${EXPECT_GAMES} in the games zone) · New Release occupants ${JSON.stringify(RELEASES)} -> ${JSON.stringify(RELEASE_HREFS)}`);
console.log(`  Apex Golf site.json door: ${EXPECT.some(d=>d.title==='Apex Golf')?'PRESENT':'ABSENT (C1)'}`);

async function isolate(page){
  await page.route('https://api.counterapi.dev/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{"value":0,"count":0}'}));
  await page.route('**/Lessons/resources.json',r=>r.fulfill({status:200,contentType:'application/json',body:'[]'}));
  await page.route('**/Games/games.json',r=>r.fulfill({status:200,contentType:'application/json',body:'{"games":[]}'}));
  await page.route('**/data/resources.json',r=>r.fulfill({status:200,contentType:'application/json',body:'[]'}));
}
async function waitForDoors(page){
  await page.waitForFunction(n=>document.documentElement.getAttribute('data-doors')===n&&document.documentElement.getAttribute('data-doors-art')===n,String(EXPECT_DOORS),{timeout:10000});
  await page.locator('[data-zone="games"]').scrollIntoViewIfNeeded();
  await page.waitForFunction(titles=>titles.every(t=>{
    const a=[...document.querySelectorAll('[data-zone="games"]>a.dx-prod')].find(x=>x.querySelector('b')?.textContent.trim()===t);
    const art=a?.querySelector('img,svg');
    return !!art&&(art.tagName.toLowerCase()==='svg'||(art.complete&&art.naturalWidth>0));
  }),EXPECT.filter(d=>d.zone==='games').map(d=>d.title),{timeout:10000});
}
function releaseContract(rendered){
 if(rendered.releaseBoxes!==RELEASES.length)return`rendered ${rendered.releaseBoxes} boxes; markup declares ${RELEASES.length}`;
 if(JSON.stringify(rendered.releaseOccupants||rendered.occupants)!==JSON.stringify(RELEASES))return`occupants differ: ${JSON.stringify(rendered.releaseOccupants||rendered.occupants)} vs ${JSON.stringify(RELEASES)}`;
 for(const r of RELEASES){
   const box=rendered.perBox&&rendered.perBox[r];
   if(box&&(!box.title.includes(r)||!box.links.includes(RELEASE_HREFS[r])))return`${r} box does not carry its title/link contract`;
 }
 return null;
}

(async()=>{let browser;try{
  browser=await chromium.launch({headless:true});

  const nojs=await browser.newContext({viewport:{width:390,height:844},javaScriptEnabled:false,reducedMotion:'reduce'});
  const nojsPage=await nojs.newPage();await isolate(nojsPage);
  const nojsResponse=await nojsPage.goto(BASE+HOME_ROUTE,{waitUntil:'domcontentloaded'});
  await nojsPage.waitForLoadState('load').catch(()=>{});
  await nojsPage.evaluate(()=>document.fonts?document.fonts.ready:null).catch(()=>{});
  const off=await nojsPage.evaluate(()=>{const cards=[...document.querySelectorAll('#homeSports [data-sport-game]')],boxes=[...document.querySelectorAll('#newrelease [data-release]')];return{cards:cards.map(a=>({title:a.dataset.sportGame,href:a.getAttribute('href'),tag:a.tagName})),releaseBoxes:boxes.length,occupants:boxes.map(b=>b.getAttribute('data-release')),perBox:Object.fromEntries(boxes.map(b=>[b.getAttribute('data-release'),{title:b.querySelector('h3')?.textContent.trim()||'',links:[...b.querySelectorAll('a')].map(a=>a.getAttribute('href'))}])),scrollW:document.documentElement.scrollWidth,innerW:innerWidth};});
  rec('js-off-page-200',nojsResponse?.status()===200,String(nojsResponse?.status()||0));
  rec('js-off-hardcoded-sports-contract',sportsContract(off.cards)===null,sportsContract(off.cards)||`${off.cards.length} cards: ${off.cards.map(x=>x.title).join(', ')}`);
  rec('js-off-sports-links',off.cards.every(x=>/^\/[a-z0-9-]+\/$/.test(x.href||'')),JSON.stringify(off.cards.map(x=>x.href)));
  rec('js-off-anchor-components',off.cards.every(x=>x.tag==='A'));
  rec('js-off-new-release-contract',releaseContract(off)===null,releaseContract(off)||`${off.releaseBoxes} boxes: ${JSON.stringify(off.occupants)}`);
  rec('js-off-no-horizontal-overflow',off.scrollW===off.innerW,`${off.scrollW}/${off.innerW}`);
  await nojsPage.screenshot({path:path.join(OUT,'homepage-js-off-390.png'),fullPage:true});await nojs.close();

  const allErrors=[];
  for(const vp of [{name:'360',width:360,height:900,cols:2,rows:4},{name:'768',width:768,height:1000,cols:3,rows:3},{name:'1200',width:1200,height:1000,cols:3,rows:3}]){
    const context=await browser.newContext({viewport:{width:vp.width,height:vp.height}}),page=await context.newPage(),errors=[];
    page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text())});
    page.on('pageerror',e=>errors.push('page: '+e.message));
    page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
    await isolate(page);const response=await page.goto(BASE+HOME_ROUTE,{waitUntil:'domcontentloaded'});await waitForDoors(page);
    const live=await page.evaluate(()=>{const title=a=>a.querySelector('b')?.textContent.trim()||'';const sport=[...document.querySelectorAll('#homeSports [data-sport-game]')].map(a=>({title:a.dataset.sportGame,href:a.getAttribute('href')}));const doors=[...document.querySelectorAll('[data-zone] a.dx-prod')].map(a=>{const img=a.querySelector('img'),art=a.querySelector('img,svg');return{title:title(a),zone:a.parentElement?.dataset.zone,href:a.getAttribute('href'),art:art?.tagName||'',loaded:!!art&&(!img||(img.complete&&img.naturalWidth>0))};});const games=[...document.querySelectorAll('[data-zone="games"]>a.dx-prod')];const positions=games.map(a=>{const r=a.getBoundingClientRect();return{title:title(a),x:+r.x.toFixed(2),y:+r.y.toFixed(2),w:+r.width.toFixed(2),h:+r.height.toFixed(2)};});const boxes=[...document.querySelectorAll('#newrelease [data-release]')];return{sport,doors,positions,cols:new Set(positions.map(x=>x.x)).size,rows:new Set(positions.map(x=>x.y)).size,doorCount:document.documentElement.getAttribute('data-doors'),artCount:document.documentElement.getAttribute('data-doors-art'),releaseBoxes:boxes.length,releaseOccupants:boxes.map(b=>b.getAttribute('data-release')),perBox:Object.fromEntries(boxes.map(b=>[b.getAttribute('data-release'),{title:b.querySelector('h3')?.textContent.trim()||'',links:[...b.querySelectorAll('a')].map(a=>a.getAttribute('href'))}])),empty:[...document.querySelector('[data-zone="games"]').children].filter(x=>!x.textContent.trim()).length,scrollW:document.documentElement.scrollWidth,innerW:innerWidth};});
    const named=t=>live.doors.filter(x=>x.title===t);
    rec(vp.name+'-page-200',response?.status()===200,String(response?.status()||0));
    rec(vp.name+'-hardcoded-sports-contract',sportsContract(live.sport)===null,sportsContract(live.sport)||`${live.sport.length} cards: ${live.sport.map(x=>x.title).join(', ')}`);
    rec(vp.name+'-sports-links',live.sport.every(x=>/^\/[a-z0-9-]+\/$/.test(x.href||'')),JSON.stringify(live.sport.map(x=>x.href)));
    rec(vp.name+'-every-site-json-door-rendered-with-art',live.doorCount===String(EXPECT_DOORS)&&live.artCount===String(EXPECT_DOORS)&&live.doors.length===EXPECT_DOORS&&live.doors.every(x=>x.art),`${live.doorCount}/${live.artCount}; ${live.doors.length} rendered, expected ${EXPECT_DOORS}`);
    const missing=EXPECT.filter(e=>{const m=named(e.title);return !(m.length===1&&m[0].href===e.href&&m[0].zone===e.zone&&m[0].art&&m[0].loaded);});
    rec(vp.name+'-each-declared-door-once-at-its-href',missing.length===0,missing.length?JSON.stringify(missing):`${EXPECT_DOORS}/${EXPECT_DOORS} matched title+href+zone+loaded art`);
    const undeclared=live.doors.filter(d=>!EXPECT.some(e=>e.title===d.title));
    rec(vp.name+'-no-undeclared-door-rendered',undeclared.length===0,undeclared.length?JSON.stringify(undeclared.map(d=>d.title)):'none');
    rec(vp.name+'-game-grid-shape',live.positions.length===EXPECT_GAMES&&live.cols===vp.cols&&live.rows===Math.ceil(EXPECT_GAMES/vp.cols),`${live.positions.length} cards, ${live.cols} cols x ${live.rows} rows (expected ${EXPECT_GAMES}, ${vp.cols}, ${Math.ceil(EXPECT_GAMES/vp.cols)})`);
    rec(vp.name+'-golf-door-follows-site-json',named('Apex Golf').length===(EXPECT.some(e=>e.title==='Apex Golf')?1:0),`site.json says ${EXPECT.some(e=>e.title==='Apex Golf')?'present':'absent'}, page rendered ${named('Apex Golf').length}`);
    rec(vp.name+'-new-release-contract',releaseContract(live)===null,releaseContract(live)||`${live.releaseBoxes} box(es): ${JSON.stringify(live.releaseOccupants)}`);
    rec(vp.name+'-no-empty-or-overflow',live.empty===0&&live.scrollW===live.innerW,`${live.empty}; ${live.scrollW}/${live.innerW}`);
    rec(vp.name+'-zero-browser-network-errors',errors.length===0,errors.join(' | ')||'none');allErrors.push(...errors.map(x=>vp.name+': '+x));
    await page.screenshot({path:path.join(OUT,'homepage-'+vp.name+'.png'),fullPage:true});await context.close();
  }

  const themeContext=await browser.newContext({viewport:{width:1200,height:1000}}),themePage=await themeContext.newPage();await isolate(themePage);
  for(const theme of ['cream','pink','blue','light','dark']){await themePage.goto(BASE+HOME_ROUTE,{waitUntil:'domcontentloaded'});await themePage.evaluate(t=>localStorage.setItem('mbm_reading_theme',t),theme);await themePage.reload({waitUntil:'domcontentloaded'});await waitForDoors(themePage);const t=await themePage.evaluate(theme=>({theme,body:document.body.getAttribute('data-theme')||'cream',sports:document.querySelectorAll('#homeSports [data-sport-game]').length,releases:document.querySelectorAll('#newrelease [data-release]').length,overflow:document.documentElement.scrollWidth===innerWidth}),theme);rec('theme-'+theme,t.body===theme&&t.sports===SPORTS_IN_MARKUP&&t.releases===RELEASES.length&&t.overflow,JSON.stringify(t));}
  await themeContext.close();

  const targetPath=h=>path.join(ROOT,decodeURIComponent(String(h).split(/[?#]/)[0]).replace(/^\//,''));
  const inRepo=EXPECT.filter(d=>fs.existsSync(targetPath(d.sourceHref)));
  const offRepo=EXPECT.filter(d=>!fs.existsSync(targetPath(d.sourceHref)));
  console.log(`  door targets: ${inRepo.length} in this repo (resolution asserted), ${offRepo.length} served from elsewhere (not assertable here): ${offRepo.map(d=>d.title+' -> '+d.href).join(', ')||'none'}`);
  rec('door-resolution-population-non-empty',inRepo.length>0,`${inRepo.length} in-repo door targets to check`);
  const BASE_SITE=process.env.APEXTENNIS_HOME_BASE_SITE||path.join(OUT,'site-before.json');
  if(fs.existsSync(BASE_SITE)){
    const baseDoors=(JSON.parse(fs.readFileSync(BASE_SITE,'utf8')).doors||[]);
    const baseOff=new Set(baseDoors.filter(d=>!fs.existsSync(targetPath(d.href))).map(d=>d.title));
    const newlyOff=offRepo.filter(d=>!baseOff.has(d.title));
    rec('no-door-newly-unresolvable-vs-base',newlyOff.length===0,newlyOff.length?JSON.stringify(newlyOff):`${offRepo.length} off-repo door(s), all of them already off-repo on the base branch`);
  }else rec('no-door-newly-unresolvable-vs-base',false,`NOT RUN — no base site.json at ${BASE_SITE}; recorded as unverified, not as a pass`);
  const unresolved=[];
  // Read each reply to the end: a half-read page left open can crash the request library when the test server hangs up.
  for(const d of inRepo){let status=0;try{const r=await fetch(BASE+d.href,{redirect:'follow'});status=r.status;await r.arrayBuffer();}catch(e){status=-1;}if(status>=400||status<0)unresolved.push({title:d.title,href:d.href,status});}
  rec('every-in-repo-door-target-resolves',unresolved.length===0,unresolved.length?JSON.stringify(unresolved):`${inRepo.length}/${inRepo.length} resolved`);

  const calm=await browser.newContext({viewport:{width:1024,height:768},reducedMotion:'reduce'}),calmPage=await calm.newPage();await isolate(calmPage);await calmPage.goto(BASE+HOME_ROUTE,{waitUntil:'domcontentloaded'});await waitForDoors(calmPage);const reduced=await calmPage.evaluate(()=>({sports:document.querySelectorAll('#homeSports [data-sport-game]').length,transition:getComputedStyle(document.querySelector('[data-sport-game="Apex Tennis"]')).transitionDuration,overflow:document.documentElement.scrollWidth===innerWidth}));rec('reduced-motion',reduced.sports===SPORTS_IN_MARKUP&&(reduced.transition==='0s'||parseFloat(reduced.transition)<.01)&&reduced.overflow,JSON.stringify(reduced));await calm.close();
  rec('aggregate-zero-errors',allErrors.length===0,allErrors.join(' | ')||'none');
}catch(e){fail++;console.error(e.stack||e)}finally{if(browser)await browser.close();}
fs.writeFileSync(path.join(OUT,'browser-report.json'),JSON.stringify({pass,fail,results},null,2));console.log('\n'+(fail?`${pass} passed, ${fail} FAILED`:`ALL ${pass} APEX TENNIS HOMEPAGE BROWSER GATES PASSED`));process.exit(fail?1:0);
})();
