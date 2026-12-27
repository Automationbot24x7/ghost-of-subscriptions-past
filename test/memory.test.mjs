import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {fixtures,accepts} from '../fixtures.mjs';
import {memoryTrial,inspect,advance,usd} from '../ledger.mjs';

const samples=await fixtures();
const plan=report=>report.plans.find(p=>p.id==='aurora');

test('all 1,800 amounts change the verdict only on the rewritten refund, using identical incoming data',()=>{
  for (let cents=1;cents<=1800;cents++) {
    for(const kind of ['fresh','changed']) {
      const {before,after,document,latest}=memoryTrial(samples,cents,kind);
      assert.deepEqual(JSON.parse(document),latest);
      assert.equal(accepts(latest,samples),true);
      assert.equal(plan(before).action,'ready');
      assert.equal(plan(before).open,cents);
      assert.ok(plan(before).draft.includes(usd(cents)+' outstanding'));
      if(kind==='changed'){
        assert.equal(plan(after).action,'held');
        assert.equal(plan(after).draft,null);
        assert.equal(plan(after).open,0);
        assert.equal(after.hold.issues[0].id,'AR-01');
        assert.equal(after.history.length,3);
      }else{
        assert.equal(plan(after).action,'reopened');
        assert.equal(plan(after).draft,plan(before).draft);
        assert.equal(plan(after).open,cents);
        assert.ok(plan(after).draft.includes('A-01')&&!plan(after).draft.includes('A-12'));
        assert.equal(after.history.length,4);
      }
    }
  }
});

test('at $12 the local memory experiment reproduces the actual four synthetic Box states',async()=>{
  const {readRecording}=await import('../recording.mjs');
  const {timeline}=await readRecording(samples);
  const {history,latest,after}=memoryTrial(samples,1200);
  assert.deepEqual([...history,latest],samples);
  let saved;
  for (const [i,input] of samples.entries()){
    saved=advance(saved,input);
    assert.deepEqual(saved,timeline[i].state);
  }
  assert.deepEqual(after,inspect(timeline[3].state));
});

test('a later consistent correction removes the hold and keeps the obsolete draft withdrawn',()=>{
  const {history,document}=memoryTrial(samples,743);
  const hold=advance(history.reduce(advance,null),JSON.parse(document));
  const corrected={...history.at(-1),asOf:'2027-01-07'};
  const resumed=advance(hold,corrected);
  assert.equal(resumed.hold,null);
  assert.equal(resumed.history.at(-1).resumed,true);
  assert.equal(plan(inspect(resumed)).draft,null);
  assert.equal(advance(resumed,corrected),resumed);
});

test('unknown scenarios, out of range amounts and edits to a downloaded statement are rejected',async t=>{
  assert.throws(()=>memoryTrial(samples,123,'other'),/Unknown test/);
  for(const n of [0,1801,0.5,-1])assert.throws(()=>memoryTrial(samples,n),/range/);
  const dir=await mkdtemp(join(tmpdir(),'ghost-check-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const input=join(dir,'copy.json');
  const {document}=memoryTrial(samples,743);
  const cli=fileURLToPath(new URL('../memory.mjs',import.meta.url));
  for(const raw of [document.replace('AR-01','bogus'),document+' ', '{', 'x'.repeat(65537)]){
    await writeFile(input,raw);
    const result=spawnSync(process.execPath,[cli,'--file',input],{windowsHide:true,encoding:'utf8'});
    assert.equal(result.status,1);
    assert.equal(result.stdout,'');
    assert.equal(result.stderr.trim(),'Use an unmodified synthetic statement from the memory test.');
  }
});
