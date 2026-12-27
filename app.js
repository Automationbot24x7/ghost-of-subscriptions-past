const $ = id => document.getElementById(id);
const stamp = (date, year = true) => new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB',
  {day:'numeric',month:'short',year:year ? 'numeric' : undefined,timeZone:'UTC'});
const paths = {
  next:'M5 12h14m-6-6 6 6-6 6', right:'m9 6 6 6-6 6', down:'m6 9 6 6 6-6',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9.5 9a2.5 2.5 0 1 1 4 2l-1.5 1.4V14m0 2.6v.1',
  sliders:'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z',
  date:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M7 3v4m10-4v4M3 10h18',
  list:'M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1',
  mail:'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2m-2 2 10 7L22 7',
  close:'M6 6l12 12M6 18 18 6', refund:'M20 11v3a4 4 0 0 1-4 4H9M10 4l-6 6 6 6M4 10h11a5 5 0 0 1 5 5',
  card:'M3 5h18v14H3zM3 10h18M7 15h3', ok:'M5 12l5 5 10-10', lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 15v1',
  history:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',
  file:'M6 3h8l4 4v14H6zM9 12h6m-6 4h5M14 3v5h4',
  pause:'M9 5v14M15 5v14', replay:'M4 10a8 8 0 1 1 2 8M4 4v6h6',
  alert:'M12 3 2 21h20zM12 10v4m0 3v.2'
};
function icon(name, size=17) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
}
function logo(id) {
  const marks = {
    aurora:`<rect width="44" height="44" rx="12" fill="#193951"/><path fill="#8bebcf" d="M5 30 18 11h6L12 30Z"/><path fill="#7eb8ff" d="m16 30 10-16 13 16H30l-4-6-4 6Z"/><path fill="#d5fff3" d="m16 30 10-16 3 4-7 12Z"/>`,
    globe:`<rect width="44" height="44" rx="12" fill="#e3eafa"/><circle cx="22" cy="20" r="12" fill="#849fdf"/><path d="m12 23 7-8 4 5 3-3 7 8q-10 8-21-2" fill="#f7fbff"/><path stroke="#435d9a" stroke-width="3" stroke-linecap="round" d="M14 34h16"/><circle cx="25" cy="13" r="1.7" fill="white"/>`,
    pine:`<rect width="44" height="44" rx="12" fill="#e4eee3"/><path fill="#518b72" d="M21 7 12 20h4l-7 9h11v6h4v-6h10l-7-9h4L23 7Z"/><path fill="#216859" d="M22 7v22h12l-7-9h4z"/>`
  };
  return `<svg class="logo" viewBox="0 0 44 44" aria-hidden="true">${marks[id]}</svg>`;
}

// The deterministic stars keep the scene identical across offline runs.
$('sky-dots').innerHTML = Array.from({length:115},(_,j) =>
  `<circle cx="${(j*137+45)%795}" cy="${(j*j*37+28)%249}" r="${[.8,1.1,1.4,1.8,.65][j%5]}" opacity="${[.55,.78,.9,.5][j%4]}"/>`).join('');

const replay = !!payload.samples;
const capture = payload.recording;
const recorded = n => capture?.timeline[n].state;
let step = 0, state = payload.state || recorded(0) || advance(null,payload.samples[0]);
let report = inspect(state), chosen = report.plans[0].id, logOpen = false;
const selected = () => report.plans.find(p=>p.id === chosen);
const labels = {reopened:'Draft reopened',ready:'Draft ready',updated:'Draft updated',withdrawn:'Draft withdrawn',
  active:'Active plan',refunded:'Fully refunded',clear:'No charges',held:'Review paused',unchanged:'Draft unchanged'};
const dot = '<span class="dot"></span>';
const affected = p => report.hold?.issues.some(i=>i.before.plan === p.id || i.after?.plan === p.id);
const status = p => affected(p) ? 'Review paused' : p.open ? 'Needs review' :
  p.gross ? 'Fully refunded' : p.end ? 'No charges' : 'Active plan';
const money = n => `<b>${usd(n)}</b>`;

$('help').innerHTML = icon('help',19)+'<span class="extended">How it works</span>';
$('help').setAttribute('aria-label','How it works');
$('challenge').hidden = !replay;
$('evidence').hidden = !capture;
$('challenge').innerHTML = icon('sliders')+'Test the agent';
$('ledger').innerHTML = icon('list')+'Full ledger';
$('close').innerHTML = icon('close',20);
$('source').innerHTML = icon('file',16)+payload.source+' · Synthetic data · USD';
$('policy').innerHTML = icon('lock',15)+'Drafts only. Nothing is sent.';

