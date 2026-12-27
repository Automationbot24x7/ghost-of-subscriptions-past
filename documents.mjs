import {advance,inspect,usd,audit} from './ledger.mjs';

// The four documents have independent rows. Join only through explicit identifiers.
export const sources=['services','charges','receipts','credits'];
const providers={aurora:'Aurora TV',globe:'Snowglobe Studio',pine:'Evergreen Backup',
  radio:'Lantern Radio',loom:'Winterloom',atlas:'Atlas Maps',press:'North Press',
  press2:'North Press',sail:'Sail Audio',post:'Parcel Club',light:'Daylight Photo'};
function requireDoc(ok,message='Invalid synthetic document'){
  if(!ok)throw new Error(message);
}
function exactKeys(x,keys){
  requireDoc(x && typeof x==='object' && !Array.isArray(x) &&
    Object.keys(x).sort().join('|')===keys.split(' ').sort().join('|'));
}
const ref=id=>typeof id==='string'&&/^[A-Z]{1,3}-\d{1,4}$/.test(id);
const dollars=n=>Number.isSafeInteger(n)&&n>0&&n<=10000000;
function checkDate(s){
  requireDoc(typeof s==='string' && /^202[5-9]-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&
    new Date(s).toISOString().slice(0,10)===s,'Invalid document date');
}

export function combine(files){
  exactKeys(files,sources.join(' '));
  for(const key of sources){
    const d=files[key];
    exactKeys(d,key==='credits'?'type bundle rows asOf':'type bundle rows');
    requireDoc(d.type===key && ref(d.bundle) && d.bundle===files.services.bundle,'Different case or document type');
    requireDoc(Array.isArray(d.rows)&&d.rows.length<=100,'Too many rows');
  }
  const asOf=files.credits.asOf;
  checkDate(asOf);
  const plans=files.services.rows.map(p=>{
    exactKeys(p,'id end confirmation');
    requireDoc(Object.hasOwn(providers,p.id)&&typeof p.id==='string','Unrecognized synthetic service');
    if(p.end!==null){
      checkDate(p.end);requireDoc(ref(p.confirmation),'Incomplete cancellation');
    }else requireDoc(p.confirmation===null,'Incomplete cancellation');
    return {...p,name:providers[p.id]};
  });
  requireDoc(plans.length>0,'Missing services');
  const receipts=new Map(),used=new Set();
  for(const r of files.receipts.rows){
    exactKeys(r,'id plan cents date');
    checkDate(r.date);
    requireDoc(ref(r.id)&&dollars(r.cents)&&!receipts.has(r.id),'Repeated or invalid receipt');
    receipts.set(r.id,r);
  }
  const entries=files.charges.rows.map(c=>{
    exactKeys(c,'id plan cents date receipt');
    checkDate(c.date);
    requireDoc(ref(c.id)&&dollars(c.cents)&&ref(c.receipt));
    const r=receipts.get(c.receipt);
    requireDoc(r && r.cents===c.cents && r.plan===c.plan && r.date===c.date,'Receipt does not match charge');
    requireDoc(!used.has(r.id),'Two charges cite one receipt');
    used.add(r.id);
    return {...c};
  });
  requireDoc(receipts.size===used.size,'Unmatched receipt');
  for(const c of files.credits.rows){
    exactKeys(c,'id plan cents date refundOf');
    checkDate(c.date);
    requireDoc(ref(c.id)&&ref(c.refundOf)&&dollars(c.cents));
    entries.push({...c,cents:-c.cents});
  }
  const input={asOf,currency:'USD',plans,entries};
  const auditResult=audit(input);
  requireDoc(auditResult.count===entries.length,'Future entry in document');
  return input;
}
export function reconcile(prior,files){
  const input=combine(files);
  requireDoc(!prior||prior.bundle===files.services.bundle,'Unexpected case');
  const state=advance(prior?.state,input);
  return {bundle:files.services.bundle,state};
}
export function inquiry(state,planId){
  const report=inspect(state);
  const p=report.plans.find(item=>item.id===planId);
  if(!p?.draft || report.hold) return null;
  const lines=[
    'GHOST OF SUBSCRIPTIONS PAST',
    'Unsent billing inquiry · Synthetic USD example',
    'Snapshot through '+report.asOf+' · Recheck the latest statement before use.',
    '',p.name+' · '+p.id,
    'Last day of service '+p.end+' · Cancellation '+p.confirmation,
    '', 'Billing evidence'
  ];
  for(const charge of p.charges.filter(c=>c.flagged)){
    lines.push(charge.date+'   '+charge.id+'   '+usd(charge.cents)+(charge.receipt?'   Receipt '+charge.receipt:''));
    for(const credit of charge.refunds) lines.push('  '+credit.date+'   '+credit.id+'   '+usd(credit.cents)+'   for '+charge.id);
    lines.push('  Remaining '+usd(charge.left));
  }
  lines.push('',usd(p.gross)+' billed after cancellation − '+usd(p.returned)+' matched = '+usd(p.open)+' to check.',
    '', 'Review checklist','[ ] Check the cancellation confirmation.','[ ] Check which service period the debit covers.',
    '[ ] Verify that no further refund has arrived.','','Draft for review','',p.draft);
  return lines.join('\n')+'\n';
}

// A fixed vocabulary, positive integer cents and generated codes are the only
// inputs. No account identifiers, file paths or arbitrary merchant text.
export function makeDocs(code,date,services,debits,refunds=[]){
  const file=(type,rows)=>({type,bundle:code,rows});
  return {
    services:file('services',services.map(([id,end=null,confirmation=null])=>({id,end,confirmation}))),
    charges:file('charges',debits.map(([id,plan,date,cents,receipt])=>({id,plan,date,cents,receipt}))),
    receipts:file('receipts',debits.map(([,plan,date,cents,id])=>({id,plan,date,cents}))),
    credits:{...file('credits',refunds.map(([id,plan,date,cents,refundOf])=>({id,plan,date,cents,refundOf}))),asOf:date}
  };
}
