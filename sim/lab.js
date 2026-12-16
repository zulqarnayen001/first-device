/* lab.js: the lab screen (lab.html?mode=try|do|task|free). Three layers that never mix (BUILD_BRIEF.md section 2):
   the guide (warm paper: Marisol, the task, the tracker, questions), the server (Practice Connect, the simulated
   software, built on engine.js) and Your references (the machine's panel and the paper sheets on the desk).
   Steps complete when the engine's state is right, never because a particular button was clicked.
   Every learner-facing line comes from lines.js; the server's own microcopy (form labels, validation) is written here. */
(function () {
  'use strict';
  const K = window.Kit, E = window.Engine, LN = window.LINES;
  const $ = K.$, $$ = K.$$, esc = K.esc, L = K.L, RX = K.RX, R = K.R, IC = K.IC, Voice = K.Voice;
  const C = LN.COACH, TR = LN.TRY, DO = LN.DO, REFS = LN.REFS, PEOPLE = LN.PEOPLE, CHK = LN.CHECK;
  const MODE = K.MODE;
  const LESSON = 'Good quality, wrong number';
  const hm = (h, m) => (h * 60 + m) * 60;
  const CFG = {
    try: { ref: 'filler3', base: hm(5, 12), title: TR.title, time: TR.time, back: ['../lesson.html#try', 'Back to the lesson'], hand: true },
    do: { ref: 'capper3', base: hm(5, 31), title: DO.title, time: DO.time, back: ['../lesson.html#do', 'Back to the lesson'], hand: true },
    task: { ref: 'labeller3', base: hm(5, 44), title: CHK.task.title, time: 'Marlow Creek Beverages · Line 3', back: null, hand: false },
    free: { ref: 'filler3', base: hm(5, 0), title: K.INSTR ? 'The sample system, with the instructor console' : 'The sample system: Line 3',
      time: 'Marlow Creek Beverages · Line 3 · all three machines', back: ['../index.html#system', 'Back to the home page'], hand: false }
  }[MODE];
  const DOCS = { filler3: REFS.filler, capper3: REFS.capper, labeller3: REFS.labeller };
  const MACH = E.MACHINES;

  /* ---------- the model ---------- */
  const sim = E.createSim({ project: MODE === 'task' ? E.taskProject() : undefined });
  const t0 = performance.now();
  const now = () => (performance.now() - t0) / 1000 * K.SPEED;
  /* The lab clock is fiction. In Try it is set per step, so that the hand-over step reads 5:27 AM, the time in
     TRY.handover.sent. Each step owns a narrative window of time: inside it the clock runs at real speed, then slows so it
     never reaches the next step's time. Moving on jumps it forward. It only ever goes forward. */
  const NARR = (() => {
    if (MODE !== 'try') return null;
    const n = LN.TRY.steps.length, end = hm(5, 27), gap = 55;
    const at = LN.TRY.steps.map((s, i) => end - (n - 1 - i) * gap);
    return { marks: [{ T: 0, S: CFG.base, W: at[0] - CFG.base }], at, gap };
  })();
  const narrative = (t) => {
    if (!NARR) return CFG.base + t;
    let m = NARR.marks[0]; for (const x of NARR.marks) if (x.T <= t) m = x;
    const d = Math.max(0, t - m.T), soft = 0.6 * m.W, rest = m.W - 1 - soft;
    return m.S + (d <= soft ? d : soft + rest * (1 - Math.exp(-(d - soft) / Math.max(1, rest))));
  };
  const clockAt = (i, t) => { if (NARR) { const S0 = NARR.at[i]; if (!NARR.marks.some((x) => x.i === i)) NARR.marks.push({ T: t, S: S0, W: i + 1 < NARR.at.length ? NARR.at[i + 1] - S0 : 59, i }); } };
  const clock = (t) => E.clock(0, narrative(t));
  const clockShort = (t) => { const s = Math.floor(narrative(t)), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60; return (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? ' AM' : ' PM'); };
  /* inside the lesson page's frame, tell the lesson (it marks the section done, closes the frame, moves on) */
  const toLesson = (msg) => { if (!K.EMBED) return false; try { window.parent.postMessage(msg, '*'); return true; } catch (e) { return false; } };
  /* also keep the result where the lesson page reads it, for a lab opened full screen in the same tab */
  /* each scored run is kept as its own attempt; the lesson shows the latest */
  const ATTEMPT = MODE + '-' + Date.now().toString(36);
  const markLesson = (mode, res) => { try { const k = 'gqwn-lesson-done', d = JSON.parse(localStorage.getItem(k) || '{}') || {}; const r = Object.assign({ attempt: ATTEMPT, at: new Date().toISOString() }, res); d[mode] = r;
    const a = (d.attempts = d.attempts && typeof d.attempts === 'object' ? d.attempts : {}); a[mode] = (Array.isArray(a[mode]) ? a[mode] : []).concat([r]).slice(-20);
    localStorage.setItem(k, JSON.stringify(d)); } catch (e) { /* storage blocked */ } };
  sim.scan(0);

  const S = {
    tab: 'project', sel: MODE === 'task' ? 'dv-l3' : 'root', focus: MODE === 'task' ? 'dv-l3' : 'root', form: null, collapsed: new Set(),
    ov: null, ptab: 'guide', rtab: 'panel', mach: CFG.ref, refsMin: false, drawer: false,
    started: MODE === 'free', readOnly: false, gCollapsed: false, confirmDel: false, ended: false, hold: null, drawerOpener: null
  };
  /* a scored attempt (Do before the hand-over, the task before it is submitted): no correctness is shown anywhere */
  const scoredOpen = () => (MODE === 'do' && !sim.handover) || (MODE === 'task' && !S.readOnly);
  /* the time the screen is showing: the held time while Hold readings is on, otherwise now */
  const viewT = () => (S.hold ? S.hold.t : sim.t);
  let lastAction = -1e9, lastInput = performance.now();
  const hooks = {};
  const app = $('#app'), hdr = $('#hdr'), main = $('#main'), guide = $('#guide'), srv = $('#srv'), refs = $('#refs'), tabbar = $('#tabbar'), sheets = $('#sheets');
  document.body.classList.add('m-' + MODE);
  if (K.REL === 'r2') document.body.classList.add('rel-r2');

  const mq = (q) => window.matchMedia(q).matches;
  const isPhone = () => mq('(max-width: 767.98px)');
  const isTablet = () => mq('(min-width: 768px) and (max-width: 1343.98px)');
  const isDesktop = () => mq('(min-width: 1344px)');
  const typing = () => { const a = document.activeElement; return !!a && (a.tagName === 'INPUT' && !/^(radio|checkbox|button|submit)$/.test(a.type) || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT'); };
  const announce = (msg) => { const r = $('#srvLive'); r.textContent = ''; setTimeout(() => { r.textContent = msg; }, 30); };
  /* quality changes are queued per tag after a learner's action and announced once, as one line, when every queued tag
     has reported; a slow-scan tag's change is still announced (WCAG 4.1.3). Routine polling stays silent. */
  const QQ = { watch: {}, since: 0 };
  const focusEl = (e) => { if (e && e.focus) e.focus({ preventScroll: false }); };
  const machineByIp = (ip) => Object.keys(MACH).map((k) => MACH[k]).find((m) => m.ip === String(ip || '').trim()) || null;
  const tagLoc = (id) => { const x = E.locate(sim.project, id); return x && x.kind === 'tag' ? x : null; };
  const fullName = (x) => x.device.name + '.' + x.tag.name;

  /* ==================================================== header ==================================================== */
  function renderHeader() {
    hdr.hidden = K.EMBED;
    hdr.innerHTML = `<h1 class="h-title">${MODE === 'try' ? 'Coached practice: Filler 3' : RX(CFG.title)}</h1>
      <button class="hb" id="full" type="button">Full screen</button>`;
    const full = $('#full');
    full.hidden = !document.fullscreenEnabled;
    full.onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch { full.hidden = true; }
    };
    document.addEventListener('fullscreenchange', () => {
      full.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
    });
  }

  function utilities() {
    const voice = MODE === 'try' || MODE === 'do';
    const items = document.createElement('div');
    items.className = 'utilities';
    items.innerHTML = `<button id="more" type="button" class="ib" aria-label="More" title="More" aria-expanded="false" aria-controls="options">
      <svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></button>
      <div id="options" hidden>
        ${voice ? voiceCtl(MODE === 'try' ? 'c' : 'd') : ''}
        <button type="button" id="restart">Restart</button>
        ${MODE !== 'task' ? '<button id="bReport" type="button" aria-haspopup="dialog">What this would report</button>' : ''}
        ${MODE === 'free' ? `<a href="${CFG.back[0]}" target="_top">${CFG.back[1]}</a>` : ''}
      </div>`;
    const head = $('.c-head', guide) || $('.task', guide) || $('.card',guide);
    head.prepend(items);
    const more = $('#more'), panel = $('#options');
    const toggle = (on) => {
      panel.hidden = !on;
      more.setAttribute('aria-expanded', String(on));
    };
    if (voice) {
      wireVoice(MODE === 'try' ? 'c' : 'd');
      const buttons = $('.c-ctl', items);
      const dock = () => {
        if (isPhone()) panel.prepend(buttons);
        else items.prepend(buttons);
      };
      dock();
      matchMedia('(max-width: 767.98px)').addEventListener('change', dock);
    }
    more.onclick = () => toggle(panel.hidden);
    $('#restart').onclick = () => location.reload();
    if ($('#bReport')) $('#bReport').onclick = () => { toggle(false); more.focus(); openReport(); };
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !panel.hidden) { toggle(false); more.focus(); e.preventDefault(); }
    });
    for (const type of ['focusin', 'pointerdown']) document.addEventListener(type, e => {
      if (!items.contains(e.target)) toggle(false);
    });
  }

  function startCard(id, content, begin) {
    veil(true);
    guide.inert = true;
    const card = document.createElement('section');
    card.className = 'opening';
    card.innerHTML = `<div class="welcome">${MODE !== 'task' ? coachHead('welcomePhoto','marisol','') : ''}
      ${content}<button type="button" class="gbtn pri" id="${id}">Start</button>
      <p class="legal">${$('.foot p').textContent}</p></div>`;
    app.append(card);
    $('#' + id).onclick = () => {
      Voice.prime();
      S.started = true;
      card.remove();
      guide.inert = false;
      veil(false);
      begin();
    };
  }
  /* the lesson page frames the lab for Try and Do; anywhere else (a test harness, the check's task) links behave normally */
  function inLessonFrame() {
    if (!K.EMBED || (MODE !== 'try' && MODE !== 'do')) return false;
    try { const p = window.parent.location.pathname; return /lesson\.html$/.test(p); } catch (e) { return true; /* file:// or another host: the lesson is the only page that frames Try and Do */ }
  }
  /* where Back goes once a part is finished: on to the next section of the lesson */
  function setBack(hash) { const b = $('#bBack'); if (b && CFG.back) b.href = '../lesson.html' + (K.REL === 'r2' ? '?rel=r2' : '') + '#' + hash; }
  function setVoice(v) {
    Voice.set(v);
    $$('#bSound, #cVoice, #dVoice').forEach((b) => {
      b.setAttribute('aria-pressed', String(Voice.on));
      const i = b.querySelector('svg'); if (i) i.outerHTML = Voice.on ? IC.on : IC.off;
      if (b.id !== 'bSound') b.title = Voice.on ? 'Turn my voice off' : 'Turn my voice on';
    });
    if (Voice.on && S.started) Voice.replay();
  }

  /* ==================================================== the server ==================================================== */
  function renderServerShell() {
    srv.innerHTML = `<div class="strip" id="strip" hidden><span id="stripT"></span></div>
      <div class="s-win">
        <div class="s-bar">
          <h2 id="srvH" class="s-title"><span class="s-app">Practice Connect</span><span class="s-sub">Marlow Creek · Line 3 (practice)</span></h2>
          ${MODE === 'free' ? `<span class="s-rel">${esc(L('name'))}</span>` : '<span id="hClock"></span>'}
          ${CFG.hand ? `<button class="s-hand" id="bHand" type="button">${IC.hand}<span>Hand over<span class="hw"> to Owen</span></span></button>` : ''}
        </div>
        ${CFG.hand ? '<p class="hand-why" id="handWhy" hidden></p>' : ''}
        <div class="s-tabs" role="tablist" aria-label="Server views">
          ${[['project', 'Project'], ['client', L('testClient')], ['log', L('eventLog')]].map(([k, t]) => `<button role="tab" type="button" id="st-${k}" aria-controls="sp-${k}" aria-selected="${S.tab === k}" tabindex="${S.tab === k ? 0 : -1}">${esc(t)}<span class="tdot" hidden></span></button>`).join('')}
        </div>
        <div class="s-body" id="sBody">
          <div class="sp" id="sp-project" role="tabpanel" aria-labelledby="st-project" data-tab="project">
            <div class="tool" role="group" aria-label="Add to the project">
              <button class="sbtn" id="bAddCh" type="button">${IC.plus}Add channel</button>
              <button class="sbtn" id="bAddDev" type="button">${IC.plus}Add device</button>
              <button class="sbtn" id="bAddTag" type="button">${IC.plus}Add tag</button>
              <p class="why" id="toolWhy"></p>
            </div>
            <div class="proj">
              <div class="tree-w"><ul role="tree" id="tree" aria-label="Project tree"></ul></div>
              <div class="props" id="props"></div>
            </div>
          </div>
          <div class="sp" id="sp-client" role="tabpanel" aria-labelledby="st-client" data-tab="client" hidden>
            <div class="chold"><button class="sbtn sm" type="button" id="bHold" aria-pressed="false">Hold readings</button><p class="holdt mono" id="holdT" aria-live="polite"></p></div>
            <div id="client"></div></div>
          <div class="sp" id="sp-log" role="tabpanel" aria-labelledby="st-log" data-tab="log" tabindex="0" hidden><div id="logv"></div></div>
          <div class="ovl" id="ovl" hidden></div>
        </div>
      </div>`;
    $$('.s-tabs [role=tab]').forEach((b) => {
      b.onclick = () => setTab(b.id.slice(3), true);
      b.onkeydown = (e) => {
        const tabs = $$('.s-tabs [role=tab]'), i = tabs.indexOf(b);
        let j = null;
        if (e.key === 'ArrowRight') j = (i + 1) % tabs.length; else if (e.key === 'ArrowLeft') j = (i + tabs.length - 1) % tabs.length;
        else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = tabs.length - 1;
        if (j != null) { e.preventDefault(); setTab(tabs[j].id.slice(3), true); tabs[j].focus(); }
      };
    });
    $('#bAddCh').onclick = () => tool('channel');
    $('#bAddDev').onclick = () => tool('device');
    $('#bAddTag').onclick = () => tool('tag');
    if (CFG.hand) $('#bHand').onclick = () => tryHandOver();
    $('#bHold').onclick = () => setHold(!S.hold);
    setupTree();
  }
  function setTab(k, user) {
    if (S.tab === k) { if (user) hookCall('onTab', k); return; }
    S.tab = k;
    $$('.s-tabs [role=tab]').forEach((b) => { const on = b.id === 'st-' + k; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on) b.querySelector('.tdot').hidden = true; });
    $$('.sp').forEach((p) => { p.hidden = p.dataset.tab !== k; });
    if (k === 'client') renderClient();
    if (k === 'log') renderLog(true);
    if (user) { lastAction = performance.now(); hookCall('onTab', k); }
    evaluate();
  }
  function hookCall(name, a, b, c) { if (hooks[name]) hooks[name](a, b, c); }
  /* Hold readings: the test client and the machine panel stop changing so they can be read; Resume (or opening Compare)
     lets them run again. The server keeps scanning underneath. */
  function setHold(on) {
    if (!!S.hold === !!on) return;
    S.hold = on ? { t: sim.t, live: JSON.parse(JSON.stringify(sim.live)) } : null;
    const b = $('#bHold'); b.setAttribute('aria-pressed', String(!!on)); b.textContent = on ? 'Resume' : 'Hold readings';
    $('#holdT').textContent = on ? 'Held at ' + clock(S.hold.t) + '. The server is still scanning.' : '';
    document.body.classList.toggle('held', !!on);
    lastAction = performance.now();
    updateClient(true); updatePanel();
  }

  /* ---------- the toolbar ---------- */
  const channelOf = (id) => { const x = id && id !== 'root' ? E.locate(sim.project, id) : null; return x ? x.channel : null; };
  const deviceOf = (id) => { const x = id && id !== 'root' ? E.locate(sim.project, id) : null; return x && x.device ? x.device : null; };
  function updateToolbar() {
    const ch = channelOf(S.sel), dv = deviceOf(S.sel), ro = S.readOnly;
    const set = (b, ok) => { b.setAttribute('aria-disabled', String(!ok)); b.classList.toggle('dis', !ok); if (ok) b.removeAttribute('aria-describedby'); else b.setAttribute('aria-describedby', 'toolWhy'); };
    set($('#bAddCh'), !ro); set($('#bAddDev'), !ro && !!ch); set($('#bAddTag'), !ro && !!dv);
    $('#toolWhy').textContent = ro ? 'Read only. This is the project as you handed it over.'
      : !ch && !dv ? 'To add a device, select a channel. To add a tag, select a device.'
        : !dv ? 'To add a tag, select a device.' : '';
  }
  function tool(kind) {
    const b = $({ channel: '#bAddCh', device: '#bAddDev', tag: '#bAddTag' }[kind]);
    if (b.getAttribute('aria-disabled') === 'true') { const w = $('#toolWhy'); w.classList.remove('nudge'); void w.offsetWidth; w.classList.add('nudge'); announce(w.textContent); return; }
    lastAction = performance.now();
    S.confirmDel = false;
    if (kind === 'channel') S.form = { kind, isNew: true };
    else if (kind === 'device') S.form = { kind, isNew: true, parentId: channelOf(S.sel).id };
    else S.form = { kind, isNew: true, parentId: deviceOf(S.sel).id };
    renderProps();
    const f = $('#f-name'); if (f) { f.focus({ preventScroll: true }); $('#props').scrollIntoView({ block: 'nearest', behavior: K.reduced() ? 'auto' : 'smooth' }); }
    hookCall('onForm', kind);
  }

  /* ---------- the tree (role=tree, arrow keys, roving focus) ---------- */
  function renderTree(focusIt) {
    const P = sim.project;
    if (S.focus !== 'root' && !E.locate(P, S.focus)) S.focus = 'root';
    if (S.sel !== 'root' && !E.locate(P, S.sel)) S.sel = 'root';
    const item = (id, level, kind, name, sub, kids) => {
      const has = !!kids && kids.length > 0, exp = has && !S.collapsed.has(id);
      const icon = { root: IC.proj, channel: IC.chan, device: IC.dev, tag: IC.tag }[kind];
      return `<li role="none"><div role="treeitem" id="tn-${id}" data-node="${id}" data-kind="${kind}" aria-level="${level}" aria-selected="${S.sel === id}"${has ? ` aria-expanded="${exp}" aria-owns="children-${id}"` : ''} aria-labelledby="tl-${id}" tabindex="${S.focus === id ? 0 : -1}">`
        + `<span class="tn" style="--lv:${level - 1}"><span class="tw" aria-hidden="true">${has ? (exp ? IC.chevDown : IC.chev) : ''}</span>${icon}<span class="tlab" id="tl-${id}"><span class="tl">${esc(name)}</span>${sub ? `<span class="ts"> ${sub}</span>` : ''}</span></span>`
        + '</div>' + (has ? `<ul role="group" id="children-${id}"${exp ? '' : ' hidden'}>${kids.join('')}</ul>` : '') + '</li>';
    };
    const chans = P.channels.map((ch) => item(ch.id, 2, 'channel', ch.name, esc(E.DRIVER[ch.driver] ? E.DRIVER[ch.driver].label : ch.driver),
      ch.devices.map((dv) => item(dv.id, 3, 'device', dv.name, `<span class="mono">${esc(dv.ip)}</span>`,
        dv.tags.map((tg) => item(tg.id, 4, 'tag', tg.name, `<span class="mono">${esc(tg.address)}</span> · ${esc(tg.dataType)}`, null))))));
    $('#tree').innerHTML = item('root', 1, 'root', 'Project', P.channels.length ? '' : '<span class="tsn">(empty)</span>', chans.length ? chans : null);
    if (focusIt) { const f = $('#tn-' + S.focus); if (f) f.focus(); }
  }
  function visibleItems() { return $$('#tree [role=treeitem]').filter((li) => !li.closest('[role=group][hidden]')); }
  function setupTree() {
    const tree = $('#tree');
    tree.addEventListener('click', (e) => {
      const li = e.target.closest('[role=treeitem]'); if (!li) return;
      const tw = e.target.closest('.tw');
      if (tw && li.hasAttribute('aria-expanded')) { toggleNode(li.dataset.node); return; }
      selectNode(li.dataset.node, { focus: true, pointer: true });
    });
    tree.addEventListener('keydown', (e) => {
      const li = e.target.closest('[role=treeitem]'); if (!li) return;
      const items = visibleItems(), i = items.indexOf(li), id = li.dataset.node;
      const go = (x) => { if (!x) return; S.focus = x.dataset.node; items.forEach((y) => { y.tabIndex = -1; }); x.tabIndex = 0; x.focus(); };
      switch (e.key) {
        case 'ArrowDown': e.preventDefault(); go(items[i + 1]); break;
        case 'ArrowUp': e.preventDefault(); go(items[i - 1]); break;
        case 'Home': e.preventDefault(); go(items[0]); break;
        case 'End': e.preventDefault(); go(items[items.length - 1]); break;
        case 'ArrowRight': e.preventDefault();
          if (li.getAttribute('aria-expanded') === 'false') toggleNode(id, true);
          else if (li.getAttribute('aria-expanded') === 'true') go(li.nextElementSibling.querySelector('[role=treeitem]'));
          break;
        case 'ArrowLeft': e.preventDefault();
          if (li.getAttribute('aria-expanded') === 'true') toggleNode(id, true);
          else { const p = li.closest('[role=group]')?.previousElementSibling; go(p); }
          break;
        case 'Enter': case ' ': e.preventDefault(); selectNode(id, { focus: true }); break;
        default:
      }
    });
  }
  function toggleNode(id, keepFocus) {
    if (S.collapsed.has(id)) S.collapsed.delete(id); else S.collapsed.add(id);
    S.focus = id; renderTree(keepFocus !== false);
  }
  function selectNode(id, o) {
    o = o || {};
    S.sel = id; S.focus = id; S.confirmDel = false;
    const x = id === 'root' ? null : E.locate(sim.project, id);
    S.form = x ? { kind: x.kind, isNew: false, id } : null;
    renderTree(!!o.focus); renderProps(); updateToolbar();
    if (o.pointer && $('#props').getBoundingClientRect().top > $('.tree-w').getBoundingClientRect().top + 10) $('#props').scrollIntoView({ block: 'nearest', behavior: K.reduced() ? 'auto' : 'smooth' });
    lastAction = performance.now();
    hookCall('onSelect', id);
  }

  /* ---------- properties: the forms (inline, never pop-ups) ---------- */
  const fld = (id, label, input, help) => `<div class="fld" id="w-${id}"><label for="${id}">${label}</label>${input}${help ? `<p class="help" id="${id}-h">${help}</p>` : ''}<p class="err" id="${id}-e" hidden></p></div>`;
  const inp = (id, val, o) => `<input id="${id}" name="${id}" type="text" value="${esc(val)}" autocomplete="off" spellcheck="false" autocapitalize="off"${o && o.mono ? ' class="mono"' : ''}${o && o.mode ? ` inputmode="${o.mode}"` : ''}${o && o.help ? ` aria-describedby="${id}-h"` : ''}>`;
  const sel = (id, opts, val, ph) => `<select id="${id}" name="${id}">${ph ? `<option value=""${!val ? ' selected' : ''}>${ph}</option>` : ''}${opts.map(([v, t]) => `<option value="${v}"${String(v) === String(val) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  function renderProps() {
    const box = $('#props'), f = S.form;
    if (!f) {
      const P = sim.project, nd = P.channels.reduce((s, c) => s + c.devices.length, 0), nt = E.allTags(P).length;
      box.innerHTML = `<div class="pempty"><h3 class="ph3">Project</h3><p>${P.channels.length ? `${P.channels.length} channel${P.channels.length === 1 ? '' : 's'}, ${nd} device${nd === 1 ? '' : 's'}, ${nt} tag${nt === 1 ? '' : 's'}.` : 'The project is empty.'}</p>
        <p class="muted">${P.channels.length ? 'Select a channel, device or tag to see its properties.' : 'Start with Add channel.'}</p></div>`;
      return;
    }
    const x = f.isNew ? null : E.locate(sim.project, f.id);
    if (!f.isNew && !x) { S.form = null; renderProps(); return; }
    const n = x ? x.node : {};
    let head, body;
    if (f.kind === 'channel') {
      head = f.isNew ? 'New channel' : 'Channel properties';
      body = fld('f-name', 'Name', inp('f-name', n.name || ''))
        + fld('f-driver', 'Driver', sel('f-driver', E.DRIVERS.map((d) => [d.id, d.label]), n.driver || '', 'Choose a driver'));
    } else if (f.kind === 'device') {
      const ch = f.isNew ? E.locate(sim.project, f.parentId).node : x.channel;
      head = f.isNew ? 'New device on ' + ch.name : 'Device properties';
      const wo = n.wordOrder || 'high';
      body = fld('f-name', 'Name', inp('f-name', n.name || ''))
        + fld('f-ip', 'IP address', inp('f-ip', n.ip || '', { mono: true, mode: 'decimal' }))
        + `<div class="frow">${fld('f-port', 'Port', inp('f-port', n.port != null ? n.port : 502, { mono: true, mode: 'numeric' }))}${fld('f-unit', esc(L('unitId')), inp('f-unit', n.unitId != null ? n.unitId : 1, { mono: true, mode: 'numeric' }))}</div>`
        + `<fieldset class="fld rad" id="fsWo" aria-describedby="f-wo-h"><legend>${esc(L('wordOrder'))}</legend>
            <div class="ros"><label class="ro"><input type="radio" name="f-wo" id="f-wo-high" value="high"${wo === 'high' ? ' checked' : ''}><span>High word first</span></label>
            <label class="ro"><input type="radio" name="f-wo" id="f-wo-low" value="low"${wo === 'low' ? ' checked' : ''}><span>Low word first</span></label></div>
            <p class="help" id="f-wo-h">Which half of a 32-bit value comes first. Check the machine's register map.</p></fieldset>`;
    } else {
      const dv = f.isNew ? E.locate(sim.project, f.parentId).node : x.device;
      head = f.isNew ? 'New tag on ' + dv.name : 'Tag properties';
      body = fld('f-name', 'Name', inp('f-name', n.name || ''))
        + fld('f-addr', 'Address', inp('f-addr', n.address || '', { mono: true, mode: 'numeric', help: true }), 'For example 40001 for a holding register, or 00001 for a coil.')
        + `<div class="frow">${fld('f-type', 'Data type', sel('f-type', E.TYPES.map((t) => [t.id, t.label]), n.dataType || 'Word'))}${fld('f-scan', 'Scan rate', sel('f-scan', [[250, '250 ms'], [1000, '1 s'], [5000, '5 s']], n.scanMs || 1000))}</div>`;
    }
    const where = f.isNew ? '' : `<p class="pwhere mono">${esc(f.kind === 'tag' ? x.device.name + '.' + n.name : f.kind === 'device' ? x.channel.name + ' › ' + n.name : n.name)}</p>`;
    const kids = !f.isNew && f.kind !== 'tag' ? (f.kind === 'channel' ? n.devices.length : n.tags.length) : 0;
    const acts = S.confirmDel
      ? `<div class="confirm" role="group" aria-labelledby="cdT"><p id="cdT">Delete ${esc(n.name)}? ${f.kind === 'channel' ? `Its ${kids} device${kids === 1 ? '' : 's'} and their tags go too.` : `Its ${kids} tag${kids === 1 ? '' : 's'} go too.`}</p>
          <button class="sbtn danger" type="button" id="fDelYes">Delete</button><button class="sbtn" type="button" id="fDelNo">Keep it</button></div>`
      : `<div class="pacts"><button class="sbtn" type="submit" id="fSave">Save</button>${f.isNew ? '<button class="sbtn" type="button" id="fCancel">Cancel</button>' : `<button class="sbtn danger" type="button" id="fDelete">${IC.trash}Delete</button>`}</div>`;
    box.innerHTML = `<form class="pform" id="pform" novalidate aria-labelledby="pH"><h3 class="ph3" id="pH">${esc(head)}</h3>${where}<fieldset class="pfs"${S.readOnly ? ' disabled' : ''}><legend class="sr">${esc(head)}</legend>${body}${S.readOnly ? '' : acts}</fieldset></form>`;
    $('#pform').onsubmit = (e) => { e.preventDefault(); save(); };
    const c = $('#fCancel'); if (c) c.onclick = () => { const k = S.form.kind; S.form = S.sel !== 'root' ? { kind: E.locate(sim.project, S.sel).kind, isNew: false, id: S.sel } : null; renderProps(); focusEl($({ channel: '#bAddCh', device: '#bAddDev', tag: '#bAddTag' }[k])); };
    const d = $('#fDelete'); if (d) d.onclick = () => del(false);
    const dy = $('#fDelYes'); if (dy) { dy.onclick = () => del(true); }
    const dn = $('#fDelNo'); if (dn) dn.onclick = () => { S.confirmDel = false; renderProps(); focusEl($('#fDelete')); };
    $$('#pform input, #pform select').forEach((i) => i.addEventListener('input', () => clearErr(i)));
  }
  function readForm() {
    const v = (id) => { const e = $('#' + id); return e ? e.value : undefined; };
    const k = S.form.kind;
    if (k === 'channel') return { name: v('f-name'), driver: v('f-driver') };
    if (k === 'device') { const r = $('input[name="f-wo"]:checked'); return { name: v('f-name'), ip: v('f-ip'), port: v('f-port'), unitId: v('f-unit'), wordOrder: r ? r.value : 'high' }; }
    return { name: v('f-name'), address: v('f-addr'), dataType: v('f-type'), scanMs: +v('f-scan') };
  }
  const ERR_ID = { name: 'f-name', driver: 'f-driver', ip: 'f-ip', port: 'f-port', unitId: 'f-unit', address: 'f-addr', dataType: 'f-type', scanMs: 'f-scan' };
  function clearErr(i) {
    const e = $('#' + i.id + '-e'); if (!e || e.hidden) return;
    e.hidden = true; e.textContent = ''; i.removeAttribute('aria-invalid');
    const h = $('#' + i.id + '-h'); if (h) i.setAttribute('aria-describedby', h.id); else i.removeAttribute('aria-describedby');
  }
  function showErrors(errs) {
    $$('#pform .err').forEach((e) => { e.hidden = true; e.textContent = ''; });
    $$('#pform [aria-invalid]').forEach((i) => i.removeAttribute('aria-invalid'));
    let first = null;
    Object.keys(errs).forEach((k) => {
      const id = ERR_ID[k], i = $('#' + id), e = $('#' + id + '-e'); if (!i || !e) return;
      e.innerHTML = `${IC.warn}<span>${esc(R(errs[k]))}</span>`; e.hidden = false; i.setAttribute('aria-invalid', 'true');
      const h = $('#' + id + '-h'); i.setAttribute('aria-describedby', (h ? h.id + ' ' : '') + e.id);
      if (!first) first = i;
    });
    if (first) first.focus();
    return !first;
  }
  function save() {
    if (S.readOnly) return;
    const f = S.form, v = readForm();
    let errs;
    if (f.kind === 'channel') errs = E.validateChannel(v, sim.project, f.isNew ? null : f.id);
    else if (f.kind === 'device') errs = E.validateDevice(v, f.isNew ? E.locate(sim.project, f.parentId).node : E.locate(sim.project, f.id).channel, f.isNew ? null : f.id);
    else errs = E.validateTag(v, f.isNew ? E.locate(sim.project, f.parentId).node : E.locate(sim.project, f.id).device, f.isNew ? null : f.id);
    if (!showErrors(errs)) return;
    const t = now(); sim.scan(t);
    let node, changed = true;
    if (f.isNew) {
      node = f.kind === 'channel' ? sim.addChannel(v, t) : f.kind === 'device' ? sim.addDevice(f.parentId, v, t) : sim.addTag(f.parentId, v, t);
      S.collapsed.delete(f.parentId || 'root');
    } else { const r = sim.update(f.id, v, t); node = r.node; changed = r.reread; }
    lastAction = performance.now(); watchQuality();
    S.sel = node.id; S.focus = node.id; S.form = { kind: f.kind, isNew: false, id: node.id }; S.confirmDel = false;
    renderTree(true); renderProps(); updateToolbar(); renderClient(); renderLog();
    announce((f.isNew ? 'Added ' : 'Saved ') + node.name + '.');
    hookCall('onSave', f.kind, node, f.isNew, changed);
    evaluate();
  }
  function del(confirmed) {
    if (S.readOnly) return;
    const x = E.locate(sim.project, S.form.id); if (!x) return;
    const kids = x.kind === 'channel' ? x.node.devices.length : x.kind === 'device' ? x.node.tags.length : 0;
    if (kids && !confirmed) { S.confirmDel = true; renderProps(); focusEl($('#fDelYes')); return; }
    const parent = x.kind === 'tag' ? x.device.id : x.kind === 'device' ? x.channel.id : 'root', name = x.node.name;
    sim.remove(x.node.id, now());
    lastAction = performance.now(); watchQuality();
    selectNode(parent, { focus: true });
    renderClient(); renderLog();
    announce('Deleted ' + name + '.');
    hookCall('onDelete', x);
    evaluate();
  }

  /* ---------- the test client ---------- */
  let clientKey = '';
  function qualityHTML(q) {
    if (!q) return '<span class="q q-wait">Waiting</span>';
    return q === 'Good' ? `<span class="q q-good">${IC.good}Good</span>` : `<span class="q q-bad">${IC.bad}Bad</span>`;
  }
  function renderClient(force) {
    const box = $('#client'); if (!box) return;
    const list = E.allTags(sim.project);
    const review = S.readOnly && MODE === 'do';
    const key = list.map((x) => x.tag.id + ':' + x.tag.name + ':' + x.tag.address + ':' + x.tag.dataType + ':' + x.device.name + ':' + (x.tag.verified ? x.tag.verified.at : '')).join('|') + '|' + S.readOnly + '|' + K.REL;
    if (!force && key === clientKey) { updateClient(); return; }
    clientKey = key;
    const had = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.cmp : null;
    if (!list.length) {
      box.innerHTML = `<div class="cempty"><p>No tags yet. Add a tag in the Project tab, and it shows up here with its live value.</p></div>`;
      return;
    }
    /* in review, both columns are as they stood at the hand-over: the tag's value then, and the reading it was compared with, then */
    const judged = review && sim.handover ? E.grade('do', sim.project, sim, sim.handover.t).sent : null;
    const truthOf = (tagId) => {
      const j = judged && judged.find((y) => y.id === tagId); if (!j) return null;
      const v = j.coil ? (j.panel === 'On' ? 'Running' : 'Stopped') : j.panel + (j.unit ? ' ' + j.unit : '');
      return { label:j.panelLabel, v, ok:j.ok };
    };
    box.innerHTML = `<table class="ct${review ? ' rv' : ''}"><caption class="sr">${esc(L('testClient'))}: every tag with its live value, quality and the time of the last update</caption>
      <thead><tr><th scope="col" class="c-tag">Tag</th><th scope="col" class="c-val">Value</th><th scope="col" class="c-q">Quality</th><th scope="col" class="c-ts">Updated</th>${review ? '<th scope="col" class="c-tr">On the capper at hand-over</th>' : ''}<th scope="col" class="c-act"><span class="sr">Actions</span></th></tr></thead>
      <tbody>${list.map((x) => {
        const tv = review ? truthOf(x.tag.id) : null, vd = x.tag.verified;
        return `<tr data-tag="${x.tag.id}"><th scope="row" class="c-tag"><span class="mono tagn">${esc(x.device.name)}.<wbr>${esc(x.tag.name)}</span><span class="tagm mono">${esc(x.tag.address)} · ${esc(x.tag.dataType)}</span></th>
          <td class="c-val" data-label="Value"><span class="v mono"></span></td><td class="c-q" data-label="Quality"></td><td class="c-ts mono" data-label="Updated"></td>
          ${review ? `<td class="c-tr" data-label="On the capper at hand-over">${tv ? `<span class="compared">${esc(tv.label)}</span><span class="mono">${esc(tv.v)}</span><span class="rvres ${tv.ok ? 'ok' : 'no'}">${tv.ok ? IC.good + 'Matches' : IC.bad + 'Doesn\'t match'}</span>` : '<span class="muted">Not handed over</span>'}</td>` : ''}
          <td class="c-act"><button class="sbtn sm cmpb" type="button" data-cmp="${x.tag.id}" aria-label="${esc(L('compare'))}: ${esc(fullName(x))}">${esc(L('compare'))}</button>${vd ? `<span class="vbadge">${IC.verified}<span>Verified</span> <span class="mono">${esc(clock(vd.at))}</span></span>` : ''}</td></tr>`;
      }).join('')}</tbody></table>`;
    $$('.cmpb', box).forEach((b) => { b.onclick = () => openCompare(b.dataset.cmp, b); });
    updateClient(true);
    if (had) { const b = box.querySelector(`[data-cmp="${had}"]`); if (b) b.focus({ preventScroll: true }); }
  }
  const shown = {};
  function updateClient(all) {
    const box = $('#client'); if (!box || !box.querySelector('tbody')) return;
    if (S.hold && !all) return;
    const frozen = S.readOnly && MODE === 'do' && sim.handover ? {} : null;
    if (frozen) sim.handover.all.forEach((x) => { frozen[x.id] = { quality: x.quality, text: x.board, ts: sim.handover.t }; });
    $$('tbody tr', box).forEach((tr) => {
      const id = tr.dataset.tag, lv = frozen ? frozen[id] || sim.live[id] : (S.hold && S.hold.live ? S.hold.live[id] : sim.live[id]), st = shown[id] || (shown[id] = {});
      const text = lv && lv.quality === 'Good' ? lv.text : '', q = lv ? lv.quality : null, ts = lv ? clock(lv.ts) : '';
      const v = tr.querySelector('.v');
      if (all || st.text !== text || v.dataset.t !== text) {
        if (!all && st.text != null && st.text !== text && text && !K.reduced()) { v.classList.remove('flash'); void v.offsetWidth; v.classList.add('flash'); }
        v.textContent = text; v.dataset.t = text;
        v.parentElement.classList.toggle('blank', !text);
        if (!text) v.innerHTML = '<span class="sr">No value</span>';
        st.text = text;
      }
      if (all || st.q !== q) { tr.querySelector('.c-q').innerHTML = qualityHTML(q); st.q = q; }
      if (all || st.ts !== ts) { tr.querySelector('.c-ts').textContent = ts; st.ts = ts; }
    });
  }

  /* ---------- the event log ---------- */
  let logKey = '';
  function sevHTML(s) {
    return s === 'Error' ? `<span class="sev s-err">${IC.bad}Error</span>` : s === 'Warning' ? `<span class="sev s-warn">${IC.warn}Warning</span>` : `<span class="sev s-info">${IC.info}Info</span>`;
  }
  function renderLog(force) {
    const box = $('#logv'); if (!box) return;
    if (S.tab !== 'log' && !force) return;
    const key = sim.logV + '|' + K.REL;
    if (!force && key === logKey) return;
    logKey = key;
    const rows = sim.log.slice(0, 60);
    if (!rows.length) { box.innerHTML = '<div class="cempty"><p>Nothing logged yet.</p></div>'; return; }
    box.innerHTML = `<table class="lt"><caption class="sr">${esc(L('eventLog'))}, newest first</caption>
      <thead><tr><th scope="col" class="l-t">Time</th><th scope="col" class="l-s">Severity</th><th scope="col" class="l-m">Message</th><th scope="col" class="l-n">Repeats</th></tr></thead>
      <tbody>${rows.map((e) => `<tr data-log="${esc(e.key)}" class="lv-${e.sev.toLowerCase()}${S.warningKey && e.key?.startsWith(S.warningKey) ? ' log-cue' : ''}"><td class="l-t mono" data-label="Time">${clock(e.t)}</td><td class="l-s" data-label="Severity">${sevHTML(e.sev)}</td><td class="l-m" data-label="Message">${RX(e.msg)}</td><td class="l-n mono" data-label="Repeats">${e.count > 1 ? '×' + e.count : ''}</td></tr>`).join('')}</tbody></table>`;
  }

  /* ---------- panels inside the server: Compare with panel, and the hand-over note ---------- */
  function setOverlayInert(on) {
    const inner = $$('.s-bar, .hand-why, .s-tabs, .sp', srv);
    const outer = [hdr, guide, refs, tabbar, $('.foot'), $('#strip'), $('#refsFab'), $('.skip')].filter(Boolean);
    inner.forEach((e) => { if (on) e.setAttribute('inert', ''); else e.removeAttribute('inert'); });
    outer.forEach((e) => { if (on) e.setAttribute('inert', ''); else if (!e.dataset.keepInert) e.removeAttribute('inert'); });
    if (!on && S.drawer) guide.inert=true;
    document.body.classList.toggle('ov-open', on);
  }
  function openCompare(tagId, opener) {
    const x = tagLoc(tagId); if (!x) return;
    const m = machineByIp(x.device.ip) || MACH[S.mach] || MACH[CFG.ref];
    const pre = x.tag.intent && x.tag.intent.split('.')[0] === m.id ? x.tag.intent : '';
    const held = !!S.hold;
    setHold(false);
    S.ov = { kind: 'cmp', held, tagId, machine: m.id, signal: pre, opener };
    lastAction = performance.now();
    renderOverlay();
    hookCall('onCompare', tagId);
  }
  function closeOverlay(focusBack) {
    const o = S.ov; if (!o) return;
    S.ov = null;
    const ov = $('#ovl'); ov.hidden = true; ov.innerHTML = ''; ov.className = 'ovl';
    ov.removeAttribute('role'); ov.removeAttribute('aria-modal'); ov.removeAttribute('aria-labelledby');
    setOverlayInert(false);
    if (focusBack !== false) {
      let back = o.opener && document.contains(o.opener) ? o.opener : null;
      if (!back && o.tagId) back = $(`[data-cmp="${o.tagId}"]`);
      if (!back && o.kind === 'ho') back = $('#bHand');
      focusEl(back);
    }
  }
  function renderOverlay() {
    const o = S.ov, ov = $('#ovl');
    if (!o) return;
    ov.hidden = false;
    ov.className = 'ovl' + (isPhone() ? ' modal' : '');
    ov.setAttribute('role','dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-labelledby', 'ovH');
    if (o.kind === 'cmp') {
      const x = tagLoc(o.tagId), m = MACH[o.machine];
      const opts = Object.keys(m.signals).map((k) => [m.id + '.' + k, m.signals[k].label]);
      ov.innerHTML = `<div class="ovbox cmp">
        <div class="ovh"><h3 id="ovH">${esc(L('compare'))}</h3><p class="ovsub mono">${esc(fullName(x))}</p><button class="xbtn" type="button" id="ovX" aria-label="Close">${IC.close}</button></div>
        ${o.held ? '<p>Compare uses live readings.</p>' : ''}
        <div class="fld cmpsel"><label for="cmpSig">Which reading on the panel is this tag meant to be?</label>
          ${sel('cmpSig', opts, o.signal, 'Choose a reading on ' + m.name + '\'s panel')}</div>
        <div class="two">
          <div class="ro ro-tag"><p class="rl">This tag</p><p class="rv mono" id="roTag"></p><p class="rq" id="roQ"></p></div>
          <div class="ro ro-pan"><p class="rl">On the machine's panel</p><p class="rv mono" id="roPan"></p><p class="rq" id="roPanU"></p></div>
        </div>
        <p class="cmptimes mono" id="cmpTimes" hidden></p>
        <p class="cmpnote">Watch both for a few seconds. Do they show the same number, and do they move together?</p>
        <div class="ovacts" id="decide" hidden><button class="sbtn" type="button" id="cmpYes">They match. Mark it verified</button><button class="sbtn" type="button" id="cmpNo">They don't match</button></div>
        <p class="why" id="cmpWhy" aria-live="polite"></p>
      </div>`;
      $('#cmpSig').onchange = () => { S.ov.signal = $('#cmpSig').value; $('#cmpWhy').textContent = ''; updateOverlay(); };
      $('#cmpYes').onclick = () => {
        if (!S.ov.signal) { $('#cmpWhy').textContent = 'Choose the reading on the panel first.'; $('#cmpSig').focus(); return; }
        const id = S.ov.tagId, sig = S.ov.signal, t = now(); sim.scan(t);
        const lv0 = sim.live[id];
        if (!lv0 || lv0.quality !== 'Good') { $('#cmpWhy').textContent = 'This tag has no Good reading, so there is nothing to compare yet. Fix the tag first.'; return; }
        const rec = sim.verify(id, sig, t);
        if (rec.refused) { $('#cmpWhy').textContent = 'This tag has no Good reading, so there is nothing to compare yet. Fix the tag first.'; return; }
        lastAction = performance.now();
        closeOverlay(false); renderClient(true);
        focusEl($(`[data-cmp="${id}"]`));
        announce('Marked ' + fullName(tagLoc(id)) + ' verified.');
        K.stmt('verified', 'tag/' + tagLoc(id).tag.name, fullName(tagLoc(id)), { success: rec.wasCorrect, extensions: { reading: MACH[sig.split('.')[0]].signals[sig.split('.')[1]].label } }, clock(t));
        hookCall('onVerify', tagLoc(id), rec);
        evaluate();
      };
      $('#cmpNo').onclick = () => {
        if (!S.ov.signal) { $('#cmpWhy').textContent = 'Choose the reading on the panel first.'; $('#cmpSig').focus(); return; }
        const id = S.ov.tagId, t = now(); sim.scan(t);
        const rec = sim.mismatch(id, S.ov.signal, t);
        renderClient(true);
        lastAction = performance.now();
        closeOverlay();
        announce('Noted: ' + fullName(tagLoc(id)) + ' doesn\'t match the panel.' + (rec.cleared ? ' Its Verified mark is cleared.' : ''));
        K.stmt('reported-mismatch', 'tag/' + tagLoc(id).tag.name, fullName(tagLoc(id)), { success: !rec.wasCorrect }, clock(t));
        hookCall('onMismatch', tagLoc(id), rec);
        evaluate();
      };
      updateOverlay();
      if (S.readOnly) { $('#cmpYes').disabled = true; $('#cmpNo').disabled = true; }
    } else if (o.kind === 'ho') {
      const tags = E.allTags(sim.project), yes = tags.filter((x) => x.tag.verified), no = tags.filter((x) => !x.tag.verified);
      const missing = no.map(fullName);
      if (MODE==='do') {
        const assigned = E.matchItems(sim.project,'capper3');
        for (const item of DO.list) if (!assigned[item.key]) missing.push(item.name);
      }
      const lead = MODE === 'try' ? TR.handover.lead : 'Capper 3, checked against the machine\'s panel this morning:';
      ov.innerHTML = `<div class="ovbox ho">
        <div class="ovh"><h3 id="ovH">${esc(TR.handover.title)}</h3></div>
        <div class="note-paper">
          <p class="hol">${esc(lead)}</p>
          ${yes.length ? `<ul class="holist">${yes.map((x) => `<li><span class="mono">${esc(fullName(x))}</span><span class="hov">${IC.verified}Checked at ${esc(clock(x.tag.verified.at))}</span></li>`).join('')}</ul>` : '<p class="muted">No tags are marked verified yet, so the note has nothing to send.</p>'}
          ${missing.length ? `<p class="hon"><b>Not included:</b> <span class="mono">${missing.map(esc).join(', ')}</span></p>` : ''}
        </div>
        ${yes.length && MODE==='do' ? '<p class="final-note">Sending the note ends this run.</p>' : ''}
        <div id="hoSent" aria-live="polite"></div>
        <div class="ovacts" id="hoActs"><button class="sbtn pri" type="button" id="hoSend"${yes.length ? '' : ' hidden'}>${IC.hand}Send to Owen</button><button class="sbtn" type="button" id="hoNo">Not yet</button></div>
      </div>`;
      $('#hoNo').onclick = () => closeOverlay();
      $('#hoSend').onclick = () => sendHandOver();
    }
    if ($('#ovX')) $('#ovX').onclick = () => closeOverlay();
    setOverlayInert(true);
    const first = o.kind === 'cmp' ? ($('.cmpsel').hidden ? $('#ovX') : $('#cmpSig')) : $('#hoNo');
    ov.scrollTop = 0;
    focusEl(first);
  }
  function updateOverlay() {
    const o = S.ov; if (!o || o.kind !== 'cmp') return;
    const x = tagLoc(o.tagId); if (!x) { closeOverlay(); return; }
    const lv = sim.live[o.tagId];
    const badRead = lv && lv.quality === 'Bad';
    $('#decide').hidden = !o.signal || !lv || lv.quality !== 'Good' || S.readOnly;
    $('.cmpsel').hidden = !!badRead;
    if (badRead) $('#cmpWhy').textContent = 'This tag has no Good reading, so there is nothing to compare yet. Fix the tag first.';
    $('.cmpnote').hidden = $('#decide').hidden;
    const tv = lv && lv.quality === 'Good' ? lv.text : '';
    const roTag = $('#roTag'), roPan = $('#roPan');
    if (roTag.dataset.v !== tv) { roTag.dataset.v = tv; roTag.textContent = tv || 'No value'; roTag.classList.toggle('none', !tv); }
    const q = $('#roQ'), qh = (lv ? qualityHTML(lv.quality) : qualityHTML(null)) + (lv ? `<span class="rts">Updated ${esc(clock(lv.ts))}</span>` : '');
    if (q.dataset.h !== qh) { q.dataset.h = qh; q.innerHTML = qh; }
    let pv = '', pu = '';
    if (o.signal) {
      const [mid, key] = o.signal.split('.'), s = MACH[mid].signals[key];
      $('.cmpnote').textContent = s.coil ? 'Does the tag show the same running state as the panel?' : 'Watch both for a few seconds. Do they show the same number, and do they move together?';
      pv = E.formatPanel(mid, key, E.truth(mid, key, lv?.ts ?? sim.t)); pu = s.unit || (s.coil ? 'Running lamp' : 'no units');
    }
    /* a slow scan: the tag's value is older than the panel's, so say which time each one is from */
    const tm = $('#cmpTimes'), lag = lv && o.signal ? sim.t - lv.ts : 0;
    const tmt = lv && o.signal && (x.tag.scanMs > 1000 || lag > 1.5) ? 'Both readings at ' + clock(lv.ts) : '';
    if (tm.textContent !== tmt) { tm.textContent = tmt; tm.hidden = !tmt; }
    if (roPan.dataset.v !== pv) { roPan.dataset.v = pv; roPan.textContent = pv || 'Choose a reading'; roPan.classList.toggle('none', !pv); }
    const pu0 = $('#roPanU'); if (pu0.textContent !== pu) pu0.textContent = pu;
  }

  /* ---------- the hand-over ---------- */
  function tryHandOver() {
    const b = $('#bHand');
    if (b.getAttribute('aria-disabled') === 'true') {
      const w = $('#handWhy'); w.hidden = false; announce(b.dataset.why || '');
      clearTimeout(tryHandOver.t); tryHandOver.t = setTimeout(() => { w.hidden = true; }, 7000);
      return;
    }
    if (hooks.beforeHand && hooks.beforeHand() === false) return;
    S.ov = { kind: 'ho', opener: b };
    renderOverlay();
  }
  function setHandBlocked(why) {
    const b = $('#bHand'); if (!b) return;
    b.setAttribute('aria-disabled', String(!!why)); b.classList.toggle('dis', !!why); b.dataset.why = why || '';
    const w = $('#handWhy'); w.textContent = why || '';
    if (why) b.setAttribute('aria-describedby', 'handWhy'); else { b.removeAttribute('aria-describedby'); w.hidden = true; }
  }
  function sendHandOver() {
    const t = now(); sim.scan(t);
    const h = sim.handOver(t);
    lastAction = performance.now();
    /* the statement records what was sent: each tag, the panel reading it was compared with, when, and how it stood */
    const gd = MODE === 'do' ? E.grade('do', sim.project, sim, t) : null;
    const sigLabel = (sig) => { const r = sig ? sig.split('.') : null; return r && MACH[r[0]] && MACH[r[0]].signals[r[1]] ? MACH[r[0]].name + ', ' + MACH[r[0]].signals[r[1]].label : ''; };
    K.stmt('handed-over', 'handover', 'Hand-over note to Owen', { extensions: { tags: h.tags.map((x) => {
      const j = gd ? gd.sent.find((y) => y.id === x.id) : null;
      const o0 = { tag: x.device + '.' + x.name, comparedWith: sigLabel(x.verified && x.verified.signal), comparedAt: x.verified ? clock(x.verified.at) : '' };
      if (j) o0.disposition = j.ok ? 'right' : 'incorrect verification';
      return o0;
    }), attempt: ATTEMPT } }, clock(t));
    $('#hoActs').replaceChildren();
    if ($('.final-note')) $('.final-note').hidden=true;
    $('#hoSent').innerHTML = `<p class="sent">${IC.good}${esc(MODE === 'try' ? TR.handover.sent : 'Sent to Owen at ' + clockShort(t) + '.')}</p>`;
    $('#hoSent').tabIndex = -1;
    focusEl($('#hoSent'));
    setHandBlocked('You have already sent the hand-over note.');
    if (MODE === 'try') {
      const g = E.grade('try', sim.project, sim, t), res = { score: g.verifiedCorrect, of: 3, passed: g.verifiedCorrect === 3 };
      markLesson('try', res); setBack('do');
      if (inLessonFrame()) toLesson(Object.assign({ type: 'gqwn-lab-done', mode: 'try' }, res));
    }
    hookCall('onHandOver', h);
    evaluate();
  }

  /* ==================================================== your references ==================================================== */
  function renderRefsShell() {
    const sw = MODE === 'free';
    refs.innerHTML = `<button class="rail" id="refsRail" type="button" aria-expanded="false" aria-controls="refsIn">${IC.refs}<span>${esc(REFS.title)}</span></button>
      <div class="refs-in" id="refsIn">
        <div class="r-head"><label id="refsH" for="reference">${esc(REFS.title)}</label>
          <button class="rx" id="refsClose" type="button">Close</button></div>
        <select id="reference">
          ${['panel','map','site'].map(key => `<option value="${key}">${esc(REFS.tabs[key])}</option>`).join('')}
          <option id="refsMin" value="hide">Hide references</option>
        </select>
        ${sw ? `<div class="r-mach"><label for="refMach">Machine</label>${sel('refMach', Object.keys(MACH).map((k) => [k, MACH[k].name]), S.mach)}</div>` : ''}
        <div class="r-body">
          <div role="region" id="rp-panel" aria-label="${esc(REFS.tabs.panel)}" class="rp"${S.rtab === 'panel' ? '' : ' hidden'}></div>
          <div role="region" id="rp-map" aria-label="${esc(REFS.tabs.map)}" class="rp" tabindex="0"${S.rtab === 'map' ? '' : ' hidden'}></div>
          <div role="region" id="rp-site" aria-label="${esc(REFS.tabs.site)}" class="rp"${S.rtab === 'site' ? '' : ' hidden'}></div>
        </div>
      </div>`;
    $('#reference').onchange = e => {
      if (e.target.value === 'hide') { e.target.value = S.rtab; setRefsMin(true); }
      else setRtab(e.target.value);
    };
    $('#refsRail').onclick = () => setRefsMin(false);
    $('#refsClose').onclick = () => setDrawer(false);
    if (sw) $('#refMach').onchange = () => { S.pinned = true; S.mach = $('#refMach').value; renderRefDocs(); };
    renderRefDocs();
    const fab = document.createElement('button');
    fab.className = 'refs-fab'; fab.id = 'refsFab'; fab.type = 'button';
    fab.setAttribute('aria-expanded', 'false'); fab.setAttribute('aria-controls', 'refs');
    fab.innerHTML = `${IC.refs}<span>${esc(REFS.title)}</span>`;
    fab.onclick = () => setDrawer(!S.drawer);
    app.appendChild(fab);
  }
  function setRtab(k) {
    S.rtab = k;
    $('#reference').value = k;
    refs.scrollTop = 0;
    $$('.rp').forEach((p) => { p.hidden = p.id !== 'rp-' + k; });
    lastAction = performance.now();
  }
  function setRefsMin(v) {
    S.refsMin = v; document.body.classList.toggle('refs-min', v);
    $('#refsRail').setAttribute('aria-expanded', String(!v));
    focusEl(v ? $('#refsRail') : $('#reference'));
  }
  /* The drawer covers the guide. The software remains usable beside it. */
  function setDrawer(v, noFocus) {
    if (v && !S.drawer) { const a = document.activeElement; S.drawerOpener = a && a !== document.body && !refs.contains(a) ? a : $('#refsFab'); }
    S.drawer = v; document.body.classList.toggle('drawer-open', v);
    $('#refsFab').setAttribute('aria-expanded', String(v));
    guide.inert = v || !S.started;
    if (noFocus) return;
    if (v) { const c = $('#refsClose'); setTimeout(() => focusEl(c), 30); }
    else { const back = S.drawerOpener && document.contains(S.drawerOpener) && !S.drawerOpener.closest('[inert]') ? S.drawerOpener : $('#refsFab'); S.drawerOpener = null; focusEl(back); }
  }
  function renderRefDocs() {
    const m = MACH[S.mach], d = DOCS[S.mach];
    const tiles = Object.keys(m.signals).filter((k) => !m.signals[k].coil);
    const lampSig = Object.keys(m.signals).find((k) => m.signals[k].coil);
    $('#rp-panel').innerHTML = `<div class="hmi"><div class="bezel"><div class="scr" role="group" aria-label="${esc(m.name)} operator panel">
        <div class="hmi-h"><span class="hmi-n">${esc(m.name)}</span><span class="lamp" id="lamp"><i aria-hidden="true"></i><span>${lampSig ? 'Running' : 'Running'}</span></span></div>
        <div class="tiles">${tiles.map((k) => { const s = m.signals[k]; return `<div class="tile${/SP|target|limit|Recipe/i.test(s.label) ? ' setp' : ''}"><p class="tl">${esc(s.label)}</p><p class="tv mono" id="pv-${k}"></p><p class="tu">${esc(s.unit || ' ')}</p></div>`; }).join('')}</div>
        <p class="hmi-f">${esc(m.maker)}</p></div></div></div>
      <p class="rnote">${esc(REFS.panelNote)}</p>`;
    $('#rp-map').innerHTML = `<article class="paper sheet"><p class="maker">${esc(d.maker)}</p><h3 class="ptitle">${esc(d.title)}</h3><p class="pnote">${esc(d.note)}</p>
      <p class="rnote">${esc(REFS.typeHelp)}</p><table class="ptab"><caption class="sr">${esc(d.title)}</caption><thead><tr>${d.cols.map((c) => `<th scope="col">${RX(c)}</th>`).join('')}</tr></thead>
      <tbody>${d.rows.map((r) => `<tr>${r.map((c, i) => (i === 1 ? `<th scope="row">${esc(c)}</th>` : `<td${i === 0 || i === 2 ? ' class="mono"' : ''} data-l="${esc(R(d.cols[i]))}">${esc(c)}</td>`)).join('')}</tr>`).join('')}</tbody></table>
      </article>`;
    const st = REFS.site;
    $('#rp-site').innerHTML = `<article class="paper sheet"><p class="maker">Site sheet</p><h3 class="ptitle">${esc(st.title)}</h3>
      <table class="ptab site"><caption class="sr">${esc(st.title)}</caption><thead><tr>${st.cols.map((c) => `<th scope="col">${RX(c)}</th>`).join('')}</tr></thead>
      <tbody>${st.rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${esc(c)}</th>` : `<td class="mono">${esc(c)}</td>`)).join('')}</tr>`).join('')}</tbody></table></article>`;
    updatePanel(true);
  }
  function updatePanel() {
    const m = MACH[S.mach], t = viewT();
    Object.keys(m.signals).forEach((k) => {
      const s = m.signals[k]; if (s.coil) return;
      const e = $('#pv-' + k); if (!e) return;
      const v = E.formatPanel(m.id, k, E.truth(m.id, k, t)); if (e.textContent !== v) e.textContent = v;
    });
  }

  /* ==================================================== layout: phone tabs, tablet drawer and guide ==================================================== */
  function renderTabbar() {
    tabbar.innerHTML = [['guide', 'Guide', IC.guide], ['srv', 'Server', IC.server], ['refs', 'References', IC.refs]]
      .map(([k, t, i]) => `<button type="button" id="tb-${k}" aria-pressed="${S.ptab === k}" aria-controls="${k}">${i}<span>${t}</span><span class="dot" hidden><span class="sr"> (something new)</span></span></button>`).join('');
    $$('#tabbar button').forEach((b) => { b.onclick = () => setPtab(b.id.slice(3), true); });
    document.body.dataset.ptab = S.ptab;
  }
  function setPtab(k, user) {
    S.ptab = k; document.body.dataset.ptab = k;
    $$('#tabbar button').forEach((b) => { const on = b.id === 'tb-' + k; b.setAttribute('aria-pressed', String(on)); if (on) b.querySelector('.dot').hidden = true; });
    if (user) { const p = $('#' + k); if (p) p.scrollTop = p.scrollTop; lastAction = performance.now(); }
  }
  function dot(k) {
    if (!isPhone() || S.ptab === k) return;
    const b = $('#tb-' + k); if (b) b.querySelector('.dot').hidden = false;
  }
  function tabDot(k) { if (S.tab === k) return; const b = $('#st-' + k); if (b) b.querySelector('.tdot').hidden = false; }
  async function reveal(el) {
    if (el.closest('#options[hidden]')) await K.click('#more');
    const sp = el.closest('.sp'); if (sp && sp.hidden) await K.click('#st-' + sp.dataset.tab);
    const rp = el.closest('.rp'); if (rp && rp.hidden) setRtab(rp.id.slice(3));
    const layer = el.closest('#guide') ? 'guide' : el.closest('#srv') ? 'srv' : el.closest('#refs') ? 'refs' : null;
    if (isPhone() && layer && S.ptab !== layer && !el.closest('.ovl.modal')) await K.click('#tb-' + layer);
    if (isTablet() && layer === 'refs' && !S.drawer && el.id !== 'refsFab') await K.click('#refsFab');
    if (isDesktop() && layer === 'refs' && S.refsMin && el.id !== 'refsRail') await K.click('#refsRail');
    if (isTablet() && layer === 'guide' && S.gCollapsed && el.id !== 'gToggle') await K.click('#gToggle');
  }
  K.setReveal(reveal);

  /* ---------- the statement list ("What this would report") ---------- */
  function openReport() {
    if (MODE === 'task') return;
    const back = document.activeElement;
    const list = K.statements.slice().reverse(), hide = scoredOpen();
    /* during a scored attempt the statements are listed without their results, so nothing here gives an answer away */
    const shownResult = (r) => { if (!hide || !r) return r; const o0 = {}; Object.keys(r).forEach((k) => { if (k !== 'success' && k !== 'score') o0[k] = r[k]; }); return o0; };
    sheets.innerHTML = `<div class="sheet-bg" id="repBg"></div><div class="side-sheet" role="dialog" aria-modal="true" aria-labelledby="repH" id="rep">
      <div class="ssh"><h2 id="repH">What this would report</h2><button class="xbtn" type="button" id="repX" aria-label="Close">${IC.close}</button></div>
      <div class="ssb" role="region" aria-label="Statements so far" tabindex="0"><p>Each meaningful thing you do here would send one statement to the learning record: who, what they did, what to, and the result. This is the list so far for this session. Nothing is sent anywhere.</p>
      ${hide ? `<p class="rep-hide">${IC.info}<span>This is a scored attempt, so the results are left out until you ${MODE === 'task' ? 'submit the task' : 'hand over to Owen'}.</span></p>` : ''}
      ${list.length ? `<ol class="stl">${list.map((s) => `<li><p class="stv"><b>${esc(s.verb.display)}</b> ${esc(s.object.name)}</p>${s.labTime ? `<p class="stt mono">${esc(s.labTime)}</p>` : ''}<pre class="stj">${esc(JSON.stringify(hide ? { actor: s.actor, verb: s.verb, object: s.object, result: shownResult(s.result) } : { actor: s.actor, verb: s.verb, object: s.object, result: s.result }, null, 1))}</pre></li>`).join('')}</ol>` : '<p class="muted">No statements yet. Complete a step, verify a tag or answer a question, and it shows up here.</p>'}</div></div>`;
    app.setAttribute('inert', ''); $('#srvLive').setAttribute('aria-hidden', 'true'); if (skipA) skipA.setAttribute('inert', '');
    const close = () => { sheets.innerHTML = ''; app.removeAttribute('inert'); $('#srvLive').removeAttribute('aria-hidden'); if (skipA) skipA.removeAttribute('inert'); focusEl(back && document.contains(back) ? back : $('#bReport')); };
    $('#repX').onclick = close; $('#repBg').onclick = close;
    sheets.closeSheet = close;
    $('#repX').focus();
  }

  /* ---------- reloading or leaving a scored attempt warns first (the work is only in this page) ---------- */
  const unsaved = () => (MODE === 'do' && S.started && !sim.handover) || (MODE === 'task' && !S.readOnly && (sim.verifs.length > 0 || sim.marks.length > 0 || sim.log.some((e) => /^(Saved|Added|Deleted) /.test(e.msg))));
  window.addEventListener('beforeunload', (e) => {
    if (K.QAON || !unsaved()) return;   /* the automated runs reload on purpose; they check unsaved() directly */
    e.preventDefault(); e.returnValue = '';
  });

  document.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const modal = $('#rep') || $('#ovl:not([hidden])') || $('dialog[open]');
    if (!modal) return;
    const f = $$('button, select, [href], [tabindex="0"]',modal).filter(b => b.getClientRects().length && !b.disabled);
    if (!f.length) return;
    const edge = e.shiftKey ? f[0] : f.at(-1);
    if (!modal.contains(document.activeElement) || document.activeElement === edge) {
      e.preventDefault(); focusEl(e.shiftKey ? f.at(-1) : f[0]);
    }
  });

  function coachTurn(on) {
    if (on && S.drawer) setDrawer(false,true);
    document.body.classList.toggle('listening',on);
    srv.inert = on;
    if (on && isPhone()) setPtab('guide');
    guide.scrollTop = 0;
  }

  /* ---------- global keys and input ---------- */
  document.addEventListener('keydown', (e) => {
    lastInput = performance.now();
    if (e.key !== 'Escape' || $('#options:not([hidden])')) return;
    if (sheets.closeSheet && sheets.innerHTML) { sheets.closeSheet(); sheets.closeSheet = null; return; }
    if (S.ov) { e.preventDefault(); closeOverlay(); return; }
    if (S.drawer && isTablet()) { setDrawer(false); return; }
    if (MODE === 'task' && K.EMBED && !$('dialog[open]')) {
      e.preventDefault(); toLesson({type:'gqwn-task-escape',attempt:K.q.get('attempt')});
    }
    hookCall('onEscape');
  });
  ['pointerdown', 'input', 'wheel', 'touchstart'].forEach((ev) => document.addEventListener(ev, () => { lastInput = performance.now(); }, { passive: true }));
  window.addEventListener('resize', () => {
    if (S.ov) { const ov = $('#ovl'); const m = isPhone(); if (ov.classList.contains('modal') !== m) renderOverlay(); }
    if (!isTablet() && S.drawer) setDrawer(false, true);
  });

  /* ==================================================== the guide ==================================================== */
  function guideShell(inner, oneLine) {
    guide.innerHTML = `<h2 id="guideH" class="sr">Guide</h2>
      <div class="g-body" id="gBody">${inner}</div>`;
    utilities();
  }
  const setOneLine = (html) => { const g = $('#gOne'); if (g) g.innerHTML = html; const s = $('#stripT'); if (s) { s.innerHTML = html; $('#strip').hidden = !html; } };
  function veil(on) {
    [srv, refs].forEach((p) => { if (on) { p.setAttribute('inert', ''); p.dataset.keepInert = '1'; } else { p.removeAttribute('inert'); delete p.dataset.keepInert; } });
    document.body.classList.toggle('veiled', on);
    const f = $('#refsFab'); if (f) { if (on) f.setAttribute('inert', ''); else f.removeAttribute('inert'); }
    setSkip();
  }
  /* the skip link leads to Start while the server is locked, and to the server after that */
  const skipA = $('.skip');
  function setSkip() {
    if (!skipA) return;
    const locked = document.body.classList.contains('veiled');
    skipA.textContent = locked ? 'Skip to Start' : 'Skip to the server';
    skipA.setAttribute('href', locked ? '#guide' : '#srv');
  }
  if (skipA) skipA.addEventListener('click', (e) => {
    e.preventDefault();
    const st = $('#cStart') || $('#dStart') || $('#tkStart');
    if (document.body.classList.contains('veiled') && st) { if (isPhone()) setPtab('guide'); st.focus(); return; }
    if (isPhone()) setPtab('srv');
    srv.focus();
  });
  const coachHead = (id, person, ctl) => `<div class="c-head"><div class="c-media" id="${id}">${K.portrait(person, PEOPLE[person].name, 'lg')}</div>
    <div class="c-who"><h3>${esc(PEOPLE[person].name)}</h3><p>${esc(K.firstSentence(PEOPLE[person].role))}</p>${ctl || ''}</div></div>`;
  const voiceCtl = (pre) => `<div class="c-ctl"><button class="ib" type="button" id="${pre}Replay" title="Hear it again" aria-label="Hear it again">${IC.replay}</button>
    <button class="ib" type="button" id="${pre}Voice" aria-pressed="${Voice.on}" aria-label="Voice" title="${Voice.on ? 'Turn my voice off' : 'Turn my voice on'}">${Voice.on ? IC.on : IC.off}</button></div>`;
  function wireVoice(pre) {
    const r = $('#' + pre + 'Replay'), v = $('#' + pre + 'Voice');
    if (r) r.onclick = () => { if (!Voice.on) setVoice(true); else Voice.replay(); };
    if (v) v.onclick = () => {
      if (Voice.blocked) Voice.unblock();
      else setVoice(!Voice.on);
    };
  }
  const blockedBtn = '<p class="sblock" role="status" hidden></p>';
  Voice.onBlocked(blocked => {
    const note=$('.sblock');
    if (!note) return;
    note.hidden=!blocked;
    note.textContent=isPhone() ? 'Sound is blocked. Open More and select Voice.' : 'Sound is blocked. Select Voice to try again.';
    for (const b of $$('#cVoice,#dVoice')) {
      b.setAttribute('aria-pressed',String(!blocked && Voice.on));
      b.title=blocked?'Voice':Voice.on?'Turn my voice off':'Turn my voice on';
    }
  });
  /* play a voice line, with its lip-synced clip in `mediaId` when both exist */
  function speak(id, text, o) {
    o = o || {};
    const box = o.media ? $('#' + o.media) : null;
    if (box && o.clip && K.hasClip(o.clip, id) && Voice.on) {
      box.innerHTML = K.clip(o.clip, o.poster); box.classList.add('vid'); const v = box.querySelector('video');
      const p = Voice.say(id, { text, wait: o.wait, onEnd: () => v.pause(), onStart: () => { try { v.currentTime = 0; const pp = v.play(); if (pp && pp.catch) pp.catch(() => {}); } catch (e) { /* no video */ } } });
      p.then(() => { try { v.pause(); } catch (e) { /* gone */ } });
      return p;
    }
    return Voice.say(id, { text, wait: o.wait });
  }

  const STAGES = MODE === 'try'
    ? ['t1','t2','t3','t5','t6','t9','t10','bottle','t13','t14']
    : MODE === 'do' ? ['channel','device','caps','rejects','torque','running','owen','hand']
    : MODE === 'task' ? ['lpm','applied','gluePV'] : [];
  const progress = $('#progress');
  progress.innerHTML = STAGES.map(() => '<span></span>').join('');
  const stamp = document.createElement('div');
  stamp.className = 'stamp'; stamp.setAttribute('role','status'); stamp.setAttribute('aria-live','polite');
  stamp.setAttribute('aria-atomic','true');
  document.body.append(stamp);
  let hideStamp;
  function acknowledge(target, sound=true) {
    if (sound) Voice.effect('tick');
    if (!target?.getClientRects().length) return;
    const r = target.getBoundingClientRect();
    const mark = document.createElement('div');
    mark.className = 'step-mark';
    mark.setAttribute('aria-hidden','true');
    mark.innerHTML = IC.good;
    Object.assign(mark.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
    document.body.append(mark);
    setTimeout(() => mark.remove(),310);
  }
  function stage(key,label,target,sound=true) {
    const segment = progress.children[STAGES.indexOf(key)];
    if (!segment || segment.classList.contains('complete')) return;
    segment.classList.add('complete');
    acknowledge(target,sound);
    if (sound) Voice.effect('stage');
    clearTimeout(hideStamp);
    /* in the coached practice on a wide screen the stamp sits where Marisol's line was, so her name stays in view */
    const part = MODE === 'try' && !isPhone() ? $('#cPart') : null;
    stamp.style.top = ((part && part.getClientRects().length ? part : progress).getBoundingClientRect().bottom+10)+'px';
    stamp.style.width = (guide.clientWidth || innerWidth) - 24 + 'px';
    stamp.innerHTML = IC.good + '<span>'+esc(label)+'</span>';
    hideStamp = setTimeout(() => stamp.replaceChildren(),1200);
    dot('guide');
  }
  function clearStamp() { clearTimeout(hideStamp); stamp.replaceChildren(); }
  window.addEventListener('pagehide',clearStamp);
  document.addEventListener('click',e=>{
    if (!e.target.closest('#more,#options,.utilities')) { clearStamp(); $$('.step-mark').forEach(el => el.remove()); }
  },true);
  async function finishStages(pass) {
    for (const segment of progress.children) segment.classList.add('complete');
    await K.sleep(K.FAST?60:1200);
    clearStamp();
    if (pass) await Voice.effect('finish');
    if (S.ov) closeOverlay(false);
  }
  function revealScore(root,total) {
    const number = root.querySelector('[data-score]');
    if (!number || K.reduced()) return;
    number.style.minWidth=number.getBoundingClientRect().width+'px';
    number.style.display='inline-block';
    number.style.textAlign='right';
    const start = performance.now();
    const effects = Array.from(root.querySelectorAll('tbody .res')).map((el,i) =>
      el.animate([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],{duration:175,delay:i*150,fill:'backwards'}));
    let frame;
    function count(now) {
      const t = Math.max(0,Math.min(1,(now-start)/600));
      number.textContent = Math.round(total*t);
      if (t<1) frame = requestAnimationFrame(count);
    }
    count(start);
    root.addEventListener('click',()=>{
      cancelAnimationFrame(frame); number.textContent=total;
      effects.forEach(effect=>effect.finish());
    },{once:true});
  }

  /* ==================================================== TRY ==================================================== */
  function setupTry() {
    const steps = TR.steps, N = steps.length;
    const T = { i: -1, done: {}, bad: {}, nudged: {}, firstAns: {}, completeAt: null, finished: false, lastSay: null };
    const filler = MACH.filler3;
    const fillerDevs = () => { const out = []; sim.project.channels.forEach((ch) => { if (ch.driver !== 'modbus-tcp') return; ch.devices.forEach((d) => { if (d.ip === filler.ip && +d.port === 502 && +d.unitId === 1) out.push({ ch, d }); }); }); return out; };
    const tagAt = (off, type, area) => { for (const x of fillerDevs()) for (const tg of x.d.tags) { const a = E.parseAddress(tg.address); if (a && a.area === (area || 'holding') && a.offset === off && (!type || tg.dataType === type)) return { device: x.d, tag: tg, channel: x.ch }; } return null; };
    /* a signal counts only through a tag verified against that signal's own panel reading (the same rule as the grader) */
    const verifiedAs = (k) => E.allTags(sim.project).find((x) => E.verifiedFor(x, 'filler3.' + k, sim.t, sim.env)) || null;
    /* the fill-temperature tag the learner is working on: the one compared with PV, otherwise the newest Float at 40013 */
    const fillTag = () => {
      const all = []; for (const x of fillerDevs()) for (const tg of x.d.tags) { const a = E.parseAddress(tg.address); if (a && a.area === 'holding' && a.offset === 12 && tg.dataType === 'Float') all.push({ device: x.d, tag: tg, channel: x.ch }); }
      return all.find((x) => x.tag.verified && x.tag.verified.signal === 'filler3.fillPV') || all[all.length - 1] || null;
    };
    const P = {
      channelModbus: () => sim.project.channels.some((c) => c.driver === 'modbus-tcp'),
      deviceFiller3: () => fillerDevs().length > 0,
      tagLineSpeed: () => !!tagAt(0, 'Word'),
      viewTestClient: () => S.tab === 'client',
      verifiedLineSpeed: () => !!verifiedAs('speed'),
      tagFillTemp: () => !!fillTag(),
      /* done by a right decision in Compare against PV: "They don't match" while the tag really is wrong, or a correct
         "They match" when the word order was already right (then the planted mismatch is skipped, see T.branch) */
      mismatchFillTemp: () => !!T.t7 || !!verifiedAs('fillPV'),
      wordOrderLow: () => { const x = fillTag(); return !!x && x.device.wordOrder === 'low'; },
      verifiedFillTemp: () => !!verifiedAs('fillPV'),
      /* the tag at 40090 has been read and refused; from here on the steps follow that one tag */
      tagBadAddress: () => { const x = tagAt(89, null); const lv = x && sim.live[x.tag.id]; if (lv && lv.err === 'illegal') { T.badId = x.tag.id; return true; } return false; },
      viewEventLog: () => S.tab === 'log' && !!T.badId && sim.log.some((e) => e.key && e.key.indexOf('illegal:' + T.badId + ':') === 0),
      badTagGone: () => !!T.badId && !tagLoc(T.badId),
      verifiedBottleCount: () => !!verifiedAs('bottles'),
      handedOver: () => !!sim.handover
    };
    /* when a save makes the step's target wrong, the step's "bad" line plays once */
    const BRANCH_NOTE = "Low word first is already set. The readings match. With high word first, the same two registers would give a number that can't be a temperature.";
    const T7_SAME = 'Look again. The tag and the panel show the same temperature, and they move together. When they match, mark it verified.';
    const BADON = { t2: { kind: 'device' }, t3: { kind: 'tag', off: 0, re: /speed|line/i }, t6: { kind: 'tag', off: 12, re: /temp|fill|pv/i }, t13: { kind: 'tag', off: 2, re: /bottle|count/i } };
    guideShell(`${blockedBtn}<section class="card coach" id="coach" aria-labelledby="coachN">
        ${coachHead('cMedia', 'marisol', '').replace('<h3>', '<h3 id="coachN">')}
        <p class="c-part" id="cPart">Before you start</p>
        <div class="c-say" id="cSay" aria-live="polite" tabindex="-1"><p>${esc(C.t_intro)}</p></div>
        <div class="c-do" id="cDo" hidden><p class="dl">Do this:</p><p class="dt" id="cDoT"></p></div>
        <div id="cQ"></div>
        <div class="c-acts"><button class="gbtn sec" type="button" id="cShow" hidden>Show me where</button><button class="gbtn pri" type="button" id="cNext" hidden>Next</button></div>
        <p class="c-nudge" id="cNudge" hidden></p>
      </section>
      <div id="cEnd"></div>`, '');
    setHandBlocked('You hand over at the end, once your tags are verified.');
    startCard('cStart', `<p>${esc(C.t_intro)}</p>`, () => {
      K.stmt('launched', 'try', TR.title, {}, clock(now()));
      $('#cNext').onclick = next;
      next();
      focusEl($('#cSay'));
    });
    $('#cShow').onclick = showWhere;
    function stepLabel(s) { return `Step ${T.i + 1} of ${N} · ${TR.parts[s.part]}`; }
    let autoNext;
    function enter(i) {
      clearTimeout(autoNext); clearStamp();
      S.warningKey = null;
      $('.log-cue')?.classList.remove('log-cue');
      T.i = i; T.repair = null; T.completeAt = null; clearRing();
      clockAt(i, now());
      const s = steps[i];
      $('#cPart').textContent = stepLabel(s);
      $('#cNudge').hidden = true;
      showNext(false);
      coachTurn(!!s.ask);
      $('#cShow').hidden = !!s.ask;
      $('#cReplay').hidden = !!s.ask;
      if (s.id === 't14' && !sim.handover) { setHandBlocked(null); $('#bHand').classList.add('pri'); }
      if (s.ask) {
        const q = TR.questions[s.ask];
        $('#cSay').innerHTML = '';
        $('#cDo').hidden = true;
        $('#cQ').innerHTML = `<form class="qf" id="qForm" novalidate><fieldset tabindex="-1"><legend class="q-stem">${RX(q.stem)}</legend>
          ${q.options.map((o) => `<label class="opt"><input type="radio" name="q-${s.id}" value="${o.id}"><span class="ol">${o.id}</span><span class="ot">${RX(o.text)}</span></label>`).join('')}</fieldset>
          <div class="q-acts"><button class="gbtn pri" type="submit" id="qCheck" hidden>Check</button><p class="why" id="qWhy" aria-live="polite"></p></div><div class="q-fb" id="qFb" aria-live="polite"></div></form>`;
        $('#qForm').onsubmit = (e) => { e.preventDefault(); check(s, q); };
        $$('#qForm input').forEach((r) => r.addEventListener('change', () => {
          $('#qWhy').textContent = ''; $('#qFb').replaceChildren();
          $('#qCheck').hidden = false;
          $('#qForm').classList.remove('retry');
          $('#qForm legend').classList.remove('sr');
          $$('#qForm .opt').forEach(el => el.classList.remove('incorrect'));
        }));
        setOneLine(`Answer Marisol's question in the guide.`);
        focusEl($('#qForm fieldset'));
        return;
      }
      $('#cQ').innerHTML = '';
      $('#cSay').innerHTML = `<p>${RX(C[s.say])}</p>`;
      $('#cDo').hidden = true;
      setOneLine(RX(s.do));
      dot('guide');
      speak(s.say, R(C[s.say]));
      hookCall('evaluate');
    }
    function check(s, q) {
      const r = $(`#qForm input[name="q-${s.id}"]:checked`);
      if (!r) { $('#qWhy').textContent = 'Choose an answer first.'; return; }
      const o = q.options.find((x) => x.id === r.value);
      if (!T.firstAns[s.id]) {
        T.firstAns[s.id] = o.id;
        K.stmt('answered', 'question/' + s.ask, R(q.stem), { response: o.id, success: !!o.ok }, clock(now()));
      }
      $('#qCheck').hidden = true;
      $('#qForm legend').classList.toggle('sr',!!o.ok);
      $('#qForm').classList.toggle('retry', !o.ok);
      r.closest('label').classList.add(o.ok ? 'correct' : 'incorrect');
      $('#qFb').innerHTML = `<div class="fb ${o.ok ? 'ok' : 'no'}">${o.ok ? IC.good : IC.info}<p><span class="sr">${o.ok ? 'Right. ' : 'Not quite. '}</span>${RX(C[o.say])}</p></div>`;
      Voice.stop();
      if (o.ok) Voice.effect('tick');
      speak(o.say, R(C[o.say]));
      const fb = $('#qFb');
      fb.tabIndex = -1;
      $('#cReplay').hidden = false;
      if (o.ok) {
        $('#qForm fieldset').hidden = true;
        acknowledge($('#qFb .fb'),false);
        complete(s);
      }
      focusEl(fb);
    }
    function complete(s) {
      if (T.done[s.id]) return;
      $('#cShow').hidden = true;
      $('#cReplay').hidden = !s.ask && !s.then;
      const label = {t1:'Channel added',t2:'Device added',t3:'Line speed added',t5:'Line speed verified',
        t6:'Fill temperature added',t9:'Fill temperature verified',t10:'Test tag added',t13:'Bottle count verified',t14:'Handed over'}[s.id];
      if (!s.ask) {
        Voice.stop();
        const target = s.id === 't14' ? $('#hoSent') : s.id === 't4' || s.id === 't11' ? $('#st-'+S.tab)
          : document.activeElement?.closest('.cmpb') || $(`#tn-${S.sel} > .tn`);
        if (label) stage(s.id,label,target);
        else acknowledge(target);
      }
      T.done[s.id] = true; T.completeAt = performance.now(); clearRing();
      if (s.id === 't7' && T.t7 !== 'mismatch') T.branch = true;
      if (!s.ask) K.stmt('completed', 'step/' + s.id, R(s.do), { success: true }, clock(now()));
      else K.stmt('completed', 'step/' + s.id, R(TR.questions[s.ask].stem), { success: true }, clock(now()));
      $('#cNudge').hidden = true;
      if (s.then) {
        S.warningKey = "illegal:"+T.badId+":";
        const warning = $$('#logv tr').find(row => row.dataset.log?.startsWith('illegal:'+T.badId+':'));
        if (warning) { warning.classList.add('log-cue'); warning.scrollIntoView({block:'nearest'}); }
        $('#cSay').innerHTML = `<p>${RX(C[s.then])}</p>`;
        speak(s.then, R(C[s.then]), { wait: true }).then(() => { if (T.i === steps.indexOf(s)) showNext(true); });
      } else if (s.id === 't14') finishTry();
      else {
        if (!s.ask) $('#cSay').textContent = s.id === 't7' && T.branch ? BRANCH_NOTE : label ? '' : 'Step complete.';
        /* a stamped stage moves on by itself, so Next only appears if something stops it (a dialog, typing, a menu) */
        if (label) { showNext(false); autoNext = setTimeout(() => {
          if (!S.ov && !typing() && !sheets.innerHTML && !S.drawer && $('#options').hidden && !T.finished) next();
          else showNext(true);
        },1200); }
        else showNext(true);
      }
      dot('guide');
    }
    function showNext(on, label) {
      const b = $('#cNext'); if (!b) return;
      b.hidden = !on; b.textContent = label || 'Next';
      if (!on) return;
      if (!K.reduced()) { b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse'); }
      if (!typing() && !S.ov && !(sheets.innerHTML)) {
        /* focus moves to Next only when the learner is already in the guide; anywhere else it stays where they are, and
           the step being done is announced instead */
        const a = document.activeElement, inGuide = !a || a === document.body || $('#guide').contains(a);
        if (inGuide) b.focus({ preventScroll: false }); else if (!stamp.textContent) announce('Step done. Next is ready in the guide.');
      }
      if (isPhone() && S.ptab !== 'guide') setOneLine('Step complete. Open Guide.');
    }
    function next() {
      clearTimeout(autoNext);
      if (T.i>=0 && steps[T.i].ask) Voice.stop();
      let i = T.i + 1;
      /* moved along: steps whose state is already right are passed without stopping */
      const skip = (st) => (st.id === 'q3' && T.branch) || (!st.ask && !st.then && st.id !== 't14' && P[st.done]());
      while (i < N && skip(steps[i])) {
        if (steps[i].ask) { i++; continue; }
        if (steps[i].id === 't9') stage('t9','Fill temperature verified',document.activeElement);
        T.done[steps[i].id] = true; if (steps[i].id === 't7' && T.t7 !== 'mismatch') T.branch = true; K.stmt('completed', 'step/' + steps[i].id, R(steps[i].do || TR.questions[steps[i].ask].stem), { success: true, extensions: { movedAlong: true } }, clock(now())); i++; }
      if (i >= N) return;
      const hadFocus = document.activeElement === $('#cNext');
      enter(i);
      /* the Next button has gone; keep the keyboard user's place by moving to Marisol's new line, or to the question */
      if (hadFocus) focusEl(steps[i].ask ? $('#qForm fieldset') : $('#cSay'));
    }
    function evaluateTry() {
      if (!S.started || T.i < 0 || T.finished) return;
      const s = steps[T.i];
      if (s.ask || T.done[s.id]) return;
      if (P[s.done]()) complete(s);
      else cue(false);
    }
    hooks.evaluate = evaluateTry;
    hooks.onSave = (kind, node, isNew) => {
      const s = steps[T.i]; if (!s || T.done[s.id] || s.ask) return;
      if (s.id === 't13' && tagAt(2,'DWord')) {
        Voice.stop();
        stage('bottle','Bottle count added',$(`#tn-${node.id} > .tn`));
        T.repair = null;
        $('#cSay').textContent = 'Compare the bottle count with the panel, then mark it verified.';
        $('#cReplay').hidden = true;
        setOneLine($('#cSay').textContent);
        return;
      }
      if ((s.id === 't1' && kind === 'channel' || s.id === 't10' && kind === 'tag') && !P[s.done]()) T.repair = node.id;
      if (!s.bad) return;
      const b = BADON[s.id]; if (!b || b.kind !== kind) return;
      if (P[s.done]()) return;
      if (kind === 'tag') {
        const x = E.locate(sim.project, node.id), a = E.parseAddress(node.address);
        const near = a && Math.abs(a.offset - b.off) <= 3, named = b.re.test(node.name), only = x && x.device.tags.length === 1;
        if (!(near || named || only)) return;
      }
      T.repair = node.id;
      if (!T.bad[s.id]) sayBad(s);
    };
    function wrongSignal(s,rec) {
      const expected = { t5:'speed',t7:'fillPV',t9:'fillPV',t13:'bottles' }[s.id];
      if (!expected || rec.signal === 'filler3.' + expected) return false;
      const msg = 'Choose ' + filler.signals[expected].label + ' on the panel.';
      $('#cSay').textContent = msg; setOneLine(esc(msg)); dot('guide'); return true;
    }
    hooks.onVerify = (x, rec) => {
      const s = steps[T.i]; if (!s || wrongSignal(s,rec)) return;
      const isFill = x && x.tag.id === (fillTag() || { tag: {} }).tag.id && rec.signal === 'filler3.fillPV';
      if (s.id === 't7' && isFill && rec.wasCorrect) T.t7 = 'match';
      if ((s.id === 't7' || s.id === 't9') && isFill && !rec.wasCorrect && !T.bad.t7) { T.bad.t7 = true; $('#cSay').innerHTML = `<p>${RX(C.t7_bad)}</p>`; speak('t7_bad', C.t7_bad); }
      if (s.id === 't13' && rec.signal === 'filler3.bottles' && !rec.wasCorrect && !T.bad.t13) sayBad(s);
    };
    hooks.onMismatch = (x, rec) => {
      const s = steps[T.i]; if (!s || wrongSignal(s,rec) || s.id !== 't7') return;
      const isFill = x && x.tag.id === (fillTag() || { tag: {} }).tag.id && rec.signal === 'filler3.fillPV';
      if (!isFill) return;
      if (!rec.matched) T.t7 = 'mismatch';
      else { $('#cSay').innerHTML = `<p>${esc(T7_SAME)}</p>`; announce(T7_SAME); }
    };
    function sayBad(s) {
      T.bad[s.id] = true;
      $('#cSay').innerHTML = `<p>${RX(C[s.bad])}</p>`;
      speak(s.bad, R(C[s.bad]));
      dot('guide');
    }
    async function finishTry() {
      T.finished = true;
      await finishStages(true);
      $('#cDo').hidden = true; $('#cShow').hidden = true; $('#cPart').textContent = `Part ${TR.parts.length} of ${TR.parts.length} · ${TR.parts[TR.parts.length - 1]}`;
      $('#cSay').innerHTML = `<p>${RX(C.t_done)}</p>`;

      setOneLine('');
      dot('guide');
      speak('t_done', C.t_done, { media:'cMedia',clip:'m_done',poster:'marisol_wide' });
      {
        const g = E.grade('try', sim.project, sim, now());
        $('#cEnd').innerHTML = `<section class="card done" aria-labelledby="doneH"><p class="eyebrow">${IC.good}Try it: done</p><h3 id="doneH" tabindex="-1">${esc(TR.done.title)}</h3><p>${esc(TR.done.text)}</p>
          <div class="c-acts"><a class="gbtn pri" id="dNext" href="${nextUrl('do')}" target="_top">${esc(TR.done.next)}</a><button class="gbtn sec" type="button" id="dAgain">Run it again</button></div></section>`;
        $('#dAgain').onclick = () => location.reload();
        $('#dNext').addEventListener('click', (e) => { if (inLessonFrame()) { e.preventDefault(); toLesson({ type: 'gqwn-lab-next', mode: 'try', to: 'do' }); } });
        if (isPhone()) setPtab('guide');
        if (!typing() && !S.ov) $('#doneH').focus();
        T.grade = g; publish();
        $('#cPart').hidden = true;
        $('.utilities').hidden = true;
        document.body.classList.add('try-ended');
        srv.inert = true; refs.inert = true;
        guide.scrollTop = 0;
      }
    }
    /* Resolve the next control from the live form, including unsaved corrections. */
    const treeNode = id => $('#tn-' + id);
    const project = () => $('#st-project');
    function nextControl(s) {
      if (!s || s.ask || T.done[s.id] || S.ov) return null;
      if (s.id === 't14') return $('#bHand');
      if (s.id === 't11') return $('#st-log');
      const bottle = tagAt(2,'DWord');
      if (s.id === 't4' || s.where.startsWith('compare') || s.id === 't13' && bottle) {
        const x = s.id === 't5' ? tagAt(0,'Word') : s.id === 't13' ? bottle : fillTag();
        if (S.tab !== 'client' || !x) return $('#st-client');
        return $(`[data-cmp="${x.tag.id}"]`);
      }
      if (S.tab !== 'project') return project();
      const f = S.form;
      if (s.id === 't12') return S.sel === T.badId ? $('#fDelete') : treeNode(T.badId);
      if (s.id === 't8') {
        const d = fillTag()?.device;
        if (!d) return $('#bAddTag');
        if (f?.id !== d.id) return treeNode(d.id);
        return $('#f-wo-low').checked ? $('#fSave') : $('#f-wo-low');
      }
      const kind = s.id === 't1' ? 'channel' : s.id === 't2' ? 'device' : 'tag';
      const error = T.repair && E.locate(sim.project,T.repair);
      if (error && f?.id !== T.repair && !f?.isNew) return treeNode(T.repair);
      if (!f || f.kind !== kind || !f.isNew && !error) {
        if (kind === 'channel') return $('#bAddCh');
        const parent = kind === 'device' ? sim.project.channels.find(ch => ch.driver === 'modbus-tcp') : fillerDevs()[0]?.d;
        if (!parent) return $('#bAddDev');
        const selected = kind === 'device' ? channelOf(S.sel) : deviceOf(S.sel);
        if (selected?.id !== parent.id) return treeNode(parent.id);
        return kind === 'device' ? $('#bAddDev') : $('#bAddTag');
      }
      const invalid = $('#pform [aria-invalid=true]');
      if (invalid) return invalid;
      if (!$('#f-name').value.trim()) return $('#f-name');
      if (kind === 'channel' && $('#f-driver').value !== 'modbus-tcp') return $('#f-driver');
      if (kind === 'device') {
        if ($('#f-ip').value.trim() !== filler.ip) return $('#f-ip');
        if (+$('#f-port').value !== 502) return $('#f-port');
        if (+$('#f-unit').value !== 1) return $('#f-unit');
      }
      if (kind === 'tag') {
        const [address,type] = {t3:[40001,'Word'],t6:[40013,'Float'],t10:[40090,'Word'],t13:[40003,'DWord']}[s.id];
        if (+$('#f-addr').value !== address) return $('#f-addr');
        if ($('#f-type').value !== type) return $('#f-type');
      }
      return $('#fSave');
    }
    let ringed = null;
    function clearRing() { if (ringed) { ringed.classList.remove('ringed'); ringed = null; } }
    function cue(move) {
      const s = steps[T.i];
      if (!S.started || T.finished || !s || T.done[s.id] || s.ask) { clearRing(); return; }
      const target = nextControl(s);
      if (target !== ringed) {
        clearRing(); ringed = target;
        if (target) target.classList.add('ringed');
      }
      if (!target || !move) return;
      if (isPhone()) setPtab('srv');
      if (target.matches('[role=treeitem]')) {
        let p = target.closest('[role=group]')?.previousElementSibling;
        while (p) { S.collapsed.delete(p.dataset.node); p=p.closest('[role=group]')?.previousElementSibling; }
        S.focus = target.dataset.node; renderTree(true); cue(false);
      }
      if (!ringed) return;
      ringed.focus({preventScroll:true});
      ringed.scrollIntoView({ block:'nearest', inline:'nearest', behavior:K.reduced()?'instant':'smooth' });
      announce('Look for the ringed control.');
    }
    function showWhere() { cue(true); }
    hooks.stepTick = () => cue(false);
    for (const event of ['click','input','change']) srv.addEventListener(event, () => queueMicrotask(() => cue(false)));
    hooks.state = () => ({ step: T.i >= 0 ? steps[T.i].id : null, stepIndex: T.i, done: Object.keys(T.done).length, finished: T.finished, handedOver: !!sim.handover,
      verifiedCorrect: E.grade('try', sim.project, sim, sim.t).verifiedCorrect, handoverTags: sim.handover ? sim.handover.tagIds.map((id) => tagLoc(id) ? fullName(tagLoc(id)) : id) : [],
      firstAnswers: T.firstAns });
    hooks.onTab = () => hookCall('evaluate');
    /* the hand-over is checked when it is sent: the three tags must still be there and verified against their own readings */
    hooks.beforeHand = () => {
      const g = E.grade('try', sim.project, sim, sim.t), miss = Object.keys(g.items).filter((k) => !g.items[k]);
      if (!miss.length) return true;
      const names = { speed: 'line speed', fillPV: 'fill temperature (PV)', bottles: 'bottle count' }, nm = miss.map((k) => names[k]);
      const msg = 'Before you hand over, ' + (nm.length === 1 ? nm[0] : nm.slice(0, -1).join(', ') + ' and ' + nm[nm.length - 1]) + (nm.length === 1 ? ' needs' : ' need')
        + ' a tag that has been compared with its own panel reading and marked verified.';
      const w = $('#handWhy'); w.textContent = msg; w.hidden = false; announce(msg);
      return false;
    };
    return { steps, T, P, next, enter };
  }

  /* ==================================================== DO ==================================================== */
  function setupDo() {
    const D = { owen: 'none', answer: null, hints: 0, lastHint: null, ended: false, grade: null, given: {}, asked: 0 };
    const items = DO.list;
    const st = DO.tracker.states;
    guideShell(`${blockedBtn}<section class="card intro" id="dIntro" aria-labelledby="dIntroN">
        ${coachHead('dMedia', 'marisol', '').replace('<h3>', '<h3 id="dIntroN">')}
        <div class="c-say" id="dSay" aria-live="polite"><p>${esc(C.d_intro)}</p></div>
      </section>
      <div id="dMsg"></div>
      <section class="card trk" aria-labelledby="trkH"><h3 id="trkH">${esc(DO.tracker.title)}</h3>
        <ul class="trk-l" id="trk">${items.map(it => `<li data-k="${it.key}"><span class="trk-n">${esc(it.name)}</span><span class="bt-v mono" id="bd-${it.key}"></span><span class="chip" id="trk-${it.key}"></span></li>`).join('')}</ul>
        <div class="hints"><p class="hu">${esc(DO.tracker.hints)}: <b id="hUsed">0</b></p><button class="gbtn sec" type="button" id="bHint">${IC.hint}Give me a hint</button><span id="price">5 points</span><div class="hint-t" id="hintT" aria-live="polite"></div></div>
      </section>`, '');
    startCard('dStart', `<p>${esc(C.d_intro)}</p><p class="tip">${esc(DO.rule)} Marking a reading verified when it doesn't match the panel costs points, even if you fix it later.</p>`, () => {
      setHandBlocked(null);
      speak('d_intro', C.d_intro, { media: 'dMedia', clip: 'm_do', poster: 'marisol_wide' });
      K.stmt('launched', 'do', DO.title, {}, clock(now()));
      const h = $('#dSay'); h.tabIndex = -1; focusEl(h);
    });
    /* Hints (FIX_ROUND_2 1.1): aimed at the first signal on Owen's list that isn't verified yet, never at another one.
       A hint costs 5 points the first time; the same hint again, and the "ready" hint, are free. Before a paid hint that
       would put 80 out of reach, the learner is told and asked. */
    const SIGOF = (k) => 'capper3.' + E.DO_ITEMS.find((i) => i.key === k).signal;
    function bestPossible(paid) {
      const tagMax = items.reduce((sum, it) => {
        const sig = SIGOF(it.key), x = E.matchItems(sim.project,'capper3')[it.key];
        const marks = sim.verifs.filter(v => v.signal === sig || (v.tagId === x?.tag.id && !E.configExact(v.cfg,v.signal,v.at,v.env))).sort((a, b) => a.at - b.at);
        return sum + (marks.length && (marks[0].signal !== sig || !E.configExact(marks[0].cfg, sig, marks[0].at, marks[0].env)) ? 10 : 20);
      }, 0);
      const owenMax = D.answer ? ({ A: 0, B: 10, C: 5 })[D.answer] : 10;
      return tagMax + owenMax + 10 - 5 * paid;
    }
    function giveHint(h, paid) {
      if (paid) { D.hints++; sim.hints = D.hints; }
      D.given[h.key + ':' + (h.target || '')] = true; D.lastHint = h.key;
      $('#hUsed').textContent = D.hints;
      const item = items.find(it => it.key === h.target);
      const words = h.key === 'address' && h.target === 'running' ? 'Coil 0 starts at 00001.' :
        h.key === 'type' && ['rejects','running'].includes(h.target) ? 'Check the type beside this reading on the map.' : DO.hints[h.key];
      $('#hintT').innerHTML = `<div class="fb hint">${IC.hint}<p>${item ? '<strong>'+esc(item.name)+'</strong><br>' : ''}${RX(words)}</p></div>${paid ? '' : `<p class="hint-free">${h.key === 'ready' ? 'No charge for this one.' : 'No charge: you have had this hint before.'}</p>`}`;
      K.stmt('requested-hint', 'hint/' + h.key, 'Hint: ' + h.key + (h.target ? ' (' + h.target + ')' : ''), { score: { raw: paid ? -5 : 0 } }, clock(now()));
      lastAction = performance.now();
      D.warning = null;
      updateTracker();
    }
    $('#bHint').onclick = () => {
      if (S.readOnly || D.ended || !S.started) return;
      const h = hintTarget(), paid = h.key !== 'ready' && !D.given[h.key + ':' + (h.target || '')];
      if (paid && bestPossible(D.hints + 1) < 80 && bestPossible(D.hints) >= 80) {
        const best = bestPossible(D.hints + 1);
        D.warning = h;
        $('#hintT').innerHTML = `<div class="fb hint warn">${IC.info}<div><p>This hint costs 5 points. After it, the best score you could reach on this run is ${best}, which is under the 80 you need to pass. Do you still want it?</p>
          <div class="c-acts"><button class="gbtn sec" type="button" id="hYes">Show the hint</button><button class="gbtn sec" type="button" id="hNo">Not now</button></div></div></div>`;
        $('#hYes').onclick = () => {
          const current = hintTarget();
          if (current.key === h.key && current.target === h.target && best === bestPossible(D.hints+1)) giveHint(current,true);
          else $('#hintT').replaceChildren();
          D.warning = null;
          focusEl($('#bHint'));
        };
        $('#hNo').onclick = () => { D.warning=null; $('#hintT').innerHTML = ''; focusEl($('#bHint')); };
        focusEl($('#hYes'));
        return;
      }
      giveHint(h, paid);
    };
    function hintTarget() {
      const P = sim.project, devs = []; P.channels.forEach((c) => c.devices.forEach((d) => devs.push(d)));
      if (!devs.length) return { key: 'none', target: null };
      for (const d of devs) {
        const ts = d.tags;
        if (ts.length && ts.every((tg) => sim.live[tg.id] && sim.live[tg.id].quality === 'Bad' && sim.live[tg.id].err !== 'illegal')) return { key: 'link', target: d.id };
        if (!ts.length && !sim.reachable(d.id)) return { key: 'link', target: d.id };
      }
      const match = E.matchItems(P, 'capper3');
      for (const it of items) {
        const sig = SIGOF(it.key);
        if (E.allTags(P).some((x) => E.verifiedFor(x, sig, sim.t, sim.env))) continue;
        const x = match[it.key]; if (!x) return { key: 'none', target: it.key };
        const sg = MACH.capper3.signals[sig.split('.')[1]], a = E.parseAddress(x.tag.address);
        if (!a || a.area !== (sg.coil ? 'coil' : 'holding') || a.offset !== sg.off) return { key: 'address', target: it.key };
        if (!E.tagIsCorrect(P, x.tag, sim.t, sig, sim.env)) return { key: 'type', target: it.key };
        return { key: 'verify', target: it.key };
      }
      return { key: 'ready', target: null };
    }
    /* Bad always shows, even on a tag that was marked verified earlier */
    function trackState(k, match) {
      const x = match[k]; if (!x) return 0;
      const lv = sim.live[x.tag.id];
      if (lv && lv.quality === 'Bad') return 2;
      return x.tag.verified ? 3 : 1;
    }
    const ICS = [`<span class="ci0" aria-hidden="true"></span>`, IC.good, IC.bad, IC.verified];
    const shownT = {};
    function updateTracker() {
      const match = E.matchItems(sim.project, 'capper3');
      let ver = 0;
      items.forEach((it) => {
        const s = trackState(it.key, match); if (s === 3) ver++;
        if (shownT[it.key] !== s) { shownT[it.key] = s; const c = $('#trk-' + it.key); c.className = 'chip c' + s; c.title = st[s]; c.innerHTML = ICS[s] + '<span class="' + (s === 0 || s === 2 ? '' : 'sr') + '">' + esc(st[s]) + '</span>'; }
        const x = match[it.key], lv = x && sim.live[x.tag.id];
        let v = '';
        if (lv && lv.quality === 'Good') { v = x.tag.dataType === 'Boolean' ? (lv.value ? 'Running' : 'Stopped') : lv.text; }
        const b = $('#bd-' + it.key); if (b.textContent !== v) b.textContent = v;
      });
      $('#bHand').classList.toggle('pri',ver === 4 && D.owen === 'answered' && !D.ended);
      const h = hintTarget(), price = h.key === 'ready' || D.given[h.key + ':' + (h.target || '')] ? 'Free' : '5 points';
      if (D.warning && (h.key !== D.warning.key || h.target !== D.warning.target)) {
        $('#hintT').replaceChildren();
        D.warning = null;
      }
      if ($('#price').textContent !== price) $('#price').textContent = price;
      if (S.started && !D.ended) setOneLine(esc(DO.tracker.title) + `: ${ver} of 4 verified` + (D.owen === 'waiting' ? ' · Owen is waiting for an answer' : ''));
      return ver;
    }
    /* ---------- Owen's message ---------- */
    function owenAsk() {
      if (D.owen !== 'none') return;
      D.owen = 'waiting';
      coachTurn(true);
      $('#dIntro').hidden = true;
      $('.trk').hidden = true;
      setHandBlocked('Answer Owen\'s message first. It\'s in the guide.');
      const dec = DO.decision;
      $('#dMsg').innerHTML = `<section class="card msg" id="msgCard" aria-labelledby="msgH">
        <div class="c-head"><div class="c-media" id="oMedia">${K.portrait('owen', PEOPLE.owen.name, 'lg')}</div><div class="c-who"><h3 id="msgH">${IC.msg}Message from ${esc(PEOPLE.owen.name)}</h3><p>${esc(K.firstSentence(PEOPLE.owen.role))}</p></div></div>
        <p class="m-say">${esc(LN.OWEN.o_ask)}</p>
        <form id="mForm" novalidate><fieldset><legend class="q-stem">${RX(dec.stem)}</legend>
          ${dec.options.map((o) => `<label class="opt"><input type="radio" name="m-dec" value="${o.id}"><span class="ol">${o.id}</span><span class="ot">${RX(o.text)}</span></label>`).join('')}</fieldset>
          <div class="q-acts"><button class="gbtn pri" type="submit" id="mSend" hidden>Send</button><p class="why" id="mWhy" aria-live="polite"></p></div></form>
        <div id="mReply" aria-live="polite"></div></section>`;
      $('#hintT').replaceChildren(); D.warning = null;
      $('#msgCard .c-head').prepend($('.utilities'));
      $('#dReplay').hidden = true;
      $('#msgH').tabIndex = -1;
      focusEl($('#msgH'));
      $('#mForm').onchange = () => { $('#mSend').hidden = false; };
      $('#mForm').onsubmit = (e) => { e.preventDefault(); owenAnswer(); };
      announce(PEOPLE.owen.name + ' sent you a message. It\'s in the guide.');

      dot('guide');
      const card = $('#msgCard');
      if (!K.reduced()) card.classList.add('arrive');

      $('#dReplay').hidden = false;
      speak('o_ask', LN.OWEN.o_ask, { media: 'oMedia', clip: 'o_ask', poster: 'owen_msg' });
    }
    function owenAnswer() {
      const r = $('#mForm input[name="m-dec"]:checked');
      if (!r) { $('#mWhy').textContent = 'Choose what to tell Owen first.'; return; }
      const o = DO.decision.options.find((x) => x.id === r.value);
      if (Voice.el?.src.includes('o_ask')) Voice.stop();
      D.owen = 'answered'; D.answer = o.id; sim.owen = o.id;
      K.stmt('responded', 'owen', R(DO.decision.stem), { response: o.id, score: { raw: o.points, max: 10 } }, clock(now()));
      /* the choice is made: fold the three options into the one the learner sent, so the tracker below stays in reach */
      $('#mForm').outerHTML = `<div class="m-you"><p class="rw">You:</p><p>${RX(o.text)}</p></div>`;
      $('#mReply').innerHTML = `<div class="reply"><p class="rw">${esc(PEOPLE.owen.name)}:</p><p class="m-say">${esc(LN.OWEN[o.reply])}</p></div><div class="fb note">${IC.info}<p>${RX(o.note)}</p></div>`;
      $('#msgCard > .m-say').hidden = true;
      $('#mReply').insertAdjacentHTML('beforeend','<button type="button" class="gbtn pri" id="mNext">Next</button>');
      $('#mNext').onclick = () => {
        coachTurn(false);
        $('#dIntro .c-head').prepend($('.utilities'));
        $('#dIntro').hidden = false;
        $('#dSay').hidden = true;
        $('#dReplay').hidden = true;
        $('#dMsg').replaceChildren();
        $('.trk').hidden = false;
        $('#trkH').tabIndex = -1; focusEl($('#trkH'));
        Voice.stop();
      };
      stage('owen','Owen answered',$('.m-you'));
      const rp = $('#mReply'); rp.tabIndex = -1; focusEl(rp);
      speak(o.reply, LN.OWEN[o.reply], { media: 'oMedia', clip: o.reply, poster: 'owen_msg' });
      setHandBlocked(sim.handover ? 'You have already sent the hand-over note.' : null);
      lastAction = performance.now();
    }
    hooks.beforeHand = () => {
      if (D.owen !== 'answered') {
        const note = $('#handWhy');
        note.textContent = "Check a tag against the capper's panel before you hand over.";
        note.hidden = false; announce(note.textContent);
        return false;
      }
      return true;
    };
    const owenReady = () => {
      if (!S.started || D.owen !== 'none') return false;
      const checked = items.filter(it => E.allTags(sim.project).some(x => E.verifiedFor(x, SIGOF(it.key),sim.t,sim.env)));
      return checked.length > 0 && checked.length < items.length;
    };
    hooks.onSave = (kind,node,added) => {
      const target = $(`#tn-${node.id} > .tn`);
      if (kind === 'channel' || kind === 'device') {
        Voice.stop();
        stage(kind,kind === 'channel'?'Channel added':'Device added',target);
      } else if (added) acknowledge(target);
      $('#dSay').hidden = true;
      $('#dReplay').hidden = true;
    };
    hooks.onVerify = (x,rec) => {
      const item = items.find(it => SIGOF(it.key) === rec.signal);
      if (item && rec.wasCorrect) {
        const n = items.filter(it => E.allTags(sim.project).some(y=>E.verifiedFor(y,SIGOF(it.key),sim.t,sim.env))).length;
        stage(item.key,`Tag ${n} of 4 verified`,document.activeElement);
      }
      if (owenReady()) owenAsk();
    };
    hooks.onHandOver = async () => {
      const pass = E.grade('do',sim.project,sim,sim.handover.t).passed;
      Voice.stop();
      stage('hand','Handed over',$('#hoSent'),pass);
      await finishStages(pass);
      endScreen();
    };
    hooks.tick = () => { updateTracker(); if (owenReady()) owenAsk(); };
    /* ---------- six o'clock ---------- */
    function endScreen() {
      if (D.ended) return;
      D.ended = true; closeOverlay(false);
      const g = E.grade('do', sim.project, sim, sim.handover.t);
      D.grade = g;
      /* three end states, the same in the picture, both voices, the summary line and the table: good, poor (something
         wrong went on the board) and short (nothing wrong, something missing) */
      const stt = g.state;
      const pic = !g.passed && stt === 'good' ? 'owen_msg' : { good: 'e_good', poor: 'e_poor', short: 'owen_msg' }[stt], out = 'e_' + stt;
      const mar = { good: 'd_done_good', poor: 'd_done_poor', short: 'd_done_short' }[stt];
      const alt = !g.passed && stt === 'good' ? '' : { good: 'A supervisor in a high-visibility vest smiles as two crew members show him a machine part beside a running bottling line.',
        poor: 'A supervisor in a high-visibility vest crouches beside a crate of filled bottles and frowns at one he holds up.', short: '' }[stt];
      const RES = DO.end.results, SC = DO.end.score;
      const resIc = { ok: IC.good, wrong: IC.bad, missing: IC.info };
      const showVal = (x, coil) => (coil ? (x === 'true' || x === 'On' ? 'Running' : 'Stopped') : x);
      const whyLine = (j) => {
        if (j.why === 'type') { const sg = j.signal && MACH.capper3.signals[j.signal.split('.')[1]]; return sg ? `Wrong data type. The map says ${sg.type}, which is ${E.MAP_TYPE[sg.type]} in this server.` : ''; }
        if (j.why === 'reading') return 'It matched only by chance. This tag reads a different row of the map.';
        return '';
      };
      const row = (name, board, machine, unit, coil, result, why) => `<tr><th scope="row">${name}</th><td class="mono" data-label="${esc(DO.end.table[1])}">${board ? esc(showVal(board, coil) + (unit && !coil ? ' ' + unit : '')) : '—'}</td><td class="mono" data-label="${esc(DO.end.table[2])}">${machine ? esc(showVal(machine, coil) + (unit && !coil ? ' ' + unit : '')) : '—'}</td><td data-label="${esc(DO.end.table[3])}"><span class="res r-${result}">${resIc[result]}${esc(RES[result])}</span>${why ? `<span class="res-why">${esc(why)}</span>` : ''}</td></tr>`;
      const rowsHTML = g.items.map((x) => { const nm = items.find((i) => i.key === x.key).name, j = g.sent.find((y) => y.id === x.tagId);
          return row(esc(nm), x.board, x.machine, x.unit, x.key === 'running', x.result, j && !j.ok ? whyLine(j) : ''); }).join('')
        + g.extras.map((j) => row(`<span class="mono">${esc(j.name)}</span> <span class="res-x">(extra tag, compared with ${esc(j.panelLabel ? j.panelLabel.toLowerCase() : 'no reading')})</span>`, j.board, j.panel, j.unit, j.coil, j.result, j.ok ? '' : whyLine(j))).join('');
      /* all four right but under 80: say plainly what cost the points */
      let under = '';
      if (stt === 'good' && !g.passed) {
        const why = [], n = -g.hintPts / 5, k = g.items.filter((x) => x.points === 10).length;
        if (n) why.push(`the ${n} hint${n === 1 ? '' : 's'} you used cost ${-g.hintPts} points`);
        if (k) why.push(`${k} tag${k === 1 ? ' was' : 's were'} wrong the first time you marked ${k === 1 ? 'it' : 'them'} verified, so ${k === 1 ? 'it' : 'they'} earned 10 points instead of 20`);
        if (g.owenPts < 10) why.push(`your answer to Owen earned ${g.owenPts} of 10 points`);
        under = `All four numbers were right when you handed over. Your score is under 80 because ${why.length > 1 ? why.slice(0, -1).join(', ') + ' and ' + why[why.length - 1] : why[0]}. Run it again to pass.`;
      }
      const end = document.createElement('section');
      end.className = 'end end-' + stt; end.id = 'end'; end.setAttribute('aria-labelledby', 'endH');
      end.innerHTML = `<div class="end-pic">${K.photo(pic, { alt, ini: '6:00', cap: 'Six o\'clock' })}</div>
        <div class="end-in">
          <p class="verdict ${g.passed ? 'ok' : 'no'}">${g.passed ? IC.verified : IC.info}${esc(g.passed ? DO.end.pass : DO.end.fail)} · <span><span class="sr">${g.total}</span><span data-score aria-hidden="true">${g.total}</span> of 100</span></p>
          ${under ? `<p class="end-under" id="endUnder">${esc(under)}</p>` : ''}
          <h2 id="endH" tabindex="-1">${esc(DO.end.title)}</h2>
          <p class="end-out" id="endOut">${esc(LN.OUTCOME[out])}</p>
          <p class="end-sum ${g.passed ? 'ok' : 'no'}"${under ? ' hidden' : ''}>${stt === 'good' ? IC.good : stt === 'short' ? IC.info : IC.bad}<span>${esc(DO.end[stt])}</span></p>
          <div class="tblw"><table class="end-t"><caption class="sr">${esc(DO.end.title)}: each item on Owen's list, and any other tag you sent</caption>
            <thead><tr>${DO.end.table.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>
            <tbody>${rowsHTML}</tbody></table></div>
          <div class="score">
            <table class="sc-t"><caption>Your score</caption><tbody>
              <tr><th scope="row">${esc(SC[0])}</th><td class="mono">${g.tagPts} of 80</td></tr>
              <tr><th scope="row">${esc(SC[1])}</th><td class="mono">${g.owenPts} of 10</td></tr>
              <tr><th scope="row">${esc(SC[2])}</th><td class="mono">${g.cleanPts} of 10</td></tr>
              <tr><th scope="row">${esc(SC[3])}</th><td class="mono">${g.hintPts ? '−' + Math.abs(g.hintPts) : '0'}</td></tr>
              </tbody></table>
            <div class="sc-side">
            <p class="muted small">${esc(DO.rule)}</p>
            <p class="muted small">Each tag on Owen's list is worth 20 points if it was right the first time you marked it verified, and 10 if you fixed it and verified it again.</p>
            </div>
          </div>
          <div class="end-coach">${K.portrait('marisol', PEOPLE.marisol.name, 'lg')}<div><p class="ecn">${esc(PEOPLE.marisol.name)}</p><p id="endMar">${esc(C[mar])}</p></div></div>
          <div class="end-acts">
            ${g.passed ? `<a class="${inLessonFrame() ? 'gbtn pri' : 'plain'}" id="eBack" target="_top" href="../lesson.html#do">Back to the lesson</a>` : '<button class="gbtn pri" type="button" id="eAgain">Try Capper 3 again</button>'}
            <button class="plain" type="button" id="eReview">${esc(DO.end.review)}</button></div>
        </div>`;
      end.querySelector('.end-in').prepend(end.querySelector('.end-pic'));
      end.querySelector('#endH').before(end.querySelector('.end-acts'));
      app.insertBefore(end, $('.foot'));
      document.body.classList.add('ended');
      main.hidden = true; main.setAttribute('inert', '');
      if ($('#eAgain')) $('#eAgain').onclick = () => location.reload();
      $('#eReview').onclick = review;
      if ($('#eBack') && inLessonFrame()) $('#eBack').onclick = e => {
        e.preventDefault(); toLesson({type:'gqwn-lab-close',mode:'do'});
      };
      { const res = { score: g.total, of: 100, passed: !!g.passed, state: stt }; markLesson('do', res); setBack('check');
        if (inLessonFrame()) toLesson(Object.assign({ type: 'gqwn-lab-done', mode: 'do' }, res)); }
      $('.verdict',end).tabIndex=-1;
      $('.verdict',end).focus({preventScroll:true});
      revealScore(end,g.total);
      if (g.passed) speak(out, LN.OUTCOME[out], { wait: true }).then(() => { if (D.ended && !S.readOnly) speak(mar, C[mar]); });
      publish();
    }
    /* review: one card, made once; the project and both columns of the test client are as they were at the hand-over */
    function review() {
      S.readOnly = true;
      Voice.stop();
      $('#end').hidden = true; main.hidden = false; main.removeAttribute('inert'); document.body.classList.remove('ended'); document.body.classList.add('review');
      $('#dMsg').innerHTML = '';
      if (!$('#rvCard')) {
        $('#dIntro').insertAdjacentHTML('beforebegin', `<section class="card rvc" id="rvCard" aria-labelledby="rvH"><h3 id="rvH" tabindex="-1">Your project, as you handed it over</h3>
          <p>Nothing here can change now. In the ${esc(L('testClient'))}, each tag you sent shows its value at ${esc(clock(sim.handover.t))} beside the capper's reading it was compared with, at the same moment.</p>
          <div class="c-acts"><button class="gbtn pri" type="button" id="rvBack">Back to the result</button><button class="plain" type="button" id="rvAgain" hidden>${esc(DO.end.again)}</button></div></section>`);
        $('#rvBack').onclick = () => { main.hidden = true; main.setAttribute('inert', ''); $('#end').hidden = false; document.body.classList.add('ended'); $('.verdict').focus({preventScroll:true}); };
        $('#rvAgain').onclick = () => location.reload();
      }
      $('#bHint').disabled = true;
      setHandBlocked('You have already sent the hand-over note.');
      $('#sp-client').tabIndex = 0;
      updateToolbar(); renderProps(); setTab('client'); renderClient(true);
      if (isPhone()) setPtab('guide');
      $('#rvH').focus();
    }
    hooks.state = () => ({ owen: D.answer, owenState: D.owen, hints: D.hints, ended: D.ended, handedOver: !!sim.handover,
      total: D.grade ? D.grade.total : null, passed: D.grade ? D.grade.passed : null,
      rows: D.grade ? D.grade.items.map((x) => ({ key: x.key, result: x.result, points: x.points, board: x.board, machine: x.machine, why: x.why })) : null,
      state: D.grade ? D.grade.state : null, extras: D.grade ? D.grade.extras.map((j) => ({ name: j.name, result: j.result })) : null,
      endPic: $('#end .end-pic img') ? $('#end .end-pic img').getAttribute('src') : null, endOut: $('#endOut') ? $('#endOut').textContent : null,
      endMar: $('#endMar') ? $('#endMar').textContent : null, endUnder: $('#endUnder') ? $('#endUnder').textContent : null, rvCards: $$('#rvCard').length,
      hintsGiven: Object.keys(D.given), hintText: $('#hintT') ? $('#hintT').textContent : '',
      tracker: items.map((it) => st[shownT[it.key] || 0]) });
    return D;
  }

  /* ==================================================== TASK (inside the module check) ==================================================== */
  /* the device and tag count come from the project as it is now */
  function comparisons() {
    const tags = E.allTags(sim.project).map(x => x.tag);
    const signals = new Set(tags.map(tag => tag.verified?.signal || S.compared?.get(tag.id)).filter(Boolean));
    return ['lpm', 'gluePV', 'applied'].filter(key => signals.has('labeller3.' + key)).length;
  }
  function taskCount() { return `${comparisons()} of 3 comparisons recorded`; }
  function setupTask() {
    S.compared = new Map();
    hooks.onMismatch = (x, rec) => S.compared.set(x.tag.id, rec.signal);
    hooks.onVerify = (x) => S.compared.delete(x.tag.id);
    hooks.onSave = (kind, node) => {
      if (kind === 'tag') S.compared.delete(node.id);
      else S.compared.clear();
    };
    const TK = { submitted: false, result: null };
    const ATT = K.q.get('attempt') || '';
    /* A standalone run has no parent to receive the result. */
    const host = () => (window.opener && window.opener !== window ? window.opener : window.parent !== window ? window.parent : null);
    guideShell(`<section class="card task" aria-labelledby="tkH"><h3 id="tkH" tabindex="-1">Your task</h3><p>${esc(CHK.task.brief)}</p>
        <p class="tags3">${IC.dev}<span id="tkCount">${esc(taskCount())}</span></p>
        <div class="c-acts" id="tkActs"><button class="gbtn sec" type="button" id="bSubmit">${esc(CHK.task.submit)}</button></div>
        <div id="tkDone" aria-live="polite"></div></section>`, esc(CHK.task.title));
    /* opened from the check, the learner has just read the brief there, so the card doesn't say it again */
    startCard('tkStart', `<p>${host() ? 'This is Labeller 3 as it was left yesterday. Your task stays on the left while you work.' : esc(CHK.task.brief)}</p>`, () => focusEl($('#tkH')));
    const confirm = document.createElement('dialog');
    confirm.className = 'early';
    confirm.setAttribute('aria-labelledby','earlyText');
    confirm.innerHTML = `<p id="earlyText">Submit the task as it is? You haven't checked every tag against the panel yet.</p>
      <div class="c-acts"><button class="gbtn pri" id="keep" autofocus>Keep working</button><button class="plain" id="anyway">Submit anyway</button></div>`;
    document.body.append(confirm);
    $('#keep').onclick = () => confirm.close();
    $('#anyway').onclick = () => { confirm.close(); submit(); };
    $('#bSubmit').onclick = () => {
      if (comparisons() < 3) confirm.showModal();
      else submit();
    };
    function submit() {
      if (TK.submitted) return;
      const t = now(); sim.scan(t);
      const g = E.grade('task', sim.project, sim, t);
      TK.submitted = true; TK.result = g;
      const msg = { type: 'gqwn-task', points: g.points, rows: g.rows, attempt: ATT };
      try { sessionStorage.setItem('gqwn-task', JSON.stringify(msg)); } catch (e) { /* storage off */ }
      const target = host();
      try { if (target) target.postMessage(msg, '*'); } catch (e) { /* alone */ }
      K.stmt('submitted', 'task/p1', CHK.task.title, { score: { raw: g.points, max: 4 } }, clock(t));
      S.readOnly = true; updateToolbar(); renderProps(); renderClient(true);
      if (S.ov) closeOverlay(false);
      $('#tkActs').innerHTML = '';
      const alone = !host();
      if (alone) document.body.classList.add('submitted');
      $('#tkDone').innerHTML = `<p tabindex="-1">Task submitted.</p>${alone ? '<a class="plain" id="bReturn" href="check.html">Return to the check</a>' : ''}`;
      if (isPhone()) setPtab('guide');
      if (alone) { srv.inert=true; refs.inert=true; }
      focusEl($('#tkDone p'));
      publish();
      if (target) target.postMessage({ type: 'gqwn-task-close', attempt: ATT }, '*');
    }
    hooks.state = () => ({ submitted: TK.submitted, points: TK.result ? TK.result.points : null, rows: TK.result ? TK.result.rows : null, count: $('#tkCount') ? $('#tkCount').textContent : null });
    hooks.tick = () => { const c = $('#tkCount'); if (c) { const v = taskCount(); if (c.textContent !== v) c.textContent = v;
      Array.from(progress.children).forEach((el,i)=>el.classList.toggle('complete',i<comparisons()));
      if ($('#bSubmit')) $('#bSubmit').className = 'gbtn ' + (comparisons() === 3 ? 'pri' : 'sec'); } };
    selectNode('dv-l3');
    return TK;
  }

  /* ==================================================== FREE (the sample system) ==================================================== */
  function setupFree() {
    const FX = [['offline', 'Take it offline'], ['unitId', 'Change its ' + L('unitId')], ['swapWords', 'Swap its word order'], ['clear', 'Clear']];
    const SEE = {
      offline: (m) => `On the next scan every tag on ${m} goes Bad. The ${L('eventLog')} says it is not responding. Nothing on the server has changed.`,
      unitId: (m, mm) => `Every tag on ${m} goes Bad, the same as offline, though the network is fine. The controller now answers on ${L('unitId')} ${{ filler3: 7, capper3: 9, labeller3: 7 }[mm]}. Tell the class only once they have checked the device settings.`,
      swapWords: (m) => `Single-register tags on ${m} stay right. Every 32-bit tag stays Good and shows a wrong number. It stays that way until the class changes the device's ${L('wordOrder').toLowerCase()}.`
    };
    const consoleHTML = K.INSTR ? `<section class="card instr" aria-labelledby="inH"><p class="eyebrow">For the instructor</p><h3 id="inH">Instructor console</h3>
        <p>Inject a fault into a machine while the class works. Each one stands for a fault they could meet on site.</p>
        ${Object.keys(MACH).map((k) => `<div class="ifm" role="group" aria-labelledby="ifn-${k}"><p class="ifn" id="ifn-${k}">${esc(MACH[k].name)} <span class="mono">${MACH[k].ip}</span></p>
          <div class="ifb">${FX.map(([f, t]) => `<button class="gbtn sm${f === 'clear' ? ' sec' : ''}" type="button" data-m="${k}" data-f="${f}"${f === 'clear' ? '' : ' aria-pressed="false"'}>${esc(t)}</button>`).join('')}</div>
          <p class="ifsee" id="ifsee-${k}" aria-live="polite">Running normally.</p></div>`).join('')}</section>` : '';
    guideShell(`<section class="card" aria-labelledby="frH"><p class="eyebrow">Open lab · no task, no score</p><h3 id="frH">The sample system</h3>
        <p>Line 3's three machines are on the network: Filler 3, Capper 3 and Labeller 3. The project is empty.</p>
        <p>Build whatever you like. Add a channel first, then its devices, then their tags. Each machine follows the rules on the design page. A wrong address, data type or word order each shows its own symptom. Check any tag against the machine's own panel under Your references.</p>
        <p class="muted">Each machine's register map is under Your references. Choose the machine at the top.</p></section>${consoleHTML}`, 'The sample system: build anything you like.');
    $$('.ifm button').forEach((b) => {
      b.onclick = () => {
        const m = b.dataset.m, f = b.dataset.f;
        E.inject(m, f); watchQuality();
        $$(`.ifm button[data-m="${m}"][aria-pressed]`).forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.f === f)));
        $('#ifsee-' + m).textContent = f === 'clear' ? 'Running normally.' : 'What the class sees: ' + SEE[f](MACH[m].name, m);
        lastAction = performance.now();
      };
    });
    hooks.onSave = (kind,node) => {
      const m = kind === 'device' && machineByIp(node.ip);
      if (m && !S.pinned) { S.mach = m.id; $('#refMach').value = m.id; renderRefDocs(); }
    };
    hooks.state = () => ({ faults: Object.assign({}, E.FAULTS), tagCount: E.allTags(sim.project).length });
  }

  /* ---------- links to the next part, keeping the test flags ---------- */
  function nextUrl(k) {
    /* on its own the lab goes back to the lesson's next section (the lesson keeps the result); inside the lesson's frame the
       click is turned into a message instead (see inLessonFrame) */
    return '../lesson.html' + (K.REL === 'r2' ? '?rel=r2' : '') + '#' + (k === 'do' ? 'do' : 'check');
  }

  /* after a learner's action, watch every tag until it has been scanned again, then announce the changes once */
  function watchQuality() {
    QQ.since = sim.t; QQ.watch = {};
    E.allTags(sim.project).forEach((x) => { const lv = sim.live[x.tag.id]; QQ.watch[x.tag.id] = { q: lv ? lv.quality : null, done: false }; });
  }
  function drainQuality() {
    const ids = Object.keys(QQ.watch); if (!ids.length) return;
    let waiting = false;
    ids.forEach((id) => {
      const w = QQ.watch[id], lv = sim.live[id];
      if (!tagLoc(id)) { delete QQ.watch[id]; return; }
      if (w.done) return;
      if (lv && lv.ts > QQ.since) { w.done = true; w.now = lv.quality; } else if (sim.t - QQ.since < 6) waiting = true; else w.done = true;
    });
    if (waiting) return;
    const changed = Object.keys(QQ.watch).filter((id) => QQ.watch[id].now && QQ.watch[id].now !== QQ.watch[id].q);
    QQ.watch = {};
    if (!changed.length) return;
    const parts = changed.map((id) => fullName(tagLoc(id)) + ' is now ' + sim.live[id].quality);
    announce(parts.length === 1 ? parts[0] + '.' : parts.length + ' tags changed quality. ' + parts.join('. ') + '.');
    dot('srv');
  }

  /* ==================================================== the loop ==================================================== */
  let modeObj = null;
  function evaluate() { hookCall('evaluate'); publish(); }
  function tick() {
    const t = now();
    /* the header clock follows the lab's own clock (in Try it reaches 5:27 AM at the hand-over) */
    { const hc = $('#hClock'); if (hc) { const v = clockShort(t); if (hc.textContent !== v) hc.textContent = v; } }
    sim.scan(t);
    drainQuality();
    renderClient(); renderLog(); updatePanel(); updateOverlay();
    if (sim.logV !== tick.lv) { if (tick.lv != null && sim.log[0] && sim.log[0].sev !== 'Info') tabDot('log'); tick.lv = sim.logV; }
    hookCall('tick'); hookCall('stepTick');
    evaluate();
  }

  /* ---------- QA ---------- */
  function snapshot() {
    const base = { mode: MODE, rel: K.REL, t: Math.round(sim.t * 10) / 10, tags: E.allTags(sim.project).map((x) => ({ name: fullName(x), address: x.tag.address, type: x.tag.dataType, quality: sim.live[x.tag.id] ? sim.live[x.tag.id].quality : null, value: sim.live[x.tag.id] ? sim.live[x.tag.id].text : null, verified: !!x.tag.verified, wasCorrect: x.tag.verified ? x.tag.verified.wasCorrect : null })),
      statements: K.statements.length, labClock: clockShort(now()) };
    return Object.assign(base, hooks.state ? hooks.state() : {});
  }
  const stateFn = function () { return snapshot(); };
  function publish() {
    if (!K.QAON || !window.QA) return;
    const s = snapshot();
    Object.keys(s).forEach((k) => { if (k !== 'name' && k !== 'length') stateFn[k] = s[k]; });
  }

  /* ---------- start ---------- */
  renderHeader(); renderServerShell(); renderRefsShell(); renderTabbar();
  renderTree(); renderProps(); updateToolbar(); renderClient(true); renderLog(true);
  if (MODE === 'try') modeObj = setupTry();
  else if (MODE === 'do') modeObj = setupDo();
  else if (MODE === 'task') modeObj = setupTask();
  else modeObj = setupFree();
  setInterval(tick, 250);
  tick();

  if (K.QAON) {
    K.qa({ state: stateFn, sim, S, autoplay, unsaved, setHold });
    publish();
  }

  /* ==================================================== QA.autoplay: drives the real UI ==================================================== */
  async function autoplay(what, o) {
    try { return await play(what, o); } catch (e) { if (e && e.stopped) return Object.assign(snapshot(), { stoppedAt: e.stopped }); throw e; }
  }
  async function play(what, o) {
    o = o || {};
    what = what || MODE;
    const c = K.click, ty = K.type, pk = K.pick, w = (ms) => K.sleep(ms);
    const node = (id) => '#tn-' + id + ' > .tn';
    const byName = (n) => { const x = E.allTags(sim.project).find((y) => y.tag.name === n); return x; };
    const devByName = (n) => { let d = null; sim.project.channels.forEach((ch) => ch.devices.forEach((x) => { if (x.name === n) d = x; })); return d; };
    const chanByName = (n) => sim.project.channels.find((x) => x.name === n);
    async function addChannel(name, driver) { await c('#bAddCh'); await stop('channelForm'); await ty('#f-name', name); await pk('#f-driver', driver); await c('#fSave'); await w(60); }
    async function addDevice(chName, f) {
      await c(node(chanByName(chName).id)); await c('#bAddDev');
      await ty('#f-name', f.name); await ty('#f-ip', f.ip); await ty('#f-port', String(f.port)); await ty('#f-unit', String(f.unitId));
      await c(f.wordOrder === 'low' ? '#f-wo-low' : '#f-wo-high'); await stop('form:' + f.name); await c('#fSave'); await w(60);
    }
    async function addTag(devName, f) {
      await c(node(devByName(devName).id)); await c('#bAddTag'); await stop('tagForm');
      await ty('#f-name', f.name); await ty('#f-addr', f.address); await pk('#f-type', f.dataType); await c('#fSave'); await w(60);
    }
    async function editDevice(devName, f) {
      await c(node(devByName(devName).id));
      if (f.unitId != null) await ty('#f-unit', String(f.unitId));
      if (f.wordOrder) await c(f.wordOrder === 'low' ? '#f-wo-low' : '#f-wo-high');
      await c('#fSave'); await w(60);
    }
    async function editTag(tagName, f) {
      await c(node(byName(tagName).tag.id));
      if (f.address) await ty('#f-addr', f.address);
      if (f.dataType) await pk('#f-type', f.dataType);
      await c('#fSave'); await w(60);
    }
    async function compare(tagName, signal, match) {
      const x = byName(tagName);
      await K.until(() => sim.live[x.tag.id], 8000, 'a first scan of ' + tagName);
      await c(`[data-cmp="${x.tag.id}"]`);
      await pk('#cmpSig', signal);
      await w(K.FAST ? 150 : 1200);
      await stop('cmp:' + tagName + (match ? '' : ':no'));
      await c(match ? '#cmpYes' : '#cmpNo'); await w(60);
    }
    let stepAt = null;   /* the step the driver is on: a stamped stage moves on by itself, so Next may never show */
    async function nextStep() {
      const T = modeObj.T, from = stepAt === null ? T.i : stepAt, moved = () => T.i !== from;
      const b = await K.until(() => { if (moved()) return true; const x = $('#cNext'); return x && !x.hidden && x; }, 45000, 'Next (step ' + from + ')');   /* Next waits for Marisol to finish a long line */
      await stop('at:' + (from >= 0 ? LN.TRY.steps[from].id : 'intro'));   /* a screenshot stop: the step done */
      if (b !== true) { await c(b); await K.until(moved, 5000, 'the step after ' + from); }
      await w(60);
      stepAt = T.i;
    }
    const stop = async (k) => { if (window.QA.observe) await QA.observe(k); if (o.stop === k) { publish(); throw Object.assign(new Error('stopped'), { stopped: k }); } };
    async function answer(qid, opt) { await c(`#qForm input[value="${opt}"]`); await stop(qid+'-picked'); await c('#qCheck'); await w(60); }

    if (what === 'try') {
      await c('#cStart'); await stop('at:intro');
      await addChannel('Line3', 'modbus-tcp'); await nextStep();                                                         // t1
      await addDevice('Line3', { name: 'Filler3', ip: '10.20.3.15', port: 502, unitId: 1, wordOrder: o.early ? 'low' : 'high' }); await nextStep();  // t2
      await addTag('Filler3', { name: 'LineSpeed', address: '40001', dataType: 'Word' }); await nextStep();             // t3
      await c('#st-client'); await stop('t4'); await nextStep();                                                         // t4
      await stop('q1'); await answer('q1', 'A'); await stop('q1-fb'); await nextStep();                                                                        // q1
      await compare('LineSpeed', 'filler3.speed', true); await nextStep();                                              // t5
      await stop('q2'); await answer('q2', 'C'); await nextStep();                                                                        // q2
      await addTag('Filler3', { name: 'FillTemp', address: '40013', dataType: 'Float' }); await nextStep();             // t6
      await compare('FillTemp', 'filler3.fillPV', !!o.early); await nextStep();                                             // t7
      if (!o.early) {
        await stop('q3'); await answer('q3', 'B'); await nextStep();                                                                        // q3
        await editDevice('Filler3', { wordOrder: 'low' }); await nextStep();                                              // t8
        await compare('FillTemp', 'filler3.fillPV', true); await nextStep();                                              // t9
      }
      await addTag('Filler3', { name: 'OldValve', address: '40090', dataType: 'Word' }); await nextStep();              // t10
      await c('#st-log'); await w(K.FAST ? 200 : 600); await stop('log'); await nextStep();                                                                             // t11
      await c(node(byName('OldValve').tag.id)); await c('#fDelete'); await nextStep();                                  // t12
      await addTag('Filler3', { name: 'BottleCount', address: '40003', dataType: 'DWord' });
      await stop('bottleSaved');
      await compare('BottleCount', 'filler3.bottles', true); await nextStep();                                          // t13
      await c('#bHand'); await stop('handover'); await c('#hoSend');                                                    // t14
      await K.until(() => $('#doneH'), 30000, 'the done card');
      await w(100);
    } else if (what === 'do') {
      /* o.end: 'complete' (default), 'wrong' (same as o.slips), 'short' (three of four handed over, nothing wrong) or 'hints' (all four right, Owen answer A and three paid hints: 75) */
      const end = o.end || (o.slips ? 'wrong' : 'complete'), slips = end === 'wrong', hints = end === 'hints';
      const hint = async (confirm) => { await c('#bHint'); await w(60); if (confirm) { await K.until(() => $('#hYes'), 3000, 'the hint warning'); await stop('warning'); await c('#hYes'); await w(60); } };
      await c('#dStart'); await w(60); await stop('first');
      if (hints) { await hint(false); await stop('hint'); }
      await addChannel('Line3', 'modbus-tcp');
      await addDevice('Line3', { name: 'Capper3', ip: '10.20.3.22', port: 502, unitId: slips ? 1 : 3, wordOrder: 'high' });
      if (hints) { await hint(false); await stop('hint'); }
      await addTag('Capper3', { name: 'CapsApplied', address: '40005', dataType: 'DWord' });
      if (slips) {
        await K.until(() => { const x = byName('CapsApplied'); return x && sim.live[x.tag.id] && sim.live[x.tag.id].quality === 'Bad'; }, 8000, 'Bad on the wrong unit ID');
        await editDevice('Capper3', { unitId: 3 });
      }
      await addTag('Capper3', { name: 'RejectCount', address: slips ? '40008' : '40009', dataType: 'Word' });
      await stop('preMessage');
      await compare('CapsApplied', 'capper3.caps', true);
      await K.until(() => $('#mForm'), 8000, 'Owen\'s message'); await w(K.FAST ? 200 : 800); await stop('msg');
      await c(`#mForm input[value="${slips || hints ? 'A' : 'B'}"]`); await stop('chosen'); await c('#mSend'); await w(60); await stop('reply'); await c('#mNext');
      if (hints) await hint(true);
      await addTag('Capper3', { name: 'CapTorque', address: '40021', dataType: 'Float' });
      await addTag('Capper3', { name: 'CapperRunning', address: '00001', dataType: 'Boolean' });
      await w(K.FAST ? 300 : 1500); { const h = $('#trkH'); if (h && !isPhone()) h.scrollIntoView({ block: 'start' }); } await stop('board');
      await compare('RejectCount', 'capper3.rejects', true);
      await compare('CapTorque', 'capper3.torque', true);
      if (end !== 'short') await compare('CapperRunning', 'capper3.running', true);
      await stop('lastTag'); await c('#bHand'); await stop('handover'); await c('#hoSend');
      await K.until(() => $('#endH'), 20000, 'the six o\'clock screen');
      await w(100);
    } else if (what === 'task') {
      /* o.fix: 'both' (4), 'one' (2), 'none' (0), 'misread' (both fixed, each compared with the other's reading: 2),
         'wrongmatch' (neither fixed, both marked as matching their own reading: 0) */
      await c('#tkStart'); await stop('first');
      const fix = o.fix || 'both';
      if (fix === 'misread' || fix === 'wrongmatch') {
        if (fix === 'misread') { await editTag('GlueTemp', { address: '40013' }); await editTag('LabelsApplied', { dataType: 'DWord' }); }
        await compare('GlueTemp', fix === 'misread' ? 'labeller3.applied' : 'labeller3.gluePV', true);
        await compare('LabelsApplied', fix === 'misread' ? 'labeller3.gluePV' : 'labeller3.applied', true);
        await compare('LabelsPerMinute', 'labeller3.lpm', true);
        await stop('ready'); await c('#bSubmit');
        if ($('#anyway').closest('dialog').open) await c('#anyway');
        publish(); return snapshot();
      }
      if (fix === 'both' || fix === 'one') {
        await editTag('GlueTemp', { address: '40013' });
        await compare('GlueTemp', 'labeller3.gluePV', true);
      }
      if (fix === 'both') {
        await editTag('LabelsApplied', { dataType: 'DWord' });
        await compare('LabelsApplied', 'labeller3.applied', true);
      }
      if (fix !== 'none') await compare('LabelsPerMinute', 'labeller3.lpm', true);
      await stop('ready'); await c('#bSubmit');
      if ($('#anyway').closest('dialog').open) await c('#anyway');
    } else if (what === 'free') {
      await addChannel('Line3', 'modbus-tcp');
      await addDevice('Line3', { name: 'Labeller3', ip: '10.20.3.31', port: 502, unitId: 1, wordOrder: 'high' });
      await addTag('Labeller3', { name: 'GluePV', address: '40013', dataType: 'Float' });
      await compare('GluePV', 'labeller3.gluePV', true);
      if (K.INSTR) { await c('.ifm button[data-m="labeller3"][data-f="swapWords"]'); await w(K.FAST ? 300 : 2000); }
    }
    publish();
    return snapshot();
  }
})();