function render() {
  report = inspect(state);
  const {asOf, gross, returned, open, hold} = report;
  if (capture) $('evidence').innerHTML=icon('history',14)+'Box replay · v'+(step+1);
  $('cutoff').innerHTML = icon('date',16)+(hold ? 'Reissued' : 'Statement')+' '+dot+' '+stamp(hold?.asOf || asOf);
  $('headline').innerHTML = hold ? 'Review <i>paused</i>' :
    usd(open) + (open ? ' <i>to review</i>' : ' <i>left open</i>');
  const last = report.history.at(-1);
  const prev = report.history.at(-2);
  const delta = returned - (prev?.returned || 0);
  $('explain').innerHTML = hold ? 'A refund changed its reference. No draft was reopened.' :
    !prev ? `${money(gross)} billed after cancellation. ${money(returned)} already refunded.` :
    last.decisions.some(d=>d.action === 'reopened') ? 'A new charge appeared after settlement. <b>Draft reopened.</b>' :
    !open && last.cleared.length ? `The last ${money(delta)} came back. <b>Draft withdrawn.</b>` :
    delta ? `Another ${money(delta)} came back. <b>Draft updated.</b>` :
    `${money(returned)} refunded across ${report.count} transactions.`;
  $('next').innerHTML = !replay ? icon('replay')+'Reload saved report' :
    step < 2 ? 'Check next statement '+icon('next',19) : step === 2 ? 'Test a changed refund '+icon('next') :
    'What if Ghost forgot? '+icon('next');
  $('progress').innerHTML = replay && step < 3 ? `<div aria-hidden="true" class="pips">${[0,1,2].map(i=>`<span class="${i===step?'on':''}"></span>`).join('')}</div> <span>${step+1} of 3</span>` : '';
  if (replay && step >= 2) $('progress').innerHTML = '<button class="plain" id="restart">'+icon('replay')+' Replay</button>';
  if ($('restart')) $('restart').onclick = restart;
  renderCase();
  renderRuns();
}

