// Included inside the offline demo. Do not turn an archived check into a live inquiry.
const fieldRun=payload.combined;
const moment=ms=>new Date(ms).toLocaleTimeString('en-GB',{timeZone:'Asia/Kolkata',hour12:false});
const runLabels=['Draft ready','Draft withdrawn','Refund on hold','Hold cleared','Receipt rejected','New bill only','Access denied'];
const dataNames=['Services','Charges','Receipts','Refunds'];
function runDownload(copy=fieldRun,name='recorded'){
  download('ghost-'+name+'.json',bytesFor(copy),'application/json');
}
function ownRefund(){
  modal('Try your own refunds',`<p class="detail">Lantern Radio billed $59.79 after cancellation. The first $10.01 refund left <b>$49.78</b>. Choose how much came back while Ghost slept.</p>
    <div class="two-credits">
      <label>Refund F-72 <span>USD</span><input type="text" inputmode="decimal" maxlength="12" autocomplete="off" id="part-a" value="39.23"></label>
      <label>Refund F-73 <span>USD</span><input type="text" inputmode="decimal" maxlength="12" autocomplete="off" id="part-b" value="10.55"></label>
    </div>
    <div class="lab-picker replay-picks" role="group" aria-label="Choose credits">
      <button id="total-reset">10:33 run</button><button id="one-less">One cent short</button><button id="split-credits">11:05 run</button></div>
    <div id="what-changed" aria-live="polite"></div>
    <div id="move-step" class="packet-bar">
      <button class="primary" id="shift-bill">Move F-72 to November</button>
      <button class="link" id="trial-save">Save credits.json</button>
    </div>
    <div class="split-info" hidden id="split-info"><p id="split-state" role="status"></p><button class="link" id="save-split">Save trace</button></div>
    <details class="inputs" id="challenge-guide"><summary>Compare a separate Sprite run</summary>
      <p class="detail">Local calculation only. To test a private Sprite, start with the four files from <code>node challenge.mjs 5979 3923</code>, folder 1. Use your own isolated Box test drive. Follow the trial instructions in VERIFY.md.</p>
      <p class="detail">Save credits.json here before moving F-72. Upload it as version 2 after the first check. For a third check, move the refund here, save again and upload that version. Export the two or three checks with <code>node scheduled.mjs trace</code>.</p>
      <label class="trace-input">Compare a synthetic trace on this device<input type="file" id="trace-compare" accept=".json,application/json"></label>
      <p class="detail" role="status" id="trial-status"></p>
    </details>
    <p class="detail">Offline experiment · No changes to Box or the recorded run. Nothing is sent.</p>`,true);
  const a=$('part-a'),b=$('part-b'),result=$('what-changed'),move=$('shift-bill'),save=$('trial-save');
  const status=$('trial-status'),picker=$('trace-compare');
  let current=null,moved=false,seq=0,chosen='total-reset',version=0;
  const cents=input=>{
    if(!/^(?:0|[1-9]\d?)(?:\.\d{1,2})?$/.test(input.value))return 0;
    const [d,f='']=input.value.split('.');
    return Number(d)*100+Number(f.padEnd(2,'0'));
  };
  function update(){
    seq++;current=null;picker.value='';status.textContent='';
    const x=cents(a),y=cents(b),rev=++version;
    for(const el of document.querySelectorAll('.replay-picks button'))el.setAttribute('aria-pressed',String(el.id===chosen));
    const msg=$('split-state');
    $('split-info').hidden=true;msg.textContent='';
    const invalid=!x||!y||x+y>fieldRun.events[0].open;
    move.disabled=save.disabled=picker.disabled=invalid;
    for(const [el,n] of [[a,x],[b,y]])el.setAttribute('aria-invalid',String(!n||x+y>fieldRun.events[0].open));
    if(invalid){
      result.innerHTML=`<div class="lab-result warned"><div><strong>Check the amounts</strong><p>${!x||!y?'Enter two positive amounts using at most two decimal places.':'The credits exceed $49.78. Ghost cannot match them to this charge.'}</p></div></div>`;
      return;
    }
    current=refundTrial(fieldRun.files,x,y);
    const [initial,after,changed]=current.steps;
    if(chosen==='split-credits'){
      const {trace,timing}=payload.splitRun;
      $('split-info').hidden=false;msg.textContent='Checking the 11:05 run…';
      checkTrial(bytesFor(trace),current,decisionSource()).then(count=>{
        if(rev!==version)return;
        msg.textContent=count+' checks match · Box changed at '+moment(trace[1].documents.credits.modified)+'. Fly woke Ghost at '+moment(timing.triggered)+' IST. Only check 2 was scheduled.';
      }).catch(()=>{if(rev===version)msg.textContent='No match with the 11:05 run. Choose it again to restore the recorded credits.'});
    }
    move.textContent=moved?'Return F-72 to December':'Move F-72 to November';
    const heading=moved?'On hold · no draft':after.open?usd(after.open)+' still open':'Draft withdrawn';
    const why=moved?'F-72 used to cover December. Ghost keeps the last verified balance of '+usd(changed.open)+' and pauses the inquiry.':
      usd(initial.open)+' − '+usd(x)+' − '+usd(y)+' = '+usd(after.open)+'. '+(after.open?'The draft now asks only about this balance.':'December is paid in full.');
    result.innerHTML=`<div class="lab-result ${moved?'warned':''}">${icon(moved?'pause':'ok',22)}<div><strong>${heading}</strong><p>${why}</p></div></div>
      ${moved?`<div class="blind-pair"><div><small>Same file without history</small><b>${usd(current.without.open)} draft</b></div><div><small>With history</small><b>Draft paused</b></div></div>`:
      `<p class="detail">What if F-72 switches from December to November, before cancellation?</p>`}`;
  }
  for(const input of [a,b])input.oninput=()=>{moved=false;if(chosen!=='split-credits')chosen='';update()};
  const preset=(id,x,y)=>{chosen=id;a.value=x;b.value=y;moved=false;update()};
  $('one-less').onclick=()=>preset('one-less','39.23','10.54');
  $('total-reset').onclick=()=>preset('total-reset','39.23','10.55');
  $('split-credits').onclick=()=>preset('split-credits','14.82','26.03');
  $('save-split').onclick=()=>download('ghost-split-trace.json',bytesFor(payload.splitRun.trace),'application/json');
  move.onclick=()=>{moved=!moved;update()};
  save.onclick=()=>{if(current)download('credits.json',bytesFor(current.versions[moved?2:1].credits),'application/json')};
  picker.onchange=async()=>{
    const file=picker.files[0],id=++seq;
    status.textContent='';
    if(!file||!current)return;
    try{
      if(file.size>32768)throw Error();
      const count=await checkTrial(await file.text(),current,decisionSource());
      if(id===seq)status.textContent=count+' checks match · '+count*4+' file hashes, ledger continuity and draft decisions. This cannot verify the provider or timer.';
    }catch{if(id===seq)status.textContent='No match. Check both amounts and use a two- or three-check synthetic trace from this build.'}
  };
  update();
}
const decisionSource=()=>$('agent-code').textContent.split('\n// end of decision engine\n')[0].slice(1);

