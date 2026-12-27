import {sources,reconcile} from './documents.mjs';
import {inspect} from './ledger.mjs';
import {bytesFor,digest} from './replay.mjs';

// Versions 1–3 only. Inputs are independent of the recorded answers.
export function refundTrial(files,a,b){
  if(![a,b].every(n=>Number.isSafeInteger(n)&&n>0))throw Error('Enter two positive credits in cents');
  const versions=structuredClone(files.slice(0,3));
  const seed=reconcile(null,versions[0]);
  const initial=inspect(seed.state);
  if(a+b>initial.open)throw Error('Credits exceed the outstanding amount');
  for(const v of versions.slice(1)){
    v.credits.rows[1].cents=a;
    v.credits.rows[2].cents=b;
  }
  const paid=reconcile(seed,versions[1]);
  const moved=reconcile(paid,versions[2]);
  const forget=reconcile(null,versions[2]);
  return {versions,steps:[initial,inspect(paid.state),inspect(moved.state)],without:inspect(forget.state)};
}

// A separately operated Sprite can be checked against a browser-chosen split.
// This checks trace contents only. Never infer a provider identity or scheduler.
export async function checkTrial(text,trial,engine){
  if(typeof text!=='string'||text.length>32768)throw Error('Trace too large');
  const events=JSON.parse(text);
  const requireMatch=ok=>{if(!ok)throw Error('Trace mismatch')};
  requireMatch(Array.isArray(events)&&[2,3].includes(events.length));
  const code=await digest(engine);
  for(const [i,e] of events.entries()){
    const {open,plans,hold,questions}=trial.steps[i];
    const draftFor=hold?[]:questions.map(x=>x.id);
    const prev=events[i-1];
    requireMatch(e.index===i+1&&e.engine===code&&e.gets===12&&e.successes===12&&
      e.before===(prev?.after??null)&&typeof e.after==='string'&&/^[0-9a-f]{64}$/.test(e.after)&&
      e.before!==e.after&&Number.isSafeInteger(e.started)&&Number.isSafeInteger(e.finished)&&
      e.started>(prev?.finished??0)&&e.finished>=e.started);
    requireMatch(e.outcome===(hold?'hold':plans[0].action)&&e.open===open&&
      JSON.stringify(e.changes)===JSON.stringify(hold?.issues.map(x=>x.id)??[])&&
      JSON.stringify(e.draftFor)===JSON.stringify(draftFor)&&e.inquiry===(draftFor.length>0));
    requireMatch(Object.keys(e.documents).length===4);
    for(const key of sources){
      const doc=e.documents[key],last=prev?.documents[key],isCredit=key==='credits';
      const body=bytesFor(trial.versions[i][key]);
      requireMatch(doc.sha256===await digest(body)&&doc.revision===(!i?'initial':isCredit?'new':'same'));
      requireMatch(Number.isSafeInteger(doc.modified)&&doc.modified>0&&doc.modified<=e.finished&&
        (!last||(isCredit?doc.modified>last.modified:doc.modified===last.modified)));
    }
  }
  return events.length;
}