function renderCase() {
  $('plans').innerHTML = report.plans.map(p => `<button class="plan" data-id="${p.id}" aria-pressed="${p.id === chosen}">${logo(p.id)}
    <span><strong>${p.name}</strong><span class="indicator ${affected(p)?'warn':p.open?'warn':p.gross?'good':''}">${status(p)}</span></span>
    <b>${!affected(p) && p.end ? usd(p.open) : '—'}</b>${icon('right',16)}</button>`).join('');
  const p = selected();
  const relevant = p.charges.filter(c => c.flagged || !p.end);
  const transactions = relevant.flatMap(c=>[c,...c.refunds]).sort(chronological).reverse();
  const rows = transactions.map(e=>{
    const credit = e.cents < 0;
    const description = credit ? 'Refund for ' + e.refundOf : e.flagged ? 'Charge after cancellation' : 'Subscription charge';
    return `<div class="row">
      <span class="symbol ${credit?'paid':e.flagged && e.left?'wait':''}">${icon(credit?'refund':'card')}</span>
      <div><strong>${description}</strong><small>${stamp(e.date)} &nbsp;·&nbsp; <span class="ref">${e.id}</span></small></div>
      <b class="${credit?'good':''}">${usd(e.cents)}</b></div>`;
  }).join('');
  const action = p.draft ? `<button class="primary" id="draft">${icon('mail')}View draft</button>` :
      `<span class="tag ${p.open || !p.end || report.hold?'neutral':''}">${icon(report.hold?'pause':'ok')}${report.hold && !affected(p) ? 'Last verified' : labels[p.action]}</span>`;
  const meta = p.end ? `Service ended ${stamp(p.end)} ${dot} <span class="ref">${p.confirmation}</span>` : 'No cancellation on file';
  const explanation = p.action === 'reopened' ? 'A new charge appeared after the last balance was settled.' : !p.end ? 'These recurring payments stay out of the review total because there is no cancellation confirmation.' :
    p.action === 'withdrawn' ? 'Refunds now cover the December charge. No further action is needed.' :
    p.action === 'updated' ? 'A partial refund reduced the draft to '+usd(p.open)+'.' :
    p.action === 'refunded' ? 'Every charge after cancellation has a matching refund. No draft is needed.' : '';
  $('case').innerHTML = `<div class="action"><div><h2>${p.name}</h2><div class="meta">${meta}</div></div>${action}</div>
    ${affected(p) ? conflict() : explanation ? '<p class="caption">'+explanation+'</p>' : ''}
    <div class="rows">${rows}</div><div class="total"><span>${report.hold?'Last verified balance':p.end?'Still to review':'Included in review'}</span><b>${usd(p.open)}</b></div>`;
  if ($('draft')) $('draft').onclick = showDraft;
}
function conflict() {
  const issue = report.hold.issues[0];
  const from = issue.before.refundOf, to = issue.after?.refundOf;
  return `<div class="caption"><b>${issue.id} changed.</b> ${to ? 'The same ' + usd(-issue.before.cents) +
    ' refund now points to ' + to + ' instead of ' + from + '. Which charge did it cover?' : 'Check the original statement.'}
    Showing verified rows from ${stamp(report.asOf)}.</div>`;
}
function renderRuns() {
  $('runs').innerHTML = `<button class="run-title" aria-expanded="${logOpen}" aria-controls="history"><span>${icon('history',19)}Agent history <span class="dim">${report.count} transactions checked</span></span>${icon('down')}</button>
   <div id="history" ${logOpen?'':'hidden'}>
    ${report.hold?`<div class="run-item"><time>${stamp(report.hold.asOf)}</time><span>Changed reference on ${report.hold.issues[0].id}. Drafts paused.</span></div>`:''}
    ${[...report.history].reverse().map(run=>{
      const decision = run.decisions.find(d=>['ready','updated','withdrawn','reopened'].includes(d.action));
      return `<div class="run-item"><time>${stamp(run.asOf)}</time><span>${decision?labels[decision.action]:'Checked'} · ${usd(run.gross)} billed after cancellation, ${usd(run.returned)} refunded</span><b>${usd(run.open)} open</b></div>`;
    }).join('')}</div>`;
  $('runs').querySelector('button').onclick = e => {
    logOpen = !logOpen;
    e.currentTarget.setAttribute('aria-expanded',logOpen);
    $('history').hidden = !logOpen;
  };
}
function restart() {
  step = 0;
  state = recorded(0) || advance(null,payload.samples[0]);
  chosen = 'aurora';
  logOpen = false;
  render();
}
$('next').onclick = () => {
  if (!replay) return location.reload();
  if (step === 3) return showChallenge(1200,'changed',false);
  step++;
  state = recorded(step) || advance(state,payload.samples[step]);
  chosen = 'aurora';
  render();
};
$('plans').onclick = e => {
  const target = e.target.closest('button');
  if (!target) return;
  chosen = target.dataset.id;
  renderCase();
  const active = $('plans').querySelector('[aria-pressed=true]');
  active.focus({preventScroll:true});
  if (window.innerWidth <= 780) $('case').scrollIntoView({block:'nearest'});
};

