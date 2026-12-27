// Only the two allowlisted project URLs are served, on a random loopback port.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {launch,output} from './launch.mjs';

const here=path=>new URL('../'+path,import.meta.url);
const site=await readFile(here('docs/index.html'));
assert.deepEqual((await readdir(here('docs/'))).sort(),['.nojekyll','index.html']);
assert.ok(site.equals(await readFile(here('index.html'))));
const root='/ghost-of-subscriptions-past/';
const visits=[];
const server=createServer((req,res)=>{
  if(req.method!=='GET'||![root,root+'index.html'].includes(req.url)){
    res.writeHead(404).end();
    return;
  }
  visits.push(req.url);
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}).end(site);
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
const result=['Local HTTP check under '+root,'docs contains only index.html and .nojekyll. HTML matches the offline build.'];
let browser;
try {
  browser=await launch();
  for(const suffix of ['', 'index.html']) {
    const path=root+suffix;
    const page=await browser.newPage({viewport:suffix?{width:360,height:780}:{width:1440,height:900},serviceWorkers:'block'});
    const errors=[],outbound=[];
    page.setDefaultTimeout(4500);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',e=>{if(e.type()==='error') errors.push(e.text())});
    await page.route('**/*',route=>{
      if(route.request().url()===base+path) return route.continue();
      outbound.push(route.request().url().split(':')[0]);
      return route.abort();
    });
    const response=await page.goto(base+path);
    assert.equal(response.status(),200);
    assert.match(await page.title(),/Ghost of Subscriptions Past/);
    assert.ok((await page.locator('meta[name=description]').getAttribute('content')).includes('Fly Sprite'));
    await page.context().setOffline(true);
    assert.match(await page.locator('.story').innerText(),/\$7\.43/);
    await page.click('#oct');
    assert.match(await page.locator('#verdict').innerText(),/On hold/);
    await page.click('[data-tab="sprite"]');
    assert.equal(await page.locator('[data-check]').count(),7);
    await page.click('#own-refund');
    await page.click('#split-credits');
    await page.locator('#split-state').filter({hasText:'3 checks match'}).waitFor();
    await page.fill('#part-b','26.04');
    await page.locator('#split-state').filter({hasText:'No match'}).waitFor();
    await page.keyboard.press('Escape');
    await page.click('#verify-run');
    await page.getByText('All six decisions match',{exact:true}).waitFor({timeout:3500});
    await page.keyboard.press('Escape');
    await page.click('#earlier');
    assert.equal(await page.locator('[data-event]').count(),4);
    await page.click('#recompute');
    await page.getByText('All four decisions match',{exact:true}).waitFor({timeout:3000});
    await page.click('[data-trial=reference]');
    await page.getByText('Check 3 differs',{exact:true}).waitFor({timeout:3000});
    await page.keyboard.press('Escape');
    await page.click('[data-tab="examples"]');
    assert.equal(await page.locator('[data-case]').count(),12);
    await page.click('[data-tab="statements"]');
    for (const expected of ['$18.00','$12.00','$0.00','Review']) {
      assert.ok((await page.locator('#headline').innerText()).includes(expected));
      if(expected!=='Review') await page.click('#next');
    }
    await page.click('#evidence');
    assert.equal(await page.locator('.run-version').count(),4);
    await page.click('#close');
    await page.click('#challenge');
    await page.locator('#amount').fill('9.87');
    assert.ok((await page.locator('#comparison').innerText()).includes('$9.87'));
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('dialog[open]').count(),0);
    assert.deepEqual(outbound,[]);
    assert.deepEqual(errors,[]);
    result.push('PASS '+path+' | one document | interactions offline | no other HTTP requests or errors');
    await page.close();
  }
  assert.deepEqual(visits,[root,root+'index.html']);
  await writeFile(output('site.txt'),result.join('\n')+'\n');
  console.log(result.join('\n'));
}finally{
  await browser?.close();
  server.close();
}
