import {test} from 'node:test';
import assert from 'node:assert/strict';
import {audit, advance, inspect, draft, followUp, usd, compareStatements} from '../ledger.mjs';
import {fixtures} from '../fixtures.mjs';

const samples = await fixtures();
const [first, partial, settled, changed] = samples;
const plan = r => r.plans.find(p=>p.id === 'aurora');
const states = samples.reduce((list,s)=>[...list,advance(list.at(-1),s)],[]);

test('only charges strictly after a confirmed inclusive end count',()=>{
  const a = audit(first);
  assert.deepEqual([a.count, a.gross, a.returned, a.open], [14,6000,4200,1800]);
  assert.deepEqual(a.questions,[{id:'A-12',plan:'aurora',cents:1800}]);
  assert.equal(a.plans.find(p=>p.id==='pine').gross,0);
  assert.equal(a.plans.find(p=>p.id==='globe').open,0);
  assert.equal(draft(a,'pine'),null);
  assert.equal(draft(a,'globe'),null);
  const data = structuredClone(first);
  data.plans[0].end = '2026-12-03';
  assert.equal(audit(data).open,0);
  assert.equal(audit(first,'2026-10-30').gross,0);
  assert.equal(plan(audit(first,'2026-10-30')).confirmation,null);
  assert.equal(audit(settled,first.asOf).open,1800);
});

test('draft cites the actual balance and only the unresolved charge',()=>{
  const reports = states.map(inspect);
  assert.deepEqual(reports.map(r=>[r.count,r.returned,r.open,plan(r).action]),[
    [14,4200,1800,'ready'],[15,4800,1200,'updated'],[16,6000,0,'withdrawn'],[16,6000,0,'held']]);
  assert.match(plan(reports[0]).draft,/AT-731[\s\S]+A-12[\s\S]+18\.00 outstanding/);
  assert.doesNotMatch(plan(reports[0]).draft,/A-11|AR-12|AR-01/);
  assert.match(plan(reports[1]).draft,/6\.00 refunded \(AR-12\)[\s\S]+12\.00 outstanding/);
  assert.equal(plan(reports[2]).draft,null);
  assert.deepEqual(reports[2].history.at(-1).cleared,['A-12']);
  assert.equal(JSON.stringify(states).includes('Hello'),false);
});

test('same-day refunds and multiple cents reconcile in any row order',()=>{
  const data = structuredClone(first);
  for(let i=0;i<3;i++) data.entries.unshift({id:'0'+i,plan:'aurora',cents:-599,date:'2026-12-03',refundOf:'A-12'});
  assert.equal(audit(data).open,3);
  assert.equal(usd(3),'$0.03');
  assert.equal(usd(-599),'−$5.99');
  assert.equal(usd(Number.MAX_SAFE_INTEGER),'$90071992547409.91');
  assert.deepEqual(audit(data),audit({...data,entries:[...data.entries].reverse()}));
});

test('reissue changing a link survives a stateless audit but pauses the agent',()=>{
  assert.equal(audit(changed).open,1200);
  const report = inspect(states[3]);
  assert.equal(report.asOf,settled.asOf);
  assert.equal(report.hold.asOf,changed.asOf);
  assert.equal(report.hold.issues[0].before.refundOf,'A-12');
  assert.equal(report.hold.issues[0].after.refundOf,'A-10');
  assert.ok(report.plans.every(p=>p.draft===null));
  assert.deepEqual(advance(states[3],changed),states[3]);
  assert.throws(()=>advance(states[3],settled),/Older evidence/);
  assert.throws(()=>advance(states[3],{...settled,asOf:changed.asOf}),/newer correction/);
  const resolved = advance(states[3],{...settled,asOf:'2027-01-07'});
  assert.equal(resolved.hold,null);
  assert.ok(resolved.history.at(-1).resumed);
});

