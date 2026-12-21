// Check three transient server errors in fresh, independent browser contexts.
// Each observation counts. No fallback or suppression of a failing response.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const pages=[
 ['https://madebymatt.uk/micro-tinkerer/','73b8d6515724a313e7144808c8b0d508ccee262697dbdc3fe3365ed190d02c48'],
 ['https://madebymatt-play.uk/Lessons/Games/Cup_Showdown.html','07796c9e918a214234cee74fdddc15449097f881a7816b144f874b730570bed0'],
 ['https://madebymatt-play.uk/magnetmates/','429ab5ea0173037c08ce7e5a0b1ff38661d20a1b83d5a6a798c2b6db4eb15178'],
 ['https://madebymatt-play.uk/micro-tinkerer/','0644079e68ad2932510e8fe6a891a7004c44194e0079b884550f58eeac175590']
];
(async()=>{
 const b=await chromium.launch(),fails=[];
 try{
  for(let i=0;i<3;i++){
   if(i)await new Promise(resolve=>setTimeout(resolve,20000));
   const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
   for(const [url,want] of pages){
    const p=await c.newPage();
    try{
     const res=await p.goto(url,{waitUntil:'domcontentloaded',timeout:30000});
     const body=await res.body();
     const digest=crypto.createHash('sha256').update(body).digest('hex');
     const handoff=url==='https://madebymatt.uk/micro-tinkerer/';
     const expected=handoff ? await p.evaluate(()=>{
       const a=document.querySelector('body[data-game-moved] #play-game');
       return document.links.length===1 && a && a.href===document.querySelector('link[rel=canonical]').href &&
         ['madebymatt-play.uk','www.madebymatt-play.uk'].includes(a.hostname) && a.pathname==='/micro-tinkerer/';
     }) : body.length>1000;
     const ok=res.status()===200 && expected && want===digest;
     console.log(ok?'PASS':'FAIL',i+1,url,res.status(),body.length,want?want===digest:'HTML status');
     if(!ok)fails.push([i,url]);
    }catch{fails.push([i,url])}
    finally{await p.close()}
   }
   await c.close();
  }
 }finally{await b.close()}
 assert.deepEqual(fails,[]);
})().catch(e=>{console.error(e);process.exitCode=1});
