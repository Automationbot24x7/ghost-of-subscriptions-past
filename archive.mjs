import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {newFolder} from './casebook.mjs';
import {reconcile} from './documents.mjs';

// Only recomputed synthetic data and validated timestamps enter the demo.
// Local consistency of these records cannot establish server identity.
export function verifyFolder(raw,log){
  const files=newFolder(raw.runs[0].files.charges.rows[0].cents);
  const stamp=/^\d\d [A-Za-z]{3} 2026, (?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d IST$/;
  let prior;
  const runs=files.map((f,i)=>{
    prior=reconcile(prior,f);
    const time=raw.runs[i].stamp;
    assert.match(time,stamp);
    assert.ok(log.includes(time+' | 4 GET 200 | credits v'+(i+1)+' | '+prior.state.history.at(-1).open+' cents | '+
      ['question ready','withdrawn','hold, no draft','corrected, no draft'][i]));
    return {stamp:time,files:f,state:prior.state};
  });
  assert.match(raw.denied,stamp);
  assert.ok(log.includes(raw.denied+' | PASS | discovery denied before HTTP, unchanged evidence, no draft'));
  const sleep=log.indexOf('Fly status suspended');
  assert.ok(sleep>log.indexOf(runs[0].stamp+' | 4 GET') && sleep<log.indexOf(runs[1].stamp+' | 4 GET'));
  assert.equal(log.match(/POST 201/g)?.length,7);
  const expected={runs,denied:raw.denied};
  assert.deepEqual(raw,expected);
  return expected;
}
export async function readFolderRun(){
  const get=file=>readFile(new URL('evidence/'+file,import.meta.url),'utf8');
  return verifyFolder(JSON.parse(await get('folder-states.json')),await get('folder.txt'));
}
