import test from "node:test";
import assert from "node:assert/strict";
import relay from "../relay/relay.js";
import { createHandler } from "../../../supabase/functions/usage-shared/handler.ts";
const site="https://madebymatt.uk",id="a".repeat(64);
const event={source:"education",resource_id:id,event_type:"lesson_open",event_nonce:"11111111-1111-4111-8111-111111111111"};
const visitor={"cf-connecting-ip":"203.0.113.7","x-real-ip":"203.0.113.7","x-forwarded-for":"203.0.113.7","true-client-ip":"203.0.113.7",
  "user-agent":"must-not-forward","cookie":"session=private","referer":site+"/Lessons/private.html","accept-language":"en-GB","cf-ipcountry":"GB"};
const env=n=>({SUPABASE_URL:"https://example.supabase.co",SUPABASE_ANON_KEY:"public-test-key",SUPABASE_SERVICE_ROLE_KEY:"private-test-key"})[n];
const store=async url=>Response.json(url.endsWith("record_event")?{counted:true}:{schema:1,source:"education",enabled:false,measured_since:null});
const service={"usage-ingest":createHandler("ingest",{env,fetch:store}),"usage-public":createHandler("public",{env,fetch:store})};
// The relay's outgoing requests meet the real service code; nothing touches the network.
async function through(path,options={},upstream){
  const sent=[],original=globalThis.fetch;
  globalThis.fetch=async(url,init)=>{sent.push({url,method:init.method,headers:Object.fromEntries(new Headers(init.headers)),body:init.body});
    return upstream?upstream():service[new URL(url).pathname.split("/").pop()](new Request(url,{method:init.method,headers:init.headers,body:init.body}));};
  try{return {response:await relay.fetch(new Request(site+path,{...options,headers:{...visitor,...options.headers}})),sent};}finally{globalThis.fetch=original;}
}
const post=(body=event,headers={})=>through("/usage/usage-ingest",{method:"POST",headers:{origin:site,"content-type":"application/json",...headers},body:typeof body==="string"?body:JSON.stringify(body)});
test("an allowed event reaches the service with nothing about the visitor",async()=>{
  const {response,sent}=await post();assert.equal(response.status,202);assert.deepEqual(await response.json(),{ok:true,counted:true});
  assert.equal(sent.length,1);assert.deepEqual(sent[0].headers,{"content-type":"application/json",origin:site});assert.deepEqual(JSON.parse(sent[0].body),event);
  for(const value of Object.values(visitor))if(value!=="GB")assert(!JSON.stringify(sent).includes(value),value);
});
test("totals come back through the website and only the page IDs go out",async()=>{
  const {response,sent}=await through("/usage/usage-public?source=education&ids="+id);assert.equal(response.status,200);
  assert.equal((await response.json()).source,"education");assert.deepEqual(sent[0].headers,{origin:site});
  assert.equal(new URL(sent[0].url).search,"?source=education&ids="+id);
});
test("other websites, Play, extra fields, broken and oversize bodies never leave the relay",async()=>{
  for(const [status,body,headers] of [[403,event,{origin:"https://evil.invalid"}],[400,{...event,source:"play",event_type:"game_launch"}],[400,{...event,name:"x"}],[400,"{"],[400,"null"],[413,"x".repeat(600)]]){
    const {response,sent}=await post(body,headers);assert.equal(response.status,status);assert.equal(sent.length,0);
  }
  for(const [status,path] of [[400,"/usage/usage-public?ids=../x"],[404,"/usage/owner-usage"],[404,"/usage/"]]){
    const {response,sent}=await through(path);assert.equal(response.status,status);assert.equal(sent.length,0);
  }
});
test("a browser privacy signal stops an event at the relay too",async()=>{
  for(const headers of [{"sec-gpc":"1"},{dnt:"1"}]){const {response,sent}=await post(event,headers);assert.equal(response.status,403);assert.equal(sent.length,0);}
});
test("service failures become a plain error and service headers are not passed on",async()=>{
  const failed=await through("/usage/usage-public",{},()=>{throw new Error("offline");});assert.equal(failed.response.status,503);
  const headed=await through("/usage/usage-public",{},()=>new Response("{}",{headers:{"set-cookie":"a=b","x-internal":"1"}}));
  assert.equal(headed.response.headers.get("set-cookie"),null);assert.equal(headed.response.headers.get("x-internal"),null);
});
