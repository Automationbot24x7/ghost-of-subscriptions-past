// Each file is checked by a fresh process. This proof uses no connector.
import {mkdir, mkdtemp, readFile, writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fixtures} from './fixtures.mjs';
import {audit, comparisonFiles, inspect, usd} from './ledger.mjs';

const cents = Number(process.argv[2] ?? '743');
const allowed = await fixtures();
const {revised,base,shuffled,fresh,changed}=comparisonFiles(allowed,cents);
const root=fileURLToPath(new URL('.runs/',import.meta.url));
await mkdir(root,{recursive:true});
const trial=await mkdtemp(join(root,'proof-'));
const build=fileURLToPath(new URL('build.mjs',import.meta.url));
const trace=['Synthetic files on disk • no connector request • '+usd(cents)+' comparison'];
for (const [outcome,incoming] of [['reopened',fresh],['held',changed]]) {
  const cwd=join(trial,outcome);
  await mkdir(cwd);
  trace.push('','Branch '+outcome);
  let i = 0;
  for (const s of [allowed[0],revised,base,shuffled,incoming]) {
    const bytes=JSON.stringify(s,null,2);
    await writeFile(join(cwd,'inbox.json'),bytes);
    await writeFile(join(cwd,++i+'.json'),bytes);
    const log=execFileSync(process.execPath,[build,'--inbox'],{cwd,encoding:'utf8',windowsHide:true});
    trace.push(log.trim());
    if (s === shuffled) assert.match(log,/unchanged/);
  }
  const result=inspect(JSON.parse(await readFile(join(cwd,'.runs/inbox/state.json'),'utf8')));
  assert.equal(audit(incoming).open,cents);
  assert.equal(result.plans[0].action,outcome);
  assert.equal(result.plans[0].draft!==null,outcome==='reopened');
  assert.equal(result.history.length,outcome==='held'?3:4);
  trace.push('Latest statement alone '+usd(audit(incoming).open)+' | draft '+(result.plans[0].draft?'reopened':'suppressed'));
}
trace.push('','PASS • 10 separate agent processes');
console.log(trace.join('\n'));
await writeFile(join(trial,'trace.txt'),trace.join('\n')+'\n');
