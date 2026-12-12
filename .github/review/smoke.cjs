'use strict';
const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict'),path=require('path'),{pathToFileURL}=require('url');
const file=f=>pathToFileURL(path.resolve(f)).href;
(async()=>{
 const b=await chromium.launch();
 let problems=0;
 async function run(group,fn){
   try{await fn();console.log("PASS "+group)}
   catch(e){problems++;console.log("FAIL "+group+' '+e.message.slice(0,490));}
 }
 try{
  for(const [width,height] of [[390,844],[1366,768],[1920,1080]]){
   await run('Spring '+width,async()=>{
    const page=await b.newPage({viewport:{width,height},reducedMotion:'reduce',offline:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    page.setDefaultTimeout(4500);
    await page.goto(file('Spring/spring-1/index.html'));
    assert.equal(await page.locator('#grid .tile').count(),29);
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth+1));
    const failures=await page.evaluate(()=>{
     const b=document.getElementById('bank'),rows=JSON.parse(b.textContent),$=x=>document.getElementById(x),issues=[];
     const check=(n,s)=>{if(document.documentElement.scrollWidth>innerWidth+1)issues.push([n,s,document.documentElement.scrollWidth])};
     for(const [n,row] of rows.entries()){
       $('grid').children[n].click();
       if($('title').textContent!==row.title)throw Error('Title '+n);
       $('clues').firstElementChild.click();
       for(let step=0;step<8;step++){
        if(step===4||step===7){
          const choice=$('body').querySelector('.choices');
          const q=row[step===4?'hinge':'exit'];choice.children[q[4]].click();
          if(!choice.nextElementSibling.textContent.startsWith('That fits.'))throw Error('Answer '+n);
        }else if(step===5){
          for(const x of $('routes').children){x.click();check(n,step);if(!$('printout').textContent.includes(row.task))throw Error('Task '+n)}
        }else{$('body').querySelector('button').click()}
        check(n,step);$('next').click();
       }
     }
     return issues;
    });
    assert.deepEqual(failures.slice(0,5),[]);
    await page.locator('#grid button').first().click();
    await page.locator('#stages button').nth(5).click();
    await page.locator('#routes button').nth(2).click();
    await page.locator('#size').click();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if(width===1366){
     for(let n=0;n<29;n++){
       await page.evaluate(n=>{
        const $=x=>document.getElementById(x);
        $('home').click();$('grid').children[n].click();$('stages').children[5].click();
        Array.from($('routes').children).sort((x,y)=>{x.click();let a=$('printout').innerText.length;y.click();return $('printout').innerText.length-a})[0].click();
       },n);
       const pdf=await page.pdf({format:'A4',preferCSSPageSize:true});
       assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1,'printed sheet '+n);
     }
    }
    assert.deepEqual(errors,[]);await page.close();
   });
  }
  for(const app of ['Art','Design']){
   await run(app+' editable project',async()=>{
    const page=await b.newPage({acceptDownloads:true,viewport:{width:1366,height:768}});page.setDefaultTimeout(6500);
    const errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.route('**/*',r=>/^https?:/.test(r.request().url())?r.abort():r.continue());
    const isArt=app==='Art',url=file('Apps/'+app+'_Studio.html');
    await page.goto(url);if(!isArt)await page.click('#newGo');await page.locator('#exportB').click();
    const [dl]=await Promise.all([page.waitForEvent('download'),page.click(isArt?'#projectSave':'#saveProject')]);
    const data=fs.readFileSync(await dl.path());JSON.parse(data);assert(data.length>50);
    await page.reload();
    if(isArt)await page.locator('#exportB').click();
    await page.locator(isArt?'#projectInput':'#projectFile').setInputFiles({name:dl.suggestedFilename(),mimeType:'application/json',buffer:data});
    await page.locator(isArt?'#projectApply':'#useProject').click();
    assert.deepEqual(errors,[]);await page.close()
   });
  }
  for(const x of ['My_tools','Quick_capture','Requests','Retrieval_builder','Coverage_map','Catch_up_Tracker']){
   await run('fresh profile '+x,async()=>{
    const page=await b.newPage({viewport:{width:1366,height:768}});page.setDefaultTimeout(7000);const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    await page.route('**/*',r=>/^https?:/.test(r.request().url())?r.abort():r.continue());
    await page.goto(file('Lessons/kits/class_tools/'+x+'.html'),{waitUntil:'load'});
    await page.waitForTimeout(250);assert((await page.locator('body').innerText()).length>15);assert.deepEqual(errors,[]);await page.close()
   });
  }
  for(const width of [390,1366])await run('teacher demonstration '+width,async()=>{
    const page=await b.newPage({viewport:{width,height:width===390?844:768}});
    const errors=[];page.on('pageerror',e=>errors.push(String(e)));
    page.setDefaultTimeout(5500);
    await page.route('**/*',r=>/^https?:/.test(r.request().url())?r.abort():r.continue());
    await page.goto(file('Lessons/kits/class_tools/My_tools.html'));
    await page.locator('#lcOpen').evaluate(btn=>btn.click());
    await page.locator('#lcExample').click();
    const dialog=page.locator('#lcStaff'),board=page.locator('#lcBoard');
    const staff=name=>dialog.getByRole('button',{name,exact:true}).first();
    assert((await dialog.locator('#lcMode').textContent()).includes('fictional class'));
    await staff('One joins').click();
    await staff('18 minutes').click();
    const solo=staff('Working solo');if(await solo.isEnabled()&&await solo.getAttribute('aria-pressed')!=='true')await solo.click();
    await staff(/^Apply \d changes?$/).click();
    assert(await staff('Undo last plan').isEnabled());
    await staff('Show calm board').click();
    await board.waitFor({state:'visible'});assert(!await dialog.isVisible());
    assert(!/P\d+\b|Private staff checks|Pending checks|TA checks|Revision \d/i.test(await board.innerText()));
    const title=board.locator('#lcTask'),initial=await title.innerText();
    const action=name=>board.getByRole('button',{name,exact:true});
    await action('Next').click();assert.notEqual(await title.innerText(),initial);
    await page.waitForTimeout(490);await action('Undo').click();assert.equal(await title.innerText(),initial);
    await action('Pause').click();await action('Rejoin').click();await action('Finish').click();await page.waitForTimeout(640);
    await action('Return to staff').click();assert(await dialog.isVisible());await staff('Undo last plan').click();
    assert.deepEqual(errors,[]);await page.close();
  });
  const manifest=JSON.parse(fs.readFileSync('Site/.github/review/manifest.json','utf8'));
  for(const {path:route} of manifest.filter(f=>f.area==='Apps'&&f.path.endsWith('.html'))){
   await run('initialise '+route,async()=>{
    const page=await b.newPage({viewport:{width:1366,height:768}});page.setDefaultTimeout(8500);
    const errors=[];page.on('pageerror',e=>errors.push(String(e)));
    await page.route('**/*',r=>/^https?:/.test(r.request().url())?r.abort():r.continue());
    await page.goto(file('Apps/'+route),{waitUntil:'load'});await page.waitForTimeout(170);
    assert((await page.locator('body').innerText()).length>10);
    assert.deepEqual(errors,[]);await page.close()
   });
  }
 }finally{await b.close()}
 if(problems) process.exitCode=1
})().catch(e=>{console.error(e);process.exitCode=1})