function modal(title, content, wide = false) {
  $('title').textContent = title;
  $('body').innerHTML = content;
  $('dialog').classList.toggle('wide',wide);
  $('dialog').showModal();
  $('dialog').scrollTop = 0;
}
$('close').onclick = () => $('dialog').close();
$('dialog').onclose = () => {
  // A close event can be delivered after the next dialog is already open.
  if (!$('dialog').open) $('body').replaceChildren();
};
$('dialog').onclick = e => {
  if (e.target !== $('dialog')) return;
  const b = $('dialog').getBoundingClientRect();
  if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) $('dialog').close();
};
function showDraft() {
  const p = selected();
  if (!p.draft) return;
  modal(labels[p.action], `<div class="meta">${icon('mail')} For ${p.name} ${dot} Preview only</div><p id="letter" class="letter"></p>
    <div class="proof">${usd(p.gross)} charged after cancellation − ${usd(p.returned)} refunded = <b>${usd(p.open)} open</b></div>
    <p class="meta">${icon('lock',15)} Nothing has been sent.</p>`);
  $('letter').textContent = p.draft;
}
$('ledger').onclick = () => {
  const all = report.plans.flatMap(p=>p.charges.flatMap(c=>[c,...c.refunds].map(e=>({e,p,c}))));
  modal('Full ledger',`<p class="detail">${all.length} verified transactions through ${stamp(report.asOf)} · USD</p>
    <div class="proof">${usd(report.gross)} after cancellation − ${usd(report.returned)} in matched refunds = <b>${usd(report.open)} open</b></div>
    <div class="rows">${all.sort((a,b)=>chronological(b.e,a.e)).map(({e,c,p})=>{
      const reason = !p.end ? 'Active' : !c.flagged ? 'Covered' : e.refundOf ? 'Refund for ' + e.refundOf : 'After cancellation';
      return `<div class="row"><span class="symbol ${e.refundOf?'paid':c.flagged?'wait':''}">${icon(e.refundOf?'refund':'card')}</span><div><strong>${p.name}</strong><small>${stamp(e.date)} · ${e.id} · ${reason}</small></div><b class="${e.refundOf?'good':''}">${usd(e.cents)}</b></div>`;
    }).join('')}</div>`);
};
$('help').onclick = () => modal('How it works',`<div class="explainer"><h3>1. Check the service dates</h3><p>The ghost looks for charges posted after the last confirmed day of service. An active plan stays out of the total.</p></div>
  <div class="explainer"><h3>2. Match each refund</h3><p>Each refund must name its original charge on the same plan. Only the remaining amount goes into a request to check the billing.</p></div>
  <div class="explainer"><h3>3. Recheck before asking</h3><p>A partial refund changes the draft. A full refund withdraws it. If an old reference changes, the ghost pauses and shows the discrepancy.</p></div>
  <p class="proof">${replay?'Select “Check next statement” to replay three synthetic statements. Try “Test the agent” to change the numbers yourself.':'This saved report shows one run. Reload after the next check.'} No messages are sent.</p>`);

render();

function showChallenge(initial=1200, kind='changed', remember=false) {
  modal('What if Ghost forgot?',`<p class="detail">Switch memory on or off. Ghost reads the exact same file both ways.</p>
    <div class="trial-box">
      <div class="trial-head"><label for="amount">Amount in USD</label>
        <input id="amount" type="number" inputmode="decimal" min="0.01" max="18" step="0.01" value="${(initial/100).toFixed(2)}"></div>
      <input id="slider" type="range" min="1" max="1800" step="1" value="${initial}" aria-label="Test amount in cents">
    </div>
    <div class="scenarios" role="group" aria-label="Choose a statement">
      <button id="changed">${icon('refund')}Moved refund</button>
      <button id="fresh">${icon('card')}New charge</button>
    </div>
    <div id="bad-amount" role="alert" class="warn" hidden>Enter $0.01 to $18.00 with at most two decimal places.</div>
    <div id="comparison" class="pair">
      <section class="variant receipt">
       <div class="slip-heading">${icon('file',16)} Aurora TV <span id="slip-date"></span></div>
       <div id="slip-content"></div>
       <a class="download" id="save-file" href="">${icon('file',15)}Download statement</a>
      </section>
      <section class="variant" id="decision">
        <button id="memory" role="switch" aria-label="Use saved history"><span>Memory <b id="mode"></b></span><span class="switch" aria-hidden="true"></span></button>
        <div id="outcome" aria-live="polite" aria-atomic="true"></div>
      </section>
    </div>
    <div class="trial-bottom"><span>Local test · Synthetic data · No mail sent</span>
      <button class="link" id="reset-test">${icon('replay',15)}Reset</button></div>`, true);
  const amount = $('amount'), slider = $('slider');
  let trial;
  function decide() {
    // The toggle does not replace the input or touch the recorded Box history.
    const report = remember ? trial.after : trial.before;
    const p = report.plans.find(p=>p.id==='aurora');
    const issue = report.hold?.issues[0];
    const charge = report.questions.find(q=>q.plan===p.id);
    const lastPaid = trial.history.at(-1);
    $('memory').setAttribute('aria-checked',String(remember));
    $('mode').textContent = remember ? 'on' : 'off';
    $('decision').classList.toggle('stop',!!issue);
    const reason = issue
      ? `Yesterday this refund covered <b>December</b>. Today it points to <b>October</b>. Ghost keeps the last verified balance of ${money(p.open)}.`
      : remember
        ? `The old refunds still match. <b>${charge.id}</b> is new. Ghost asks about that charge alone.`
        : `Today’s file leaves ${money(p.open)} open on <b>${charge.id}</b>. Turn on memory to check the earlier statements.`;
    $('outcome').innerHTML=`<h3 class="verdict ${issue?'warn':'good'}">${icon(issue?'pause':'mail',20)}${issue?'On hold · no draft':labels[p.action]}</h3>
      <p>${reason}</p>
      ${p.draft ? '<details><summary>Read the draft</summary><p id="trial-letter"></p></details>' :
        `<details><summary>Compare the evidence</summary><p>${issue.id} · ${usd(issue.before.cents)}<br>${stamp(lastPaid.asOf,false)} → ${issue.before.refundOf} · December<br>${stamp(report.hold.asOf,false)} → ${issue.after.refundOf} · October</p><p>Which charge did that refund cover? Ghost waits for a corrected statement.</p></details>`}`;
    if (p.draft) $('trial-letter').textContent = p.draft;
  }
  function run() {
    for(const id of ['fresh','changed']) $(id).setAttribute('aria-pressed',String(kind===id));
    const valid = !!amount.value && amount.validity.valid;
    $('bad-amount').hidden=valid;
    $('comparison').hidden=!valid;
    amount.setAttribute('aria-invalid',String(!valid));
    if (!valid) return;
    const cents = Math.round(amount.valueAsNumber * 100);
    slider.value = cents;
    slider.setAttribute('aria-valuetext',usd(cents));
    trial = memoryTrial(payload.samples,cents,kind);
    const plan = trial.before.plans.find(p=>p.id==='aurora');
    const entry = trial.latest.entries.at(-1);
    const owner = entry.refundOf && plan.charges.find(c=>c.id===entry.refundOf);
    $('slip-date').textContent = stamp(trial.latest.asOf);
    $('slip-content').innerHTML=`<small>Appears unpaid</small><span class="number">${usd(plan.open)}</span>
      <div class="line-item"><strong>${owner?'Refund':'Charge'} ${entry.id}</strong>${money(entry.cents)}</div>
      <small>${owner?'Applied to '+owner.id+' · '+stamp(owner.date):'Posted '+stamp(entry.date)}</small>`;
    // An immutable data URL exposes only the selected synthetic statement.
    const file = $('save-file');
    file.href='data:application/json;charset=utf-8,'+encodeURIComponent(trial.document);
    file.download='ghost-'+kind+'-'+cents+'.json';
    decide();
  }
  amount.oninput = run;
  slider.oninput = () => {
    amount.value = (Number(slider.value)/100).toFixed(2);
    run();
  };
  for (const id of ['changed','fresh']) $(id).onclick=()=>{kind=id;run()};
  $('memory').onclick=()=>{remember=!remember;decide()};
  $('reset-test').onclick=()=>{
    remember=false;kind='changed';amount.value='12.00';run();amount.focus();
  };
  run();
}
$('challenge').onclick = () => showChallenge();

