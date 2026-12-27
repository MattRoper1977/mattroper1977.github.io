'use strict';
const assert=require('node:assert/strict');
globalThis.document={};const api=require('./game-saves.js');delete globalThis.document;
const rules=require('./game-storage-allowlist.json');
class Storage {
  constructor(values={}){this.values=new Map(Object.entries(values));this.fail=null;}
  get length(){return this.values.size;}
  key(i){return [...this.values.keys()][i];}
  getItem(k){return this.values.has(k)?this.values.get(k):null;}
  setItem(k,v){if(this.fail===k)throw Error('quota');this.values.set(k,String(v));}
  removeItem(k){this.values.delete(k);}
}
const old=new Storage({'cyberpulse_blackout_v1':'save','mbm_hud_names':'PRIVATE CLASS LIST','sb-token':'PRIVATE TOKEN','vir_pupil_name':'PRIVATE PUPIL','voxelfrontier.world.v2.-2147483648':'world','mbm_v6_profile':JSON.stringify({version:6,teacherRecords:'PRIVATE',games:{'cyberpulse-blackout':{score:42},unknown:{name:'PRIVATE'}}})});
const data=api.capture(old,rules);
assert.deepEqual(Object.keys(data.localStorage).sort(),['cyberpulse_blackout_v1','voxelfrontier.world.v2.-2147483648']);
assert.equal(JSON.stringify(data).includes('PRIVATE'),false);
assert.deepEqual(data.sharedProfiles.mbm_v6_profile,{'cyberpulse-blackout':{score:42}});
api.validate(data,rules);
for(const key of ['mbm_hud_names','sb-token','vir_pupil_name','__proto__','voxelfrontier.world.v2.2147483648','voxelfrontier.world.v2.1x','voxelfrontier.world.v2.1.0'])assert.equal(api.allowedKey(key,rules),false,key);
assert.equal(api.allowedKey('voxelfrontier.world.v2.2147483647',rules),true);
const dest=new Storage({'cyberpulse_blackout_v1':'keep','mbm_v6_profile':JSON.stringify({version:6,unrelated:'keep',games:{'cyberpulse-blackout':{score:7},other:{score:99}}})});
const skip=api.planImport(dest,data,rules,false);api.apply(dest,skip.writes);
assert.equal(dest.getItem('cyberpulse_blackout_v1'),'keep');
assert.equal(JSON.parse(dest.getItem('mbm_v6_profile')).games['cyberpulse-blackout'].score,7);
assert.equal(dest.getItem('voxelfrontier.world.v2.-2147483648'),'world');
const replace=api.planImport(dest,data,rules,true);api.apply(dest,replace.writes);
assert.equal(dest.getItem('cyberpulse_blackout_v1'),'save');
assert.equal(JSON.parse(dest.getItem('mbm_v6_profile')).games.other.score,99);
api.restore(dest,replace.writes);assert.equal(dest.getItem('cyberpulse_blackout_v1'),'keep');
const failing=new Storage({'cyberpulse_blackout_v1':'original'});failing.fail='voxelfrontier.world.v2.-2147483648';
assert.throws(()=>api.apply(failing,api.planImport(failing,data,rules,true).writes));
assert.deepEqual(Object.fromEntries(failing.values),{'cyberpulse_blackout_v1':'original'});
const bad=structuredClone(data);bad.localStorage['mbm_hud_names']='injected';assert.throws(()=>api.validate(bad,rules));
bad.localStorage={};bad.sharedProfiles.mbm_v6_profile={unknown:{}};assert.throws(()=>api.validate(bad,rules));
assert.equal(old.getItem('cyberpulse_blackout_v1'),'save');assert.equal(old.getItem('mbm_hud_names'),'PRIVATE CLASS LIST');
console.log('PASS: game-only export, dynamic-key bounds, profile scoping, conflict preservation, replacement, rollback and rejected injection');

