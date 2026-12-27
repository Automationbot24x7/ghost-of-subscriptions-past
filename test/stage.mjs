import assert from 'node:assert/strict';
import {published,checkDownload} from '../verify.mjs';
import {launch,url,output} from './launch.mjs';
import {readFile,writeFile} from 'node:fs/promises';
const {engine,manifest}=await published();
const browser=await launch(),log=[];
try{
  for(const [width,height,mode] of [[1366,850,'desktop'],[390,844,'mobile'],[320,700],[768,1024],[960,820,'tablet'],[1280,720],[1920,1080]]){
    const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',offline:true,hasTouch:width<=400});
    p.setDefaultTimeout(4500);
    const errors=[],network=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
    const t=q=>p.locator(q).innerText();
    const click=q=>p.locator(q).click();
    const shot=async name=>{
      if(mode&&(!name||mode!=='tablet')){
        await p.evaluate(()=>scrollTo(0,0));
        await p.screenshot({path:output(mode+(name?'-'+name:'')+'.png'),fullPage:!['packet','audit','changed','wake','recheck','trial'].includes(name)});
      }
    };
    const save=async q=>{
      const [d]=await Promise.all([p.waitForEvent('download'),click(q)]);
      const data=await readFile(await d.path(),'utf8');
      await d.delete();
      return data;
    };
    const fits=async label=>{
      const list=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('.studio,.board,.decision-card,.chapters,.doc-tabs,.story,.board-head,dialog[open]')].filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>[el.className,el.clientWidth,el.scrollWidth]));
      assert.deepEqual(list,[],width+' '+label+JSON.stringify(list));
    };
    await p.goto(url);
    assert.match(await t('.story'),/\$7\.43/);
    assert.match(await t('#verdict'),/withdrawn/);
    await fits('opening');await shot('');
    if(width<=400)await p.locator('#oct').tap();
    else {
      const chip=await p.locator('#credit').boundingBox(),dest=await p.locator('#oct').boundingBox();
      await p.mouse.move(chip.x+chip.width/2,chip.y+16);
      await p.mouse.down();await p.mouse.move(dest.x+dest.width/2,chip.y+16,{steps:9});await p.mouse.up();
    }
    assert.match(await t('#verdict'),/On hold/);
    await fits('hold');await shot('moved');
    const one=await save('#download-current');
    await click('#remember');
    assert.match(await t('#verdict'),/Draft ready/);
    assert.equal(await p.locator('#export').count(),0);
    assert.equal(await save('#download-current'),one);
    await click('#remember');
    await p.locator('#credit').press('ArrowRight');
    assert.match(await t('#verdict'),/Correction verified/);
    await p.locator('#credit').press('ArrowLeft');
    assert.match(await t('#verdict'),/On hold/);
    await click('#new-bill');
    assert.match(await t('#verdict'),/Draft reopened/);
    assert.match(await save('#export'),/AT-731[\s\S]*A-01[\s\S]*\$7\.43 outstanding/);
    await click('#brief');
    assert.match(await t('#brief-text'),/A-01/);
    await fits('inquiry');await shot('packet');
    await p.keyboard.press('Escape');
    await click('#oct');
    assert.equal(await p.locator('#export').count(),0);
    for(const value of ['0.01','18.00','9.31']){
      await p.locator('#stake').fill(value);
      assert.match(await t('#verdict'),/On hold/);
      assert.ok((await t('#chip-value')).includes(value));
      await fits('amount');
    }
    await p.locator('#stake').fill('18.001');
    assert.ok(await p.locator('#file-row').isHidden());
    await click('#start-over');
    await click('[data-tab=sprite]');
    const packet=JSON.parse(await save('#all-files'));
    assert.equal(packet.events.length,7);
    assert.equal(packet.events[1].outcome,'withdrawn');
    assert.match(await t('.flight-clock'),/10:33:00/);
    await fits('scheduled Box trial');await shot('combined');
    await click('#own-refund');
    const readTrace=async (events,outcome)=>{
      await p.locator('#trace-compare').setInputFiles({name:'trace.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(events))});
      await p.locator('#trial-status').filter({hasText:outcome}).waitFor();
    };
    await click('#challenge-guide summary');
    await readTrace(packet.events.slice(0,2),'2 checks match');
    await readTrace(packet.events.slice(0,3),'3 checks match');
    await readTrace(packet.events,'No match');
    await click('#challenge-guide summary');
    await click('#one-less');
    assert.match(await t('#what-changed'),/\$0\.01 still open/);
    for(const amount of ['0','0.001','-1','10.011','abc','49.78']){
      await p.locator('#part-a').fill(amount);
      assert.ok(await p.locator('#trial-save').isDisabled());
      assert.match(await t('#what-changed'),/Check the amounts/);
    }
    await click('#split-credits');
    const checkSplit=async text=>p.locator('#split-state').filter({hasText:text}).waitFor();
    await checkSplit('3 checks match');
    assert.deepEqual(JSON.parse(await save('#save-split')),JSON.parse(await readFile(output('split.json'),'utf8')));
    await p.locator('#part-b').fill('26.04');await checkSplit('No match');
    await p.locator('#part-a').fill('14.82');await p.locator('#part-b').fill('26.03');await checkSplit('3 checks match');
    assert.match(await t('#what-changed'),/\$8\.93 still open/);
    const custom=JSON.parse(await save('#trial-save'));
    assert.deepEqual(custom.rows.map(r=>r.cents),[1001,1482,2603]);
    assert.equal(custom.rows[1].refundOf,'T-72');
    await click('#shift-bill');
    assert.match(await t('#what-changed'),/On hold[\s\S]*\$23\.75 draft/);
    assert.equal(JSON.parse(await save('#trial-save')).rows[1].refundOf,'T-71');
    await checkSplit('3 checks match');await fits('own refund');await shot('trial');
    await click('#challenge-guide summary');
    await readTrace(packet.events.slice(0,3),'No match');
    await click('#total-reset');
    assert.equal(await t('#trial-status'),'');
    await p.keyboard.press('Escape');
    assert.deepEqual(JSON.parse(await save('#all-files')),packet);
    await click('#evidence-log');
    assert.match(await t('#body'),/Still suspended/);
    assert.equal(JSON.parse(await save('#sheet')).credits.rows[2].cents,1055);
    await p.keyboard.press('Escape');
    for(const [i,name] of ['Draft ready','Draft withdrawn','Refund on hold','Hold cleared','Receipt rejected','New bill only','Access denied'].entries()){
      await click('[data-check="'+i+'"]');
      assert.equal(await t('.flight h2'),name);
      assert.equal(await p.locator('#export').count(),0);
      if(i===5)assert.match(await t('#source-docs'),/T-74/);
      if(i===6)assert.match(await t('.flight'),/Unchanged/);
      await fits('combined '+i);
    }
    await click('#verify-run');
    const verdict=async s=>p.getByText(s,{exact:true}).waitFor({timeout:4500});
    await verdict('All six decisions match');
    assert.match(await t('#seal-state'),/Release signature verified/);
    await click('[data-edit=id]');await verdict('Check 3 differs');
    assert.match(await t('#seal-state'),/Signature mismatch/);
    assert.equal(JSON.parse(await save('#export-check')).files[2].credits.rows[1].refundOf,'T-72');
    await fits('change ID');await shot('recheck');
    await click('[data-edit=cent]');await verdict('Check 2 differs');
    assert.match(await t('#lab-answer'),/\$0\.01/);
    await click('[data-edit=saved]');await verdict('All six decisions match');
    await p.keyboard.press('Escape');
    await click('#earlier');
    assert.equal(await p.locator('[data-event]').count(),4);
    assert.match(await t('#source-docs'),/F-71/);
    assert.match(await save('#export'),/LR-404[\s\S]*R-72[\s\S]*F-71/);
    await click('[data-event="1"]');
    assert.equal(await p.locator('#export').count(),0);
    await click('[data-event="2"]');
    assert.match(await t('#source-docs'),/Previously linked to T-72/);
    assert.equal(JSON.parse(await save('#get-run')).runs.length,4);
    await fits('sprite');await shot('sprite');
    assert.ok((await checkDownload(await save('#get-run'),manifest,engine)).ok);
    await click('#recompute');
    const outcome=async expected=>{
      await p.locator('#lab-outcome .lab-result strong').filter({hasText:expected}).waitFor({timeout:3000});
      await fits('verification');
    };
    await outcome('All four decisions match');
    await shot('audit');
    assert.ok((await checkDownload(await save('#save-trial'),manifest,engine)).ok);
    await click('[data-trial=reference]');
    await outcome('Check 3 differs');
    await shot('changed');
    assert.match(await t('.lab-list .different:nth-child(4)'),/On hold\s*Settled/);
    assert.equal((await checkDownload(await save('#save-trial'),manifest,engine)).ok,false);
    await click('[data-trial=receipt]');
    await outcome('Check 3 differs');
    assert.match(await t('.lab-list .different:nth-child(4)'),/Stopped/);
    assert.match(await t('.lab-list'),/Skipped/);
    await click('#show-trace');
    assert.match(await t('#lab-trace'),/09:41:12/);
    await fits('trace');
    await click('[data-trial=saved]');
    await outcome('All four decisions match');
    await p.keyboard.press('Escape');
    await click('[data-event="3"]');
    assert.match(await t('#source-docs'),/Previously linked to T-71/);
    for(const [i,key] of ['services','charges','receipts','credits'].entries()){
      await click('[data-source="'+i+'"]');
      if(mode==='desktop')assert.equal(JSON.parse(await save('#get-doc')).type,key);
    }
    await click('#wake-test');
    await p.getByText('Both saved states match',{exact:true}).waitFor({timeout:3000});
    assert.match(await t('.wake-log'),/10:08:00/);
    assert.equal(JSON.parse(await save('#wake-save')).trial.remaining,0);
    await fits('scheduled wake');
    await shot('wake');
    await p.keyboard.press('Escape');
    await click('[data-tab=examples]');
    assert.equal(await p.locator('[data-case]').count(),12);
    for(const [i,title] of ['withdrawn','$0.01','Nothing open','paused','stopped','$18.05','stopped','stopped','$19.21','$11.50','paused','$38.07'].entries()){
      await click('[data-case="'+i+'"]');
      assert.ok((await t('.studio section .tag')).includes(title),title);
      assert.equal(await p.locator('#export').count(),title.includes('$')?1:0);
      await fits('example '+i);
      if(i===1)await shot('cases');
    }
    await click('[data-tab=statements]');
    assert.match(await t('#headline'),/\$18\.00/);
    await click('[data-tab=move]');
    assert.match(await t('#verdict'),/withdrawn/);
    assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
    log.push(width+' x '+height+' PASS | '+(width<=400?'touch':'drag')+' and keyboard | no external requests or page errors');
    console.log(log.at(-1));
    await p.close();
  }
  await writeFile(output('stage.txt'),['Headless Chrome '+browser.version(),
    'Verified identical downloaded files on memory change, correction, genuine charge, packet download and suppression, cents bounds, four source files, replay from zero, one-byte mismatch, malformed receipt, downloaded manifest, scheduled wake state verification, seven combined Box checks, release signature, two edited copies, custom splits, private trace comparison, two scheduled trials, second trace download and one-cent mismatch, 12 cases and layout.',...log].join('\n')+'\n');
}finally{await browser.close()}
