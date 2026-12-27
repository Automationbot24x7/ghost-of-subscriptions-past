// Explicitly invoked on an isolated test Sprite. This is the statement publisher,
// separate from the agent. No arbitrary upload path, file ID or file contents.
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile,rename,copyFile} from 'node:fs/promises';
import {isDeepStrictEqual} from 'node:util';
import {fileURLToPath} from 'node:url';
import {fixtures} from '../fixtures.mjs';
import {boxGateway} from '../box.mjs';
import {inspect} from '../ledger.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
process.chdir(root);
const pointer='.runs/publisher.json', saved='.runs/box/state.json';
const name='ghost-synthetic-statement.json';
const cases=await fixtures();
const clock=()=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'medium'}).format(new Date())+' IST';
const stop=msg=>{throw new Error(msg)};
const load=async path=>JSON.parse(await readFile(path,'utf8'));
const save=async (path,o)=>{
  await writeFile(path+'.tmp',JSON.stringify(o,null,2)+'\n',{mode:0o600});
  await rename(path+'.tmp',path);
};
async function publish(n,track){
  const gateway=boxGateway();
  const first=n===1;
  if(first && track) stop('This test already has a file');
  if(!first && (!track?.verified || track.n !== n-1 || !/^\d+$/.test(track.id))) stop('Verify the previous version first');
  if(!first && track.gateway!==gateway) stop('Connector changed');
  const route=first ? '/upload/files/content' : '/upload/files/'+track.id+'/content';
  const body=new FormData();
  body.set('attributes',JSON.stringify(first?{name,parent:{id:'0'}}:{name}));
  body.set('file',new Blob([JSON.stringify(cases[n-1],null,2)+'\n'],{type:'application/json'}),name);
  const res=await fetch(gateway+route,{method:'POST',body,redirect:'manual',signal:AbortSignal.timeout(18000)});
  if(!res.ok) {
    const json=await res.json().catch(()=>({}));
    const reason=['item_name_in_use','invalid_parameter','access_denied_insufficient_permissions','not_found','bad_request','forbidden'].includes(json.code)?json.code:'no detail';
    stop('Upload refused, HTTP '+res.status+' ('+reason+')');
  }
  const doc=(await res.json()).entries?.[0];
  if(!/^\d+$/.test(doc?.id)||doc.name!==name||(!first && doc.id!==track.id)) stop('Unexpected test file');
  if(!doc.file_version?.id || track?.version===doc.file_version.id) stop('No distinct file version returned');
  const next={gateway,n,id:doc.id,version:doc.file_version.id,verified:false};
  await save(pointer,next);
  console.log(clock(),'| synthetic revision',n,'| POST',res.status,first?'| file created':'| same file, new version');
  return next;
}
async function verify(track,deny){
  if(!track || !/^\d+$/.test(track.id)) stop('Missing test file');
  const n=track.n;
  const before=await readFile(saved,'utf8').catch(()=>null);
  let line;
  try {
    line=execFileSync(process.execPath,['build.mjs','--box-file',track.id],
      {encoding:'utf8',timeout:26000,stdio:['ignore','pipe','pipe']}).trim();
  } catch(e) {
    const cause=String(e.stderr || '').trim();
    if(deny && cause==='No authorized Box gateway on this Sprite' && before &&
      await readFile(saved,'utf8')===before && (await readFile('.runs/box/current.html','utf8')).includes('No draft available')) {
      console.log(clock(),'| PASS | access removed, read refused, state unchanged, draft unavailable');
      return;
    }
    stop('Agent stopped: '+(/^(No authorized Box gateway on this Sprite|Unexpected Box gateway URL|Box gateway returned HTTP \d+\.|Box request failed or timed out|Unrecognized data|Ambiguous Box connector|Expected the synthetic JSON fixture|Unexpected demo file size)/.exec(cause)?.[1]||'no usable response'));
  }
  if(deny) stop('Expected to be denied');
  const current=await load(saved);
  const report=inspect(current);
  const plan=report.plans.find(p=>p.id==='aurora');
  if(!isDeepStrictEqual(current.last,cases[Math.min(n,3)-1]) ||
    report.open!==[1800,1200,0,0][n-1] || plan.action!==['ready','updated','withdrawn','held'][n-1] ||
    !!plan.draft!==(n<3) || report.history.length!==Math.min(3,n) ||
    (n===4 && report.hold?.issues[0]?.after?.refundOf!=='A-10')) stop('Decision mismatch');
  if(track.verified && await readFile(saved,'utf8')!==before) stop('Changed on repeated check');
  const filename='.runs/box/run-'+n;
  await copyFile('.runs/box/current.html',filename+'.html');
  await save(filename+'.json',current);
  await save(pointer,{...track,verified:true});
  console.log(clock(),'| GET 200 |',line);
}
async function main(){
  await mkdir('.runs',{recursive:true});
  let track;
  try{track=await load(pointer)}catch(e){if(e.code!=='ENOENT') throw e;}
  const arg=process.argv[2];
  if(arg==='repeat'||arg==='denied') return verify(track,arg==='denied');
  if(!/^[1-4]$/.test(arg)) stop('Use 1, 2, 3, 4, repeat or denied');
  const n=Number(arg);
  if(track && n<track.n) stop('Refusing to roll back');
  if(track?.n!==n) track=await publish(n,track);
  await verify(track,false);
}
main().catch(e=>{
  const message=e.message;
  console.error(/^(Agent stopped|Upload refused|Unexpected test|No distinct|This test|Missing test|Verify the|Connector changed|Refusing to|Decision mismatch|Changed on|Expected to|Use 1|No authorized|Ambiguous|Unexpected Box)/.test(message)?message:'Live check stopped. Check discovery, the file and the gateway.');
  process.exitCode=1;
});
