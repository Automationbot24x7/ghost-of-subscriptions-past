// This reader can run as a scheduled job without a web server or a publisher.
// Keep .runs on private persistent storage. All inputs must be synthetic.
import {mkdir,readFile,writeFile,open,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {locateInputs,pinnedDocuments} from './box.mjs';
import {checkFolder} from './desk.mjs';
import {sources} from './documents.mjs';
import {codeHash} from './wake.mjs';

const sha=data=>createHash('sha256').update(data).digest('hex');
const json=async path=>JSON.parse(await readFile(path,'utf8'));
const optional=async path=>{
  try{return await readFile(path)}catch(e){if(e.code==='ENOENT')return null;throw e}
};
const stamp=()=>Date.now();
const privateWrite=(path,x)=>writeFile(path,JSON.stringify(x,null,2)+'\n',{flag:'wx',mode:0o600});
const denied='No authorized Box gateway on this Sprite';
const errors=new Map([[denied,'denied'],['Receipt does not match charge','receipt mismatch'],
  ['Box changed during the check','revision changed'],['Content differs from Box metadata','checksum mismatch'],
  ['Incomplete file metadata','metadata missing'],['Missing Box update time','missing update time']]);

export async function prepare(dir,folder,find,request){
  await mkdir(dir,{recursive:true});
  const config=join(dir,'private-ids.json');
  if(await optional(config))throw new Error('Already initialized');
  const ids=await locateInputs(folder,find,request);
  await privateWrite(config,ids);
}

export async function scheduledCheck(dir,{find,request=fetch,clock=stamp}={}){
  const log=join(dir,'events'),history=join(dir,'ledger');
  await mkdir(log,{recursive:true});
  const guard=join(dir,'run.lock'),handle=await open(guard,'wx');
  try{
    let index=1;
    while(await optional(join(log,index+'.json')))index++;
    const started=clock();
    const stateFile=join(history,'verified.json');
    const before=await optional(stateFile);
    const event={index,started,engine:await codeHash(),before:before?sha(before):null,gets:0,successes:0};
    const count=async(url,options)=>{
      if(options.method!=='GET'||options.redirect!=='manual')throw new Error('Unexpected request');
      event.gets++;
      const res=await request(url,options);
      if(res.status===200)event.successes++;
      return res;
    };
    let failed=false;
    try{
      const result=await checkFolder(history,async()=>{
        const ids=await json(join(dir,'private-ids.json'));
        const input=await pinnedDocuments(ids,find,count);
        if(!sources.every(k=>Number.isInteger(input.provenance[k].modified)))throw new Error('Missing Box update time');
        const old=before?JSON.parse(before).provenance:null;
        event.documents=Object.fromEntries(sources.map(k=>{
          const {version,modified,sha256,sha1}=input.provenance[k];
          return [k,{modified,sha256,sha1,revision:!old?'initial':old[k].version===version?'same':'new'}];
        }));
        return input;
      });
      const {report}=result;
      event.open=report.open;
      event.outcome=report.hold?'hold':report.history.at(-1).resumed?'corrected':report.plans[0].action;
      event.changes=report.hold?.issues.map(i=>i.id)??[];
      event.draftFor=report.hold?[]:report.questions.map(q=>q.id);
    }catch(e){
      failed=true;
      event.outcome=errors.get(e.message)??'stopped';
      event.draftFor=[];
    }
    const after=await optional(stateFile);
    event.after=after?sha(after):null;
    const text=await readFile(join(history,'inquiry.txt'),'utf8');
    event.inquiry=/^GHOST OF SUBSCRIPTIONS PAST/.test(text);
    event.finished=clock();
    if(event.inquiry!==!!event.draftFor.length || (failed&&event.after!==event.before))
      throw new Error('Unexpected state transition');
    await privateWrite(join(log,index+'.json'),event);
    return {failed,event};
  }finally{
    await handle.close();
    await unlink(guard);
  }
}
async function main(){
  const dir=fileURLToPath(new URL('.runs/scheduled/',import.meta.url));
  const [mode,folder]=process.argv.slice(2);
  if(mode==='prepare'){
    await prepare(dir,folder);
    console.log('Four file identities locked. No content downloaded.');
  }else if(mode==='check'){
    const {failed,event}=await scheduledCheck(dir);
    console.log(JSON.stringify(event));
    if(failed)process.exitCode=1;
  }else if(mode==='trace'){
    const events=[];
    for(let n=1;await optional(join(dir,'events',n+'.json'));n++)
      events.push(await json(join(dir,'events',n+'.json')));
    console.log(JSON.stringify(events));
  }else throw new Error('Choose prepare, check or trace');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  main().catch(()=>{console.error('Check stopped. Inspect the isolated trial and connector access.');process.exitCode=1});
