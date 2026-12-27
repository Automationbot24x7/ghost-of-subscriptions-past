// Read-only agent client. The provider grant itself is broader.
// Only the Sprites 2 gateway is permitted. No direct provider fallback.
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {accepts} from './fixtures.mjs';

function findBox() {
  try {
    return JSON.parse(execFileSync('sprite-env', ['connectors','find','box'],
      {encoding:'utf8', timeout:5000, stdio:['ignore','pipe','ignore']}));
  } catch { throw new Error('Box discovery requires an authorized Sprites 2 environment'); }
}

export function boxGateway(find = findBox) {
  const found = find();
  if (found?.match !== 'connected' || !found.connector?.gateway_base_url)
    throw new Error('No authorized Box gateway on this Sprite');
  // Fly lists restricted accounts and a provider setup option as candidates.
  // Neither is usable. Reject any extra gateway, unknown entry or second account.
  const alternatives=found.candidates??[];
  if (!Array.isArray(alternatives) || alternatives.some(c=>
    !['restricted','available'].includes(c?.match) || !c?.connector || c.connector.gateway_base_url))
    throw new Error('Ambiguous Box connector. Isolate the demo account.');
  const base = found.connector.gateway_base_url;
  if (typeof base !== 'string' ||
    !/^http:\/\/sprite\.internal\/v1\/gateway\/box\/[\w-]+(?:\/2\.0)?\/?$/.test(base))
    throw new Error('Unexpected Box gateway URL');
  return base.replace(/\/$/, '').replace(/\/2\.0$/, '');
}

export async function readSample(id, expected, find = findBox, request = fetch) {
  const data=await readDocument(id,find,request);
  if (!accepts(data, expected))
    throw new Error('Unrecognized data. Only synthetic demo statements are accepted.');
  return data;
}

export async function readDocument(id, find = findBox, request = fetch) {
  if (typeof id !== 'string' || !/^\d{1,24}$/.test(id)) throw new Error('Expected a numeric Box demo file ID');
  const prefix = boxGateway(find);
  return (await getJSON(prefix + '/2.0/files/' + id + '/content',request)).data;
}

async function getJSON(url,request){
  let result;
  try {
    result = await request(url, {method:'GET',redirect:'manual',signal:AbortSignal.timeout(8000)});
  } catch { throw new Error('Box request failed or timed out'); }
  if (result.status !== 200 || !result.body)
    throw new Error('Box gateway returned HTTP ' + result.status + '. Expected content without a redirect.');
  const buf = [];
  let size = 0;
  try {
    for await (const chunk of result.body) {
      size += chunk.byteLength;
      if (size > 65536) break;
      buf.push(chunk);
    }
  } catch { throw new Error('Could not read the Box response'); }
  if (size > 65536) throw new Error('Unexpected demo file size');
  let data;
  try { data = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(buf))); }
  catch { throw new Error('Expected the synthetic JSON fixture'); }

  return {data,bytes:Buffer.concat(buf)};
}

// Opt-in stable reads. Compare the provider's file checksum, and retain a local
// SHA-256 for each observed version. No role, URL or access tokens in the record.
export async function pinnedDocuments(ids,find=findBox,request=fetch){
  const base=boxGateway(find);
  const get=(id,path)=>getJSON(base+'/2.0/files/'+id+path,request);
  const keys=['services','charges','receipts','credits'];
  if(!ids || !keys.every(k=>typeof ids[k]==='string' && /^\d{1,24}$/.test(ids[k])) ||
    new Set(keys.map(k=>ids[k])).size!==keys.length)throw new Error('Expected four separate Box documents');
  async function versions(){
    const result={};
    for(const k of keys){
      const id=ids[k];
      const {data}=await get(id,'?fields=id,file_version,sha1,modified_at');
      const version=data?.file_version?.id;
      if(data?.id!==id || typeof version!=='string'||!/^\d{1,24}$/.test(version)||
        typeof data.sha1!=='string'||!/^[a-f0-9]{40}$/i.test(data.sha1))throw new Error('Incomplete file metadata');
      const modified=typeof data.modified_at==='string'?Date.parse(data.modified_at):NaN;
      result[k]={id,version,sha1:data.sha1.toLowerCase(),...(Number.isFinite(modified)?{modified}: {})};
    }
    return result;
  }
  const before=await versions();
  const files={},provenance={};
  for(const k of keys){
    const v=before[k];
    const {data,bytes}=await get(v.id,'/content?version='+v.version);
    if(createHash('sha1').update(bytes).digest('hex')!==v.sha1)throw new Error('Content differs from Box metadata');
    files[k]=data;
    provenance[k]={...v,sha256:createHash('sha256').update(bytes).digest('hex')};
  }
  if(boxGateway(find)!==base)throw new Error('Box connection changed');
  const after=await versions();
  if(JSON.stringify(before)!==JSON.stringify(after))throw new Error('Box changed during the check');
  return {files,provenance};
}

// One-time lookup inside one empty, dedicated test folder. The scheduled job
// never searches for files by name or follows a replacement file's ID.
export async function locateInputs(folder,find=findBox,request=fetch){
  if(typeof folder!=='string'||!/^[1-9]\d{0,23}$/.test(folder))throw new Error('Expected a private test folder ID');
  const base=boxGateway(find);
  const {data}=await getJSON(base+'/2.0/folders/'+folder+'/items?fields=id,name,type&limit=5',request);
  const rows=data?.entries;
  if(!Array.isArray(rows)||rows.length!==4||data.total_count!==4)throw new Error('Expected four source files only');
  const ids={};
  for(const key of ['services','charges','receipts','credits']){
    const row=rows.find(x=>x?.name===key+'.json' && x.type==='file');
    if(typeof row?.id!=='string'||!/^\d{1,24}$/.test(row.id))throw new Error('Invalid document set');
    ids[key]=row.id;
  }
  if(new Set(Object.values(ids)).size!==4)throw new Error('Repeated file ID');
  return ids;
}