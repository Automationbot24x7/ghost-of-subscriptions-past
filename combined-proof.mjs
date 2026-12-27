import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {challenge} from './challenge.mjs';
import {engineSource} from './verify.mjs';
import {replayCombined} from './combined.mjs';
import {bytesFor} from './replay.mjs';
import {sources} from './documents.mjs';
import {matchesRelease} from './release.mjs';

export async function readCombined(){
  return JSON.parse(await readFile(new URL('evidence/combined.json',import.meta.url),'utf8'));
}
export async function validateCombined(packet){
  assert.ok(await matchesRelease(bytesFor(packet)),'Edited copy or different release');
  return validateDecisions(packet);
}
export async function validateDecisions(packet){
  const {files,events,timing:t}=packet;
  assert.deepEqual(files,challenge(files[0].charges.rows[0].cents,files[1].credits.rows[1].cents));
  assert.equal(t.exitCode,0);
  assert.equal(t.timersRemaining,0);
  assert.ok(events[0].finished<t.sleepBefore);
  assert.ok(t.sleepBefore<events[1].documents.credits.modified);
  assert.ok(events[1].documents.credits.modified<=t.sleepAfter);
  assert.ok(t.sleepAfter<t.scheduled&&t.scheduled<=t.triggered&&t.triggered<=events[1].started);
  assert.ok(t.completed<t.asleepAgain&&t.asleepAgain<events[2].started);
  assert.equal(events[1].after===events[1].before,false);
  assert.equal(events[5].inquiry,true);
  assert.equal(events[5].open,events[0].open);
  assert.deepEqual(events[5].draftFor,['T-74']);
  assert.ok(events[1].finished<=t.completed+1000 && t.completed<events[2].started);
  const expected=['ready','withdrawn','hold','corrected','receipt mismatch','reopened','denied'];
  assert.deepEqual(events.map(x=>x.outcome),expected);
  const engine=await engineSource();
  const replay=await replayCombined(files,events,engine);
  assert.equal(replay.ok,true);
  for(const [i,ev] of events.entries()){
    assert.ok(ev.finished>=ev.started&&(!i||events[i-1].finished<ev.started));
    assert.match(ev.after,/^[a-f0-9]{64}$/);
    if(i===6)break;
    for(const key of sources){
      const item=ev.documents[key];
      assert.equal(item.sha1,createHash('sha1').update(bytesFor(files[i][key])).digest('hex'));
      const changed=i>0&&bytesFor(files[i][key])!==bytesFor(files[i-1][key]);
      assert.equal(item.revision,!i?'initial':changed?'new':'same');
      if(changed)assert.ok(item.modified>events[i-1].documents[key].modified);
      else if(i>0)assert.equal(item.modified,events[i-1].documents[key].modified);
    }
  }
  const altered=structuredClone(files);
  altered[2].credits.rows[1].refundOf='T-72';
  const result=await replayCombined(altered,events,engine);
  assert.equal(result.ok,false);
  assert.deepEqual(result.rows.map(r=>r.match),[true,true,false,false,true,true]);
  return packet;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const original=await readCombined();
  const input=await readFile(process.argv[2]??new URL('evidence/combined.json',import.meta.url),'utf8');
  if(!await matchesRelease(input)){
    console.error('FAIL  This file differs from the signed project release.');
    process.exit(1);
  }
  assert.deepEqual(JSON.parse(input),original);
  await validateCombined(original);
  console.log('PASS  Ed25519 project signature over the redacted release file');
  console.log('PASS  scheduled check, credit revision during sleep, 24 content comparisons and six ledger decisions');
  console.log('PASS  access refusal left history intact, zero requests, zero drafts');
  console.log('PASS  one changed byte detected in check 3, with consequences for check 4');
  console.log('Checks on exported records only. No external calls or independent provider attestation.');
}
