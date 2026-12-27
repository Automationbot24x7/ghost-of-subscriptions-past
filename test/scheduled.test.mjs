import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {challenge} from '../challenge.mjs';
import {sources} from '../documents.mjs';
import {prepare,scheduledCheck} from '../scheduled.mjs';
import {locateInputs} from '../box.mjs';

function fakeBox(source=challenge(4844,842)){
  const ids=['810000111','810000112','810000113','810000114'];
  const items=sources.map((key,i)=>({id:ids[i],type:'file',name:key+'.json'}));
  const gateway='http://sprite.internal/v1/gateway/box/test_reader';
  let online=true,step=0,revision=0,clock=Date.parse('2026-12-27T09:00:00+05:30'),calls=0;
  let changed=false;
  const find=()=>online?{match:'connected',connector:{gateway_base_url:gateway}}:{match:'restricted'};
  const request=async(url,o)=>{
    assert.equal(o.method,'GET');
    assert.ok(url.startsWith(gateway+'/2.0/'));
    calls++;
    if(url.includes('/folders/'))return Response.json({entries:items,total_count:items.length});
    const [,id]=url.match(/files\/(\d+)/);
    const k=sources[ids.indexOf(id)];
    const body=JSON.stringify(source[step][k],null,2)+'\n';
    let n=step;
    while(n>0&&JSON.stringify(source[n-1][k])===JSON.stringify(source[n][k]))n--;
    const version=String(94226050+10*n+ids.indexOf(id)+revision);
    if(url.includes('/content')){
      assert.equal(new URL(url).searchParams.get('version'),version);
      if(changed&&k==='credits')revision++;
      return new Response(body);
    }
    return Response.json({id,file_version:{id:version},modified_at:new Date(Date.parse('2026-12-27T09:00:00+05:30')+n*60000-1000).toISOString(),
      sha1:createHash('sha1').update(body).digest('hex')});
  };
  return {find,request,clock:()=>++clock,move:n=>{clock+=60000;step=n},revoke:()=>{online=false},
    calls:()=>calls,items,race:()=>{changed=true}};
}
async function fresh(t,versions){
  const dir=await mkdtemp(join(tmpdir(),'ghost-schedule-'));
  t.after(()=>rm(dir,{force:true,recursive:true}));
  const api=fakeBox(versions);
  await prepare(dir,'24',api.find,api.request);
  return {api,dir,read:file=>readFile(join(dir,'ledger',file),'utf8')};
}
test('combined rehearsal with simulated responses covers withdrawal, relink, correction, invalid receipt, genuine charge and denial',async t=>{
  const {api,dir,read}=await fresh(t);
  const events=[];
  for(const [i,outcome] of ['ready','withdrawn','hold','corrected','receipt mismatch','reopened'].entries()){
    api.move(i);
    const {event,failed}=await scheduledCheck(dir,api);
    assert.equal(event.outcome,outcome);
    assert.equal(event.gets,12);
    assert.equal(event.successes,12);
    assert.equal(event.inquiry,[0,5].includes(i));
    assert.deepEqual(event.draftFor,i===0?['T-72']:i===5?['T-74']:[]);
    assert.equal(failed,i===4);
    assert.equal(event.before,events.at(-1)?.after??null);
    if(i===1)assert.deepEqual(sources.filter(k=>event.documents[k].revision==='new'),['credits']);
    if(i===2)assert.deepEqual(event.changes,['F-72']);
    if(i===4)assert.equal(event.before,event.after);
    if(i===5)assert.match(await read('inquiry.txt'),/T-74[\s\S]*\$38\.43 outstanding/);
    events.push(event);
  }
  const before=await read('verified.json'),gets=api.calls();
  api.revoke();
  const {event,failed}=await scheduledCheck(dir,api);
  assert.equal(event.outcome,'denied');
  assert.equal(event.gets,0);
  assert.equal(api.calls(),gets);
  assert.equal(failed,true);
  assert.equal(await read('verified.json'),before);
  assert.doesNotMatch(await read('inquiry.txt'),/Hello|T-74/);
  assert.doesNotMatch(JSON.stringify([...events,event]),/81000011[1-4]|9422605\d|sprite.internal|test_reader/);
});
test('a concurrent update during a scheduled download aborts and removes yesterday’s inquiry',async t=>{
  const {api,dir,read}=await fresh(t);
  await scheduledCheck(dir,api);
  api.race();
  const {failed,event}=await scheduledCheck(dir,api);
  assert.ok(failed);
  assert.equal(event.outcome,'revision changed');
  assert.equal(event.before,event.after);
  assert.doesNotMatch(await read('inquiry.txt'),/Hello/);
});
test('binding rejects a broad root listing, a fifth item, or reused identities',async()=>{
  const api=fakeBox();
  await assert.rejects(locateInputs('0',api.find,api.request));
  assert.equal(api.calls(),0);
  api.items.push({type:'folder',id:'7',name:'other'});
  await assert.rejects(locateInputs('24',api.find,api.request),/four source/);
  api.items.pop();
  api.items[1].id=api.items[0].id;
  await assert.rejects(locateInputs('24',api.find,api.request),/Repeated/);
});

