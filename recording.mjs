// Check the internal consistency of the synthetic export. This does not
// authenticate its source or treat a local trace as a signed server log.
import {readFile} from 'node:fs/promises';
import {isDeepStrictEqual} from 'node:util';
import {advance,inspect} from './ledger.mjs';
import {summary} from './agent.mjs';

export function verifyRecording(states,samples,trace) {
  if (!Array.isArray(states) || states.length!==4) throw new Error('Expected four recorded states');
  const [title,...lines]=trace.trim().split(/\r?\n/);
  if (!title.startsWith('Fly Sprite and Box connector |')) throw new Error('Expected the full Box trace');
  let day, previous='', live;
  function take(expected) {
    const stamp=lines.shift()?.match(/^(\d{2} [A-Z][a-z]{2} \d{4}), ((?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d) IST \| (.*)$/);
    if (!stamp || stamp[3]!==expected || (day && day!==stamp[1]) || stamp[2]<previous)
      throw new Error('Box trace differs or events are out of order');
    day=stamp[1];
    previous=stamp[2];
    return {day,time:previous};
  }
  const timeline=states.map((state,index)=>{
    live=advance(live,samples[index]);
    if (!isDeepStrictEqual(live,state)) throw new Error('Snapshot differs at revision '+(index+1));
    const result=summary(inspect(live));
    take('synthetic revision '+(index+1)+' | POST 201 | '+(index?'same file, new version':'file created'));
    const stamp=take('GET 200 | Box via Sprite checked '+result);
    if (index===0) take('GET 200 | Box via Sprite unchanged '+result);
    if (index===1) take('Fly status suspended | next read resumes the same Sprite');
    return {...stamp,state};
  });
  take('PASS | access removed, read refused, state unchanged, draft unavailable');
  if (lines.length) throw new Error('Unexpected events after the denied read');
  return {timeline,denied:true};
}
export async function readRecording(samples) {
  const get=file=>readFile(new URL('evidence/'+file,import.meta.url),'utf8');
  let bytes;
  try{bytes=await get('box-states.json')}catch(e){if(e.code==='ENOENT') return null;throw e}
  return verifyRecording(JSON.parse(bytes),samples,await get('box.txt'));
}
