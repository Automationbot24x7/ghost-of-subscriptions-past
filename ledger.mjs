// USD only. The confirmed end is the last covered day, inclusive.
export function usd(cents) {
  const n = Math.abs(cents);
  return (cents < 0 ? '−' : '') + '$' + Math.trunc(n / 100) + '.' + String(n % 100).padStart(2, '0');
}

function check(ok, message) {
  if (!ok) throw new Error(message);
}
function day(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
}
const validId = id => typeof id === 'string' && /^[a-zA-Z0-9-]{1,32}$/.test(id);
const chronological = (a,b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id);

export function audit(data, asOf = data?.asOf) {
  check(day(asOf), 'Invalid cutoff');
  check(data?.currency === 'USD', 'Only USD statements are supported');
  check(Array.isArray(data.plans) && Array.isArray(data.entries), 'Invalid statement');
  const plans = new Map(), entries = new Map();
  for (const p of data.plans) {
    check(validId(p?.id) && !plans.has(p.id) && typeof p.name === 'string' &&
      p.name.trim() && p.name.length <= 80 && !/[\r\n]/.test(p.name), 'Missing or duplicate plan');
    check((p.end == null && p.confirmation == null) ||
      (day(p.end) && validId(p.confirmation)), 'Incomplete cancellation evidence');
    const ended = p.end && p.end <= asOf;
    plans.set(p.id, {id:p.id, name:p.name, end:ended ? p.end : null,
      confirmation:ended ? p.confirmation : null, charges:[], gross:0, returned:0, open:0});
  }
  for (const e of data.entries) {
    check(validId(e?.id) && !entries.has(e.id), 'Missing or duplicate transaction ID');
    check(day(e.date) && plans.has(e.plan) && Number.isSafeInteger(e.cents)
      && e.cents !== 0 && (e.cents < 0 ? validId(e.refundOf) : e.refundOf == null),
      'Invalid statement entry');
    entries.set(e.id, e);
  }
  const visible = [...entries.values()].filter(e => e.date <= asOf).sort(chronological);
  const charges = new Map();
  // A refund can precede the original row in a same-day export.
  for (const e of visible) {
    if (e.cents < 0) continue;
    const plan = plans.get(e.plan);
    const row = {...e, refunds:[], left:e.cents, flagged:!!plan.end && e.date > plan.end};
    plan.charges.push(row);
    charges.set(e.id, row);
  }
  for (const e of visible) {
    if (e.cents > 0) continue;
    const charge = charges.get(e.refundOf);
    check(charge && e.plan === charge.plan && e.date >= charge.date &&
      charge.left + e.cents >= 0, 'Refund does not reconcile');
    charge.left += e.cents;
    charge.refunds.push(e);
  }
  const report = {asOf, plans:[...plans.values()], count:visible.length,
    gross:0, returned:0, open:0, questions:[]};
  for (const plan of report.plans) {
    for (const c of plan.charges) {
      if (!c.flagged) continue;
      for (const total of [plan,report]) {
        total.gross += c.cents;
        total.returned += c.cents - c.left;
        total.open += c.left;
        check(Number.isSafeInteger(total.gross), 'Total too large');
      }
      if (c.left) report.questions.push({id:c.id, plan:plan.id, cents:c.left});
    }
  }
  report.plans.sort((a,b) => b.open - a.open || b.gross - a.gross || a.id.localeCompare(b.id));
  return report;
}

export function draft(report, planId) {
  const plan = report.plans.find(p=>p.id === planId);
  if (report.hold || !plan?.open) return null;
  const lines = plan.charges.filter(c=>c.flagged && c.left).map(c=>
    c.date + ' · ' + c.id + ' · ' + usd(c.cents) + ' charged' +
    (c.refunds.length ? ', ' + usd(c.cents - c.left) + ' refunded (' +
      c.refunds.map(r=>r.id).join(', ') + '), ' + usd(c.left) + ' still open' : ''));
  return [
    'Hello ' + plan.name + ' team,',
    'My cancellation confirmation ' + plan.confirmation + ' lists ' + plan.end +
      ' as my last day of service. Could you check the service period for this billing?',
    lines.join('\n'),
    'As of ' + report.asOf + ', I see ' + usd(plan.open) + ' outstanding. ' +
      'Would you please refund any amount charged in error?',
    'Thank you.'
  ].join('\n\n');
}

// Compare the actual evidence, including covered charges. Net amounts alone
// cannot distinguish a new refund from a silently rewritten or missing row.
function evidence(report) {
  const rows = new Map();
  for (const p of report.plans) {
    rows.set('plan/' + p.id, {id:p.id, plan:p.id, name:p.name, end:p.end, confirmation:p.confirmation});
    for (const c of p.charges) {
      for (const e of [c, ...c.refunds]) {
        const {id, plan, date, cents, refundOf = null} = e;
        rows.set('txn/' + id, {id, plan, date, cents, refundOf,...(e.receipt ? {receipt:e.receipt}:{})});
      }
    }
  }
  return rows;
}

