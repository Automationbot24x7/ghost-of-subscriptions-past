import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {readCombined} from './combined-proof.mjs';
import {engineSource} from './verify.mjs';
import {refundTrial,checkTrial} from './trial.mjs';
import {bytesFor,digest} from './replay.mjs';
import {sources,reconcile} from './documents.mjs';

import {matchesSplit} from './split-release.mjs';

const read=file=>readFile(new URL('evidence/'+file,import.meta.url),'utf8');
export async function confirmSplit(){
  const raw=await read('split.json'),metadata=await read('split-timing.json');
  assert.ok(matchesSplit(raw,metadata),'Edited split trace or timing record');
  const trace=JSON.parse(raw);
  const {extra,timing:t}=JSON.parse(metadata);
  const {files}=await readCombined();
  const trial=refundTrial(files,1482,2603);
  const code=await engineSource();
  assert.equal(await checkTrial(JSON.stringify(trace),trial,code),3);
  assert.equal(await checkTrial(JSON.stringify(trace.slice(0,2)),trial,code),2);
  await assert.rejects(checkTrial(JSON.stringify(trace),refundTrial(files,1482,2604),code));
  const [seed,paid,hold]=trace;
  assert.equal(paid.open,893);
  assert.deepEqual(paid.draftFor,['T-72']);
  assert.equal(hold.inquiry,false);
  assert.equal(t.exitCode,0);
  assert.equal(t.timersRemaining,0);
  assert.ok(seed.finished<t.sleepBefore&&t.sleepBefore<paid.documents.credits.modified);
  assert.ok(paid.documents.credits.modified<=t.sleepAfter&&t.sleepAfter<t.scheduled);
  assert.ok(t.scheduled<=t.triggered&&t.triggered<=paid.started);
  assert.ok(Math.floor(paid.finished/1000)===Math.floor(t.completed/1000)&&paid.finished<hold.started);
  const v4=structuredClone(trial.versions[2]);
  v4.credits.rows[2].refundOf='T-71';
  const bytes=bytesFor(v4.credits),before=bytesFor(trial.versions[2].credits);
  assert.equal(bytes.length,before.length);
  assert.equal([...bytes].filter((c,i)=>c!==before[i]).length,1);
  const prior=trial.versions.reduce(reconcile,null);
  const state=reconcile(prior,v4).state;
  assert.equal(extra.index,4);
  assert.equal(extra.before,hold.after);
  assert.equal(extra.engine,paid.engine);
  assert.equal(extra.gets,12);
  assert.equal(extra.successes,12);
  assert.equal(extra.outcome,'hold');
  assert.equal(extra.open,893);
  assert.equal(extra.inquiry,false);
  assert.deepEqual(extra.changes,state.hold.issues.map(x=>x.id));
  assert.deepEqual(extra.changes,['F-72','F-73']);
  assert.deepEqual(extra.draftFor,[]);
  assert.ok(extra.started>hold.finished&&extra.finished>=extra.started);
  for(const [i,version] of [...trial.versions,v4].entries()){
    const ev=trace[i]??extra;
    for(const name of sources){
      const doc=ev.documents[name],body=bytesFor(version[name]);
      assert.equal(doc.sha256,await digest(body));
      assert.equal(doc.sha1,createHash('sha1').update(body).digest('hex'));
      assert.equal(doc.revision,!i?'initial':name==='credits'?'new':'same');
    }
  }
  return {trace,timing:t};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  await confirmSplit();
  console.log('PASS  project signatures over the second trace and timing records');
  console.log('PASS  independent scheduled wake, $8.93 for T-72 alone, browser credit bytes and 16 file comparisons');
  console.log('PASS  two- and three-check traces match. One cent more fails.');
  console.log('PASS  one more changed byte in version 4 held both credits and left no draft.');
  console.log('Private trial export. No independent provider attestation.');
}
