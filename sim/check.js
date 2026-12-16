/* The module check for "Good quality, wrong number", in certification style. Designed and written by Zulqar Nayen.
   Six questions and one hands-on task (lab.html?mode=task in a full-screen frame), ten points, eight to pass.
   No feedback until the learner submits. Every word of the items comes from lines.js (CHECK); server labels from LABELS
   (?rel=r2 shows release 8.1). State lives in sessionStorage ('gqwn-check'), so a reload keeps the learner's place.
   The task reports back with postMessage({type:'gqwn-task', points, rows}) and sessionStorage['gqwn-task'].
   Flags: ?qa=1 (window.QA, QA.autoplay('check', {score:'pass'|'fail'})), &mute=1 and &fast=1 (passed on to the task). */
(function () {
  'use strict';
  const q = new URLSearchParams(location.search);
  const QAON = q.get('qa') === '1', EMBED = window.parent !== window;
  if (QAON) window.QA = window.QA || {};
  const LN = window.LINES, C = LN.CHECK, R = C.report;
  const LB = window.LABELS || {}, REL = LB[q.get('rel')] && q.get('rel') !== 'current' ? q.get('rel') : (LB.current || 'r1'), LBL = LB[REL] || {};
  const lab = (s) => String(s == null ? '' : s).replace(/\[\[(\w+)\]\]/g, (m, k) => (LBL[k] != null ? LBL[k] : k));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const T = (s) => esc(lab(s));
  const $ = (s, r) => (r || document).querySelector(s);
  const KEY = 'gqwn-check', TKEY = 'gqwn-task';
  const ITEMS = C.items, NQ = ITEMS.length, TASK = C.task, TASKPTS = TASK.points || 4, TOTAL = NQ + TASKPTS, PASS = 8;
  const DISCLAIMER = 'Concept sample with fictional data. Not affiliated with Velotic or Cielo.';
  const LESSON = '../lesson.html#check';
  const DOM = Object.keys(C.domains);
  const avail = {}; DOM.forEach((d) => { avail[d] = ITEMS.filter((it) => it.domain === d).length + (TASK.domain === d ? TASKPTS : 0); });
  const nQ = (d) => ITEMS.filter((it) => it.domain === d).length;
  const okOf = (it) => (it.options.find((o) => o.ok) || {}).id;
  const optText = (it, id) => { const o = it.options.find((x) => x.id === id); return o ? lab(o.text) : ''; };

  const sv = (d, extra) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"${extra || ''}><path d="${d}"/></svg>`;
  const IC = {
    check: sv('M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z'),
    cross: sv('M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z'),
    flag: sv('M5 3h2v18H5zm3 1h11l-2.5 4.5L19 13H8z'),
    flagO: sv('M5 3h2v18H5zm3 1h11l-2.5 4.5L19 13H8zm2 2v5h5.6l-1.4-2.5 1.4-2.5z', ' fill-rule="evenodd"'),
    ring: sv('M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zm0 2.2a5.8 5.8 0 1 0 0 11.6 5.8 5.8 0 0 0 0-11.6z', ' fill-rule="evenodd"'),
    here: sv('M12 5l7 12H5z'),
    warn: sv('M12 3 1.5 21h21zm-1 6h2v6h-2zm0 8h2v2h-2z', ' fill-rule="evenodd"'),
    err: sv('M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1 5v7h2V7zm0 9v2h2v-2z', ' fill-rule="evenodd"'),
    open: sv('M14 3h7v7h-2V6.4l-9.3 9.3-1.4-1.4L17.6 5H14zM5 5h6v2H5v12h12v-6h2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z'),
    left: sv('M10 5l1.4 1.4L6.8 11H21v2H6.8l4.6 4.6L10 19l-7-7z'),
    right: sv('M14 5l-1.4 1.4 4.6 4.6H3v2h14.2l-4.6 4.6L14 19l7-7z'),
    help: sv('M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 14a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zm.1-10a3.9 3.9 0 0 0-3.9 3.6h2.1a1.8 1.8 0 1 1 2.6 1.7c-1.1.6-1.9 1.4-1.9 2.9v.5h2v-.4c0-.8.4-1.1 1.1-1.5A3.8 3.8 0 0 0 12.1 6z', ' fill-rule="evenodd"')
  };

  /* ---------------- state ---------------- */
  /* each run of the check has its own id; each opening of the task gets a new one under it (task.cur). A task result is
     taken only from the open task frame and only when it carries the current id, so an old or stray result never counts. */
  const newId = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const fresh = () => ({ v: 2, attempt: newId(), screen: 'start', qi: 0, ans: {}, flag: {}, task: { opened: false, result: null, cur: null, opens: 0 }, confirm: false, result: null, posted: false });
  let S = fresh(), restored = false;
  const SCREENS = ['start', 'q', 'task', 'review', 'result'];
  /* a saved state is used only if every part of it has the right shape; otherwise the check starts again and says so */
  function validState(x) {
    if (!x || x.v !== 2 || typeof x.attempt !== 'string' || SCREENS.indexOf(x.screen) < 0 || !(x.qi >= 0 && x.qi < NQ)) return false;
    if (!x.ans || typeof x.ans !== 'object' || !x.flag || typeof x.flag !== 'object' || !x.task || typeof x.task !== 'object') return false;
    if (Object.keys(x.ans).some((k) => !ITEMS.some((it) => it.id === k) || !/^[A-D]$/.test(x.ans[k]))) return false;
    if (x.task.result && !validTask(x.task.result)) return false;
    if (x.result && !(isFinite(+x.result.points) && typeof x.result.passed === 'boolean' && x.result.by && typeof x.result.by === 'object')) return false;
    return true;
  }
  try { const raw = sessionStorage.getItem(KEY); if (raw) { const x = JSON.parse(raw); if (validState(x)) S = Object.assign(fresh(), x); else restored = true; } } catch (e) { restored = true; /* storage blocked or unreadable */ }
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage blocked */ } qaState(); }
  const STATES = ['ok', 'wrong', 'unverified', 'misverified'];
  function validTask(x) { return !!x && typeof x === 'object' && isFinite(+x.points) && Array.isArray(x.rows) && x.rows.length <= 10 && x.rows.every((r) => r && typeof r === 'object' && typeof r.tag === 'string' && STATES.indexOf(r.state) >= 0); }
  function takeTask(x) {
    if (!validTask(x) || !S.task.cur || x.attempt !== S.task.cur) return false;
    S.task.result = { points: clamp(Math.round(+x.points), 0, TASKPTS), rows: x.rows.map((r) => ({ tag: String(r.tag), state: r.state, planted: typeof r.planted === 'boolean' ? r.planted : undefined })), attempt: x.attempt };
    S.task.opened = true; save(); return true;
  }
  function pullTask() { if (S.result) return; try { const raw = sessionStorage.getItem(TKEY); if (raw) { const x = JSON.parse(raw); if (validTask(x) && x.attempt === S.task.cur && (!S.task.result || S.task.result.attempt !== x.attempt)) takeTask(x); } } catch (e) { /* ignore */ } }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const answered = () => ITEMS.filter((it) => S.ans[it.id]).length;
  const taskStatus = () => (S.task.result ? 'submitted' : S.task.opened ? 'opened' : 'none');
  const TASK_WORDS = { none: 'Not started. A task you don\'t submit scores 0.', opened: 'Opened, not submitted yet. A task you don\'t submit scores 0.', submitted: 'Submitted.' };

  /* ---------------- the page ---------------- */
  document.body.innerHTML = `
  <a class="skip" href="#main">Skip to the check</a>
  <header class="xbar"${EMBED ? ' hidden' : ''}><div class="xin"><p class="xh">Module check</p></div></header>
  <main id="main" tabindex="-1"><div class="xin" id="scr"></div></main>
  <footer class="xfoot"><div class="xin"><p>${DISCLAIMER}</p></div></footer>
  <div class="hdlg" id="hdlg" hidden><div class="hbox" tabindex="0" role="dialog" aria-modal="true" aria-labelledby="hT">
    <div class="hh"><h2 id="hT" tabindex="-1">How this check works</h2><button type="button" class="sec" id="hClose">Close</button></div>
    <p>${T(C.intro)}</p>
    <ul><li>Choose one answer for each question. While focus is on the answers, you can also press 1 to 4.</li>
      <li>Select Flag for review to mark a question you want to come back to.</li>
      <li>The hands-on task opens the practice server full screen. Fix the tags, verify them, then select ${T(TASK.submit)}.</li>
      <li>Before you submit, you'll see which questions are unanswered or flagged.</li></ul>
  </div></div>
  <div class="tov" id="tov" hidden><div class="tovb" role="dialog" aria-modal="true" aria-labelledby="tovT">
    <div class="tovh"><p id="tovT">Module check · hands-on task</p><button type="button" class="sec" id="tovX">Close the task</button></div>
    <div class="tovc" id="tovC" hidden role="group" aria-labelledby="tovCT"><p class="cft" id="tovCT" tabindex="-1">Close the task without submitting?</p>
      <p>The changes you made in the task aren't submitted, so they will be lost. If you open the task again, it starts fresh.</p>
      <p class="btns"><button type="button" class="pri" id="tovCNo">Keep working</button><button type="button" class="lnk" id="tovCYes">Close and lose the changes</button></p></div>
    <div class="tovf" id="tovF"></div>
    <div class="tovm" id="tovM" hidden><div><h2>The task screen didn't open</h2><p>The practice server for this task isn't available here. Close this and carry on with the check. A task you don't submit scores 0.</p>
      <p class="btns"><button type="button" class="pri" id="tovRetry">Try again</button></p></div></div>
  </div></div>`;
  const scr = $('#scr'), tov = $('#tov'), tovF = $('#tovF'), tovM = $('#tovM'), hdlg = $('#hdlg');
  const help = document.createElement('button');
  help.type = 'button'; help.id = 'xHelp'; help.className = 'hbtn';
  help.setAttribute('aria-haspopup','dialog');
  help.innerHTML = IC.help + '<span>How this check works</span>';
  let revisit = false;
  function tools() {
    const card = $('.card');
    if (card && !['result'].includes(S.screen) && !S.confirm) card.prepend(help);
  }
  function exhibit(ex) {
    if (!ex) return '';
    if (ex.kind === 'client') {
      return `<figure class="exh srv"><figcaption><span class="ek">Exhibit</span>Practice Connect · ${T('[[testClient]]')}</figcaption>
        <div class="tw"><table class="stbl" role="table"><thead><tr role="row"><th scope="col" role="columnheader">Tag</th><th scope="col" role="columnheader">Value</th><th scope="col" role="columnheader">Quality</th><th scope="col" role="columnheader">Updated</th></tr></thead><tbody>
        ${ex.rows.map((r) => `<tr role="row"><td role="cell" data-h="Tag" class="mono">${T(r.tag)}</td><td role="cell" data-h="Value" class="mono">${T(r.value)}</td><td role="cell" data-h="Quality">${qual(r.quality)}</td><td role="cell" data-h="Updated" class="mono">${T(r.time)}</td></tr>`).join('')}</tbody></table></div></figure>`;
    }
    if (ex.kind === 'sheet') {
      return `<figure class="exh doc"><figcaption><span class="ek">Exhibit</span>Part of the mixer's register map</figcaption>
        <div class="dbody"><p class="dnote">${T(ex.note)}</p><div class="tw"><table class="dtbl" role="table"><thead><tr role="row">${['Offset', 'Name', 'Type', 'Units'].map((h) => `<th scope="col" role="columnheader">${h}</th>`).join('')}</tr></thead><tbody>
        ${ex.rows.map((r) => `<tr role="row">${r.map((c, j) => `<td role="cell" data-h="${['Offset', 'Name', 'Type', 'Units'][j]}"${j === 0 || j === 2 ? ' class="mono"' : ''}>${T(c) || '<span class="sr">none</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div></figure>`;
    }
    if (ex.kind === 'log') {
      return `<figure class="exh srv"><figcaption><span class="ek">Exhibit</span>Practice Connect · ${T('[[eventLog]]')}</figcaption>
        <div class="tw"><table class="stbl log" role="table"><thead><tr role="row"><th scope="col" role="columnheader">Time</th><th scope="col" role="columnheader">Severity</th><th scope="col" role="columnheader">Message</th></tr></thead><tbody>
        ${ex.rows.map((r) => `<tr role="row"><td role="cell" data-h="Time" class="mono">${T(r[0])}</td><td role="cell" data-h="Severity">${sev(r[1])}</td><td role="cell" data-h="Message" class="msg">${T(r[2])}</td></tr>`).join('')}</tbody></table></div>
        ${ex.note ? `<p class="enote">${T(ex.note)}</p>` : ''}</figure>`;
    }
    return '';
  }
  const qual = (w) => (/good/i.test(w) ? `<span class="qq good">${IC.check}${T(w)}</span>` : /bad/i.test(w) ? `<span class="qq bad">${IC.cross}${T(w)}</span>` : `<span class="qq">${T(w)}</span>`);
  const sev = (w) => (/error/i.test(w) ? `<span class="sv err">${IC.err}${T(w)}</span>` : /warn/i.test(w) ? `<span class="sv warn">${IC.warn}${T(w)}</span>` : `<span class="sv">${T(w)}</span>`);

  function renderStart() {
    const rows = DOM.map((d) => {
      const n = nQ(d), withTask = TASK.domain === d;
      return `<tr><th scope="row">${T(C.domains[d])}</th><td>${n} question${n === 1 ? '' : 's'}${withTask ? ` and the ${TASKPTS}-point hands-on task` : ''}</td><td class="num">${avail[d]}</td></tr>`;
    }).join('');
    scr.innerHTML = `<section class="card start" aria-labelledby="sh">
      <h1 id="sh" tabindex="-1">What the check covers</h1>
      <p class="lead">${T(C.intro)}</p>
      <p class="btns"><button type="button" class="pri big" id="xStart">Start the check</button></p></section>`;
    if (!$('.bp')) $('.hbox').insertAdjacentHTML('beforeend',`<table class="bp"><caption>What the check covers</caption>
      <thead><tr><th scope="col">Topic</th><th scope="col">Items</th><th scope="col" class="num">Points</th></tr></thead>
      <tbody>${rows}</tbody></table>`);
    $('#xStart').onclick = () => { S = fresh(); revisit=false; clearTask(); go('q',0,true); };
  }
  function renderQ() {
    const i = S.qi, it = ITEMS[i], a = S.ans[it.id], f = !!S.flag[it.id];
    scr.innerHTML = `<section class="card qs" aria-labelledby="qh" id="qs">
      <p class="eyebrow">Question ${i + 1} of ${NQ}</p>
      <fieldset class="opts"><legend><h1 id="qh" tabindex="-1">${T(it.stem)}</h1></legend>
        ${exhibit(it.exhibit)}
        <p class="how" id="qhow">Choose one answer.</p>
        <div class="olist">${it.options.map((o, j) => `<div class="opt"><input type="radio" id="o${j}" name="ans" value="${o.id}"${a === o.id ? ' checked' : ''} aria-describedby="qhow">
          <label for="o${j}"><span class="ol" aria-hidden="true">${o.id}</span><span class="ot"><span class="sr">${o.id}. </span>${T(o.text)}</span></label></div>`).join('')}</div>
      </fieldset>
      <div class="qbar">
        <button type="button" class="flagb" id="qFlag" aria-pressed="${f}">${f ? IC.flag : IC.flagO}<span>${f ? 'Flagged for review' : 'Flag for review'}</span></button>
        <span class="grow"></span>
        <button type="button" id="qNext"></button>
      </div></section>`;
    const update = () => {
      const chosen = !!S.ans[it.id], next = $('#qNext');
      next.className = chosen ? 'pri' : 'lnk';
      next.textContent = !chosen ? 'Skip for now' : revisit ? 'Review my answers' : i < NQ - 1 ? 'Next question' : 'Go to the hands-on task';
    };
    update();
    scr.querySelectorAll('input[name="ans"]').forEach((r) => r.addEventListener('change', () => { if (r.checked) { S.ans[it.id] = r.value; save(); update(); } }));
    $('#qFlag').onclick = () => { S.flag[it.id] = !S.flag[it.id]; if (!S.flag[it.id]) delete S.flag[it.id]; save(); const b = $('#qFlag'), on = !!S.flag[it.id]; b.setAttribute('aria-pressed', String(on)); b.innerHTML = `${on ? IC.flag : IC.flagO}<span>${on ? 'Flagged for review' : 'Flag for review'}</span>`; };

    $('#qNext').onclick = () => revisit ? go('review',0,true) : (i < NQ - 1 ? go('q', i + 1, true) : go('task', 0, true));
    /* number keys choose an option, on top of the normal radio keys, only while focus is in the answers */
    $('#qs .olist').addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const n = +e.key; if (!(n >= 1 && n <= it.options.length)) return;
      const r = scr.querySelectorAll('input[name="ans"]')[n - 1]; if (!r) return;
      e.preventDefault(); r.checked = true; r.focus(); r.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }
  function renderTask() {
    pullTask();
    const st = taskStatus();
    scr.innerHTML = `<section class="card ts" aria-labelledby="th">
      <p class="eyebrow">${TASKPTS} points <span class="dot" aria-hidden="true">·</span> ${T(C.domains[TASK.domain])}</p>
      <h1 id="th" tabindex="-1">${T(TASK.title)}</h1>
      <p class="lead">${T(TASK.brief)}</p>
      <p class="tstat ${st}">${st === 'submitted' ? IC.check : st === 'opened' ? IC.ring : IC.ring}<span><b>Task status:</b> ${TASK_WORDS[st]}</span></p>
      <p class="btns"><button type="button" class="${st === 'submitted' ? 'lnk' : 'pri big'}" id="tOpen">${IC.open}<span>${st === 'none' ? 'Open the task' : 'Open the task again'}</span></button></p>
      <p class="small">When you select ${T(TASK.submit)} there, you come back here.${st === 'none' ? '' : ' Opening the task again starts it fresh, from the project as it was set up yesterday.'}${st === 'submitted' ? ' The task you submitted stays as it is unless you submit again.' : ''}</p>
      <div class="qbar"><span class="grow"></span>
        <button type="button" class="${st === 'submitted' ? 'pri' : 'lnk'}" id="qNext">Review my answers</button></div></section>`;
    $('#tOpen').onclick = openTask;
    $('#qNext').onclick = () => go('review', 0, true);
  }
  function renderReview() {
    pullTask();
    const list = ITEMS.map((it,i) => {
      const a=S.ans[it.id], flag=!!S.flag[it.id];
      return {key:'q'+i,name:'Question '+(i+1),missing:!a,flag,detail:(a?'Answer '+a:'Not answered')+(flag?' · Flagged':'')};
    });
    list.push({key:'task',name:'Hands-on task',missing:!S.task.result,detail:S.task.result?'Submitted':'Not submitted'});
    list.sort((a,b)=>Number(b.missing)-Number(a.missing)||Number(!!b.flag)-Number(!!a.flag));
    const missing = list.filter(x=>x.missing), issues = list.some(x=>x.missing||x.flag);
    if (S.confirm) {
      scr.innerHTML = `<section class="card conf"><h1 id="cfT" tabindex="-1">Submit now?</h1>
        ${missing.length?`<ul>${missing.map(x=>`<li>${x.name} · ${x.detail}</li>`).join('')}</ul>`:''}
        ${!S.task.result?'<p>Without this task, the highest score is 6. You need 8.</p>':''}
        <p>After this you'll see your result, and your answers can't be changed. You can take the whole check again afterwards.</p>
        <p class="btns"><button type="button" class="pri" id="cfYes">Yes, submit</button><button type="button" class="lnk" id="cfNo">Not yet</button></p></section>`;
      $('#cfYes').onclick = submit;
      $('#cfNo').onclick = () => { S.confirm=false; go('review',0,true); $('#rSubmit').focus(); };
      return;
    }
    scr.innerHTML = `<section class="card rv" aria-labelledby="rh">
      <h1 id="rh" tabindex="-1">Review your answers</h1>
      <p class="lead">Nothing is marked until you submit.</p>
      <label class="${issues?'todo':''}" for="reviewItem">Choose an item to review.</label>
      <select id="reviewItem" size="7">${list.map(x=>`<option value="${x.key}">${x.name} · ${x.detail}</option>`).join('')}</select>
      <p class="btns"><button type="button" class="${missing.length?'pri':'lnk'}" id="edit">Review item</button>
        <button type="button" class="${missing.length?'lnk':'pri'}" id="rSubmit">Submit my answers</button></p></section>`;
    const select = $('#reviewItem');
    select.selectedIndex=0;
    $('#edit').onclick = () => {
      const key=select.value;
      revisit=true;
      if (key==='task') go('task',0,true);
      else go('q',+key.slice(1),true);
    };
    select.ondblclick=()=>$('#edit').click();
    select.onkeydown=e=>{ if (e.key==='Enter') {e.preventDefault();$('#edit').click();} };
    $('#rSubmit').onclick = () => { S.confirm=true; save(); renderReview(); window.scrollTo(0,0); $('#cfT').focus({preventScroll:true}); };
  }
  function score() {
    const by = {}; DOM.forEach((d) => { by[d] = 0; });
    ITEMS.forEach((it) => { if (S.ans[it.id] && S.ans[it.id] === okOf(it)) by[it.domain] += 1; });
    const tp = S.task.result ? S.task.result.points : 0; by[TASK.domain] += tp;
    const points = DOM.reduce((n, d) => n + by[d], 0);
    return { points, passed: points >= PASS, by, taskPoints: tp };
  }
  function submit() {
    pullTask();
    S.result = score(); S.confirm = false; S.screen = 'result'; save();
    if (!S.posted) {
      S.posted = true; save();
      /* opened on its own (a phone opens it in the same tab): keep the result where the lesson page reads it */
      try { const k = 'gqwn-lesson-done', d = JSON.parse(localStorage.getItem(k) || '{}') || {}; d.check = { points: S.result.points, passed: S.result.passed }; localStorage.setItem(k, JSON.stringify(d)); } catch (e) { /* storage blocked */ }
      try { window.parent.postMessage({ type: 'gqwn-check-done', points: S.result.points, passed: S.result.passed }, '*'); } catch (e) { /* opened on its own */ }
    }
    go('result', 0, true);
    const result = S.result;
    let sound = true;
    try { sound = (localStorage.getItem('gqwn-sound') ?? localStorage.getItem('gqwnVoice')) !== 'off'; } catch {}
    if (result.passed && sound && !document.hidden && q.get('mute') !== '1') {
      const cue = new Audio('sfx/finish.wav');
      cue.play().catch(()=>{});
      const stop = () => cue.pause();
      window.addEventListener('pagehide',stop,{once:true});
      document.addEventListener('visibilitychange',stop,{once:true});
      scr.addEventListener('click',stop,{once:true});
      if (window.frameElement) {
        const observer=new MutationObserver(()=>{
          if (!window.frameElement?.getClientRects().length) { stop(); observer.disconnect(); }
        });
        for (let el=window.frameElement;el;el=el.parentElement) observer.observe(el,{attributes:true});
        cue.onended=()=>observer.disconnect();
      }
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const num = $('#points'), start=performance.now();
    num.style.minWidth=num.getBoundingClientRect().width+'px';
    num.style.display='inline-block';
    num.style.textAlign='right';
    const animations=Array.from(scr.querySelectorAll('.bars li,.rs,.tsx')).map((el,i)=>
      el.animate([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0)'}],{duration:170,delay:i*150,fill:'backwards'}));
    let frame;
    function count(t) {
      const progress=Math.max(0,Math.min(1,(t-start)/600));
      num.textContent=Math.round(progress*result.points);
      if (progress<1) frame=requestAnimationFrame(count);
    }
    count(start);
    scr.addEventListener('click',()=>{
      animations.forEach(a=>a.finish()); cancelAnimationFrame(frame); num.textContent=result.points;
    },{once:true});
  }
  function renderResult() {
    const r = S.result || score();
    const bars = DOM.map((d) => { const a = avail[d], e = r.by[d] || 0, w = a ? Math.round((e / a) * 100) : 0;
      return `<li><p class="bt"><span>${T(C.domains[d])}</span><b>${e} of ${a} ${a === 1 ? 'point' : 'points'}</b></p><span class="bar" aria-hidden="true"><i style="width:${w}%"></i></span>${TASK.domain === d ? `<p class="bn">Includes the hands-on task: ${r.taskPoints} of ${TASKPTS}.</p>` : ''}</li>`; }).join('');
    const qs = ITEMS.map((it, i) => {
      const a = S.ans[it.id], ok = okOf(it), right = a === ok;
      return `<li class="ri ${right ? 'right' : 'wrong'}"><p class="rh"><span class="rq">Question ${i + 1}</span><span class="rs">${right ? `${IC.check}Correct` : a ? `${IC.cross}Not correct` : `${IC.cross}${T(R.notAnswered)}`}</span></p>
        <p class="rstem">${T(it.stem)}</p>${exhibit(it.exhibit)}
        <dl>${a ? `<div><dt>${T(R.yours)}</dt><dd>${a}. ${esc(optText(it, a))}</dd></div>` : ''}
          ${right ? '' : `<div><dt>${T(R.right)}</dt><dd>${ok}. ${esc(optText(it, ok))}</dd></div>`}
          <div><dt>Why</dt><dd>${T(it.why)}</dd></div>
          </dl></li>`; }).join('');
    const tr = S.task.result;
    const ROWW = Object.assign({ misverified: 'Set up right, but compared with a different reading' }, R.taskRows);
    const credit = x => {
      if (x.planted === undefined) return '';
      if (!x.planted) return x.state === 'ok' ? '' : ' (1 point deducted)';
      return ' (' + (x.state === 'ok' ? '2' : x.state === 'wrong' ? '0' : '1') + ' of 2 points)';
    };
    const trows = tr ? tr.rows.map((x) => `<li class="tk ${x.state}"><span class="tg mono">${esc(x.tag)}</span><span class="tsx">${x.state === 'ok' ? IC.check : x.state === 'unverified' || x.state === 'misverified' ? IC.ring : IC.cross}${T(x.state !== 'ok' ? ROWW[x.state] : x.planted === true ? ROWW.ok : x.planted === false ? ROWW.kept : 'Verified')}${credit(x)}</span></li>`).join('')
      : '<li class="tk wrong"><span class="tg">The task</span><span class="tsx">' + IC.cross + 'Not submitted, so it scores 0.</span></li>';
    scr.innerHTML = `<section class="card res" aria-labelledby="resh">
      <h1 id="resh" tabindex="-1">${T(R.title)}</h1>
      <div class="score ${r.passed ? 'pass' : 'fail'}"><p class="pts"><span class="sr">${r.points}</span><b id="points" aria-hidden="true">${r.points}</b><span>of ${TOTAL} points</span></p>
        <p class="verdict">${r.passed ? IC.check : IC.cross}<span>${T(r.passed ? R.pass : R.fail)}</span></p>
        <p class="need">You need ${PASS} points or more to pass.</p></div>
      <h2>${T(R.byDomain)}</h2><ul class="bars">${bars}</ul>
      <h2>${T(R.review)}</h2><ol class="rlist2">${qs}</ol>
      <h2>${T(TASK.title)}</h2><p class="tpts">${r.taskPoints} of ${TASKPTS} points.</p><ul class="tlist">${trows}</ul>
      <p class="btns end"><button type="button" class="${r.passed?'lnk':'pri'}" id="rAgain" >${IC.left}<span>${T(R.again)}</span></button>
        <a class="${r.passed?'pri':'lnk'}" id="rBack"  href="${LESSON}" target="_top">${T(R.back)}</a></p></section>`;
    $('.score').after($('.btns.end'));
    if (r.passed) $('.btns.end').prepend($('#rBack'));
    $('#rAgain').onclick = () => { S = fresh(); clearTask(); save(); go('start', 0, true); };
    /* inside the lesson: ask the lesson to close the check's frame instead of loading the lesson again inside it */
    $('#rBack').addEventListener('click', (e) => { if (window.parent === window) return; e.preventDefault(); try { window.parent.postMessage({ type: 'gqwn-check-back' }, '*'); window.parent.postMessage({ type: 'gqwn-close' }, '*'); } catch (x) { window.top.location.href = $('#rBack').href; } });
  }
  function clearTask() { try { sessionStorage.removeItem(TKEY); } catch (e) { /* ignore */ } }

  /* go to a screen; focus moves to its heading (never on first load, so the page doesn't jump) */
  function go(screen, qi, focus) {
    if (S.result && screen !== 'result' && screen !== 'start') screen = 'result';
    if (screen !== 'review') S.confirm=false;
    S.screen = screen; if (screen === 'q') S.qi = clamp(qi | 0, 0, NQ - 1); save();
    if (screen === 'start') renderStart(); else if (screen === 'q') renderQ(); else if (screen === 'task') renderTask(); else if (screen === 'review') renderReview(); else renderResult();
    tools();
    if (focus) { const h = scr.querySelector('h1[tabindex]'); if (h) h.focus({ preventScroll: true }); window.scrollTo(0, 0); }
  }
  /* ---------------- the hands-on task, full screen over the check ---------------- */
  let taskBack = null, taskFrame = null;
  function taskUrl() {
    const p = new URLSearchParams({ mode: 'task', attempt: S.task.cur || '' }); ['rel', 'mute', 'fast', 'qa'].forEach((k) => { if (q.get(k)) p.set(k, q.get(k)); });
    return 'lab.html?' + p.toString();
  }
  function openTask() {
    taskBack = document.activeElement; S.task.opened = true; S.task.opens = (S.task.opens || 0) + 1; S.task.cur = S.attempt + '.' + S.task.opens; save();
    const ts = $('.ts .tstat'); if (ts && taskStatus() === 'opened') ts.innerHTML = `${IC.ring}<span><b>Task status:</b> ${TASK_WORDS.opened}</span>`;
    tovM.hidden = true; tovF.innerHTML = '';
    const f = document.createElement('iframe'); f.title = lab(TASK.title); f.setAttribute('allow', 'fullscreen'); taskFrame = f;
    f.addEventListener('load', () => {
      /* same-origin hosts only: a page without the lesson's scripts means the task screen isn't there (on file:// this can't be told, and Close is always there) */
      try { const w = f.contentWindow; if (w && w.location && w.location.href !== 'about:blank' && !w.LINES) { tovM.hidden = false; f.setAttribute('inert', ''); f.tabIndex = -1; $('#tovRetry').focus(); } } catch (e) { /* cross-origin: can't tell */ }
    });
    f.src = taskUrl(); tovF.appendChild(f);
    tov.hidden = false; document.body.classList.add('tovon');
    ['.xbar', '.xnav', 'main', '.xfoot', '.skip'].forEach((s) => { const e = $(s); if (e) e.setAttribute('inert', ''); });
    setTimeout(() => { if (!tovM.hidden) return; try { f.focus(); } catch (e) { $('#tovX').focus(); } }, 50);
    qaState();
  }
  /* closing a task that isn't submitted (in this opening) asks first: the work in it will be lost */
  function askCloseTask() {
    if (tov.hidden) return;
    pullTask();
    if ((S.task.result && S.task.result.attempt === S.task.cur) || !$('#tovM').hidden) { closeTask(); return; }   /* submitted, or the lab never loaded: nothing to lose */
    const c = $('#tovC'); c.hidden = false;
    try { taskBack=taskFrame.contentDocument.activeElement; } catch {}
    tovF.inert=true; $('.tovh').inert=true; $('#tovCNo').focus();
  }
  function closeTask() {
    if (tov.hidden) return;
    pullTask();
    $('#tovC').hidden = true; tovF.inert=false; $('.tovh').inert=false;
    tov.hidden = true; document.body.classList.remove('tovon'); tovF.innerHTML = ''; taskFrame = null;
    ['.xbar', '.xnav', 'main', '.xfoot', '.skip'].forEach((s) => { const e = $(s); if (e) e.removeAttribute('inert'); });
    if (S.screen === 'task') { renderTask(); tools(); const b = $('#tOpen'); if (taskStatus() === 'submitted') { const n = $('#qNext'); if (n) n.focus(); } else if (b) b.focus(); }
    else if (taskBack && document.contains(taskBack)) taskBack.focus();
    qaState();
  }
  $('#tovX').onclick = askCloseTask;
  $('#tovCYes').onclick = closeTask; $('#tovCNo').onclick = () => { $('#tovC').hidden = true; tovF.inert=false; $('.tovh').inert=false; try { taskFrame.focus(); taskBack?.focus(); } catch (e) { $('#tovX').focus(); } };
  $('#tovRetry').onclick = () => { if (taskFrame) { tovM.hidden = true; taskFrame.removeAttribute('inert'); taskFrame.removeAttribute('tabindex'); taskFrame.src = taskUrl(); $('#tovX').focus(); } };
  window.addEventListener('message', (e) => {
    const d = e.data; if (!d || typeof d !== 'object') return;
    /* only the open task frame, and only its current attempt */
    if (!taskFrame || e.source !== taskFrame.contentWindow || d.attempt !== S.task.cur) return;
    if (d.type === 'gqwn-task-escape') { askCloseTask(); return; }
    if (d.type === 'gqwn-task') { if (takeTask(d)) closeTask(); }
    else if (d.type === 'gqwn-task-close') askCloseTask();
  });

  /* ---------------- help, Escape, focus traps ---------------- */
  let helpBack = null;
  function openHelp() { helpBack = document.activeElement; hdlg.hidden = false; $('.hbox').scrollTop=0; ['.xbar', '.xnav', 'main', '.xfoot', '.skip'].forEach((s) => { const e = $(s); if (e) e.setAttribute('inert', ''); }); $('#hT').focus(); }
  function closeHelp() { hdlg.hidden = true; ['.xbar', '.xnav', 'main', '.xfoot', '.skip'].forEach((s) => { const e = $(s); if (e) e.removeAttribute('inert'); }); if (helpBack && document.contains(helpBack)) helpBack.focus(); }
  help.onclick = openHelp; $('#hClose').onclick = closeHelp;
  hdlg.addEventListener('click', (e) => { if (e.target === hdlg) closeHelp(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (!hdlg.hidden) { e.preventDefault(); closeHelp(); } else if (!tov.hidden) { e.preventDefault(); if (!$('#tovC').hidden) $('#tovCNo').click(); else askCloseTask(); } return; }
    if (e.key !== 'Tab') return;
    const box = !hdlg.hidden ? hdlg : !$('#tovC').hidden ? $('#tovC') : !tov.hidden ? tov : null; if (!box) return;
    const f = Array.from(box.querySelectorAll('.hbox, button, iframe, a[href]')).filter((x) => x.offsetParent !== null && !x.disabled && !x.closest('[inert]'));
    if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && (i === f.length - 1 || i < 0)) { e.preventDefault(); f[0].focus(); }
  });
  window.addEventListener('focus', () => { if (S.screen === 'task' || S.screen === 'review') { const before = taskStatus(); pullTask(); if (taskStatus() !== before && tov.hidden) go(S.screen, S.qi, false); } });

  /* ---------------- QA (?qa=1) ---------------- */
  function qaState() {
    if (!QAON) return;
    const r = S.result;
    window.QA.state = { mode: 'check', screen: S.screen, question: S.screen === 'q' ? S.qi + 1 : null, answered: answered(), flagged: Object.keys(S.flag).length, task: taskStatus(),
      taskPoints: S.task.result ? S.task.result.points : 0, overlay: !tov.hidden, confirm: S.confirm, submitted: !!r, points: r ? r.points : null, passed: r ? r.passed : null, posted: S.posted, rel: REL };
  }
  pullTask();
  go(S.screen, S.qi, false);
  if (restored) { const h = scr.querySelector('.card'); if (h) h.insertAdjacentHTML('afterbegin', '<p class="restart-note" role="status">Your saved place in this check couldn\'t be read, so the check has started again.</p>'); try { sessionStorage.removeItem(KEY); } catch (e) { /* ignore */ } }
  if (!QAON) return;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function until(fn, ms, what) { const t0 = performance.now(); for (;;) { const v = fn(); if (v) return v; if (performance.now() - t0 > (ms || 8000)) throw new Error('QA: timed out waiting for ' + (what || 'a condition')); await sleep(30); } }
  async function click(sel) {
    const e = typeof sel === 'string' ? $(sel) : sel; if (!e) throw new Error('QA: target missing: ' + sel);
    e.scrollIntoView({ block: 'center' }); await sleep(30);
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) throw new Error('QA: target has no size: ' + sel);
    const x = r.left + Math.min(r.width / 2, 40), y = r.top + r.height / 2, top = document.elementFromPoint(x, y);
    if (!top || !(top === e || e.contains(top) || (top.tagName === 'LABEL' && top.htmlFor === e.id) || (top.closest && top.closest('label') && top.closest('label').htmlFor === e.id))) throw new Error('QA: ' + sel + ' is covered by ' + (top ? top.tagName + '.' + top.className : 'nothing'));
    (top.closest && top.closest('label')) ? top.closest('label').click() : e.click(); await sleep(40); return e;
  }
  Object.assign(window.QA, {
    click, until, sleep,
    async autoplay(what, o) {
      const pass = !(o && o.score === 'fail');
      try { sessionStorage.removeItem(KEY); } catch (e) { /* ignore */ } clearTask(); S = fresh(); go('start', 0, false);
      await click('#xStart');
      const pick = pass ? ITEMS.map(okOf) : ['A', 'A', 'A', 'D', 'A', null];
      for (let i = 0; i < NQ; i++) {
        await until(() => S.screen === 'q' && S.qi === i && $('#qh'), 4000, 'question ' + (i + 1));
        if (document.activeElement !== $('#qh')) throw new Error('QA: focus did not move to question ' + (i + 1));
        if (pick[i]) { const r = Array.from(document.querySelectorAll('input[name="ans"]')).find((x) => x.value === pick[i]); await click(r); if (S.ans[ITEMS[i].id] !== pick[i]) throw new Error('QA: answer did not save on question ' + (i + 1)); }
        if (i === 1 || i === 4) await click('#qFlag');
        await click('#qNext');
      }
      if (Object.keys(S.flag).length !== 2) throw new Error('QA: flags not recorded');
      await click('#qNext');
      async function edit(key) {
        $('#reviewItem').value = key;
        await click('#edit');
      }
      await edit('q1');
      if (S.qi !== 1) throw new Error('QA: review did not open question 2');
      await click('#qFlag'); if (S.flag[ITEMS[1].id]) throw new Error('QA: unflag did not work');
      await click('#qNext');
      if (pass) {
        await edit('q4'); await click('#qFlag'); await click('#qNext');
        if (Object.keys(S.flag).length) throw new Error('QA: flags not cleared');
      }
      await edit('task');
      /* the task: a stub result in sessionStorage instead of opening the lab */
      const stub = pass ? { type: 'gqwn-task', points: 4, rows: [{ tag: 'LabelsApplied', state: 'ok', planted:true }, { tag: 'GlueTemp', state: 'ok', planted:true }, { tag: 'LabelsPerMinute', state: 'ok', planted:false }] }
        : { type: 'gqwn-task', points: 1, rows: [{ tag: 'LabelsApplied', state: 'unverified' }, { tag: 'GlueTemp', state: 'wrong' }, { tag: 'LabelsPerMinute', state: 'ok', planted:false }] };
      S.task.opens = (S.task.opens || 0) + 1; S.task.cur = S.attempt + '.' + S.task.opens; stub.attempt = S.task.cur; save();
      sessionStorage.setItem(TKEY, JSON.stringify(stub));
      await click('#qNext');
      if (S.screen !== 'review') throw new Error('QA: did not reach the review');
      if (taskStatus() !== 'submitted') throw new Error('QA: the task result was not picked up from sessionStorage');
      const todo = $('.todo'); if (pass ? todo : !todo) throw new Error('QA: the review list of things to look at is wrong');
      await click('#rSubmit'); await until(() => $('#cfYes'), 2000, 'the confirm step'); await click('#cfYes');
      await until(() => S.screen === 'result', 3000, 'the result');
      const r = S.result, want = pass ? 10 : 3;
      if (r.points !== want) throw new Error(`QA: expected ${want} points, got ${r.points}`);
      if (r.passed !== pass) throw new Error('QA: pass/fail is wrong');
      if (!S.posted) throw new Error('QA: gqwn-check-done was not posted');
      qaState();
      return { ok: true, score: pass ? 'pass' : 'fail', points: r.points, passed: r.passed, by: r.by };
    }
  });
  qaState();
})();
