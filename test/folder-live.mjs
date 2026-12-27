// Test publisher. No caller-specified path, ID, vendor or file content.
// Run in a separate directory on a dedicated private Sprite only.
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {randomInt} from 'node:crypto';
import assert from 'node:assert/strict';
import {boxGateway} from '../box.mjs';
import {fromBox,watch,checkFolder} from '../desk.mjs';
import {sources} from '../documents.mjs';
import {newFolder} from '../casebook.mjs';

const dir='.runs/four', pointer='.runs/test-only.json', output='.runs/report.json';
const now=()=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'medium'}).format(new Date())+' IST';
const store=async(path,data)=>{
  await writeFile(path+'.next',JSON.stringify(data,null,2)+'\n',{mode:0o600});
  await rename(path+'.next',path);
};
const read=async path=>JSON.parse(await readFile(path,'utf8'));
const state=dir+'/verified.json';
async function main(){
  const action=process.argv[2];
  if(!['start','resume','denied'].includes(action))throw new Error('Bad command');
  await mkdir('.runs',{recursive:true});
  let track;
  try{track=await read(pointer)}catch(e){if(e.code!=='ENOENT')throw e}
  if(!track){
    assert.equal(action,'start');
    track={amount:randomInt(2001,9901),nonce:randomInt(100000,999999),connection:boxGateway(),uploads:{},verified:0};
    await store(pointer,track);
  }
  const stages=newFolder(track.amount);
  const ids=()=>Object.fromEntries(sources.map(k=>[k,track.uploads[k].id]));
  const acquire=()=>fromBox(ids());
  async function publish(key,stage){
    const gateway=boxGateway();
    assert.equal(gateway,track.connection);
    const name='ghost-'+track.nonce+'-'+key+'.json';
    const prev=track.uploads[key];
    if(prev?.stage===stage)return;
    assert.ok(!prev?stage===0:(key==='credits'&&prev.stage+1===stage&&track.verified===stage&&/^\d+$/.test(prev.id)));
    const route=prev?'/upload/files/'+prev.id+'/content':'/upload/files/content';
    const body=new FormData();
    body.set('attributes',JSON.stringify(prev?{name}:{name,parent:{id:'0'}}));
    body.set('file',new Blob([JSON.stringify(stages[stage][key],null,2)+'\n'],{type:'application/json'}),name);
    const res=await fetch(gateway+route,{method:'POST',body,redirect:'manual',signal:AbortSignal.timeout(18000)});
    if(res.status!==201)throw new Error('Upload HTTP '+res.status);
    const rec=(await res.json()).entries?.[0];
    assert.ok(rec && /^\d+$/.test(rec.id) && rec.name===name && rec.file_version?.id);
    if(prev)assert.ok(prev.id===rec.id && prev.version!==rec.file_version.id);
    track.uploads[key]={id:rec.id,version:rec.file_version.id,stage};
    await store(pointer,track);
    console.log(now(),'|',key,'v'+(stage+1),'| POST 201',prev?'same file, new version':'created');
  }
  const observed=async({files,state:verified,report})=>{
    const n=track.verified;
    assert.deepEqual(files,stages[n]);
    assert.equal(report.open,n===0?track.amount-1001:0);
    assert.equal(!!report.hold,n===2);
    assert.equal(report.plans.some(p=>p.draft),n===0);
    if(n===1)assert.equal(report.plans[0].action,'withdrawn');
    if(n===3)assert.equal(report.history.at(-1).resumed,true);
    const stamp=now();
    const packet=await readFile(dir+'/inquiry.txt','utf8');
    assert.equal(packet.includes('Hello'),n===0);
    const archive=n?await read(output):{runs:[]};
    archive.runs[n]={stamp,files,state:verified};
    await store(output,archive);
    track.verified+=1;
    await store(pointer,track);
    console.log(stamp,'| 4 GET 200 | credits v'+(n+1),'|',report.open,'cents |',
      ['question ready','withdrawn','hold, no draft','corrected, no draft'][n]);
  };
  if(action==='start'){
    assert.ok(track.verified<2);
    if(!track.verified){
      for(const key of sources)await publish(key,0);
      await store('.runs/input-ids.json',ids());
      await observed(await checkFolder(dir,acquire));
    }
    await publish('credits',1);
    console.log('Next credit is waiting in Box. Allow the Sprite to suspend.');
  }else if(action==='resume'){
    assert.ok(track.verified>=1 && track.verified<4);
    if(track.verified>=2)await publish('credits',track.verified);
    await watch(dir,acquire,4-track.verified,4,async result=>{
      await observed(result);
      if(track.verified<4)await publish('credits',track.verified);
    });
  }else{
    assert.equal(track.verified,4);
    const prior=await readFile(state);
    await assert.rejects(checkFolder(dir,acquire),/^Error: No authorized Box gateway on this Sprite$/);
    assert.ok(prior.equals(await readFile(state)));
    assert.doesNotMatch(await readFile(dir+'/inquiry.txt','utf8'),/Hello|LR-404/);
    const archive=await read(output);
    archive.denied=now();
    await store(output,archive);
    console.log(archive.denied,'| PASS | discovery denied before HTTP, unchanged evidence, no draft');
  }
}
main().catch(e=>{
  console.error(/^(Upload HTTP \d+|No authorized Box gateway on this Sprite|Box gateway returned HTTP \d+\.|Box request failed or timed out|Bad command)/.exec(e.message)?.[1]||'Folder trial stopped. Check access, stage and test data.');
  process.exitCode=1;
});
