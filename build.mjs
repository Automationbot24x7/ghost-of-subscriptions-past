import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {fixtures, names} from './fixtures.mjs';
import {tick, summary} from './agent.mjs';
import {advance, inspect} from './ledger.mjs';

const local = path => new URL(path, import.meta.url);
const load = name => readFile(local(name), 'utf8');

async function main() {
  const samples = await fixtures();
  const [view, css, scene, ledger, app, docs, examples, stage, theme] = await Promise.all(
    ['view.html','style.css','winter.svg','ledger.mjs','app.js','documents.mjs','casebook.mjs','stage.js','stage.css'].map(load));
  const inline=src=>src.replace(/^import [^\n]+\n/,'');
  let logic=[ledger,inline(docs)].join('\n'), verifier='', runView='';
  const render = payload => view.replace('/*CSS*/',()=>css+'\n'+theme)
    .replace('<!--SCENE-->',()=>scene)
    .replace('/*ENGINE*/',()=>[logic,'// end of decision engine',inline(examples),verifier].join('\n'))
    .replace('/*APP*/',()=>app+'\n'+stage.replace('/*RUN_VIEW*/',()=>runView))
    .replace('/*CASE_DATA*/',()=>JSON.stringify(payload).replaceAll('<','\\u003c'));
  const args = process.argv.slice(2);
  if (!args.length) {
    await mkdir(local('samples/'), {recursive:true});
    let state;
    for (const [i, s] of samples.entries()) {
      state = advance(state, s);
      console.log(summary(inspect(state)));
      await writeFile(local('samples/' + names[i] + '.json'), JSON.stringify(s,null,2) + '\n');
    }
    const {readRecording}=await import('./recording.mjs');
    const recording=await readRecording(samples);
    const {published}=await import('./verify.mjs');
    const {folder,trace,manifest,engine}=await published();
    logic=engine;
    const {readCombined,validateCombined}=await import('./combined-proof.mjs');
    const combined=await validateCombined(await readCombined());
    const {confirmSplit}=await import('./split-proof.mjs');
    const splitRun=await confirmSplit();
    runView=await load('run-view.js');
    verifier=(await load('release.mjs'))+'\n'+inline(await load('replay.mjs'))+'\n'+(await load('trial.mjs')+'\n'+await load('combined.mjs')).replace(/^import [^\n]+\n/gm,'');
    const wake=JSON.parse(await load('evidence/wake.json'));
    const {reconstruct}=await import('./wake.mjs');
    const {trial:w,automation:a}=wake;
    const hashes=reconstruct(w.cents);
    if(w.engine!==manifest.engine || w.before!==hashes.before || w.recovered!==w.before || w.after!==hashes.after ||
      w.open!==w.cents-1001 || w.remaining!==0 || w.action!=='withdrawn' || a.exitCode!==0 ||
      !(w.seeded<wake.suspended && wake.suspended<a.triggered && a.triggered<=w.started && w.finished<=a.finished))
      throw new Error('Scheduled trial inconsistent with saved evidence');
    const demo = render({source:recording?'Fly Sprite · Box replay':'Local replay', samples,recording,folder,trace,manifest,wake,combined,splitRun});
    await writeFile(local('index.html'), demo);
    // A standalone static site for hosts that publish a repository's docs directory.
    await mkdir(local('docs/'), {recursive:true});
    await writeFile(local('docs/index.html'), demo);
    await writeFile(local('docs/.nojekyll'), '');
    return;
  }
  const mode = args.shift();
  const inbox = mode === '--inbox';
  const viaBox = mode === '--box-file';
  const id = inbox ? undefined : args.shift();
  const polls = args.length === 0 ? 1 : Number(args[1]);
  const validId = inbox || (viaBox && /^\d{1,24}$/.test(id)) ||
    (mode === '--sample' && /^[1-4]$/.test(id));
  const validPoll = !args.length || (args.length === 2 && args[0] === '--poll' &&
    Number.isInteger(polls) && polls >= 1 && polls <= 30);
  if (!validId || !validPoll) {
    throw new Error('Usage: node build.mjs [--inbox | --sample 1|2|3|4 | --box-file NUMERIC_ID] [--poll 1..30]');
  }
  const directory = inbox ? '.runs/inbox' : fileURLToPath(local(viaBox ? '.runs/box/' : '.runs/local/'));
  const input = inbox ? {file:'inbox.json'} : viaBox ? {boxId:id} : {file:local('samples/' + names[Number(id)-1] + '.json')};
  for (let i=0; i<polls; i++) {
    if (i) await delay(10000);
    const result = await tick({directory, allowed:samples, render, ...input});
    console.log(viaBox ? 'Box via Sprite' : 'Local file', result.changed ? 'checked' : 'unchanged',
      summary(result.report));
  }
}
main().catch(e => {
  // Never print response contents, signed URLs, or discovery output.
  console.error(e instanceof SyntaxError ? 'Invalid statement or state file' : e.message);
  process.exitCode = 1;
});