function compareRun(){
  modal('Check the saved run',`<p class="detail">Ghost starts with an empty ledger. Each check reads the four saved Box files. Change a copy and compare the decisions.</p>
    <div class="lab-picker" role="group" aria-label="Change one fact">
      <button data-edit="saved">As recorded</button><button data-edit="id">Change one ID</button><button data-edit="cent">One cent short</button>
    </div>
    <div id="lab-answer" aria-live="polite"></div>
    <div class="lab-saves"><button class="link" id="export-check">${icon('file')}Save this copy</button><button class="link" id="inspect-json">Inspect records</button></div>
    <pre hidden id="lab-trace"></pre>
    <p class="detail"><span id="seal-state"></span> The project signed the redacted export. Fly and Box did not sign it. Check 7 stopped before HTTP.</p>`,true);
  const code=decisionSource();
  const target=$('lab-answer'),picks=[...document.querySelectorAll('[data-edit]')];
  let sequence=0;
  const labLabel=v=>({ready:'Draft ready',withdrawn:'Withdrawn',hold:'On hold',corrected:'Hold cleared',
    'receipt mismatch':'Rejected',reopened:'New bill',refunded:'Settled',invalid:'Invalid',updated:'Updated',unchanged:'Unchanged'})[v]||'Review';
  async function change(key){
    const n=++sequence;
    const copy=structuredClone(fieldRun);
    if(key==='id')copy.files[2].credits.rows[1].refundOf='T-72';
    if(key==='cent')copy.files[1].credits.rows[2].cents--;
    picks.forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.edit===key)));
    target.textContent='Recomputing…';
    $('export-check').disabled=true;
    let result,sealed;
    $('seal-state').textContent='';
    try{[result,sealed]=await Promise.all([replayCombined(copy.files,copy.events,code),matchesRelease(bytesFor(copy)).catch(()=>null)])}
    catch{if(n===sequence)target.textContent='Verification unavailable. Run node combined-proof.mjs from source.';return}
    if(n!==sequence||!target.isConnected)return;
    $('seal-state').textContent=sealed===null?'Signature check unavailable.':sealed?'Release signature verified.':'Edited copy. Signature mismatch.';
    const {rows}=result,ok=result.ok&&sealed===true;
    const first=rows.findIndex(r=>!r.match);
    const note=ok?'All 24 file comparisons passed. Each decision and the final refusal record agree.':
      key==='id'?'F-72 now points to T-72. The refund stays on December’s bill, so there is no hold to clear.':
      key==='cent'?'One cent is still open when Ghost wakes. The next file changes a previously seen refund, so Ghost pauses.':
      sealed===null?'Use node combined-proof.mjs to check this release.':'The saved run differs from this copy.';
    target.innerHTML=`<div class="lab-result ${ok?'':'warned'}">${icon(ok?'ok':'pause',22)}<div><strong>${ok?'All six decisions match':first>=0?'Check '+(first+1)+' differs':'Trace differs'}</strong><p>${note}</p></div></div>
     <div class="lab-list"><div><span>Check</span><span>Recorded</span><span>Recomputed</span></div>${rows.map((r,i)=>`<div class="${r.match?'':'different'}"><b>${i+1}</b><span>${labLabel(copy.events[i].outcome)}</span><span>${labLabel(r.outcome)}${!r.match&&r.open&&r.draftFor.length?' · '+usd(r.open):''}</span></div>`).join('')}</div>`;
    $('lab-trace').textContent=bytesFor(copy);
    $('export-check').disabled=false;
    $('export-check').onclick=()=>runDownload(copy,key==='saved'?'recorded':'edited-'+key);
  }
  $('inspect-json').onclick=()=>{
    const trace=$('lab-trace');trace.hidden=!trace.hidden;
    $('inspect-json').textContent=trace.hidden?'Inspect records':'Hide records';
    if(!trace.hidden)trace.scrollIntoView({block:'nearest'});
  };
  for(const b of picks)b.onclick=()=>change(b.dataset.edit);
  change('saved');
}
function showCombined(i){
  readCurrent=null;
  const {events,files,timing:t}=fieldRun;
  const current=events[i],clock=moment,amount=usd(events[0].open);
  const later=files[1].credits.rows.slice(1);
  const creditTotal=later.reduce((n,c)=>n+c.cents,0);
  const delay=Math.ceil((current.finished-t.triggered)/1000);
  const subtitle=['Lantern Radio billed after cancellation','Fly woke the Sprite on schedule','F-72 changed bills','The original link returned','R-72 was one cent too high','Only the new charge T-74 reopened','The old inquiry was removed'];
  const info=[
    'Lantern Radio charged $59.79 after service ended. A $10.01 refund left '+amount+' to ask about on T-72.',
    'Both credits matched T-72. Ghost withdrew the unsent inquiry less than '+delay+' seconds after the scheduled wake.',
    'Refund F-72 moved from December’s T-72 to November’s T-71. Ghost held the verified $0.00 balance and withheld the draft.',
    'The next file restored F-72 to T-72. Ghost cleared the hold without preparing a second inquiry.',
    'Receipt R-72 said $59.80. Charge T-72 said $59.79. Ghost stopped the check and kept the last verified ledger unchanged.',
    'T-74 had its own receipt, R-74. Ghost reopened a draft for this bill alone. The older debit stayed settled.',
    'We removed Sprite access. Discovery blocked the next check before a Box request. Ghost retired the T-74 inquiry and preserved the ledger.'
  ];
  const headings=[amount+' <i>to check</i>',amount+' <i>resolved</i>','Refund <i>on hold</i>','$0.00 <i>verified</i>','1¢ <i>mismatch</i>',amount+' <i>reopened</i>','No <i>access</i>'];
  const lines=['A post-cancellation charge, a partial credit and an unsent question for Lantern Radio.',
    'Two credits arrived while the Sprite slept. Fly woke Ghost at '+clock(t.triggered)+'. By '+clock(t.completed)+', the draft was gone.',
    'One refund moved to another month. The ledger remembered which bill it settled.',
    'The original reference returned. Nothing remains to ask for.',
    'One cent separates the charge and its receipt. Ghost stopped the check.',
    'A new receipt and a new charge ID. The amount looks familiar, but the bill is new.',
    'When the Sprite lost access, Ghost retired the inquiry before requesting any files.'];
  headline.innerHTML=block('Fly + Box · Replay · 27 Dec 2026',headings[i],lines[i]);
  stage.innerHTML=`<section class="paper board field-list">
    <div class="board-head"><h2>Seven checks</h2><button class="primary" id="verify-run">${icon('replay')}Recompute</button></div>
    <p class="detail">Recorded in IST · Synthetic USD · Offline replay</p>
    <div class="run-steps">${events.map((ev,k)=>`<button data-check="${k}" aria-pressed="${k===i}"><b>${k+1}</b><span>${runLabels[k]}</span><time>${clock(ev.finished)}</time></button>`).join('')}</div>
    <div class="run-links"><button class="link" id="all-files">${icon('file')}Save run &amp; files</button><button class="link" id="earlier">Earlier trials →</button></div>
   </section>
   <section class="paper board flight" aria-live="polite">
    <div class="board-head"><h2>${runLabels[i]}</h2><span class="tag ${[2,4,6].includes(i)?'neutral':''}">${current.gets} GETs</span></div>
    <p class="detail">${info[i]}</p>
    ${i===1?`<ol class="flight-clock">
      <li><time>${clock(t.sleepBefore)}</time><span>Sprite asleep</span><b>${amount} open</b></li>
      <li><time>${clock(events[1].documents.credits.modified)}</time><span>Box refund file updated</span><b>Version 2</b></li>
      <li><time>${clock(t.triggered)}</time><span>Fly timer fired</span><b>4 files</b></li>
      <li><time>${clock(t.completed)}</time><span>Draft withdrawn</span><b>${usd(current.open)} open</b></li></ol>
      <div class="flight-sum"><span>${later.map(c=>usd(c.cents)).join(' + ')}</span><b>${usd(creditTotal)} refunded</b></div><button class="primary trial-start" id="own-refund">Try your own refunds ${icon('replay')}</button>`:
      i===6?`<div class="wake-log"><div><b>Before</b>T-74 · ${amount} draft</div><div><b>After</b>No draft available</div><div><b>Ledger</b>${current.before===current.after?'Unchanged':'Changed'}</div></div>`:
      `<div id="source-docs"></div>`}
    <div class="run-links"><button class="link" id="evidence-log">${icon('history')}${i===6?'Inspect denial':'Inspect file checks'}</button><button class="link" id="follow-run">${i===6?'Start over':'Next check'} →</button></div>
   </section>
   <p class="detail following">Only check 2 ran on the Fly timer. The other checks were started manually. Box was updated from a separate browser. Access is now disabled. No messages were sent.</p>`;
  if($('source-docs')){
    sourceIndex=[1,3,3,3,2,1][i];
    documentsView(files[i],files[i-1]);
  }
  const go=k=>{
    showCombined(k);
    document.querySelector('[data-check="'+k+'"]').focus({preventScroll:true});
    if(innerWidth<781)stage.querySelector('.flight').scrollIntoView({block:'nearest'});
  };
  for(const control of document.querySelectorAll('[data-check]'))control.onclick=()=>go(Number(control.dataset.check));
  $('follow-run').onclick=()=>go((i+1)%7);
  $('verify-run').onclick=compareRun;
  if(i===1)$('own-refund').onclick=ownRefund;
  $('all-files').onclick=()=>runDownload();
  $('earlier').onclick=()=>{sourceIndex=3;recordIndex=0;spritePage();window.scrollTo(0,0)};
  $('evidence-log').onclick=()=>{
    const delta=current.documents?Object.entries(current.documents):[];
    modal('Check '+(i+1)+' · '+runLabels[i],`<p class="detail">${subtitle[i]}. ${current.successes} successful GETs. ${current.documents?'Ghost checked metadata before and after downloading four specific versions, and matched the content checksums.':'No download was attempted.'}</p>
     <div class="wake-log">${delta.map(([k,v],n)=>`<div><b>${dataNames[n]}</b>${v.revision==='new'?'New version':v.revision==='initial'?'First read':'Same version'} · ${v.sha256.slice(0,12)}…</div>`).join('')}</div>
     <p class="detail">${current.before?'Saved ledger '+(current.before===current.after?'unchanged':'updated')+'. ':''}${current.inquiry?'An unsent inquiry existed at this checkpoint.':'No inquiry available.'} Times in IST. Only synthetic files are included.</p>
     ${i===1?`<div class="wake-log"><div><b>${clock(t.sleepAfter)}</b>Still suspended after the Box edit</div><div><b>${clock(t.asleepAgain)}</b>Asleep again after Fly recorded exit code 0</div></div>`:''}
     <details class="inputs"><summary>Timing and full checksums</summary><pre id="checks-raw"></pre></details>
     <div class="run-links"><button class="link" id="sheet">${icon('file')}Save ${current.documents?'these four files':'refusal record'}</button></div>`,true);
    $('checks-raw').textContent=bytesFor({timing:t,check:current});
    $('sheet').onclick=()=>download('ghost-check-'+(i+1)+'.json',bytesFor(files[i]||current),'application/json');
  };
}