export function followUp(previous, current) {
  check(current.asOf >= previous.asOf, 'Statement runs backwards');
  const before = evidence(previous), after = evidence(current);
  const issues = [];
  for (const [key, row] of before) {
    const next = after.get(key);
    // A previously active plan is allowed to acquire its first confirmation.
    const fields = Object.keys(row).filter(k => !(row.name && !row.end && ['end','confirmation'].includes(k)));
    if (!next || fields.some(k => row[k] !== next[k])) {
      issues.push({id:row.id, before:row, after:next || null});
    }
  }
  const cleared = [], revised = [];
  if (!issues.length) {
    const charges = new Map(current.plans.flatMap(p=>p.charges.map(c=>[c.id, c])));
    for (const q of previous.questions) {
      const c = charges.get(q.id);
      if (c.left === 0) cleared.push(c.id);
      else if (c.left !== q.cents) revised.push(c.id);
    }
  }
  return {cleared, revised, issues, missing:issues.filter(i=>!i.after).map(i=>i.id)};
}

// Persist only verified evidence, review holds and decisions. A draft is a
// projection of the latest state, never a separate queued or sendable object.
export function advance(state, snapshot) {
  const next = audit(snapshot);
  check(next.count === snapshot.entries.length, 'Future rows in snapshot');
  const previous = state && audit(state.last);
  const changes = previous ? followUp(previous, next) : {issues:[], cleared:[], revised:[]};
  if (state?.hold) {
    check(next.asOf >= state.hold.asOf, 'Older evidence cannot resolve a hold');
    if (!changes.issues.length) check(next.asOf > state.hold.asOf, 'A newer correction is required');
  }
  if (changes.issues.length) {
    return {...state, hold:{asOf:next.asOf, issues:structuredClone(changes.issues)}};
  }
  if (previous && !state.hold && previous.asOf === next.asOf &&
      JSON.stringify(previous) === JSON.stringify(next)) return state;
  const decisions = [];
  for (const p of next.plans) {
    const old = previous?.plans.find(o=>o.id === p.id);
    const prior = old?.open || 0;
    const reopened = state?.history.some(run=>run.decisions.some(d=>d.plan === p.id && d.action === 'withdrawn'));
    const basis=plan=>JSON.stringify(plan.charges.filter(c=>c.flagged&&c.left).map(c=>[c.id,c.left,c.refunds.map(r=>r.id)]));
    const revised=prior && p.open && basis(old)!==basis(p);
    const action = p.open ? !prior ? (reopened ? 'reopened' : 'ready') : p.open !== prior || revised ? 'updated' : 'unchanged'
      : prior ? 'withdrawn' : p.gross ? 'refunded' : p.end ? 'clear' : 'active';
    decisions.push({plan:p.id, action, open:p.open, prior});
  }
  const run = {asOf:next.asOf, count:next.count, gross:next.gross, returned:next.returned,
    open:next.open, cleared:changes.cleared, revised:changes.revised, decisions,
    resumed:!!state?.hold};
  return {last:structuredClone(snapshot), hold:null, history:[...(state?.history || []), run]};
}

export function inspect(state) {
  const report = audit(state.last);
  report.hold = state.hold;
  report.history = state.history;
  for (const plan of report.plans) {
    plan.action = state.hold ? 'held' : state.history.at(-1).decisions.find(d=>d.plan === plan.id).action;
    plan.draft = draft(report, plan.id);
  }
  return report;
}

// The sandbox uses the same policy as the persisted agent. Start from a
// settled charge, then prepare separate reissues with identical raw shortfalls.
export function comparisonFiles(samples, cents) {
  const base = structuredClone(samples[2]);
  const final = base.entries.find(e=>e.id === 'AR-01');
  const partial = base.entries.find(e=>e.id === 'AR-12');
  const original = base.entries.find(e=>e.id === final.refundOf);
  check(Number.isInteger(cents) && cents >= 1 && cents <= original.cents, 'Amount out of range');
  final.cents = -cents;
  partial.cents = cents - original.cents;
  if (partial.cents === 0) base.entries = base.entries.filter(e=>e !== partial);
  const revised = {...base,asOf:samples[1].asOf,entries:base.entries.filter(e=>e.id!==final.id)};
  const incoming = {...base,asOf:samples[3].asOf};
  const changed = structuredClone(incoming);
  const charge = {id:'A-01',date:incoming.asOf,plan:original.plan,cents};
  const fresh = {...incoming, entries:[...incoming.entries,charge]};
  changed.entries.find(e=>e.id === final.id).refundOf = 'A-10';
  const shuffled = {...base,entries:[...base.entries].reverse()};
  return {base, revised, fresh, changed, shuffled, charge, original, final};
}

export function compareStatements(samples, cents) {
  const {base, revised, fresh, changed, shuffled, charge, original, final} = comparisonFiles(samples,cents);
  const settled = [samples[0],revised,base].reduce(advance,null);
  return {
    fresh:inspect(advance(settled,fresh)),
    freshRaw:audit(fresh).open,
    changed:inspect(advance(settled,changed)),
    changedRaw:audit(changed).open,
    silent:advance(settled,shuffled) === settled,
    charge, original, final
  };
}

// Freeze the incoming document before selecting either history. The browser
// and the multi-process proof can reproduce the experiment from the same JSON.
export function memoryTrial(samples, cents, kind = 'changed') {
  check(kind === 'changed' || kind === 'fresh', 'Unknown test case');
  const files = comparisonFiles(samples, cents);
  const document = JSON.stringify(files[kind], null, 2) + '\n';
  const history = [samples[0],files.revised,files.base];
  const saved = history.reduce(advance,null);
  const read = prior => inspect(advance(prior, JSON.parse(document)));
  const before = read(null);
  const after = read(JSON.parse(JSON.stringify(saved)));
  return {document, history, before, after, latest:JSON.parse(document)};
}