// Explicit game-only keys. Exercise the real backup, merge and conflict path.
{
 const added=[
  "mbm.apexhoops.v1",
  "mbm.dueldeck.v1",
  "mbm.keydash.v1",
  "mbm.lockedlab.v1",
  "mbm.meltpress.v1",
  "mbm.physicsplayground.v1",
  "mbm.rockpooltide.v1",
  "mbm.todaysfive.v1",
  "mbm.workshop.v1",
  "mbm.boardroom.v1.chess.solo",
  "mbm.boardroom.v1.chess.pair",
  "mbm.boardroom.v1.draughts.solo",
  "mbm.boardroom.v1.draughts.pair",
  "mbm.boardroom.v1.four.solo",
  "mbm.boardroom.v1.four.pair",
  "mbm.boardroom.v1.dots.solo",
  "mbm.boardroom.v1.dots.pair",
  "mbm.boardroom.v1.reversi.solo",
  "mbm.boardroom.v1.reversi.pair",
  "mbm.boardroom.v1.patience.solo",
  "mbm.jumpworks.v1",
  "mbm.wordvault.v1",
  "mbm.logicdesk.v1",
  "mbm.crossroads.v1",
  "mbm.beatbench.v1",
  "mbm.twoshift.v1"
];
 const input=new Storage(Object.fromEntries(added.map(k=>[k,'value-'+k])));
 input.setItem('mbm.boardroom.v1.chess.names','private');
 input.setItem('vir_pupil_number_v1','P1');
 const snapshot=api.capture(input,rules);
 assert.deepEqual(Object.keys(snapshot.localStorage).sort(),[...added].sort());
 const target=new Storage({[added[0]]:'current'});
 api.apply(target,api.planImport(target,snapshot,rules,false).writes);
 assert.equal(target.getItem(added[0]),'current');
 for(const k of added.slice(1))assert.equal(target.getItem(k),'value-'+k);
}

// Explicit game-only keys. Exercise the real backup, merge and conflict path.
{
 const added=[
  "mbm_slipstream_cups_v1",
  "mbm_slipstream_gp_replays_v1",
  "mbm_r2_streak_axiom-shift",
  "mbm_daily_optin_axiom-shift",
  "mbm_r2_onehand_axiom-shift",
  "mbm_r2_streak_charcoal",
  "mbm_daily_optin_charcoal",
  "mbm_r2_streak_oneguy",
  "mbm_daily_optin_oneguy",
  "mbm_r2_onehand_oneguy",
  "mbm_r2_streak_crownbadge",
  "mbm_daily_optin_crownbadge",
  "mbm_r2_streak_housegames",
  "mbm_daily_optin_housegames",
  "mbm_r2_streak_vector-overdrive-nova-siege",
  "mbm_daily_optin_vector-overdrive-nova-siege",
  "mbm_r2_onehand_vector-overdrive-nova-siege",
  "mbm_r2_streak_townlife",
  "mbm_daily_optin_townlife",
  "mbm_r2_streak_marble",
  "mbm_daily_optin_marble",
  "mbm_r2_streak_slipstream",
  "mbm_daily_optin_slipstream",
  "mbm_r2_onehand_slipstream",
  "mbm_r2_streak_slipstream-gp",
  "mbm_daily_optin_slipstream-gp",
  "mbm_r2_onehand_slipstream-gp",
  "mbm_r2_streak_vortex",
  "mbm_daily_optin_vortex",
  "mbm_r2_onehand_vortex",
  "mbm_r2_streak_globe-snake-1",
  "mbm_daily_optin_globe-snake-1",
  "mbm_r2_onehand_globe-snake-1",
  "mbm_r2_streak_neon-garden",
  "mbm_daily_optin_neon-garden",
  "mbm_r2_streak_neon-siege",
  "mbm_daily_optin_neon-siege",
  "mbm_r2_streak_orbital",
  "mbm_daily_optin_orbital",
  "mbm_r2_streak_grid-chase",
  "mbm_daily_optin_grid-chase",
  "mbm_r2_streak_cyberpulse",
  "mbm_daily_optin_cyberpulse",
  "mbm_r2_streak_hold-the-mark",
  "mbm_daily_optin_hold-the-mark",
  "mbm_r2_streak_grapple",
  "mbm_daily_optin_grapple",
  "mbm_r2_onehand_grapple",
  "mbm.apexcurl.view.v1",
  "mbm.apexvelodrome.view.v1",
  "mbm.biopunkhive.view.v1",
  "mbm.titanforge.view.v1"
];
 const input=new Storage(Object.fromEntries(added.map(k=>[k,'value-'+k])));
 input.setItem('mbm.boardroom.v1.chess.names','private');
 input.setItem('vir_pupil_number_v1','P1');
 const snapshot=api.capture(input,rules);
 assert.deepEqual(Object.keys(snapshot.localStorage).sort(),[...added].sort());
 const target=new Storage({[added[0]]:'current'});
 api.apply(target,api.planImport(target,snapshot,rules,false).writes);
 assert.equal(target.getItem(added[0]),'current');
 for(const k of added.slice(1))assert.equal(target.getItem(k),'value-'+k);
}

