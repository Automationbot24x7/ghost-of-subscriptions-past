// Run the same statement through isolated agent processes, with and without
// previous evidence. Only an exact synthetic download can be used as a file.
import {mkdir,mkdtemp,readFile,stat,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fixtures} from './fixtures.mjs';
import {inspect,memoryTrial,usd} from './ledger.mjs';

const samples=await fixtures();
const build=fileURLToPath(new URL('build.mjs',import.meta.url));
const root=fileURLToPath(new URL('.runs/',import.meta.url));
const args=process.argv.slice(2);
const usage='Use node memory.mjs [1..1800] or node memory.mjs --file DOWNLOADED_STATEMENT.json';

async function trials() {
  if(args.length===2 && args[0]==='--file'){
    try {
      const info=await stat(args[1]);
      if(info.isFile() && info.size<=65536) {
        const bytes=await readFile(args[1]);
        const raw=JSON.parse(bytes);
        const last=raw.entries.at(-1);
        const kind=last.id==='AR-01'?'changed':'fresh';
        const cents=Math.abs(last.cents);
        const trial=memoryTrial(samples,cents,kind);
        if(Buffer.from(trial.document).equals(bytes)) return [{kind,cents,trial,bytes}];
      }
    } catch { /* no file names, contents or provider data in diagnostics */ }
    throw new Error('Use an unmodified synthetic statement from the memory test.');
  }
  if(args.length>1 || (args.length && !/^[1-9]\d{0,3}$/.test(args[0]))) throw new Error(usage);
  const cents=Number(args[0]??743);
  if(cents>1800)throw new Error(usage);
  return ['changed','fresh'].map(kind=>{
    const trial=memoryTrial(samples,cents,kind);
    return {kind,cents,trial,bytes:Buffer.from(trial.document)};
  });
}

async function run() {
  const cases=await trials();
  await mkdir(root,{recursive:true});
  const base=await mkdtemp(join(root,'memory-'));
  const trace=['Local disk proof with synthetic inputs. No Box calls.'];
  let processes=0;
  for(const {kind,cents,trial,bytes} of cases) {
    const cold=join(base,kind,'without'), warm=join(base,kind,'with');
    for(const dir of [cold,warm])await mkdir(dir,{recursive:true});
    async function step(cwd,contents) {
      await writeFile(join(cwd,'inbox.json'),contents);
      execFileSync(process.execPath,[build,'--inbox'],{cwd,windowsHide:true,stdio:'pipe'});
      processes++;
      return JSON.parse(await readFile(join(cwd,'.runs/inbox/state.json'),'utf8'));
    }
    for (const s of trial.history) await step(warm,JSON.stringify(s));
    const a=await step(cold,bytes), b=await step(warm,bytes);
    for(const dir of [cold,warm])assert.ok(bytes.equals(await readFile(join(dir,'inbox.json'))));
    assert.deepEqual(inspect(a),trial.before);
    assert.deepEqual(inspect(b),trial.after);
    assert.deepEqual(await step(warm,bytes),b);
    const plan=state=>inspect(state).plans.find(p=>p.id==='aurora');
    const unprimed=plan(a), saved=plan(b);
    const ref=kind==='changed'?'A-12':'A-01';
    assert.ok(unprimed.draft.includes(ref));
    assert.equal(unprimed.open,cents);
    assert.equal(unprimed.action,'ready');
    assert.equal(saved.action,kind==='changed'?'held':'reopened');
    if(kind==='changed') {
      assert.equal(saved.draft,null);
      assert.equal(saved.open,0);
      const issue=b.hold.issues[0];
      assert.deepEqual([issue.id,issue.before.refundOf,issue.after.refundOf],['AR-01','A-12','A-10']);
    } else {
      assert.equal(saved.draft,unprimed.draft);
      assert.ok(saved.draft.includes('A-01') && !saved.draft.includes('A-12'));
    }
    trace.push('',(kind==='changed'?'Moved refund':'New charge')+' | '+usd(cents),
      'Identical final input in both directories | '+bytes.length+' bytes',
      'No history | draft ready for '+ref+' | '+usd(unprimed.open),
      kind==='changed'?'Three earlier statements | AR-01 moved from A-12 to A-10 | hold, no draft | verified $0.00':
        'Three earlier statements | draft reopened for A-01 alone | '+usd(saved.open),
      'Repeat after restart | saved decision unchanged');
  }
  trace.push('','PASS | '+processes+' independent agent processes');
  await writeFile(join(base,'trace.txt'),trace.join('\n')+'\n');
  console.log(trace.join('\n'));
}
run().catch(error=>{
  console.error([usage,'Use an unmodified synthetic statement from the memory test.'].includes(error.message)
    ?error.message:'Memory proof failed. Check the synthetic inputs and local build.');
  process.exitCode=1;
});
