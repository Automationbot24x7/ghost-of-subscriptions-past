import assert from 'node:assert/strict';
import {launch,url,output} from './launch.mjs';
import {writeFile,readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {fixtures} from '../fixtures.mjs';
import {memoryTrial} from '../ledger.mjs';
const samples=await fixtures();

const browser = await launch();
const results = [];
try {
  for (const [width,height,kind] of [[1366,850,'desktop'],[390,844,'mobile'],[320,700],[768,1024],[960,820,'tablet'],[1280,720],[1920,1080]]) {
    const page = await browser.newPage({viewport:{width,height},reducedMotion:'reduce',offline:true});
    page.setDefaultTimeout(4000);
    const errors = [], network = [];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',req=>{if(!req.url().startsWith('file:')) network.push(req.url())});
    const click = selector=>page.locator(selector).click();
    const text = selector=>page.locator(selector).innerText();
    const fit = async where=>{
      const overflow=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open],dialog[open] #body, #case,.plan')].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>[e.id||e.tagName,e.scrollWidth,e.clientWidth]));
      assert.deepEqual(overflow,[],width+' '+where+' '+JSON.stringify(overflow));
    };
    const shot = async(name,fullPage=false)=>{
      if(!kind) return;
      await page.screenshot({path:output(kind+(name?'-'+name:'')+'.png'),fullPage});
    };
    await page.goto(url+'#statements');
    assert.match(await text('#headline'),/\$18\.00/);
    assert.equal(await page.locator('.plan').count(),3);
    await fit('open');
    if(kind==='desktop')await shot('statements',true);
    if (await page.locator('#evidence').isVisible()) {
      assert.match(await text('#evidence'),/Box replay · v1/);
      await click('#evidence');
      assert.equal(await page.locator('.run-version').count(),4);
      assert.match(await text('.selected-version'),/Draft ready/);
      await fit('Sprite evidence');
      if(kind==='desktop'||kind==='mobile') await shot('proof');
      await click('#close');
    }
    await click('#draft');
    assert.match(await text('#letter'),/A-12/);
    assert.doesNotMatch(await text('#letter'),/A-11/);
    await fit('draft');
    await page.keyboard.press('Escape');
    await page.locator('#letter').waitFor({state:'detached'});
    await click('[data-id="pine"]');
    assert.match(await text('#case'),/No cancellation/);
    assert.equal(await page.locator('#draft').count(),0);
    await click('[data-id="globe"]');
    assert.match(await text('#case'),/Fully refunded/);
    await click('#ledger');
    assert.equal(await page.locator('#body .row').count(),14);
    await fit('ledger');
    await click('#close');
    await click('#help');
    assert.match(await text('#body'),/Check the service dates/);
    await click('#close');
    await page.evaluate(()=>scrollTo(0,0));
    await click('#next');
    assert.match(await text('#headline'),/\$12\.00/);
    await click('#draft');
    assert.match(await text('#letter'),/\$6\.00 refunded \(AR-12\), \$12\.00 still open/);
    if(kind==='desktop') await shot('draft');
    await click('#close');
    await page.evaluate(()=>scrollTo(0,0));
    await page.locator('#next').press('Enter');
    assert.match(await text('#headline'),/\$0\.00/);
    assert.match(await text('#case'),/Draft withdrawn/);
    assert.equal(await page.locator('#draft, #letter').count(),0);
    await fit('settled');
    if(kind==='desktop') await shot('settled',true);
    await click('.run-title');
    assert.equal(await page.locator('.run-item').count(),3);
    await click('#next');
    assert.match(await text('#case'),/A-10 instead of A-12/);
    assert.equal(await page.locator('#draft').count(),0);
    await fit('hold');
    if(kind==='desktop') await shot('conflict',true);
    if (await page.locator('#evidence').isVisible()) {
      await click('#evidence');
      assert.match(await text('.selected-version'),/AR-01 moved from A-12 to A-10/);
      assert.match(await text('#body'),/access was removed/);
      await page.keyboard.press('Escape');
    }
    await click('#next');
    assert.match(await text('#title'),/What if Ghost forgot/);
    await click('#close');
    await click('#restart');
    assert.match(await text('#headline'),/\$18\.00/);
    await page.evaluate(()=>scrollTo(0,0));
    await click('#challenge');
    await page.locator('#amount').fill('7.43');
    assert.equal(await text('.number'),'$7.43');
    assert.match(await text('.good.verdict'),/Draft ready/);
    assert.equal(await page.locator('#memory').getAttribute('aria-checked'),'false');
    const file=()=>page.locator('#save-file').getAttribute('href');
    const download=async (prove=false)=>{
      const [d]=await Promise.all([page.waitForEvent('download'),click('#save-file')]);
      const contents=await readFile(await d.path(),'utf8');
      if(prove){
        const cli=fileURLToPath(new URL('../memory.mjs',import.meta.url));
        const trace=execFileSync(process.execPath,[cli,'--file',await d.path()],{encoding:'utf8',windowsHide:true});
        assert.match(trace,/PASS . 6 independent agent processes/);
        assert.match(trace,/hold, no draft/);
      }
      await d.delete();
      return contents;
    };
    const bytes=await file();
    if(kind==='desktop') {
      await shot('forgot');
      assert.equal(await download(),memoryTrial(samples,743).document);
    }
    await fit('comparison');
    await click('#outcome summary');
    assert.match(await text('#trial-letter'),/7\.43 outstanding/);
    assert.match(await text('#trial-letter'),/A-12/);
    await click('#outcome summary');
    await page.locator('#memory').press('Space');
    assert.equal(await file(),bytes);
    assert.equal(await page.locator('#memory').getAttribute('aria-checked'),'true');
    assert.match(await text('.stop .verdict'),/no draft/);
    assert.equal(await page.locator('#trial-letter').count(),0);
    if(kind==='desktop') assert.equal(await download(true),memoryTrial(samples,743).document);
    if(kind==='desktop'||kind==='mobile') await shot('test');
    await click('.stop summary');
    assert.match(await text('.stop details'),/A-10/);
    await fit('comparison details');
    await click('#fresh');
    assert.notEqual(await file(),bytes);
    const genuine=await file();
    assert.match(await text('.good.verdict'),/reopened/);
    await click('#outcome summary');
    assert.match(await text('#trial-letter'),/A-01/);
    assert.doesNotMatch(await text('#trial-letter'),/A-12/);
    assert.match(await text('#trial-letter'),/7\.43 outstanding/);
    await fit('genuine new charge');
    await click('#memory');
    assert.equal(await file(),genuine);
    assert.match(await text('.good.verdict'),/Draft ready/);
    await page.locator('#amount').fill('18.01');
    assert.ok(await page.locator('#bad-amount').isVisible());
    assert.ok(await page.locator('#comparison').isHidden());
    await page.locator('#amount').fill('7.42');
    await page.locator('#slider').press('ArrowRight');
    assert.equal(await page.locator('#amount').inputValue(),'7.43');
    await click('#reset-test');
    assert.equal(await page.locator('#amount').inputValue(),'12.00');
    assert.equal(await page.locator('#changed').getAttribute('aria-pressed'),'true');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('dialog[open]').count(),0);
    assert.match(await text('#headline'),/\$18\.00/);
    await page.goto(url+'#memory=1');
    assert.equal(await text('.number'),'$0.01');
    await click('#memory');
    assert.match(await text('#outcome'),/On hold/);
    await click('#close');
    await page.goto(url+'#memory=1801');
    assert.equal(await page.locator('dialog[open]').count(),0);
    assert.deepEqual(errors,[]);
    assert.deepEqual(network,[]);
    results.push(`${width} x ${height} passed / offline / 0 page errors / 0 external requests`);
    console.log(results.at(-1));
    await page.close();
  }
  await writeFile(output('browser.txt'),['Headless Chrome '+browser.version(),
    'Checked open, partial, withdrawal, changed link, restart, history, ledger, help, subscriptions, Box replay, keyboard, dialog fit, cents, memory toggle, intact document, genuine new charge and direct link. Desktop downloads matched expected bytes in both modes and the downloaded file reproduced the hold in six local processes.',...results].join('\n')+'\n');
} finally {await browser.close()}
