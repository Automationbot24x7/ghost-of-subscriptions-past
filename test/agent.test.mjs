import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fixtures} from '../fixtures.mjs';
import {readSample} from '../box.mjs';
import {tick} from '../agent.mjs';

const allowed = await fixtures();
const gateway = 'http://sprite.internal/v1/gateway/box/conn_test';
const find = (base=gateway)=>()=>({match:'connected',connector:{gateway_base_url:base}});
const body = JSON.stringify(allowed[1]);

test('mock gateway issues one scoped GET with no credentials and no redirect following',async()=>{
  for(const prefix of [gateway,gateway+'/',gateway+'/2.0/']) {
    let calls=0, used;
    const result=await readSample('77',allowed,find(prefix),async(url,opts)=>{
      calls++;used={url,opts};
      return new Response(body);
    });
    assert.deepEqual(result,allowed[1]);
    assert.equal(calls,1);
    assert.equal(used.url,gateway+'/2.0/files/77/content');
    assert.deepEqual(Object.keys(used.opts).sort(),['method','redirect','signal']);
    assert.equal(used.opts.method,'GET');
    assert.equal(used.opts.redirect,'manual');
    assert.ok(used.opts.signal instanceof AbortSignal);
  }
});

test('wrong host, provider, account ambiguity, restriction or malformed ID prevent any request',async()=>{
  let calls=0;
  const request=()=>{calls++;throw new Error()};
  for (const source of [find('https://api.box.com/2.0'),find(gateway+'?url=new'),find(gateway+'/../other'),
     find(gateway.replace('box','other')),()=>({match:'restricted'}),()=>({match:'none'}),
     ()=>({...find()(),candidates:[{},{}]})]) {
    await assert.rejects(readSample('77',allowed,source,request));
  }
  for (const id of [null,'2/3','0?','abc',88,'-1']) await assert.rejects(readSample(id,allowed,find(),request));
  assert.equal(calls,0);
});

test('redirect, denial, invalid file, timeout and oversized data stop without fallback',async()=>{
  for(const request of [
    async()=>new Response(null,{status:302,headers:{Location:'https://example.invalid/private'}}),
    async()=>new Response('denied',{status:403}),
    async()=>new Response('not JSON'),async()=>new Response('{}'),
    async()=>new Response(' '.repeat(65537)),async()=>{throw new Error('private')}
  ]) await assert.rejects(readSample('77',allowed,find(),request),e=>!e.message.includes('private'));
});

async function setup(t) {
  const directory=await mkdtemp(join(tmpdir(),'ghost-synthetic-'));
  t.after(()=>rm(directory,{recursive:true,force:true}));
  const file=join(directory,'input.json');
  const render=({state})=>JSON.stringify(state.history.at(-1));
  return {directory,file,allowed,render};
}

test('fresh reads recover disk state, withdraw once, hold, then block rollback',async t=>{
  const opts=await setup(t);
  for (const [index,s] of allowed.entries()) {
    await writeFile(opts.file,JSON.stringify(s));
    const out=await tick(opts);
    assert.equal(out.report.plans[0].action,['ready','updated','withdrawn','held'][index]);
    assert.ok(out.changed);
    assert.equal((await tick(opts)).changed,false);
  }
  const stateFile=join(opts.directory,'state.json');
  const disk=await readFile(stateFile,'utf8');
  assert.equal(JSON.parse(disk).history.length,3);
  await writeFile(opts.file,JSON.stringify(allowed[0]));
  await assert.rejects(tick(opts),/backwards/);
  assert.equal(await readFile(stateFile,'utf8'),disk);
  assert.match(await readFile(join(opts.directory,'current.html'),'utf8'),/Check paused/);
});

test('a simulated gateway failure cannot use a local sample or expose a saved draft',async t=>{
  const opts=await setup(t);
  await writeFile(opts.file,JSON.stringify(allowed[0]));
  await tick(opts);
  await assert.rejects(tick({...opts,boxId:'99',boxReader:async()=>{throw new Error('denied')}}),/denied/);
  assert.match(await readFile(join(opts.directory,'current.html'),'utf8'),/No draft/);
  assert.equal((await tick(opts)).changed,false);
  await writeFile(opts.file,'{}');
  await assert.rejects(tick(opts),/Unknown synthetic/);
});

import {comparisonFiles} from '../ledger.mjs';
import {accepts} from '../fixtures.mjs';

test('variable synthetic file family passes through the mock gateway and rejects added data',async()=>{
  for(const cents of [1,743,1800]) {
    const {revised,base,changed,fresh,shuffled}=comparisonFiles(allowed,cents);
    for(const sample of [revised,base,changed,fresh,shuffled]) {
      const data=await readSample('77',allowed,find(),async()=>new Response(JSON.stringify(sample)));
      assert.deepEqual(data,sample);
      assert.equal(accepts({...sample,note:'arbitrary text'},allowed),false);
      const edited=structuredClone(sample);
      edited.plans[0].name='Another plan';
      assert.equal(accepts(edited,allowed),false);
    }
  }
});
