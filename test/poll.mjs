import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,writeFile,readFile,rename} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fixtures} from '../fixtures.mjs';
import {inspect} from '../ledger.mjs';

const sources = await fixtures();
const root = new URL('../.runs/', import.meta.url);
const {mkdir} = await import('node:fs/promises');
await mkdir(root,{recursive:true});
const cwd = await mkdtemp(fileURLToPath(new URL('poll-',root)));
const push = async index=>{
  const input = join(cwd,'inbox.json');
  await writeFile(input+'.next',JSON.stringify(sources[index]));
  await rename(input+'.next',input);
};
await push(0);
const cli=fileURLToPath(new URL('../build.mjs',import.meta.url));
const child=spawn(process.execPath,[cli,'--inbox','--poll','4'],{cwd,windowsHide:true,stdio:['ignore','pipe','inherit']});
const done=once(child,'close');
const trace=[];
for await (const chunk of child.stdout) {
  const line=chunk.toString().trim();
  trace.push(line);
  console.log(line);
  if (trace.length<4) await push(trace.length);
}
assert.equal((await done)[0],0);
assert.equal(trace.length,4);
const final=inspect(JSON.parse(await readFile(join(cwd,'.runs/inbox/state.json'),'utf8')));
assert.deepEqual(final.history.map(r=>r.open),[1800,1200,0]);
assert.equal(final.hold.issues[0].id,'AR-01');
assert.ok(final.plans.every(p=>!p.draft));
trace.push('PASS • four local reads of a changing inbox at 10-second intervals');
await writeFile(new URL('../evidence/poll.txt',import.meta.url),trace.join('\n')+'\n');
