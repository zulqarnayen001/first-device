/* labkit.js: shared pieces for the lab (lab.html). URL flags, release labels and [[key]] tokens, HTML escaping, the
   one-clip-at-a-time voice with the sound-blocked prompt, media that may not exist yet (pictures, clips), the
   xAPI-style statement list, and the QA helpers (?qa=1) that click real controls after checking nothing covers them.
   Patterns forked from the earlier sample's kit.js (read-only model). */
(function () {
  'use strict';
  const q = new URLSearchParams(location.search);
  const m0 = q.get('mode');
  const MODE = ['try', 'do', 'task', 'free'].indexOf(m0) >= 0 ? m0 : 'try';
  const MUTE = q.get('mute') === '1', FAST = q.get('fast') === '1', QAON = q.get('qa') === '1', INSTR = q.get('instructor') === '1';
  const SPEED = FAST ? 8 : 1, EMBED = window.parent !== window;
  const REL = q.get('rel') === 'r2' ? 'r2' : 'r1';
  const LBL = window.LABELS || { r1: {} };
  LBL.current = REL;
  const VO = window.VO || {}, ART = window.ART || {}, VID = window.VID || {};
  const RM = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  /* ---------- words ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const L = (k) => (LBL[REL] && LBL[REL][k]) || (LBL.r1 && LBL.r1[k]) || k;
  const R = (s) => String(s == null ? '' : s).replace(/\[\[(\w+)\]\]/g, (m, k) => L(k));
  const RX = (s) => esc(R(s));
  const words = (s) => String(s || '').split(/\s+/).filter(Boolean).length;
  const textSecs = (s) => Math.max(2.2, words(s) * 0.4);
  const firstSentence = (s) => String(s || '').split(/\.\s/)[0].replace(/\.$/, '');
  const initials = (name) => String(name).split(' ').map((w) => w[0]).join('').slice(0, 2);
  const svg = (d, cls) => `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
  const IC = {
    on: svg('M3 9v6h4l5 4V5L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z'),
    off: svg('M3 9v6h4l5 4V5L7 9H3zm13.6-.7-1.4 1.4 2.3 2.3-2.3 2.3 1.4 1.4 2.3-2.3 2.3 2.3 1.4-1.4-2.3-2.3 2.3-2.3-1.4-1.4-2.3 2.3z'),
    replay: svg('M12 5V1.5L7 6l5 4.5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z'),
    back: svg('M10 5l1.4 1.4L6.8 11H21v2H6.8l4.6 4.6L10 19l-7-7z'),
    list: svg('M4 6h2v2H4zm4 0h12v2H8zM4 11h2v2H4zm4 0h12v2H8zm-4 5h2v2H4zm4 0h12v2H8z'),
    close: svg('M18.3 5.7 16.9 4.3 12 9.2 7.1 4.3 5.7 5.7 10.6 12l-4.9 4.9 1.4 1.4 4.9-4.9 4.9 4.9 1.4-1.4-4.9-4.9z'),
    good: svg('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1.2 14.2-4-4 1.4-1.4 2.6 2.6 5.6-5.6 1.4 1.4z'),
    bad: svg('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.3 12.9-1.4 1.4L12 13.4l-2.9 2.9-1.4-1.4 2.9-2.9-2.9-2.9 1.4-1.4 2.9 2.9 2.9-2.9 1.4 1.4-2.9 2.9z'),
    warn: svg('M12 2 1 21h22zm1 15h-2v-2h2zm0-4h-2V9h2z'),
    info: svg('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-6h2zm0-8h-2V7h2z'),
    verified: svg('M12 1 3 5v6c0 5.6 3.8 10.7 9 12 5.2-1.3 9-6.4 9-12V5zm-1.6 15.6L6 12.2l1.4-1.4 3 3 6.2-6.2L18 9z'),
    hand: svg('M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4-8 5-8-5V6l8 5 8-5z'),
    chan: svg('M4 5h16v4H4zm0 5h16v4H4zm0 5h16v4H4z'),
    dev: svg('M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm2 3v4h10V7zm0 7v2h4v-2zm6 0v2h4v-2z'),
    tag: svg('M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9zm4-6a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z'),
    proj: svg('M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'),
    plus: svg('M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z'),
    guide: svg('M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 10c4.4 0 8 2 8 4.5V20H4v-2.5C4 15 7.6 13 12 13z'),
    server: svg('M4 4h16v6H4zm0 10h16v6H4zm3-8v2h2V6zm0 10v2h2v-2z'),
    refs: svg('M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm8 1.5V8h4.5zM8 12v2h8v-2zm0 4v2h8v-2z'),
    pin: svg('M12 2a7 7 0 0 1 7 7c0 5.2-7 13-7 13S5 14.2 5 9a7 7 0 0 1 7-7zm0 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z'),
    chev: svg('M8.6 16.6 13.2 12 8.6 7.4 10 6l6 6-6 6z'),
    chevDown: svg('M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6z'),
    hint: svg('M9 21h6v-1H9zm3-19a7 7 0 0 0-4 12.7V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.3A7 7 0 0 0 12 2z'),
    trash: svg('M6 7h12l-1 14H7zm3-4h6l1 2h4v2H4V5h4z'),
    msg: svg('M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2z'),
    clock: svg('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 10.4 3.6 2.1-1 1.7L11 13V6h2z')
  };

  /* ---------- the voice: one clip at a time; the words are always on screen; clips play only when listed in audio/manifest.js.
     say() settles when the clip ends or is cut off, or, with o.wait and no clip, after the reading time of o.text. ---------- */
  const Voice = (() => {
    let on = true; try { on = (localStorage.getItem('gqwn-sound') ?? localStorage.getItem('gqwnVoice')) !== 'off'; } catch (e) { /* private mode */ }
    let cur = null, curDone = null, last = null, blocked = false, primed = false; const subs = [], playSubs = [], pool = {};
    const has = (id) => !!(id && VO[id]) && !MUTE && !FAST;
    const fire = () => playSubs.forEach((f) => f(!!cur));
    function settle() { const d = curDone; curDone = null; if (d) d(); }
    let generation = 0, queue = Promise.resolve();
    const available = () => !document.hidden && (!EMBED || !window.frameElement?.closest('[hidden]'));
    function stop() {
      generation++;
      queue = Promise.resolve();
      cut();
    }
    function cut() { const a = cur; cur = null; settle(); fire(); if (a) { try { a.pause(); } catch (e) { /* gone */ } } }
    function setBlocked(v) { if (blocked === v) return; blocked = v; subs.forEach((f) => f(v)); }
    function enqueue(fn) {
      const token = generation;
      queue = queue.then(() => token === generation && available() ? fn() : undefined);
      return queue;
    }
    function play(path,o) {
      const a = pool[path] || (pool[path] = Object.assign(new Audio(), {preload:'auto',src:path}));
      try { a.currentTime = 0; } catch {}
      cur = a;
      fire();
      return new Promise(resolve => {
        const start = () => { if (cur === a && available()) o.onStart?.(); };
        const finish = () => { if (cur === a) { cur = null; settle(); fire(); } };
        curDone = () => {
          a.removeEventListener('playing',start);
          a.removeEventListener('ended',finish);
          a.removeEventListener('error',finish);
          o.onEnd?.();
          resolve();
        };
        a.addEventListener('playing',start,{once:true});
        a.addEventListener('ended',finish);
        a.addEventListener('error',finish);
        a.play().then(() => setBlocked(false),err => {
          if (cur !== a) return;
          if (err.name === 'NotAllowedError') setBlocked(true);
          finish();
        });
      });
    }
    function say(id,o={}) {
      if (!id) return Promise.resolve();
      last = {id,o};
      return enqueue(() => {
        if (!on || !has(id) || !primed) return o.wait ? sleep(textSecs(o.text)*1000/SPEED) : undefined;
        return play('audio/'+id+'.mp3',o);
      });
    }
    function effect(id) {
      if (!on || MUTE || FAST || !primed) return Promise.resolve();
      return enqueue(async () => {
        await play('sfx/'+id+'.wav',{});
        if (id !== 'tick') await sleep(320);
      });
    }
    for (const event of ['pagehide','visibilitychange']) window.addEventListener(event, () => {
      if (event === 'pagehide' || !available()) stop();
    });
    if (EMBED && window.frameElement) {
      const watcher = new MutationObserver(() => {
        if (!available() || !window.frameElement?.getClientRects().length) stop();
      });
      for (let e = window.frameElement; e; e = e.parentElement)
        watcher.observe(e,{attributes:true,attributeFilter:['class','hidden','style','inert']});
    }
    window.addEventListener('message',e=>{
      if (e.source===parent && e.data?.type==='gqwn-pause') stop();
    });
    return {
      say, stop, has, effect,
      get on() { return on; }, get busy() { return !!cur; }, get el() { return cur; }, get blocked() { return blocked; }, get last() { return last; },
      prime() { primed = true; },
      onBlocked(fn) { subs.push(fn); }, onPlay(fn) { playSubs.push(fn); },
      replay() { if (last) { stop(); say(last.id, last.o); } },
      unblock() { setBlocked(false); if (!on) this.set(true); this.replay(); },
      set(v) { on = !!v; try { localStorage.setItem('gqwnVoice', on ? 'on' : 'off'); localStorage.setItem('gqwn-sound', on ? 'on' : 'off'); } catch (e) { /* private mode */ } if (!on) stop(); },
    };
  })();

  /* ---------- media that may not be there yet ---------- */
  function portrait(id, name, cls) {
    return ART[id] ? `<img class="av${cls ? ' ' + cls : ''}" src="img/${id}.jpg" alt="">` : `<span class="av ini${cls ? ' ' + cls : ''}" aria-hidden="true">${esc(initials(name))}</span>`;
  }
  function photo(id, o) {
    o = o || {};
    if (id && ART[id]) return `<img class="ph${o.cls ? ' ' + o.cls : ''}" src="img/${id}.jpg" alt="${esc(o.alt || '')}">`;
    return `<span class="ph phf${o.cls ? ' ' + o.cls : ''}" aria-hidden="true"><b>${esc(o.ini || '')}</b>${o.cap ? `<i>${esc(o.cap)}</i>` : ''}</span>`;
  }
  /* a silent lip-synced clip that plays in step with its voice clip; only when both are listed */
  const hasClip = (vid, voice) => !!VID[vid] && Voice.has(voice);
  function clip(vid, poster) {
    return `<video class="clip" muted playsinline preload="metadata" src="vid/${vid}.mp4"${ART[poster] ? ` poster="img/${poster}.jpg"` : ''} aria-hidden="true"></video>`;
  }

  /* ---------- what each state change would report (xAPI-style, kept in memory only) ---------- */
  const VERBS = { launched: 'http://adlnet.gov/expapi/verbs/launched', completed: 'http://adlnet.gov/expapi/verbs/completed', answered: 'http://adlnet.gov/expapi/verbs/answered',
    verified: 'https://example.org/gqwn/verbs/verified', 'requested-hint': 'https://example.org/gqwn/verbs/requested-hint',
    responded: 'http://adlnet.gov/expapi/verbs/responded', 'handed-over': 'https://example.org/gqwn/verbs/handed-over',
    submitted: 'http://adlnet.gov/expapi/verbs/submitted', 'reported-mismatch': 'https://example.org/gqwn/verbs/reported-mismatch' };
  const statements = [], stSubs = [];
  function stmt(verb, objId, objName, result, labTime) {
    const s = { actor: { name: 'Learner (practice)' }, verb: { id: VERBS[verb] || verb, display: verb },
      object: { id: 'https://example.org/gqwn/lab/' + MODE + '/' + objId, name: objName }, result: result || {}, labTime: labTime || '' };
    statements.push(s); stSubs.forEach((f) => f(s));
    return s;
  }

  /* ---------- QA helpers (?qa=1): real clicks on real targets, after checking nothing covers them ---------- */
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function until(fn, ms, what) {
    const t0 = performance.now(); ms = ms || 10000;
    for (;;) { const v = fn(); if (v) return v; if (performance.now() - t0 > ms) throw new Error('QA: timed out waiting for ' + (what || 'a condition')); await sleep(40); }
  }
  function desc(e) {
    if (!e) return 'nothing';
    return e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).join('.') : '');
  }
  let revealFn = null;
  async function click(sel) {
    let e = typeof sel === 'string' ? document.querySelector(sel) : sel; const name = typeof sel === 'string' ? sel : desc(sel);
    if (!e) throw new Error('QA: target missing: ' + name);
    if (revealFn) { await revealFn(e); if (typeof sel === 'string') e = document.querySelector(sel); if (!e) throw new Error('QA: target went away: ' + name); }
    if (e.disabled || e.getAttribute('aria-disabled') === 'true') throw new Error('QA: target is disabled: ' + name);
    e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); await sleep(40);
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) throw new Error('QA: target has no size: ' + name);
    const x = r.left + r.width / 2, y = r.top + Math.min(r.height / 2, 20);
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) throw new Error('QA: target is off screen: ' + name);
    const top = document.elementFromPoint(x, y);
    const lab = e.labels && e.labels[0];
    if (!top || !(top === e || e.contains(top) || (lab && (top === lab || lab.contains(top))))) throw new Error(`QA: ${name} is covered by ${desc(top)}`);
    if (e.tagName === 'SELECT') { e.focus(); return e; }
    const o = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0, detail: 1 };
    const P = window.PointerEvent || MouseEvent;
    top.dispatchEvent(new P('pointerdown', o)); top.dispatchEvent(new MouseEvent('mousedown', o));
    if (e.focus && !(e.tagName === 'INPUT' && (e.type === 'radio' || e.type === 'checkbox'))) e.focus({ preventScroll: true });
    top.dispatchEvent(new P('pointerup', o)); top.dispatchEvent(new MouseEvent('mouseup', o));
    if (e.tagName === 'INPUT' && e !== top) e.click(); else top.dispatchEvent(new MouseEvent('click', o));
    return e;
  }
  async function pick(sel, value) {
    const e = await click(sel);
    if (!Array.from(e.options).some((o) => o.value === value)) throw new Error('QA: no option ' + value + ' in ' + sel);
    e.value = value; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return e;
  }
  async function type(sel, text) {
    const e = await click(sel); e.focus();
    e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true }));
    e.value = text; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true }));
    return e;
  }
  function qa(obj) { if (!QAON) return; window.QA = Object.assign(window.QA || {}, { click, until, sleep, pick, type }, obj); }

  window.Kit = { q, MODE, MUTE, FAST, QAON, INSTR, SPEED, EMBED, REL, VO, ART, VID, RM, $, $$, esc, L, R, RX, words, textSecs, firstSentence, initials, IC,
    Voice, portrait, photo, clip, hasClip, statements, stmt, onStatement: (f) => stSubs.push(f), sleep, until, click, pick, type, desc, qa,
    setReveal: (f) => { revealFn = f; }, reduced: () => RM.matches, wait: (ms) => sleep(ms / SPEED) };
})();
