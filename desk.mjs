import {mkdir,writeFile,readFile,rename,open,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
import {sources,reconcile,inquiry} from './documents.mjs';
import {inspect,usd} from './ledger.mjs';
import {readDocument,pinnedDocuments} from './box.mjs';

async function save(path,data){
  await writeFile(path+'.next',data,{mode:0o600});
  await rename(path+'.next',path);
}
async function json(path){return JSON.parse(await readFile(path,'utf8'))}
export async function fromFolder(dir){
  const files={};
  for(const k of sources)files[k]=await json(join(dir,k+'.json'));
  return files;
}
export async function fromBox(ids,reader=readDocument){
  const docs={};
  if(new Set(sources.map(k=>ids[k])).size!==sources.length || !sources.every(k=>typeof ids[k]==='string'&&/^\d{1,24}$/.test(ids[k])))
    throw new Error('Expected four separate Box documents');
  for(const key of sources)docs[key]=await reader(ids[key]);
  return docs;
}
export async function checkFolder(dir,load){
  await mkdir(dir,{recursive:true});
  const saved=join(dir,'verified.json'),packet=join(dir,'inquiry.txt'),lock=join(dir,'checking.lock');
  const lease=await open(lock,'wx');
  try{
    // Immediately retire the old export. Keep the last verified history for recovery.
    await save(packet,'Check paused. No draft available.\n');
    let prior;
    try{prior=await json(saved)}catch(e){if(e.code!=='ENOENT')throw e}
    const incoming=await load();
    const pinned=Object.hasOwn(incoming,'provenance');
    const files=pinned?incoming.files:incoming;
    if(prior?.provenance && !pinned)throw new Error('A versioned history requires verified downloads');
    const next=reconcile(prior,files);
    if(pinned){
      for(const k of sources){
        const last=prior?.provenance?.[k],now=incoming.provenance[k];
        if(last && (last.id!==now.id || (now.version===last.version && last.sha256!==now.sha256)))
          throw new Error('Changed file identity or inconsistent version');
      }
      next.provenance=incoming.provenance;
    }
    const report=inspect(next.state);
    const docs=report.plans.map(p=>inquiry(next.state,p.id)).filter(Boolean);
    const changed=JSON.stringify(next)!==JSON.stringify(prior);
    if(changed)await save(saved,JSON.stringify(next,null,2));
    await save(packet,docs.join('\n\n')||'No draft available.\n');
    return {files,state:next.state,report,changed};
  } finally {
    await lease.close();
    await unlink(lock);
  }
}
export async function watch(dir,load,count=1,seconds=10,notify=()=>{}){
  if(!Number.isInteger(count)||count<1||count>30||!Number.isInteger(seconds)||seconds<1||seconds>3600)
    throw new Error('Invalid watch limits');
  for(let i=0;i<count;i++){
    if(i)await sleep(seconds*1000);
    const result=await checkFolder(dir,load);
    await notify(result,i);
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [mode,source,destination,repeats='1',...other]=process.argv.slice(2);
  if(!['--folder','--box','--box-verified'].includes(mode)||!source||!destination||other.length){
    console.error('Usage: node desk.mjs --folder INPUT_DIR OUTPUT_DIR [reads] or --box|--box-verified PRIVATE_IDS_JSON OUTPUT_DIR [reads]');
    process.exitCode=1;
  }else{
    const acquire=mode==='--box-verified'?pinnedDocuments:fromBox;
    const load=mode==='--folder'?()=>fromFolder(source):async()=>acquire(await json(source));
    await watch(destination,load,Number(repeats),10,({report,changed})=>{
      console.log(report.hold?'Hold, no draft':report.asOf+' | '+usd(report.open)+' | '+(changed?'checked':'unchanged'));
    }).catch(()=>{console.error('Check stopped. No current draft. Check the inputs and access.');process.exitCode=1});
  }
}
