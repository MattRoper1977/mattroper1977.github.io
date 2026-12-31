import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import relay from "../relay/relay.js";
import { createHandler } from "../../../supabase/functions/usage-shared/handler.ts";
const site="https://madebymatt.uk",id="a".repeat(64);
const event=(change={})=>({source:"education",resource_id:id,event_type:"lesson_open",event_nonce:randomUUID(),...change});
const visitor={"cf-connecting-ip":"203.0.113.7","x-real-ip":"203.0.113.7","x-forwarded-for":"203.0.113.7","user-agent":"must-not-forward",
  "cookie":"session=private","referer":site+"/Lessons/private.html","accept-language":"en-GB"};
// The part of Cloudflare's D1 interface the relay uses, over real SQLite.
function table(){
  const sql=new DatabaseSync(":memory:");
  const statement=(text,values=[])=>({bind:(...next)=>statement(text,next),run:async()=>sql.prepare(text).run(...values),
    first:async()=>sql.prepare(text).get(...values)??null,all:async()=>({results:sql.prepare(text).all(...values)})});
  return {prepare:text=>statement(text),batch:async list=>{for(const item of list)await item.run();}};
}
// Outgoing requests meet the real service code in front of a stand-in store; nothing touches the network.
async function open(start="on"){
  const state={mode:start,sent:[],counted:new Set()},env={DB:table()};
  const store=async(url,options)=>{
    if(!url.endsWith("record_event"))return Response.json({schema:1,source:"education",enabled:state.mode!=="off",measured_since:null,counted:state.counted.size});
    if(state.mode==="off")return Response.json({message:"usage_disabled"},{status:400});
    const nonce=JSON.parse(options.body).p_event_nonce,counted=!state.counted.has(nonce);state.counted.add(nonce);
    return state.mode==="lost"?Response.json({},{status:500}):Response.json({counted});
  };
  const settings=n=>({SUPABASE_URL:"https://example.supabase.co",SUPABASE_ANON_KEY:"public-test-key",SUPABASE_SERVICE_ROLE_KEY:"private-test-key"})[n];
  const service={"usage-ingest":createHandler("ingest",{env:settings,fetch:store}),"usage-public":createHandler("public",{env:settings,fetch:store})};
  const during=async work=>{const original=globalThis.fetch;
    globalThis.fetch=async(url,init)=>{state.sent.push({url,method:init.method,headers:Object.fromEntries(new Headers(init.headers)),body:init.body});
      if(state.mode==="down")throw new Error("offline");
      return service[new URL(url).pathname.split("/").pop()](new Request(url,{method:init.method,headers:init.headers,body:init.body}));};
    try{return await work();}finally{globalThis.fetch=original;}};
  const ask=(path,options={})=>during(()=>relay.fetch(new Request(site+path,{...options,headers:{...visitor,...options.headers}}),env));
  return {state,tick:()=>during(()=>relay.scheduled({},env)),totals:()=>ask("/usage/usage-public?source=education"),ask,
    post:(body=event(),headers={})=>ask("/usage/usage-ingest",{method:"POST",headers:{origin:site,"content-type":"application/json",...headers},body:typeof body==="string"?body:JSON.stringify(body)}),
    waiting:async()=>(await env.DB.prepare("select * from waiting").all()).results};
}
test("answering a visitor never contacts the service, and only the event is held",async()=>{
  const r=await open();await r.tick();r.state.sent=[];
  assert.equal((await r.post()).status,202);assert.equal((await r.totals()).status,200);assert.equal(r.state.sent.length,0);
  const rows=await r.waiting();assert.equal(rows.length,1);assert.deepEqual(Object.keys(rows[0]).sort(),["event_type","nonce","resource_id","tries"]);
});
test("the timer sends each event once with none of the visitor's details",async()=>{
  const r=await open();await r.tick();for(let i=0;i<3;i++)await r.post();const twice=event();await r.post(twice);await r.post(twice);r.state.sent=[];await r.tick();
  assert.equal(r.state.sent.filter(s=>s.body).length,4);assert.equal(r.state.counted.size,4);assert.equal((await r.waiting()).length,0);
  for(const call of r.state.sent)assert.deepEqual(Object.keys(call.headers).sort(),call.body?["content-type","origin"]:["origin"]);
  for(const value of Object.values(visitor))assert(!JSON.stringify(r.state.sent).includes(value),value);
  assert.equal((await (await r.totals()).json()).counted,4);
});
test("nothing is taken before the first timer run or while collection is off, and switching off drops what waits",async()=>{
  const fresh=await open();assert.equal((await fresh.post()).status,503);assert.equal((await fresh.totals()).status,503);assert.equal(fresh.state.sent.length,0);
  const r=await open("off");await r.tick();assert.equal((await r.post()).status,503);assert.equal((await r.waiting()).length,0);
  r.state.mode="on";await r.tick();await r.post();await r.post();r.state.mode="off";await r.tick();assert.equal((await r.waiting()).length,0);assert.equal(r.state.counted.size,0);
});
test("a lost answer is sent again and counted once; it gives up after twelve tries",async()=>{
  const r=await open();await r.tick();r.state.mode="lost";await r.post();await r.tick();assert.equal((await r.waiting())[0].tries,1);
  r.state.mode="down";await r.tick();assert.equal((await r.waiting())[0].tries,2);assert.equal((await r.totals()).status,200);
  r.state.mode="on";await r.tick();assert.equal((await r.waiting()).length,0);assert.equal(r.state.counted.size,1);
  await r.post();r.state.mode="down";for(let i=0;i<12;i++)await r.tick();assert.equal((await r.waiting()).length,0);
});
test("one run sends at most forty and the rest wait their turn",async()=>{
  const r=await open();await r.tick();for(let i=0;i<45;i++)await r.post();r.state.sent=[];await r.tick();
  assert.equal(r.state.sent.length,41);assert.equal((await r.waiting()).length,5);
});
test("other websites, Play, extra or malformed fields, oversize bodies and privacy signals are refused and not held",async()=>{
  const r=await open();await r.tick();r.state.sent=[];
  for(const [status,body,headers] of [[403,event(),{origin:"https://evil.invalid"}],[403,event(),{"sec-gpc":"1"}],[403,event(),{dnt:"1"}],[400,event({source:"play",event_type:"game_launch"})],
    [400,event({name:"x"})],[400,event({resource_id:"title"})],[400,event({event_nonce:"stable-visitor"})],[400,event({event_type:"game_launch"})],[400,"{"],[400,"null"],[413,"x".repeat(600)]]){
    assert.equal((await r.post(body,headers)).status,status);
  }
  for(const path of ["/usage/owner-usage","/usage/"])assert.equal((await r.ask(path)).status,404);
  assert.equal((await r.waiting()).length,0);assert.equal(r.state.sent.length,0);
});