test('only one gateway may be usable even if discovery lists restricted accounts and setup options',async()=>{
  const {boxGateway}=await import('../box.mjs');
  const only=fakeBox().find();
  const more=[{match:'restricted',connector:{}},{match:'available',connector:{}}];
  const select=candidates=>boxGateway(()=>({...only,candidates}));
  assert.equal(select(more),only.connector.gateway_base_url);
  for(const item of [null,{},only,{match:'restricted',connector:only.connector},{match:'unknown',connector:{}}])
    assert.throws(()=>select([item]),/Ambiguous/);
  assert.throws(()=>select('typo'),/Ambiguous/);
  assert.throws(()=>boxGateway(()=>({match:'restricted',candidates:more})),/No authorized/);
});
test('captured scheduled Box run matches the original six input sets and a final refused read',async()=>{
  const {readCombined,validateCombined}=await import('../combined-proof.mjs');
  const packet=await validateCombined(await readCombined());
  assert.equal(packet.events.reduce((n,e)=>n+e.gets,0),72);
  assert.equal(packet.events[1].documents.credits.revision,'new');
  assert.equal(packet.events[1].outcome,'withdrawn');
  assert.equal(packet.events[6].before,packet.events[5].after);
});
test('a forged wake, mismatched versions, swapped inputs, stale inquiry or changed private state fails validation',async()=>{
  const {readCombined,validateDecisions}=await import('../combined-proof.mjs');
  const original=await readCombined();
  for(const change of [
    p=>p.timing.sleepBefore=p.events[1].documents.credits.modified+1,
    p=>p.timing.triggered=p.events[1].finished+1,
    p=>p.events[1].documents.credits.revision='same',
    p=>p.events[1].documents.charges.sha1='0'.repeat(40),
    p=>p.events[1].documents.charges.sha256='0'.repeat(64),
    p=>p.files[2].credits.rows[1].refundOf='T-72',
    p=>p.events[5].draftFor=['T-72'],
    p=>p.events[6].inquiry=true,
    p=>p.events[6].gets=1,
    p=>p.events[4].after='a'.repeat(64),
    p=>p.events[1].before=null,
    p=>p.events[2].engine='b'.repeat(64)
  ]){
    const copy=structuredClone(original);
    change(copy);
    await assert.rejects(validateDecisions(copy));
  }
});
test('changing a single cent during sleep produces a one-cent balance and a different decision',async()=>{
  const {readCombined}=await import('../combined-proof.mjs');
  const {replayCombined}=await import('../combined.mjs');
  const {engineSource}=await import('../verify.mjs');
  const {files,events}=await readCombined();
  files[1].credits.rows[2].cents--;
  const result=await replayCombined(files,events,await engineSource());
  assert.equal(result.ok,false);
  assert.deepEqual(result.rows[1].changed,['credits']);
  assert.equal(result.rows[1].open,1);
  assert.equal(result.rows[1].outcome,'updated');
  assert.equal(result.rows[2].outcome,'hold');
});
test('the release signature rejects subtle timing and matching ledger edits even if decisions still replay',async()=>{
  const {readCombined,validateCombined,validateDecisions}=await import('../combined-proof.mjs');
  const {matchesRelease}=await import('../release.mjs');
  const {bytesFor}=await import('../replay.mjs');
  const original=await readCombined();
  assert.equal(await matchesRelease(bytesFor(original)),true);
  assert.equal(await matchesRelease(bytesFor(original)+' '),false);
  for(const edit of [
    p=>p.timing.completed+=1,
    p=>{
      const hash=p.events[1].after;
      p.events[1].after=(parseInt(hash[0],16)^1).toString(16)+hash.slice(1);
      p.events[2].before=p.events[1].after;
    }
  ]){
    const copy=structuredClone(original);
    edit(copy);
    await validateDecisions(copy);
    await assert.rejects(validateCombined(copy),/Edited copy/);
  }
});