test('missing or rewritten evidence cannot clear a draft',()=>{
  for (const mutate of [
    s=>s.entries=s.entries.filter(e=>e.id!=='A-12'),
    s=>s.entries.find(e=>e.id==='A-12').cents++,
    s=>s.entries.find(e=>e.id==='A-12').date='2026-12-01',
    s=>s.plans[0].end='2026-12-04',
    s=>s.plans[0].confirmation='AT-000',
    s=>s.entries=s.entries.filter(e=>e.id!=='AR-11')
  ]) {
    const data = structuredClone(first);
    mutate(data);
    const r = inspect(advance(states[0],data));
    assert.ok(r.hold);
    assert.equal(plan(r).draft,null);
    assert.deepEqual(followUp(audit(first),audit(data)).cleared,[]);
    assert.equal(r.open,1800);
  }
});

test('identical and reordered reads are idempotent and older reports are refused',()=>{
  assert.equal(advance(states[0],first),states[0]);
  assert.equal(advance(states[0],{...first,entries:[...first.entries].reverse()}),states[0]);
  assert.throws(()=>advance(states[1],first),/backwards/);
  assert.throws(()=>advance(states[0],{...partial,asOf:first.asOf}),/Future rows/);
});

const invalid = [
  ['non-USD',d=>d.currency='EUR'],
  ['impossible day',d=>d.entries[0].date='2026-02-29'],
  ['fraction of a cent',d=>d.entries[0].cents=2.1],
  ['zero cents',d=>d.entries[0].cents=0],
  ['unknown plan',d=>d.entries[0].plan='void'],
  ['missing confirmation',d=>delete d.plans[0].confirmation],
  ['duplicate charge',d=>d.entries.push({...d.entries[0]})],
  ['duplicate refund',d=>d.entries.push({...d.entries.find(e=>e.refundOf)})],
  ['overpayment',d=>d.entries.find(e=>e.refundOf).cents--],
  ['missing link',d=>delete d.entries.find(e=>e.refundOf).refundOf],
  ['cross-plan link',d=>d.entries.find(e=>e.refundOf).refundOf='G-11'],
  ['premature refund',d=>d.entries.find(e=>e.refundOf).date='2026-10-01'],
  ['orphan',d=>d.entries.find(e=>e.refundOf).refundOf='XXX'],
  ['charge pretending to be a refund',d=>d.entries[0].refundOf='A-12'],
  ['overflow',d=>d.entries.find(e=>e.id==='A-12').cents=Number.MAX_SAFE_INTEGER],
  ['duplicate plan',d=>d.plans.push({...d.plans[0]})]
];
for(const [name,mutate] of invalid) test('rejects '+name,()=>{
  const data=structuredClone(first);
  mutate(data);
  assert.throws(()=>audit(data));
});

test('all 1,800 cent values produce equal raw balances, one draft and one hold',()=>{
  for(let n=1;n<=1800;n++){
    const result=compareStatements(samples,n);
    assert.equal(result.freshRaw,n);
    assert.equal(result.changedRaw,n);
    assert.equal(result.fresh.open,n);
    assert.equal(result.changed.open,0);
    assert.equal(result.changed.hold.issues[0].id,'AR-01');
    assert.equal(plan(result.changed).draft,null);
    assert.ok(plan(result.fresh).draft.includes(usd(n)+' outstanding'));
    assert.ok(plan(result.fresh).draft.includes('A-01'));
    assert.ok(result.silent);
  }
  for (const n of [0,-1,1801,1.5]) assert.throws(()=>compareStatements(samples,n));
});

test('500 reproducible one-field edits are rejected or held, never silently accepted',()=>{
  let seed=91827;
  const random=limit=>(seed=seed*16807%2147483647)%limit;
  for(let i=0;i<500;i++) {
    const data=structuredClone(settled);
    const row=data.entries[random(data.entries.length)];
    switch(random(4)) {
      case 0: row.cents += 1+random(99);break;
      case 1: row.id='REPLACED';break;
      case 2: row.date='2026-12-25';break;
      case 3: row.plan=row.plan==='aurora'?'globe':'aurora';break;
    }
    let result;
    try { result=advance(states[2],data); }
    catch(e) { assert.match(e.message,/Refund does not reconcile/);continue; }
    assert.ok(result.hold);
    assert.ok(inspect(result).plans.every(p=>!p.draft));
  }
});
