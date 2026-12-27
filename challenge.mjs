// Publisher-side generator only. Upload each revision in the Box interface.
// No connector configuration, access token or write capability lives here.
import {mkdir,writeFile,mkdtemp} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {randomInt} from 'node:crypto';
import {makeDocs} from './documents.mjs';

export function challenge(amount,split){
  const rest=amount-1001;
  if(!Number.isInteger(amount)||amount<2001||amount>9900||
      !Number.isInteger(split)||split<1||split>=rest)throw new Error('Invalid debit or split in cents');
  const a=makeDocs('V-28','2026-12-15',[['radio','2026-11-30','LR-404'],['atlas']],
    [['T-71','radio','2026-11-11',amount,'R-71'],['T-72','radio','2026-12-11',amount,'R-72'],
     ['T-73','atlas','2026-12-12',925,'R-73']],
    [['F-71','radio','2026-12-14',1001,'T-72']]);
  const b=structuredClone(a);
  b.credits.asOf='2026-12-18';
  b.credits.rows.push({id:'F-72',plan:'radio',date:'2026-12-16',cents:split,refundOf:'T-72'},
    {id:'F-73',plan:'radio',date:'2026-12-18',cents:rest-split,refundOf:'T-72'});
  const c=structuredClone(b);
  c.credits.asOf='2026-12-19';
  c.credits.rows[1].refundOf='T-71';
  const d=structuredClone(b);
  d.credits.asOf='2026-12-20';
  const bad=structuredClone(d);
  bad.receipts.rows[1].cents++;
  const fresh=structuredClone(d);
  fresh.charges.rows.push({id:'T-74',plan:'radio',date:'2026-12-20',cents:rest,receipt:'R-74'});
  fresh.receipts.rows.push({id:'R-74',plan:'radio',date:'2026-12-20',cents:rest});
  return [a,b,c,d,bad,fresh];
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const amount=process.argv[2]?Number(process.argv[2]):randomInt(2001,9901);
  const split=process.argv[3]?Number(process.argv[3]):randomInt(1,amount-1001);
  const versions=challenge(amount,split);
  await mkdir('.runs',{recursive:true});
  const dir=await mkdtemp('.runs/publisher-');
  for(const [i,files] of versions.entries()){
    const version=join(dir,String(i+1));
    await mkdir(version);
    for(const [key,value] of Object.entries(files)){
      if(i && JSON.stringify(value)===JSON.stringify(versions[i-1][key]))continue;
      await writeFile(join(version,key+'.json'),JSON.stringify(value,null,2)+'\n',{flag:'wx'});
    }
  }
  console.log(dir,'· debit',amount,'· final credits',split,amount-1001-split,'cents');
}