// A static link such as #memory=743 opens a synthetic test in cents.
function openTestLink() {
  const m=location.hash.match(/^#memory=([1-9]\d{0,3})$/);
  if (replay && m && Number(m[1])<=1800 && !$('dialog').open) showChallenge(Number(m[1]));
}
window.addEventListener('hashchange',openTestLink);
openTestLink();

$('evidence').onclick = () => {
  if (!capture) return;
  const events=capture.timeline.map(({state,time},i)=>{
    const r=inspect(state), plan=r.plans.find(p=>p.id==='aurora');
    const note = r.hold ? 'AR-01 moved from A-12 to A-10' :
      i===2 ? 'Sprite resumed · '+usd(r.open)+' open' :
      r.count+' rows · '+usd(r.open)+' open';
    return `<div class="row run-version ${i===step?'selected-version':''}">
      <span class="symbol ${r.hold?'wait':'paid'}">v${i+1}</span>
      <div><strong>${r.hold?'Reference changed':labels[plan.action]}</strong><small>${note}</small></div>
      <span class="ref">${time}</span></div>`;
  }).join('');
  modal('One Box file, four versions',`<p class="detail">This offline replay uses decisions saved by a Fly Sprite. Each time the synthetic statement changed, the agent downloaded it through the Box connector.</p>
    <div class="meta">${icon('date',15)} ${capture.timeline[0].day} · Check times in IST</div>
    <div class="rows">${events}</div>
    <div class="proof">Reading v1 twice left the draft unchanged. The Sprite slept after v2 and remembered the draft when it woke up.${capture.denied?' After access was removed, the next check failed safely.':''}</div>
    <p class="meta">“Test the agent” runs a separate local comparison.</p>`);
};