test('personal refund amounts match a separately executed reader with simulated Box responses',async t=>{
  const {readCombined}=await import('../combined-proof.mjs');
  const {refundTrial,checkTrial}=await import('../trial.mjs');
  const {engineSource}=await import('../verify.mjs');
  const engine=await engineSource(),{files,events}=await readCombined();
  const recorded=refundTrial(files,3923,1055);
  assert.equal(await checkTrial(JSON.stringify(events.slice(0,3)),recorded,engine),3);
  const trial=refundTrial(files,1482,2603);
  const {dir,api}=await fresh(t,trial.versions);
  const trace=[];
  for(let k=0;k<3;k++){
    api.move(k);trace.push((await scheduledCheck(dir,api)).event);
    if(k)assert.equal(await checkTrial(JSON.stringify(trace),trial,engine),k+1);
  }
  assert.equal(trace[1].open,893);
  assert.equal(trace[1].outcome,'updated');
  assert.equal(trace[2].outcome,'hold');
  assert.equal(trace[2].inquiry,false);
  assert.equal(trial.without.open,2375);
  await assert.rejects(checkTrial(JSON.stringify(trace),recorded,engine));
  for(const tamper of [
    e=>e[1].open++,e=>e[1].draftFor=[],e=>e[1].before=null,e=>e[1].engine='',
    e=>e[1].documents.credits.revision='same',e=>e[2].inquiry=true,
    e=>e[2].documents.receipts.sha256='0'.repeat(64),e=>e[1].gets=0
  ]){
    const copy=structuredClone(trace);tamper(copy);
    await assert.rejects(checkTrial(JSON.stringify(copy),trial,engine));
  }
  for(const invalid of ['[]','x',' '.repeat(32769),JSON.stringify([trace[0]])])
    await assert.rejects(checkTrial(invalid,trial,engine));
});
test('split changes preserve the seed and follow cents, identity and cancellation across the range',async()=>{
  const {readCombined}=await import('../combined-proof.mjs');
  const {refundTrial}=await import('../trial.mjs');
  const {files}=await readCombined(),original=JSON.stringify(files);
  for(const [x,y] of [[1,1],[4977,1],[1,4977],[1,4976],[1289,2900],[312,231],[3923,1054]]){
    const {steps:[start,after,moved],without}=refundTrial(files,x,y);
    assert.equal(start.open,4978);
    assert.equal(after.open,4978-x-y);
    assert.equal(after.plans[0].action,after.open?'updated':'withdrawn');
    assert.equal(moved.open,after.open);
    assert.deepEqual(moved.hold.issues.map(z=>z.id),['F-72']);
    assert.equal(moved.plans[0].draft,null);
    assert.equal(without.open,4978-y);
  }
  for(const [x,y] of [[0,1],[1,-1],[1,4978],[1.1,3],['1',3],[1,null],[NaN,3]])assert.throws(()=>refundTrial(files,x,y));
  assert.equal(JSON.stringify(files),original);
});
test('a second live scheduled wake reconciled the two credits downloaded in the browser',async()=>{
  const {confirmSplit}=await import('../split-proof.mjs');
  const {trace,timing}=await confirmSplit();
  assert.equal(trace[0].open,4978);
  assert.equal(trace[1].open,893);
  assert.equal(trace[2].outcome,'hold');
  assert.ok(trace[1].finished<timing.asleepAgain&&timing.asleepAgain<trace[2].started);
});
test('the second trial release detects a changed trace or timer without relying on the ledger',async()=>{
  const {matchesSplit}=await import('../split-release.mjs');
  const trace=await readFile(new URL('../evidence/split.json',import.meta.url),'utf8');
  const timing=await readFile(new URL('../evidence/split-timing.json',import.meta.url),'utf8');
  assert.ok(matchesSplit(trace,timing));
  assert.equal(matchesSplit(trace.replace('893','894'),timing),false);
  assert.equal(matchesSplit(trace,timing+' '),false);
  assert.equal(matchesSplit(timing,trace),false);
});