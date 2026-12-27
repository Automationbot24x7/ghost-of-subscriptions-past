// Isolated scheduler test. No connector discovery or provider calls.
// Run only "seed" and schedule "check" in an empty private working copy.
import {randomInt,createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {sources,reconcile} from './documents.mjs';
import {newFolder} from './casebook.mjs';
import {checkFolder,fromFolder} from './desk.mjs';

const time=()=>new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'medium',timeZone:'Asia/Kolkata'}).format(new Date())+' IST';
const sha=x=>createHash('sha256').update(x).digest('hex');
const record=(path,obj)=>writeFile(path,JSON.stringify(obj,null,2)+'\n',{flag:'wx',mode:0o600});
const json=async path=>JSON.parse(await readFile(path,'utf8'));
export async function codeHash(){
  const text=async name=>(await readFile(new URL(name,import.meta.url),'utf8')).replaceAll('\r\n','\n');
  return sha((await text('ledger.mjs'))+'\n'+(await text('documents.mjs')).replace(/^import [^\n]+\n/,''));
}
export function reconstruct(cents){
  const [a,b]=newFolder(cents),before=reconcile(null,a),after=reconcile(before,b);
  const saved=x=>sha(JSON.stringify(x,null,2));
  return {before:saved(before),after:saved(after)};
}
export async function wake(root,action){
  const dir=join(root,'history'),inbox=join(root,'inbox'),proof=join(root,'result.json');
  const read=()=>fromFolder(inbox);
  const verified=async()=>sha(await readFile(join(dir,'verified.json')));
  const packet=()=>readFile(join(dir,'inquiry.txt'),'utf8');
  if(action==='seed'){
    await mkdir(root,{recursive:true});
    await mkdir(inbox);
    const cents=randomInt(2001,9901);
    const [a,b]=newFolder(cents);
    const result=await checkFolder(dir,async()=>a);
    assert.equal(result.report.open,cents-1001);
    assert.match(await packet(),/Hello/);
    for(const key of sources)await record(join(inbox,key+'.json'),b[key]);
    const seed={seeded:time(),cents,open:result.report.open,engine:await codeHash(),before:await verified()};
    await record(join(root,'seed.json'),seed);
    return seed;
  }
  if(action==='check'){
    const started=time();
    const seed=await json(join(root,'seed.json'));
    await record(join(root,'started.json'),{started});
    assert.equal(seed.engine,await codeHash());
    const recovered=await verified();
    assert.equal(recovered,seed.before);
    const {report}=await checkFolder(dir,read);
    assert.equal(report.open,0);
    assert.equal(report.plans[0].action,'withdrawn');
    assert.doesNotMatch(await packet(),/Hello/);
    const result={...seed,started,recovered,after:await verified(),action:'withdrawn',remaining:report.open,finished:time()};
    await record(proof,result);
    return result;
  }
  if(action==='show')return json(proof);
  throw new Error('Choose seed, check or show');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  wake(fileURLToPath(new URL('.runs/wake/',import.meta.url)),process.argv[2])
    .then(result=>console.log(JSON.stringify(result)))
    .catch(()=>{console.error('Wake check stopped. Inspect the isolated trial directory.');process.exitCode=1});
}
