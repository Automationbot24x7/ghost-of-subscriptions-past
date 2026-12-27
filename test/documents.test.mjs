import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {reconcile,combine,inquiry,sources} from '../documents.mjs';
import {inspect} from '../ledger.mjs';
import {casebook,newFolder} from '../casebook.mjs';
import {checkFolder,watch,fromBox,fromFolder} from '../desk.mjs';

async function fresh(t){
  const dir=await mkdtemp(join(tmpdir(),'ghost-docs-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  return dir;
}
const expected=[
  [0,'withdrawn'],[1,'updated'],[0,'clear'],[3000,'held'],/Two charges cite one receipt/,
  [1805,'unchanged'],/Receipt does not match charge/,/Refund does not reconcile/,
  [1921,'ready'],[1150,'updated'],[0,'held'],[3807,'updated']
];
const sets=casebook();
for(const [i,expect] of expected.entries()){
  const {title,files}=sets[i];
  test('independent case '+(i+1)+' • '+title,async t=>{
    const dir=await fresh(t);
    const readPacket=()=>readFile(join(dir,'inquiry.txt'),'utf8');
    await checkFolder(dir,async()=>files[0]);
    if(expect instanceof RegExp){
      const old=await readFile(join(dir,'verified.json'));
      await assert.rejects(checkFolder(dir,async()=>files[1]),expect);
      assert.ok(old.equals(await readFile(join(dir,'verified.json'))));
      assert.doesNotMatch(await readPacket(),/Hello/);
      return;
    }
    const {report,state}=await checkFolder(dir,async()=>files[1]);
    const p=report.plans.find(x=>x.id===files[1].services.rows[0].id);
    assert.deepEqual([report.open,p.action],expect);
    const allowed=!!report.open&&!report.hold;
    assert.equal(!!p.draft,allowed);
    assert.equal(!!inquiry(state,p.id),allowed);
    assert.equal((await readPacket()).includes('Hello'),allowed);
    if(i===5)assert.equal(report.questions[0].plan,'press');
    if(i===9)assert.deepEqual(report.questions.map(q=>q.id),['T-11']);
    assert.equal((await checkFolder(dir,async()=>files[1])).changed,false);
  });
}
test('1,000 generated splits reconcile in either order and every original debit stays unchanged',()=>{
  for(let i=0;i<1000;i++){
    const cents=2001+(i*1789)%7860;
    const [,full]=newFolder(cents);
    const r=full.credits.rows[1],paid=1+((i*41)%(r.cents-1));
    r.cents-=paid;
    full.credits.rows.unshift({...r,id:'F-79',cents:paid});
    const v=reconcile(null,full);
    assert.equal(inspect(v.state).open,0);
    full.credits.rows.reverse();
    assert.deepEqual(reconcile(v,full),v);
  }
});
test('cross-file provenance, unsupported attributes and incomplete data fail closed',()=>{
  for(const edit of [f=>f.credits.bundle='B-87',f=>f.services.rows[0].email='bogus',f=>f.charges.rows[0].date='2026-02-30',
    f=>f.receipts.rows.pop(),f=>f.services.rows[0].id='NOT-A-SERVICE',f=>f.credits.rows[0].plan='atlas',
    f=>f.charges.rows[0].id='XSS><',f=>f.credits.rows[0].memo='bad']){
    const [data]=newFolder(5000);
    edit(data);
    assert.throws(()=>combine(data));
  }
  const [data]=newFolder(5000),prior=reconcile(null,data);
  data.receipts.rows[1].id=data.charges.rows[1].receipt='R-94';
  assert.ok(reconcile(prior,data).state.hold);
});
test('Box reads four distinct files, and failed acquisition retires a previously usable export',async t=>{
  const dir=await fresh(t),[a]=newFolder(3333);
  const ids={services:'11',charges:'12',receipts:'13',credits:'14'};
  const calls=[];
  const loader=()=>fromBox(ids,async id=>{calls.push(id);return a[sources[Number(id)-11]]});
  await checkFolder(dir,loader);
  assert.deepEqual(calls,['11','12','13','14']);
  const reportFile=join(dir,'inquiry.txt');
  assert.match(await readFile(reportFile,'utf8'),/LR-404[\s\S]*R-72[\s\S]*F-71[\s\S]*\$23\.32 to check/);
  const saved=await readFile(join(dir,'verified.json'));
  await assert.rejects(checkFolder(dir,()=>fromBox(ids,()=>{throw new Error('denied')})),/denied/);
  assert.ok(saved.equals(await readFile(join(dir,'verified.json'))));
  assert.doesNotMatch(await readFile(reportFile,'utf8'),/Hello|LR-404/);
  await assert.rejects(fromBox({...ids,credits:'11'}),/separate/);
});
test('watch sees new evidence without manual refresh, holds a reissue, and recovers after correction',async t=>{
  const dir=await fresh(t),inbox=join(dir,'folder'),versions=newFolder(6200);
  await mkdir(inbox);
  const change=async n=>{
    for(const key of sources)await writeFile(join(inbox,key+'.json'),JSON.stringify(versions[n][key]));
  };
  await change(0);
  const trace=[];
  await watch(dir,()=>fromFolder(inbox),4,1,async({report},i)=>{
    trace.push([report.open,!!report.hold,!!report.plans[0].draft]);
    if(i<3)await change(i+1);
  });
  assert.deepEqual(trace,[[5199,false,true],[0,false,false],[0,true,false],[0,false,false]]);
  assert.ok(JSON.parse(await readFile(join(dir,'verified.json'))).state.history.at(-1).resumed);
});

test('exported connector run is recomputable and fails closed on changed decisions, IDs or missing suspension',async()=>{
  const {readFolderRun,verifyFolder}=await import('../archive.mjs');
  const archive=await readFolderRun();
  const trace=await readFile(new URL('../evidence/folder.txt',import.meta.url),'utf8');
  assert.deepEqual(archive.runs.map(run=>inspect(run.state).open),[4462,0,0,0]);
  for(const mutate of [d=>d.extra=true,d=>d.runs[0].state.history[0].open++,d=>d.runs[2].files.credits.rows[1].refundOf='T-72']){
    const clone=structuredClone(archive);
    mutate(clone);
    assert.throws(()=>verifyFolder(clone,trace));
  }
  for(const s of ['discovery denied','Fly status suspended','withdrawn','POST 201']){
    assert.throws(()=>verifyFolder(archive,trace.replace(s,'missing')));
  }
});
