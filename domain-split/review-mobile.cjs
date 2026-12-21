const {chromium}=require('playwright');
const path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch();
 let issues=[];
 try{
  for(const kind of ['play','home']){
   const isPlay=kind==='play';
   const base=isPlay?'https://www.madebymatt-play.uk/':'https://madebymatt.uk/';
   const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
   const p=await ctx.newPage(), injected=new Set();
   p.on('pageerror',()=>issues.push('app-error-'+kind));
   await p.route('**/*',r=>{
     const req=r.request(),u=new URL(req.url());
     if(!['GET','HEAD'].includes(req.method()))return r.abort();
     for(const suffix of ['.css','.js'])if(u.origin===new URL(base).origin&&u.pathname.endsWith('/'+kind+suffix)){
       injected.add(suffix);return r.fulfill({path:path.resolve(__dirname,kind,kind+suffix)});
     }
     return r.continue();
   });
   await p.goto(base,{waitUntil:'domcontentloaded'});
   await p.locator(isPlay?'#query':'#home-lesson-search').waitFor({state:'attached'});
   assert.equal(injected.size,2);
   let routes=[];
   if(isPlay){
     const results=await p.evaluate(async()=>{
       const games=JSON.parse(document.getElementById('play-data').textContent).games.filter(g=>g.group==='games');
       const fails=[],q=document.getElementById('query');
       const calm=document.documentElement.classList.contains('calm');
       for(const [i,g] of games.entries()){
         q.value=g.displayTitle||g.title;
         q.dispatchEvent(new Event('input'));
         const card=document.querySelector('#game-grid [data-card="'+CSS.escape(g.id)+'"]');
         if(!card||card.hidden||card.querySelector('a[data-play]').href!==new URL(g.route,location.href).href)fails.push(i);
       }
       q.value='';q.dispatchEvent(new Event('input'));
       return {fails,calm,routes:games.map(g=>g.route)};
     });
     routes=results.routes;assert.equal(routes.length,70);
     console.log('Play title matches',routes.length-results.fails.length,'of',routes.length,'Calm',results.calm);
     if(!results.calm||results.fails.length)issues.push(['Play',results.fails]);
     await p.locator('#expand-btn').click();
     const sizes=await p.evaluate(async()=>{
       const list=[...document.querySelectorAll('#game-grid [data-card] img')];
       for(const img of list)img.loading='eager';
       return (await Promise.all(list.map(async img=>{try{await img.decode();return img.naturalWidth>0}catch(e){return false}}))).filter(Boolean).length;
     });
     console.log('Play pictures decoded',sizes);if(sizes!==70)issues.push(['art',sizes]);
   }else{
     await p.fill('#home-lesson-search','Spring 1');await p.press('#home-lesson-search','Enter');
     await p.waitForURL('**/resources/?q=*');
     await p.locator('#lessonList a[href*="/spring-1/"]').first().waitFor();
     const tiles=await p.evaluate(async()=>{
       const page=new DOMParser().parseFromString(await (await fetch('/spring-1/')).text(),'text/html');
       return [...page.querySelectorAll('a[data-code]')].map(a=>[a.dataset.code,a.querySelector('strong').textContent.trim()]);
     });
     assert.equal(tiles.length,174);
     routes=tiles.map(([code])=>'/spring-1/'+code+'/');
     const fails=[];
     for(let i=0;i<tiles.length;i+=12){
       const res=await p.evaluate(entries=>{
         const q=document.getElementById('rxSearch');
         return entries.filter(([code,title])=>{
           q.value=title;q.dispatchEvent(new Event('input'));
           return !document.querySelector('#lessonList a[href="/spring-1/'+code+'/"]');
         }).map(x=>x[0]);
       },tiles.slice(i,i+12));
       fails.push(...res);
       await p.waitForTimeout(350);
     }
     console.log('Spring title matches',tiles.length-fails.length,'of',tiles.length);
     if(fails.length)issues.push(['spring',fails]);
   }
   let count=0;
   for(const [i,route] of routes.entries()){
     const u=new URL(route,base); assert.equal(u.origin,new URL(base).origin);
     let hit=false;
     for(let attempt=0;attempt<2&&!hit;attempt++){
       try{
         const r=await ctx.request.get(u.href,{timeout:15000});
         const url=new URL(r.url());
         hit=r.status()===200&&url.origin===u.origin&&url.pathname!=='/'&&/text\/html/i.test(r.headers()['content-type'])&&(await r.body()).length>1200;
         await r.dispose();
       }catch{}
       if(!hit)await p.waitForTimeout(1300);
     }
     if(hit)count++;else issues.push([kind,'destination',i]);
     await p.waitForTimeout(120);
   }
   console.log(kind,'live HTML routes',count,'of',routes.length);
   await ctx.close();
  }
 }finally{await browser.close()}
 assert.deepEqual(issues,[]);
})().catch(e=>{console.error(e);process.exitCode=1});
