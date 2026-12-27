import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fixtures} from '../fixtures.mjs';
import {inspect} from '../ledger.mjs';
import {verifyRecording,readRecording} from '../recording.mjs';

const samples=await fixtures();
const evidence=name=>readFile(new URL('../evidence/'+name,import.meta.url),'utf8');
const states=JSON.parse(await evidence('box-states.json'));
const trace=await evidence('box.txt');

test('the saved Sprite run reproduces all four decisions, the hold and denial',async()=>{
  const saved=await readRecording(samples);
  assert.deepEqual(saved,verifyRecording(states,samples,trace));
  assert.equal(saved.denied,true);
  const reports=saved.timeline.map(item=>inspect(item.state));
  assert.deepEqual(reports.map(r=>r.open),[1800,1200,0,0]);
  assert.deepEqual(reports.map(r=>r.plans.find(p=>p.id==='aurora').action),['ready','updated','withdrawn','held']);
  assert.deepEqual(reports.map(r=>r.history.length),[1,2,3,3]);
  assert.deepEqual(reports.map(r=>r.plans.some(p=>!!p.draft)),[true,true,false,false]);
  const {before,after}=reports[3].hold.issues[0];
  assert.deepEqual([before.refundOf,after.refundOf],['A-12','A-10']);
});

test('missing, changed and augmented snapshots fail before export to the browser',()=>{
  assert.throws(()=>verifyRecording(states.slice(1),samples,trace),/four/);
  for(const change of [s=>s[1].last.entries[0].cents++,s=>s[2].extra='unexpected',
      s=>s[0].history[0].decisions[0].action='ignored',s=>s[3].hold.issues[0].after.refundOf='A-12']) {
    const copy=structuredClone(states);
    change(copy);
    assert.throws(()=>verifyRecording(copy,samples,trace),/Snapshot/);
  }
});

test('trace must support the replayed amount, decision, date and version progression',()=>{
  for(const [from,to] of [['GET 200','GET 302'],['$18.00 open','$17.00 open'],['ready','held'],
    ['2027-01-05','2027-01-04'],['15:13:51','15:12:00'],['revision 3','revision 2']]) {
    assert.throws(()=>verifyRecording(states,samples,trace.replace(from,to)),/trace/);
  }
});

test('repeat, suspension and denial claims require the corresponding recorded events',()=>{
  for(const marker of ['unchanged 2026','status suspended','access removed']) {
    const shortened=trace.split(/\r?\n/).filter(line=>!line.includes(marker)).join('\n');
    assert.throws(()=>verifyRecording(states,samples,shortened),/trace/);
  }
});
