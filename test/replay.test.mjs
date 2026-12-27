import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {published,checkDownload} from '../verify.mjs';
import {recomputeRun,trialCopy,bytesFor} from '../replay.mjs';
import {pinnedDocuments} from '../box.mjs';
import {sources} from '../documents.mjs';
import {checkFolder} from '../desk.mjs';
const {folder,trace,manifest,engine}=await published();
const run=(x,log=trace,code=engine)=>recomputeRun(x,log,code,manifest);
const original=bytesFor({...folder,trace,manifest});
test('offline download matches the independent release manifest and every computed state',async()=>{
  const r=await checkDownload(original,manifest,engine);
  assert.ok(r.ok);
  assert.equal(r.results.length,4);
  assert.ok(r.results.every(x=>x.match&&x.record));
  assert.equal(new Set(manifest.checkpoints.flatMap(c=>Object.values(c.inputs))).size,7);
});
test('one byte of credits v3 changes two outcomes without touching recorded memory',async()=>{
  const copy=trialCopy(folder,'reference'),first=Buffer.from(bytesFor(folder)),second=Buffer.from(bytesFor(copy));
  assert.equal(first.length,second.length);
  assert.equal(first.reduce((n,b,i)=>n+(b!==second[i]),0),1);
  const r=await run(copy);
  assert.equal(r.ok,false);
  assert.deepEqual(r.results.map(x=>x.match),[true,true,false,false]);
  assert.deepEqual(r.results[2].changed,['credits']);
  assert.equal(r.results[2].computed.hold,null);
  assert.equal(r.results[3].computed.history.at(-1).resumed,false);
  assert.equal((await run(folder)).ok,true);
});
test('malformed receipt stops the local replay before check four',async()=>{
  const r=await run(trialCopy(folder,'receipt'));
  assert.ok(!r.ok && r.results.length===3 && r.results[2].invalid);
  assert.deepEqual(r.results[2].changed,['receipts']);
});
test('modified history, clock, code, export, trace and replacement manifests fail',async()=>{
  const forged=structuredClone(folder);
  forged.runs[3].state.history[0].open++;
  assert.equal((await run(forged)).ok,false);
  forged.runs[0].stamp='09:32';
  assert.equal((await run(forged)).results[0].match,false);
  assert.equal((await run(folder,trace+'x')).ok,false);
  assert.equal((await run(folder,trace,engine+'x')).ok,false);
  await assert.rejects(checkDownload(original+' ',manifest,engine));
  const packed=JSON.parse(original);
  packed.manifest.engine='0'.repeat(64);
  await assert.rejects(checkDownload(bytesFor(packed),manifest,engine));
});

// All responses in this suite are local. No network, credentials or Box access.
const ids={services:'11',charges:'12',receipts:'13',credits:'14'};
function server(fault='',step=0){
  const calls=[];
  let access=true,discoveries=0;
  const find=()=>{
    discoveries++;
    if(!access || (fault==='policy'&&discoveries>1))return {match:'restricted'};
    return {match:'connected',connector:{gateway_base_url:'http://sprite.internal/v1/gateway/box/trial'}};
  };
  const request=async (path,options)=>{
    const u=new URL(path);
    assert.equal(options.method,'GET');
    assert.equal(options.redirect,'manual');
    assert.equal(u.hostname,'sprite.internal');
    calls.push(u);
    const id=u.pathname.split('/')[7],key=sources[Number(id)-11];
    const data=structuredClone(folder.runs[step].files[key]);
    if(fault==='receipt'&&key==='receipts')data.rows[1].cents++;
    const text=bytesFor(data);
    const version=id+(key==='credits'?step:0);
    if(u.pathname.endsWith('/content')){
      assert.equal(u.searchParams.get('version'),version);
      return new Response(text+(fault==='corrupt'?' ':''));
    }
    const changed=fault==='concurrent'&&calls.length>8;
    return Response.json({id,file_version:{id:changed?'56789':version},
      sha1:fault==='missing'?null:createHash('sha1').update(text).digest('hex')});
  };
  return {load:()=>pinnedDocuments(ids,find,request),calls,deny:()=>{access=false}};
}
async function setup(t){
  const dir=await mkdtemp(join(tmpdir(),'ghost-checks-'));
  t.after(()=>rm(dir,{force:true,recursive:true}));
  return {dir,read:()=>readFile(join(dir,'verified.json'),'utf8'),draft:()=>readFile(join(dir,'inquiry.txt'),'utf8')};
}
test('simulated versioned Box reads pin four contents, recheck four versions and retain metadata privately',async t=>{
  const {dir,read}=await setup(t);
  for(const [n,v] of folder.runs.entries()){
    const api=server('',n);
    const check=await checkFolder(dir,api.load);
    assert.deepEqual(check.state,v.state);
    assert.equal(api.calls.length,12);
    assert.equal(api.calls.filter(u=>u.searchParams.has('version')).length,4);
    const saved=JSON.parse(await read());
    for(const k of sources)assert.equal(saved.provenance[k].sha256,manifest.checkpoints[n].inputs[k]);
  }
  await assert.rejects(checkFolder(dir,()=>folder.runs[3].files),/requires verified downloads/);
});
for(const [fault,error] of [['concurrent',/changed during/],['corrupt',/differs/],['missing',/metadata/],
    ['receipt',/Receipt does not match/],['policy',/authorized/]]){
  test('simulated gateway refuses '+fault+' and preserves the previous state without a usable inquiry',async t=>{
    const {dir,read,draft}=await setup(t);
    await checkFolder(dir,server().load);
    const last=await read();
    assert.match(await draft(),/Hello/);
    const api=server(fault);
    await assert.rejects(checkFolder(dir,api.load),error);
    assert.equal(await read(),last);
    assert.doesNotMatch(await draft(),/Hello/);
  });
}
test('denial before check four stops at discovery with zero further requests or state changes',async t=>{
  const {dir,read,draft}=await setup(t);
  for(let i=0;i<3;i++)await checkFolder(dir,server('',i).load);
  const before=await read(),api=server('',3);
  api.deny();
  await assert.rejects(checkFolder(dir,api.load),/No authorized/);
  assert.equal(api.calls.length,0);
  assert.equal(before,await read());
  assert.doesNotMatch(await draft(),/Hello/);
});

test('the scheduled run reproduces both state digests, the withdrawal, code hash and one-shot guard',async t=>{
  const {wake,codeHash,reconstruct}=await import('../wake.mjs');
  const {trial,automation,suspended}=JSON.parse(await readFile(new URL('../evidence/wake.json',import.meta.url),'utf8'));
  assert.equal(await codeHash(),manifest.engine);
  assert.equal(trial.engine,manifest.engine);
  assert.equal(trial.before,trial.recovered);
  assert.deepEqual(reconstruct(trial.cents),{before:trial.before,after:trial.after});
  assert.equal(trial.action,'withdrawn');
  assert.equal(trial.open,3099);
  assert.equal(trial.remaining,0);
  assert.equal(automation.exitCode,0);
  assert.equal(automation.scheduled,automation.triggered);
  assert.ok(trial.seeded<suspended && suspended<automation.triggered && automation.triggered<=trial.started);
  const {dir}=await setup(t);
  const seed=await wake(dir,'seed');
  const checked=await wake(dir,'check');
  assert.equal(checked.recovered,seed.before);
  assert.equal(checked.after,reconstruct(seed.cents).after);
  await assert.rejects(wake(dir,'check'));
  assert.deepEqual(await wake(dir,'show'),checked);
});