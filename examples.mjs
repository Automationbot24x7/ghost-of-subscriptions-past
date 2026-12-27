// Reproduce four-document runs locally without a connection.
import {mkdtemp,mkdir,writeFile,readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {casebook,newFolder} from './casebook.mjs';
import {sources} from './documents.mjs';
import {checkFolder,fromFolder} from './desk.mjs';
import {usd} from './ledger.mjs';
const root=fileURLToPath(new URL('.runs/',import.meta.url));
await mkdir(root,{recursive:true});
const dest=await mkdtemp(join(root,'examples-'));
const amount=Number(process.argv[2]||'5463');
const cases=[...casebook(),{title:'Four checks',files:newFolder(amount)}];
for (const [i,trial] of cases.entries()){
  const base=join(dest,'case-'+(i+1));
  const trace=[];
  for(const [revision,version] of trial.files.entries()){
    const dir=join(base,'v'+(revision+1));
    await mkdir(dir,{recursive:true});
    for(const type of sources)await writeFile(join(dir,type+'.json'),JSON.stringify(version[type],null,2)+'\n');
    const stateDir=join(base,'agent');
    try{
      const {report}=await checkFolder(stateDir,()=>fromFolder(dir));
      const summary=report.hold?'hold':report.plans.find(p=>p.draft)?.action||report.plans[0].action;
      trace.push(summary+' '+usd(report.open));
    }catch(e){
      if (!['Two charges cite one receipt','Receipt does not match charge','Refund does not reconcile'].includes(e.message))throw e;
      trace.push('stopped ('+e.message+')');
    }
    await writeFile(join(dir,'result.txt'),await readFile(join(stateDir,'inquiry.txt')));
  }
  console.log((i+1)+'. '+trial.title+' | '+trace.join(' → '));
}
console.log('Local files written under .runs/examples-*');
