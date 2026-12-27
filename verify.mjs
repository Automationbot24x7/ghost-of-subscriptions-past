import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {readFolderRun} from './archive.mjs';
import {recomputeRun,trialCopy,bytesFor} from './replay.mjs';

const read=async file=>(await readFile(new URL(file,import.meta.url),'utf8')).replaceAll('\r\n','\n');
export const inlineModule=src=>src.replace(/^import [^\n]+\n/,'');
export const engineSource=async()=>[(await read('ledger.mjs')),inlineModule(await read('documents.mjs'))].join('\n');
export async function published(){
  const folder=await readFolderRun();
  const manifest=JSON.parse(await read('evidence/folder-manifest.json'));
  const trace=await read('evidence/folder.txt');
  const engine=await engineSource();
  const verdict=await recomputeRun(folder,trace,engine,manifest);
  if(!verdict.ok)throw new Error('Published inputs, decisions, code or trace changed. Inspect before rebuilding.');
  return {folder,trace,manifest,engine};
}
export async function checkDownload(text,manifest,engine){
  if(text.length>256*1024)throw new Error('Unexpected file size');
  const {runs,denied,trace,manifest:claimed}=JSON.parse(text);
  const folder={runs,denied};
  if(text!==bytesFor({...folder,trace,manifest:claimed})||bytesFor(claimed)!==bytesFor(manifest))
    throw new Error('Unrecognized export or changed manifest');
  return recomputeRun(folder,trace,engine,manifest);
}
async function verify(){
  const {folder,trace,manifest,engine}=await published();
  const file=process.argv[2];
  if(file){
    const result=await checkDownload(await readFile(file,'utf8'),manifest,engine);
    if(!result.ok)throw new Error('Downloaded run differs from the checked release');
  }
  console.log('PASS  16 input hashes, four complete decisions, trace and bundled decision code');
  console.log('SHA-256  '+manifest.engine+'  decision code in this build');
  for(const trial of ['reference','receipt']){
    const v=await recomputeRun(trialCopy(folder,trial),trace,engine,manifest);
    if(v.ok || v.results.findIndex(r=>!r.match)!==2 || !!v.results[2].invalid!==(trial==='receipt'))
      throw new Error('Negative control failed');
    console.log('PASS  check 3 rejected a changed '+trial+' in a local copy');
  }
  console.log('Local consistency only. Fly and Box have not signed this export.');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  verify().catch(()=>{console.error('FAIL  Inspect the release, run file and manifest.');process.exitCode=1});
}
