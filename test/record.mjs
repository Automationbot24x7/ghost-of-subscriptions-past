// A caption track and pointer overlay on the real local page. The app supplies
// every number, letter and verdict. No simulated request, narration or music.
import {launch,url,output} from './launch.mjs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {rename} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser = await launch();
const fps=24;
const encoder=spawn(process.env.FFMPEG || 'ffmpeg',[
  '-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),
  '-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-crf','16','-preset','veryfast',
  '-threads','4','-pix_fmt','yuv420p','-movflags','+faststart',output('capture.mp4')
],{stdio:['pipe','ignore','inherit'],windowsHide:true});
const completed=once(encoder,'close');
let frames=0;
async function write(image,count) {
  for(let i=0;i<count;i++) {
    if (!encoder.stdin.write(image)) await once(encoder.stdin,'drain');
    frames++;
  }
}
try {
 const page=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1.2,
   offline:true,reducedMotion:'reduce'});
 await page.goto(url+'#sprite');
 await page.evaluate(()=>{
    const overlay=document.createElement('div');
    overlay.id='film';
    overlay.setAttribute('popover','manual');
    overlay.style.cssText='margin:0;padding:0;position:fixed;inset:0;pointer-events:none;background:none;border:none;width:100%;height:100%;';
    overlay.innerHTML=`<div style="position:absolute;bottom:0;width:100%;background:#102b3e;color:#fffef4;height:60px;border-top:2px solid #77bbaa;display:flex;align-items:center;padding:0 42px;gap:24px;font:600 23px Segoe UI,sans-serif">
      <span id="track-label" style="color:#ffcf75;font:700 12px Segoe UI;letter-spacing:1.5px">LOCAL TEST<br>SYNTHETIC DATA</span>
      <span style="border-left:1px solid #8fa2a9;padding-left:26px" id="subtitle"></span></div>
      <div id="cursor" style="position:absolute;filter:drop-shadow(1px 2px 2px #183c4b66)">
       <svg width="35" height="35" viewBox="0 0 35 35"><path d="M2 2 27 18 16 20 10 30Z" fill="#102b3e" stroke="white" stroke-width="2.5" stroke-linejoin="round"/></svg>
      </div>`;
    document.body.append(overlay);
    overlay.showPopover();
 });
 let x=520,y=300;
 const capture=async(count=1,pulse=false)=>{
   await page.evaluate(({x,y,pulse})=>{
     const film=document.querySelector('#film');
     if (document.querySelector('dialog[open]') && !document.querySelector('dialog #film')) {
       film.hidePopover(); document.querySelector('dialog').append(film);film.showPopover();
     }
     if (!document.querySelector('dialog[open]') && document.querySelector('dialog #film')) {
       film.hidePopover();document.body.append(film);film.showPopover();
     }
     if(!film.matches(':popover-open')) film.showPopover();
     const cursor=document.querySelector('#cursor');
     cursor.style.left=(x-2)+'px';
     cursor.style.top=(y-2)+'px';
     cursor.style.transform=pulse?'scale(.82)':'none';
   },{x,y,pulse});
   const image=await page.screenshot({type:'jpeg',quality:95,animations:'disabled'});
   await write(image,count);
 };
 const caption=async text=>page.locator('#subtitle').evaluate((node,value)=>{node.textContent=value},text);
 const glide=async (toX,toY,n=12,drag=false)=>{
   const start=[x,y];
   for(let i=1;i<=n;i++) {
     const t=(1-Math.cos(Math.PI*i/n))/2;
     x=start[0]+(toX-start[0])*t;
     y=start[1]+(toY-start[1])*t;
     await page.mouse.move(x,y);
     await capture(1,drag);
   }
 };
 const target=async selector=>{
   const b=await page.locator(selector).boundingBox();
   await glide(b.x+b.width*.65,b.y+b.height*.55);
 };
 const click=async selector=>{
   await target(selector);
   await capture(3,true);
   await page.mouse.click(x,y);
 };
 const verify=async(q,pat)=>assert.match(await page.locator(q).innerText(),pat);
 const shift=async n=>{
   const start=await page.evaluate(()=>window.scrollY);
   for(let i=1;i<=10;i++){
     await page.evaluate(y=>window.scrollTo(0,y),start+(n-start)*(1-Math.cos(Math.PI*i/10))/2);
     await capture();
   }
 };
 await page.locator('#track-label').evaluate(n=>n.innerHTML='FLY + BOX REPLAY<br>SYNTHETIC DATA');
 await verify('.story',/\$49\.78/);
 await caption('Billed after cancellation. Two refunds landed in Box while Ghost’s Fly Sprite slept.');
 await capture(69);
 await shift(115);
 await target('.flight-sum');
 await caption('Fly woke Ghost at 10:33. It checked four files and withdrew the draft in under five seconds.');
 await capture(69);
 await click('[data-check="2"]');
 await verify('#source-docs',/Previously linked to T-72/);
 await caption('One refund moved from December to November. Ghost remembered and paused.');
 await capture(60);
 await click('[data-check="3"]');
 await verify('.flight h2',/Hold cleared/);
 await caption('A corrected credit cleared the hold.');
 await capture(32);
 await click('[data-check="4"]');
 await verify('.flight h2',/Receipt rejected/);
 await caption('A receipt off by just one cent? No draft. The ledger stayed intact.');
 await capture(49);
 await click('[data-check="5"]');
 await verify('#source-docs',/T-74/);
 await caption('Another $49.78 appeared. Only the new bill went into the draft.');
 await capture(51);
 await click('[data-check="6"]');
 await verify('.flight h2',/Access denied/);
 await caption('We removed access. Ghost retired the draft before making a single Box request.');
 await capture(49);
 await click('#verify-run');
 await page.getByText('All six decisions match',{exact:true}).waitFor({timeout:3500});
 await page.locator('#track-label').evaluate(n=>n.innerHTML='OFFLINE CHECK<br>SYNTHETIC DATA');
 await caption('Rebuild each decision from the saved files. All 24 file checks match.');
 await capture(49);
 await click('[data-edit="id"]');
 await page.getByText('Check 3 differs',{exact:true}).waitFor({timeout:3500});
 await caption('Change one byte. Two decisions change. You can test this yourself.');
 await capture(57);
 await click('#close');
 await click('[data-check="1"]');
 await click('#own-refund');
 await page.locator('#track-label').evaluate(n=>n.innerHTML='LOCAL TEST<br>SYNTHETIC DATA');
 await caption('Now change the refunds yourself. Same bill, different credits.');
 await capture(44);
 await click('#one-less');
 await verify('#what-changed',/\$0\.01 still open/);
 await caption('One cent short? Ghost updates the draft instead of withdrawing it.');
 await capture(54);
 await click('#split-credits');
 await page.locator('#split-state').filter({hasText:'3 checks match'}).waitFor({timeout:3500});
 await verify('#what-changed',/\$8\.93 still open/);
 await page.locator('#track-label').evaluate(n=>n.innerHTML='SECOND RUN<br>SYNTHETIC DATA');
 await caption('We put $14.82 and $26.03 in Box. A second scheduled wake left exactly $8.93.');
 await capture(75);
 await click('#shift-bill');
 await verify('#what-changed',/\$23\.75 draft/);
 await caption('The first refund moved to November. Without history, the same file suggests asking for $23.75.');
 await capture(70);
 await target('.blind-pair div:last-child');
 await caption('Ghost remembers where that refund belonged. It pauses the draft. Nothing gets sent.');
 await capture(74);
 console.log('Captured',frames,'frames at',fps,'fps,',frames/fps,'seconds');
 encoder.stdin.end();
 assert.equal((await completed)[0],0);
 await rename(output('capture.mp4'),output('ghost-demo.mp4'));
} finally {
 if(!encoder.stdin.writableEnded) encoder.stdin.end();
 await browser.close();
}

