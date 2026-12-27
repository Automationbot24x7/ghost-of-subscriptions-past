import {reconcile,sources} from './documents.mjs';
import {inspect} from './ledger.mjs';
import {bytesFor,digest} from './replay.mjs';

// Replay synthetic documents without a network or a saved answer as input.
// A refused discovery has no input and can only be checked against the trace.
export async function replayCombined(files,events,engine){
  const code=await digest(engine);
  const rows=[];
  let prior=null;
  for(const [i,f] of files.entries()){
    const ev=events[i],changed=[];
    for(const k of sources)if(await digest(bytesFor(f[k]))!==ev.documents[k].sha256)changed.push(k);
    let outcome,open,draftFor=[],changes;
    try{
      prior=reconcile(prior,f);
      const r=inspect(prior.state);
      outcome=r.hold?'hold':r.history.at(-1).resumed?'corrected':r.plans[0].action;
      open=r.open;
      if(!r.hold)draftFor=r.questions.map(q=>q.id);
      changes=r.hold?.issues.map(z=>z.id)??[];
    }catch(e){
      outcome=e.message==='Receipt does not match charge'?'receipt mismatch':'invalid';
    }
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    const consistent=ev.index===i+1&&ev.before===(events[i-1]?.after??null)&&ev.engine===code&&
      ev.successes===12&&ev.gets===12&&ev.inquiry===!!draftFor.length&&
      (outcome!=='receipt mismatch'||ev.before===ev.after);
    const match=!changed.length&&consistent&&outcome===ev.outcome&&ev.open===open&&
      same(changes,ev.changes)&&same(draftFor,ev.draftFor);
    rows.push({match,outcome,changed,open,draftFor});
  }
  const final=events.at(-1);
  const blocked=final.outcome==='denied'&&final.gets===0&&final.successes===0&&
    final.before===events.at(-2).after&&final.before===final.after&&!final.inquiry&&
    !final.draftFor.length&&final.engine===code&&!final.documents;
  return {rows,blocked,ok:files.length===6&&events.length===7&&blocked&&rows.every(x=>x.match)};
}
