import {sources,reconcile} from './documents.mjs';

// Format used by the synthetic publisher. Hashes are calculated on this export.
// They establish internal consistency, never a provider identity or signature.
export const bytesFor=value=>JSON.stringify(value,null,2)+'\n';
export async function digest(text){
  const raw=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  return Array.from(new Uint8Array(raw),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function runManifest(folder,trace,engine){
  const checkpoints=[];
  for(const {stamp,files,state} of folder.runs){
    const inputs={};
    for(const key of sources)inputs[key]=await digest(bytesFor(files[key]));
    checkpoints.push({stamp,inputs,state:await digest(bytesFor(state))});
  }
  return {format:'ghost-v1',engine:await digest(engine),trace:await digest(trace),denied:folder.denied,checkpoints};
}

// Never seed a new check with the recorded answer. Replay the input sequence
// from an empty ledger, comparing the entire state (including holds) each time.
export async function recomputeRun(folder,trace,engine,expected){
  if(!Array.isArray(folder?.runs)||folder.runs.length!==4)throw new Error('Expected four checks');
  const got=await runManifest(folder,trace,engine);
  const results=[];
  let prior=null;
  for(const [i,{files,state,stamp}] of folder.runs.entries()){
    const target=expected.checkpoints[i],actual=got.checkpoints[i];
    const changed=sources.filter(k=>target.inputs[k]!==actual.inputs[k]);
    const record=actual.state===target.state && target.stamp===stamp;
    let computed=null;
    try{
      prior=reconcile(prior,files);
      computed=prior.state;
    }catch{
      results.push({changed,record,match:false,invalid:true});
      break;
    }
    const match=record && bytesFor(state)===bytesFor(computed);
    results.push({changed,record,match,computed});
  }
  const code=expected.engine===got.engine;
  const log=expected.trace===got.trace && got.denied===expected.denied;
  return {ok:code && log && results.length===4 && results.every(r=>!r.changed.length&&r.match),
    code,log,results,manifest:got};
}
export function trialCopy(folder,trial){
  const copy=structuredClone(folder);
  if(trial==='reference')copy.runs[2].files.credits.rows[1].refundOf='T-72';
  if(trial==='receipt')copy.runs[2].files.receipts.rows[1].cents++;
  return copy;
}