// Progress found outside the original transfer list. Do not widen matching
// to related keys for private notes, device messages or session switches.
{
 const progress=[
  "trek_coastguard_v1",
  "grapple_nightline_v1",
  "lumins_afterlight_journal",
  "marble_skyway_journal_v1",
  "orbital_signal_run_v1",
  "og_last_signal_ghost_v1",
  "glitchclash_save",
  "vortex_quest_v7",
  "vortex_ghosts_v7",
  "vortex_settings_v7",
  "mbm_v7_vortex_profile",
  "mbm_rallyvector_as1_comfort"
];
 const outside=['mbm_static_afterlight_checkpoints_v1','mbm_titanforge_duel_signal',
   'mbm_glitchclash_campaign_choice_v1','trek_coastguard_v1_names','vir_pupil_answers'];
 const records=Object.fromEntries(progress.map((k,i)=>[k,JSON.stringify({wins:i+1})]));
 const src=new Storage(records);
 for(const k of outside)src.setItem(k,'private');
 const data=api.capture(src,rules);
 assert.deepEqual(data.localStorage,records);
 const dest=new Storage({[progress[0]]:'already saved'});
 const plan=api.planImport(dest,data,rules,false);
 assert.deepEqual(plan.skipped,[progress[0]]);
 api.apply(dest,plan.writes);
 assert.deepEqual(Object.fromEntries(dest.values),{...records,[progress[0]]:'already saved'});
 for(const fail of progress){
   const backup=new Storage({[progress[0]]:'keep'});
   backup.fail=fail;
   assert.throws(()=>api.apply(backup,api.planImport(backup,data,rules,true).writes),/quota/);
   assert.deepEqual(Object.fromEntries(backup.values),{[progress[0]]:'keep'});
 }
 console.log('PASS: legacy progress, privacy boundaries and partial-write rollback');
}
// Shareable export omits display-name and classroom Cup roster keys while keeping valid transfer format.
{
 const named=['lumins_name','ps_worldcup_v2','ps_worldcup_v3','ps_worldcup_v5','ps_cup_final_v2','ps_cup_showdown_v5'];
 const input=new Storage(Object.fromEntries([
  ...named.map(k=>[k,'named-'+k]),
  ['cyberpulse_blackout_v1','keep-cp'],
  ['mbm.todaysfive.v1','keep-tf']
 ]));
 const full=api.capture(input,rules);
 for(const k of named)assert.equal(full.localStorage[k],'named-'+k);
 const share=api.captureShareable(input,rules);
 assert.deepEqual(share.omitted,[...named].sort());
 for(const k of named)assert(!Object.prototype.hasOwnProperty.call(share.data.localStorage,k));
 assert.equal(share.data.localStorage.cyberpulse_blackout_v1,'keep-cp');
 assert.equal(share.data.localStorage['mbm.todaysfive.v1'],'keep-tf');
 api.validate(share.data,rules);
 const target=new Storage({});
 api.apply(target,api.planImport(target,share.data,rules,false).writes);
 assert.equal(target.getItem('cyberpulse_blackout_v1'),'keep-cp');
 assert.equal(target.getItem('lumins_name'),null);
 assert.equal(target.getItem('ps_cup_showdown_v5'),null);
 console.log('PASS: shareable save export omits display names and Cup rosters while staying importable');
}
