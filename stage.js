// The front page is a local experiment. The two replay views use saved decisions.
if (replay) {
  const hero=document.querySelector('.hero'),intro=document.querySelector('.intro');
  const original=document.querySelector('main');
  const create=(tag,cls)=>{const el=document.createElement(tag);el.className=cls;return el};
  const stage=create('main','wrap studio'),headline=create('div','story');
  hero.append(headline);
  original.before(stage);
  const menu=create('div','wrap chapters');
  const titles={move:'Move a refund',sprite:'Fly + Box',examples:'Case files',statements:'Statements'};
  menu.innerHTML=Object.entries(titles).map(([k,title])=>`<button data-tab="${k}">${title}</button>`).join('');
  document.querySelector('header').after(menu);
  menu.setAttribute('role','group');
  menu.setAttribute('aria-label','Choose a view');
  const statusLine=create('span','source-note');
  statusLine.innerHTML=icon('lock',14)+' Synthetic data';
  document.querySelector('.tools').prepend(statusLine);
  const exampleBook=casebook();
  let tab='move',value=743,memoryOn=true,slot='dec',corrected=false,extra=false,recordIndex=0,example=0,sourceIndex=0;
  let readCurrent=null;
  const block=(small,big,explain)=>`<div class="kicker">${small}</div><h1>${big}</h1><p>${explain}</p>`;
  const download=(file,content,type='text/plain')=>{
    const a=document.createElement('a');
    a.download=file;
    a.href='data:'+type+';charset=utf-8,'+encodeURIComponent(content);
    a.click();
  };
  const packetBar=()=>`<div class="packet-bar"><button class="primary" id="brief">${icon('mail')}Review inquiry</button>
     <button class="link" id="export">${icon('file')}Save copy</button></div>`;
  function liveBrief(){
    if(!readCurrent)return null;
    const current=readCurrent();
    if(!current || current.hold)return null;
    const plan=inspect(current).plans.find(p=>p.draft);
    return plan?inquiry(current,plan.id):null;
  }
  function saveBrief(){
    const brief=liveBrief();
    if(brief)download('ghost-inquiry.txt',brief);
  }
  function bindBrief(){
    if(!$('brief'))return;
    $('brief').onclick=()=>{
      const brief=liveBrief();
      if(!brief)return;
      const snapshot=readCurrent(),p=inspect(snapshot).plans.find(item=>item.draft);
      const rows=p.charges.filter(c=>c.flagged).map(c=>`<div class="memo-row">
        <b>${c.id}</b><span>${stamp(c.date)}${c.receipt?' · '+c.receipt:''}<small>${c.refunds.map(r=>stamp(r.date)+' · '+usd(r.cents)+' ('+r.id+')').join(' · ')||'No refunds'}</small></span>
        <span>${usd(c.cents)}</span><strong>${usd(c.left)}</strong></div>`).join('');
      modal('Your billing inquiry',`<div class="memo-header"><div>${p.name} · ${p.confirmation}<small>Last service day · ${stamp(p.end)}</small></div><b>${usd(p.open)} to check</b></div>
       <div class="memo-row titles"><span>ID</span><span>Refunds applied to this bill</span><span>Billed</span><span>Open</span></div>${rows}
       <p class="detail memo-total">${usd(p.gross)} billed after cancellation − ${usd(p.returned)} credited = <b>${usd(p.open)}</b></p>
       <p class="detail">Refund IDs and bill IDs are independent. Each credit is listed under the bill it settled.</p><h3>Draft for review</h3><p id="brief-text"></p>
       <div class="proof">Check the service period, the cancellation date and any later credits. Simulated billing date · ${stamp(snapshot.last.asOf)}. Saved copies cannot update themselves.</div>
       <div class="packet-bar"><button class="primary" id="inside-save">${icon('file')}Save a copy</button><small>Unsent · Synthetic USD example</small></div>`,true);
      $('brief-text').textContent=p.draft;
      $('inside-save').onclick=saveBrief;
    };
    $('export').onclick=saveBrief;
  }
  function experiment(){
    const f=comparisonFiles(payload.samples,value);
    const settled=[payload.samples[0],f.revised,f.base].reduce(advance,null);
    const current=extra?f.fresh:slot==='oct'?f.changed:corrected?{...f.base,asOf:'2027-01-07'}:f.base;
    let prior=settled;
    if(corrected&&!extra&&slot==='dec')prior=advance(prior,f.changed);
    return {current,state:advance(memoryOn?prior:null,current)};
  }
  function headlineExperiment(){
    headline.innerHTML=block('Local test · Would you ask for',usd(value)+' <i>back?</i>',
       'Aurora TV refunded December. What happens if that same refund moves to October?');
  }
  function movePage(){
    headlineExperiment();
    stage.innerHTML=`<div class="paper board">
      <div class="board-head"><div>${logo('aurora')}<div><h2>Aurora TV</h2><small>Service ended 31 Oct · AT-731</small></div></div>
        <label class="unit">USD <input id="stake" type="number" inputmode="decimal" aria-label="Refund amount in USD" min="0.01" max="18" step="0.01" value="${(value/100).toFixed(2)}"></label></div>
      <div class="track" id="track">
       <button class="month" id="oct"><strong>October</strong><small>A-10 · Before cancellation</small><span class="drop">Move here</span></button>
       <button class="month" id="dec"><strong>December</strong><small>A-12 · After cancellation</small><span class="drop">Move here</span></button>
       <button class="credit" id="credit" aria-label="Move refund to October">${icon('refund')}<b id="chip-value"></b><span>⠿</span></button>
      </div>
      <p id="move-hint">Drag the refund or tap a month.</p>
      <div class="board-foot"><button id="new-bill" class="primary">${icon('card')}Try a new charge</button>
        <button id="start-over" class="link">${icon('replay')}Reset</button></div>
      </div>
      <section class="paper decision-card" id="result">
        <div class="board-head"><h2>Ghost’s decision</h2><button id="remember" role="switch" aria-label="Use saved history"><span id="remember-label"></span><span class="switch"></span></button></div>
        <div id="verdict" aria-live="polite" aria-atomic="true"></div>
      </section>
      <button class="paper jump-run" id="jump-run"><span>${icon('history',20)} <span>While Ghost slept <b>Two refunds arrived in Box</b></span></span><strong>See the $49.78 draft disappear →</strong></button>
      <section class="paper compare-line" id="file-row"><span>${icon('file')}<b id="doc-name"></b> <small id="doc-size"></small></span>
        <button class="link" id="download-current">Download statement ${icon('down')}</button>
      </section>`;
    $('jump-run').onclick=()=>{navigate('sprite');window.scrollTo(0,0)};
    const valid=()=>$('stake').value!==''&&$('stake').validity.valid;
    readCurrent=()=>valid()?experiment().state:null;
    function refresh(){
      const ready=valid();
      $('stake').setAttribute('aria-invalid',String(!ready));
      for(const key of ['new-bill','oct','dec','credit','remember'])$(key).disabled=!ready;
      $('file-row').hidden=!ready;
      if(!ready){
        $('verdict').innerHTML='<p class="caption">Enter a refund from $0.01 to $18.00, to the nearest cent.</p>';
        return;
      }
      const {current,state}=experiment(),r=inspect(state);
      const p=r.plans.find(p=>p.id==='aurora');
      const fresh=extra, moved=slot==='oct', hold=!!r.hold, label=hold?'On hold · no draft':
        p.draft?(p.action==='reopened'?'Draft reopened':'Draft ready'):
        corrected&&memoryOn?'Correction verified':memoryOn?'Draft withdrawn':'Settled';
      $('remember').setAttribute('aria-checked',String(memoryOn));
      $('remember-label').textContent='Memory '+(memoryOn?'on':'off');
      $('chip-value').textContent=usd(value)+' refund';
      $('credit').setAttribute('aria-label','Move refund to '+(moved?'December':'October'));
      $('track').classList.toggle('left',moved);
      for(const m of ['oct','dec'])$(m).setAttribute('aria-pressed',String(m===slot));
      $('move-hint').textContent=moved?'Tap December to restore the original reference.':fresh?'A separate January charge just arrived.':'Drag the refund to October or tap the month.';
      $('new-bill').innerHTML=icon('card')+(fresh?'Remove new charge':moved?'Restore & add a new charge':'Try a new charge');
      $('new-bill').setAttribute('aria-pressed',String(extra));
      const reason=hold
        ? `Refund <b>AR-01</b> covered December yesterday. Today it points to October. Ghost keeps your verified balance at <b>$0.00</b> until that changes. Switch memory off to see why it matters.`
        : fresh ? `The refunds still cover December. This ${money(value)} charge has a new ID, <b>A-01</b>. Only the January bill belongs in your inquiry.`
        : moved ? `Without the earlier statement, December looks ${money(value)} short. <b>Turn memory on</b> to see what this file leaves out.`
        : corrected&&memoryOn ? 'The 7 January correction links AR-01 back to December. The hold is cleared. There’s nothing left to ask for.'
        : `The December charge is fully covered. Move its final ${money(value)} refund to October to see whether Ghost reopens the draft.`;
      const evidence=fresh?['New debit','A-01 · January',usd(value)]:moved&&memoryOn?
        ['Refund AR-01','A-12 → A-10',usd(value)]:['December bill','$18.00 − '+usd(1800-(moved?value:0)),usd(r.open)];
      $('result').classList.toggle('holding',hold);
      $('verdict').innerHTML=`<div class="ruling">${icon(hold?'pause':p.draft?'mail':'ok',22)}${label}</div>
        <p>${reason}</p><div class="sumline"><span>${evidence[0]}</span><b>${evidence[1]}</b><strong>${evidence[2]}</strong></div>
        ${p.draft&&memoryOn?packetBar():p.draft?'<small>Preview only. Restore history before exporting.</small>':
          `<span class="no-send">${icon('lock',14)}${hold?'Inquiry paused. No export available.':'No inquiry needed. Nothing sent.'}</span>`}`;
      $('doc-name').textContent='Simulated · '+stamp(current.asOf);
      $('doc-size').textContent=new TextEncoder().encode(JSON.stringify(current,null,2)+'\n').length+' bytes · Memory never changes this file';
      bindBrief();
    }
    const place=m=>{
      corrected=slot==='oct'&&m==='dec';
      slot=m;extra=false;refresh();
    };
    $('download-current').onclick=()=>{
      if(valid())download('ghost-'+(extra?'fresh':slot==='oct'?'changed':'settled')+'-'+value+'.json',
        JSON.stringify(experiment().current,null,2)+'\n','application/json');
    };
    $('oct').onclick=()=>place('oct');$('dec').onclick=()=>place('dec');
    $('remember').onclick=()=>{memoryOn=!memoryOn;refresh()};
    $('new-bill').onclick=()=>{extra=!extra;slot='dec';corrected=false;refresh()};
    $('start-over').onclick=()=>{
      value=743;memoryOn=true;slot='dec';corrected=false;extra=false;
      $('stake').value='7.43';headlineExperiment();refresh();
    };
    $('stake').oninput=()=>{
      if(valid()){value=Math.round($('stake').valueAsNumber*100);headlineExperiment()}
      refresh();
    };
    const chip=$('credit');
    let pointer=null,from=0,dx=0;
    chip.onpointerdown=e=>{
      if(e.button!==0)return;
      pointer=e.pointerId;from=e.clientX;dx=0;chip.setPointerCapture(pointer);
      chip.classList.add('moving');
    };
    chip.onpointermove=e=>{
      if(pointer!==e.pointerId)return;
      dx=e.clientX-from;
      const range=$('track').clientWidth/2;
      const shift=slot==='oct'?Math.max(0,Math.min(range,dx)):Math.min(0,Math.max(-range,dx));
      chip.style.transform='translateX('+shift+'px)';
    };
    const release=()=>{pointer=null;chip.classList.remove('moving');chip.style.transform=''};
    chip.onpointercancel=release;
    chip.onpointerup=e=>{
      if(pointer!==e.pointerId)return;
      const b=$('track').getBoundingClientRect();
      release();
      place(Math.abs(dx)<6?(slot==='oct'?'dec':'oct'):e.clientX<b.x+b.width/2?'oct':'dec');
    };
    chip.onclick=e=>{if(!e.detail)place(slot==='oct'?'dec':'oct')};
    chip.onkeydown=e=>{
      if(['ArrowLeft','ArrowRight'].includes(e.key)){
        e.preventDefault();place(e.key==='ArrowLeft'?'oct':'dec');
      }
    };
    refresh();
  }

  function documentsView(files,previous){
    const rows=files[sources[sourceIndex]].rows;
    const names=['Services','Charges','Receipts','Refunds'];
    const vendor=k=>providers[k]+(k.startsWith('press')?' · '+k:'');
    const label=r=>r.refundOf?'Refund for '+r.refundOf:r.receipt?'Receipt '+r.receipt:
      r.plan?'Receipt':r.end?'Ended '+stamp(r.end):'Active plan';
    $('source-docs').innerHTML=`<div class="doc-tabs">${sources.map((k,i)=>`<button data-source="${i}" aria-pressed="${sourceIndex===i}">${names[i]}</button>`).join('')}</div>
       ${rows.length?rows.map(r=>{
         const before=previous?.[sources[sourceIndex]].rows.find(e=>e.id===r.id);
         const diff=before&&JSON.stringify(before)!==JSON.stringify(r);
         return `<div class="doc-item"><div><b>${r.plan?r.id:vendor(r.id)}</b> · ${label(r)}<small>${r.plan?vendor(r.plan)+' · '+stamp(r.date):r.confirmation||'No end date'}</small>
          ${diff&&r.refundOf?`<small class="warn">Previously linked to ${before.refundOf}</small>`:''}</div>${r.plan?money(r.refundOf?-r.cents:r.cents):''}</div>`;
       }).join(''):'<p class="detail">No refunds posted.</p>'}
       <button id="get-doc" class="link">${icon('file')}Save ${names[sourceIndex].toLowerCase()} JSON</button>`;
    for(const item of document.querySelectorAll('[data-source]'))item.onclick=()=>{
      sourceIndex=Number(item.dataset.source);
      documentsView(files,previous);document.querySelector('[data-source="'+sourceIndex+'"]').focus({preventScroll:true});
    };
    $('get-doc').onclick=()=>download(sources[sourceIndex]+'.json',JSON.stringify(files[sources[sourceIndex]],null,2)+'\n','application/json');
  }
  const runBytes=folder=>bytesFor({...folder,trace:payload.trace,manifest:payload.manifest});
  function challengeReplay(){
    modal('Recompute the Sprite run',`<p class="detail">Start with empty memory. Rebuild each decision from the four saved documents. Try changing one byte in a local copy.</p>
      <div class="lab-picker" role="group" aria-label="Test the saved run">
       <button data-trial="saved">As recorded</button>
       <button data-trial="reference">Change one ID</button>
       <button data-trial="receipt">Add 1¢ to receipt</button>
      </div>
      <div id="lab-outcome" aria-live="polite" aria-atomic="true"></div>
      <div class="lab-saves"><button class="link" id="save-trial">${icon('file')}Save this copy</button>
        <button class="link" id="show-trace">${icon('history')}Inspect trace</button></div>
      <section id="trace-box" hidden><pre id="lab-trace"></pre></section>
      <p class="proof">Offline comparison of saved inputs, states, trace and this build’s decision code. The hashes show changes to this copy. They cannot authenticate Fly or Box.</p>`,true);
    const engine=$('agent-code').textContent.split('\n// end of decision engine\n')[0].slice(1);
    const target=$('lab-outcome'),controls=[...document.querySelectorAll('[data-trial]')];
    const original=payload.folder;
    let serial=0;
    const verdict=state=>{
      if(!state)return 'Stopped';
      const report=inspect(state);
      return report.hold?'On hold':report.open?'Ask '+usd(report.open):report.history.at(-1).resumed?'Hold cleared':
        report.plans[0].action==='withdrawn'?'Withdrawn':'Settled';
    };
    $('show-trace').onclick=()=>{
      const box=$('trace-box');box.hidden=!box.hidden;
      $('show-trace').textContent=box.hidden?'Inspect trace':'Hide trace';
      if(!box.hidden)box.scrollIntoView({block:'nearest'});
    };
    async function run(trial){
      const id=++serial;
      for(const b of controls)b.setAttribute('aria-pressed',String(b.dataset.trial===trial));
      $('save-trial').disabled=true;
      target.textContent='Checking the documents…';
      const copy=trialCopy(original,trial);
      let result;
      try{result=await recomputeRun(copy,payload.trace,engine,payload.manifest)}
      catch{
        if(id===serial)target.textContent='Verification unavailable. Open the downloaded demo locally or run node verify.mjs from source.';
        return;
      }
      if(id!==serial || !target.isConnected)return;
      const {ok,results,code,log}=result;
      const first=results.findIndex(row=>!row.match || row.changed.length);
      const clean=ok?'All four decisions match':first<0?'Run differs from release':'Check '+(first+1)+' differs';
      const info=!code?'Decision code differs from the recorded build.':!log?'The saved trace has changed.':
        trial==='reference'?'F-72 now points to T-72 instead of T-71. With the refund back on December’s bill, there’s no hold to clear.':
        trial==='receipt'?'Receipt R-72 now exceeds charge T-72 by one cent. Ghost stops before preparing a draft.':
        ok?'16 input hashes and four complete states match. The late refund withdrew the draft.':'The saved evidence differs from its manifest.';
      target.innerHTML=`<div class="lab-result ${ok?'':'warned'}">${icon(ok?'ok':'pause',22)}<div><strong>${clean}</strong><p>${info}</p></div></div>
       <div class="lab-list"><div><span>Check</span><span>Recorded</span><span>Recomputed</span></div>${original.runs.map((run,i)=>{
          const row=results[i],bad=row&&(!row.match||row.changed.length);
          return `<div class="${bad?'different':''}"><b>${i+1}</b><span>${verdict(run.state)}</span><span>${row?verdict(row.computed):'Skipped'}</span></div>`;
        }).join('')}</div>`;
      $('lab-trace').textContent=payload.trace+'\nSHA-256 · Current decision code\n'+result.manifest.engine+
        '\n\nSHA-256 · Check 3 in this copy\n'+JSON.stringify(result.manifest.checkpoints[2].inputs,null,2)+
        '\n\nSHA-256 · Check 3 as recorded\n'+JSON.stringify(payload.manifest.checkpoints[2].inputs,null,2);
      $('save-trial').disabled=false;
      $('save-trial').onclick=()=>download('ghost-'+trial+'.json',runBytes(copy),'application/json');
    }
    for(const b of controls)b.onclick=()=>run(b.dataset.trial);
    run('saved');
  }
  async function wakePage(){
    const {automation:a,trial:w,suspended}=payload.wake;
    const clock=t=>t.slice(-12,-4);
    modal('A scheduled wake',`<p class="detail">Separate Fly trial · 27 Dec 2026 · IST. The Sprite read four synthetic files from its own disk. The late refund was in place before sleep. No Box calls.</p>
      <div class="wake-log">
      <div><b>${clock(w.seeded)}</b>Inquiry opened for ${usd(w.open)}</div>
      <div><b>${clock(suspended)}</b>Fly reported the Sprite suspended</div>
      <div><b>${clock(a.triggered)}</b>Fly triggered the scheduled command</div>
      <div><b>${clock(a.finished)}</b>Draft withdrawn · ${usd(w.remaining)} open</div></div>
      <div id="wake-out" aria-live="polite">Rebuilding the saved ledger…</div>
      <div class="lab-saves"><button class="link" id="wake-save">${icon('file')}Save timing &amp; hashes</button></div>
      <p class="proof">The operator staged the files and set the schedule. Fly ran the check without a manual resume. The temporary schedule was removed after this test. Timing comes from a redacted Fly CLI record.</p>`,true);
    const out=$('wake-out');
    $('wake-save').onclick=()=>download('ghost-wake.json',bytesFor(payload.wake),'application/json');
    try{
      const [first,second]=newFolder(w.cents);
      const prior=reconcile(null,first),latest=reconcile(prior,second);
      const expected=await digest(JSON.stringify(prior,null,2)),after=await digest(JSON.stringify(latest,null,2));
      const ok=expected===w.before && w.before===w.recovered && after===w.after &&
        w.engine===payload.manifest.engine && inspect(prior.state).open===w.open &&
        inspect(latest.state).plans[0].action==='withdrawn' && inspect(latest.state).open===0 && a.exitCode===0;
      if(!ok)throw new Error();
      out.innerHTML=`<div class="lab-result">${icon('ok',21)}<div><strong>Both saved states match</strong>
        <p>${usd(w.cents)} billed − $10.01 credited − ${usd(w.open)} refunded = $0.00. The history recovered on wake matches the ledger from before sleep.</p></div></div>`;
    }catch{out.textContent='Could not verify the saved states. Inspect the downloaded record and source.'}
  }
  /*RUN_VIEW*/
  function spritePage(){
    const {runs,denied}=payload.folder;
    const {files,state}=runs[recordIndex],report=inspect(state);
    const balance=usd(inspect(runs[0].state).open);
    headline.innerHTML=block('Saved Sprite run · Box · 27 Dec 2026',[balance+' <i>to check</i>','' + usd(report.open)+' <i>left open</i>','Review <i>paused</i>',usd(report.open)+' <i>verified</i>'][recordIndex],
      'Did the late refund really cancel the inquiry? Recompute every decision from the files.');
    readCurrent=()=>runs[recordIndex].state;
    const decisions=['Draft ready','Draft withdrawn','Refund on hold','Hold cleared'];
    const explain=[
      'The cancellation and receipt agree. The December debit was $54.63 and $10.01 came back. Check the remaining '+balance+'.',
      'After resuming, Ghost matched the final '+balance+' to T-72. The inquiry disappeared.',
      'F-72 now points to November’s T-71. That same refund already settled T-72. Ghost keeps the verified $0.00 balance and pauses.',
      'The corrected record restores F-72 to T-72. No balance remains and the hold is lifted.'
    ];
    stage.innerHTML=`<div class="paper board">
      <div class="board-head"><h2>Four checks</h2><button class="primary" id="recompute">${icon('replay')}Recompute</button></div>
      <p class="detail">Check times in IST · Saved results only</p>
      <div class="sequence">${runs.map((r,i)=>`${i===1?'<div class="sleep">'+icon('history',14)+' 09:41:12 · Suspended. Operator resumed the Sprite.</div>':''}
         <button class="run-pick" data-event="${i}" aria-pressed="${i===recordIndex}"><span class="symbol">${i+1}</span><strong>${decisions[i]}</strong><span class="ref">${r.stamp.split(', ')[1].split(' ')[0]}</span></button>`).join('')}</div>
      <p class="detail end-proof">${icon('lock',16)}${denied.slice(-12,-4)} · Sprite access removed. Discovery stopped the check before any Box request.</p>
      <button class="link" id="get-run">${icon('file')}Save run &amp; hashes</button>
      </div>
      <section class="paper board"><div class="board-head"><h2>Lantern Radio</h2><span class="tag ${report.hold?'neutral':''}">${decisions[recordIndex]}</span></div>
        <p class="detail">${explain[recordIndex]}</p>${report.plans.some(p=>p.draft)?packetBar():''}
        <div class="sim-clock">Simulated billing dates · Through ${stamp(files.credits.asOf)}</div><div id="source-docs"></div>
      </section>
      <p class="detail following">A test publisher staged the refund before sleep. An operator resumed the Sprite for three automatic checks and the publisher changed the credit file between them. This replay runs offline with no Box access.</p>
      <div class="paper compare-line"><div><b>What if nobody wakes the Sprite?</b><p class="detail">Separate scheduled test · Local files on Fly · No Box access</p></div>
      <button id="wake-test" class="primary">${icon('history')}Check the ${usd(payload.wake.trial.open)} draft</button></div>`;
    $('wake-test').onclick=wakePage;
    for(const pick of document.querySelectorAll('[data-event]'))pick.onclick=()=>{
      recordIndex=Number(pick.dataset.event);sourceIndex=3;spritePage();
      document.querySelector('[data-event="'+recordIndex+'"]').focus({preventScroll:true});
      if(innerWidth<781)stage.querySelector('section').scrollIntoView({block:'nearest'});
    };
    $('recompute').onclick=challengeReplay;
    $('get-run').onclick=()=>download('ghost-sprite-run.json',runBytes(payload.folder),'application/json');
    documentsView(files,runs[recordIndex-1]?.files);
    bindBrief();
  }
  function exampleResult(){
    const [a,b]=exampleBook[example].files;
    return reconcile(reconcile(null,a),b).state;
  }
  function examplesPage(){
    const {files}=exampleBook[example];
    headline.innerHTML=block('Local cases · Simulated dates · USD','12 <i>case files</i>','From a single missing cent to two plans with the same name. Inspect each source and the decision it changes.');
    let current,problem;
    try{current=exampleResult()}catch(e){problem=e.message}
    readCurrent=()=>current?exampleResult():null;
    const r=current?inspect(current):null;
    const issues=r?.hold?.issues, draft=r?.plans.find(p=>p.draft);
    const old=inspect(reconcile(null,files[0]).state);
    const title=problem?'Check stopped':issues?'Review paused':draft?'Review '+usd(r.open):old.open?'Draft withdrawn':'Nothing open';
    const info=problem?problem+'. Verify the documents before preparing an inquiry.':
        issues?issues[0].id+(issues[0].after?' changed its reference.':' is missing from the latest statement.')+' The earlier evidence is preserved.':
        draft?'Ask about '+r.questions.map(q=>q.id).join(', ')+' only. The remaining amount is '+usd(r.open)+'.':
        r.gross?'Every debit after cancellation has been fully credited.':'The bill falls within the confirmed service period.';
    stage.innerHTML=`<div class="paper board">
      <div class="board-head"><h2>Choose a case</h2><span class="tag neutral">${example+1} / 12</span></div>
      <div class="case-menu">${exampleBook.map((ex,i)=>`<button data-case="${i}" aria-pressed="${i===example}"><span>${String(i+1).padStart(2,'0')}</span>${ex.title}</button>`).join('')}</div>
      </div>
      <section class="paper board"><div class="board-head"><h2>${old.plans[0].name}</h2><span class="tag ${(problem||issues)?'neutral':''}">${title}</span></div>
      <p class="detail">${info}</p>
      <div class="sumline"><span>Previously open</span><strong>${usd(old.open)}</strong></div>
      ${draft?packetBar():''}
      <div id="source-docs"></div>
      <details class="inputs"><summary>Both statements</summary><pre id="raw-input"></pre></details></section>`;
    $('raw-input').textContent=JSON.stringify(files,null,2);
    for(const option of document.querySelectorAll('[data-case]'))option.onclick=()=>{
      example=Number(option.dataset.case);
      sourceIndex=[3,3,0,1,1,0,2,3,0,1,3,3][example];examplesPage();
      document.querySelector('[data-case="'+example+'"]').focus({preventScroll:true});
      if(innerWidth<781)stage.querySelector('section').scrollIntoView({block:'nearest'});
    };
    documentsView(files[1],files[0]);
    bindBrief();
  }
  function navigate(key){
    tab=key;
    for(const button of menu.children)button.setAttribute('aria-pressed',String(button.dataset.tab===key));
    const old=key==='statements';
    document.body.classList.toggle('judging',!old);
    intro.hidden=!old;
    original.hidden=!old;
    stage.hidden=old;headline.hidden=old;
    $('challenge').hidden=!old;
    statusLine.hidden=old;
    $('source').innerHTML=icon('file',16)+(old?payload.source:tab==='sprite'?'Recorded Sprite run':'Local experiment')+' · Synthetic data · USD';
    readCurrent=null;
    if(old){stage.replaceChildren();restart()}
    else if(key==='move')movePage();
    else if(key==='sprite'){sourceIndex=3;showCombined(1)}
    else {sourceIndex=3;examplesPage()}
  }
  for(const b of menu.children)b.onclick=()=>navigate(b.dataset.tab);
  const previousHelp=$('help').onclick;
  $('help').onclick=()=>{
    if(tab==='statements')return previousHelp();
    modal('What does Ghost check?',`<div class="explainer"><h3>Start with a cancellation</h3><p>Ghost matches service dates, charges, receipts and credits. A late debit is a reason to check the service period.</p></div>
     <div class="explainer"><h3>Try moving one refund</h3><p>Drag the refund or use the arrow keys. Turn memory off to see the very same statement without its history. Only the local comparison changes.</p></div>
     <div class="explainer"><h3>Try a new charge</h3><p>This restores the original refund and adds a January bill. You can save an inquiry for that bill alone. No messages are sent.</p></div>
     <p class="proof">Fly + Box opens the scheduled run. Earlier trials are available below the timeline. Case files use local calculations. Statements replays the earlier single-file run.</p>`);
  };
  navigate(location.hash==='#sprite'?'sprite':location.hash==='#cases'?'examples':/^#(statements|memory=)/.test(location.hash)?'statements':'move');
}
