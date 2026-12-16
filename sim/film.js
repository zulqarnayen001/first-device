/* Watch: the film for "Good quality, wrong number" (Module 2 of the connectivity track). Designed and written by Zulqar Nayen.
   A real-time player, not a video file. Every spoken word comes from lines.js (FILM), every on-screen label from WATCH and
   REFS, and server labels from LABELS (?rel=r2 shows release 8.1), so wording can change without re-editing anything.

   The picture is a 1200 x 675 stage scaled to fit. Captions, the player bar, the poster and the end card are real-size HTML.
   Beat timing: a clip's length comes from audio/manifest.js; with no clip the caption holds about 0.4 s a word.
   Pause freezes everything: every movement on screen is worked out from the film clock, never from a CSS animation.
   Media is optional. A picture, clip or shot is only requested when its manifest lists it; otherwise the beat shows a
   graded placeholder with the scene's name, or keeps time from the text.
   Flags: ?qa=1 (window.QA), &mute=1 (no voice), &fast=1 (8x, stills only), &rel=r2 (release 8.1 labels). */
(function () {
  'use strict';

  const focus = { h1:'50%', h3:'25%', h4:'31%', h5:'76%', mhook:'62%' };
  /* the scene's name on a placeholder, shown only while its picture isn't there yet */
  const SCENE = {
    h1: 'Marlow Creek Beverages, before dawn', h2: 'Line 1, the hot-fill line', h3: 'The production office and the morning board',
    h4: 'Filler 1 and its operator panel', h5: 'The warehouse, pallets on hold', marisol_wide: 'Marisol Vega, Kestrel Integration'
  };

  /* ================= 2. Setup ================= */
  const q = new URLSearchParams(location.search);
  const QAON = q.get('qa') === '1', MUTE = q.get('mute') === '1', FAST = q.get('fast') === '1';
  let SPEED = FAST ? 8 : 1; const EMBED = window.parent !== window;
  if (QAON) window.QA = window.QA || {};
  const VO = window.VO || {}, ART = window.ART || {}, VID = window.VID || {};
  const LN = window.LINES, F = LN.FILM, WT = LN.WATCH, PEOPLE = LN.PEOPLE, REFS = LN.REFS;
  const LB = window.LABELS || {}, REL = LB[q.get('rel')] && q.get('rel') !== 'current' ? q.get('rel') : (LB.current || 'r1'), LBL = LB[REL] || {};
  const lab = (s) => String(s == null ? '' : s).replace(/\[\[(\w+)\]\]/g, (m, k) => (LBL[k] != null ? LBL[k] : k));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const RM = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const reduced = () => RM.matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const seg = (p, a, b) => ease(clamp((p - a) / (b - a), 0, 1));
  const lerp = (a, b, e) => a + (b - a) * e;
  const words = (s) => String(s).split(/\s+/).filter(Boolean).length;
  const grp = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const W = 1200, H = 675;
  const DISCLAIMER = 'Concept sample with fictional data. Not affiliated with Velotic or Cielo.';
  const useVid = (id) => !!VID[id] && !FAST;
  const SOUNDKEY = 'gqwn-sound';
  const $ = (s, r) => (r || document).querySelector(s);
  function div(cls, html) { const e = document.createElement('div'); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  const op = (e, v) => { const s = v.toFixed(3); if (e.style.opacity !== s) e.style.opacity = s; };
  const tf = (e, s) => { if (e.style.transform !== s) e.style.transform = s; };
  const txt = (e, s) => { s = String(s); if (e.textContent !== s) e.textContent = s; };
  /* big monospace readouts: the decimal point gets a narrow cell, the way a panel display draws it */
  const dp = (s) => esc(s).replace(/\.(?=\d)/g, '<span class="dp">.</span>');
  const num = (e, s) => { s = String(s); if (e.dataset.v !== s) { e.dataset.v = s; e.innerHTML = dp(s); } };

  /* the numbers on screen: deterministic functions of the film clock, so pause and seek always show the same thing */
  const DV = new DataView(new ArrayBuffer(4));
  const split32 = (v) => { DV.setFloat32(0, v); return { hi: DV.getUint16(0), lo: DV.getUint16(2) }; };
  const join32 = (hi, lo) => { DV.setUint16(0, hi); DV.setUint16(2, lo); return DV.getFloat32(0); };
  const hex4 = (n) => n.toString(16).toUpperCase().padStart(4, '0');
  const bits16 = (n) => n.toString(2).padStart(16, '0');
  const fmtF = (v) => { const a = Math.abs(v); return v !== 0 && (a < 0.001 || a >= 1e6) ? v.toExponential(2) : (Math.round(v * 10) / 10).toFixed(1); };
  const PV = (T) => { const k = Math.floor(T / 2); return clamp(Math.round(864 + 4 * Math.sin(k * 0.9) + 3 * Math.sin(k * 2.3 + 1)), 856, 872) / 10; };
  const LS = (T) => { const k = Math.floor(T / 2); return clamp(Math.round(242 + 3 * Math.sin(k * 1.1) + Math.sin(k * 2.7)), 238, 246); };
  const BC = (T) => 61480 + Math.floor(T * 4);
  const CLK = (T) => { const s = 5 * 3600 + 14 * 60 + 2 + Math.floor(T); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':'); };
  /* w5 shows one frozen moment: 86.4 as a 32-bit float is 0x42ACCCCD; Filler 3 stores it low word first, so 40013 = 0xCCCD, 40014 = 0x42AC */
  const W5 = (() => { const s = split32(86.4); return { r1: s.lo, r2: s.hi, ok: join32(s.hi, s.lo), bad: join32(s.lo, s.hi) }; })();

  const sv = (d, extra) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"${extra || ''}><path d="${d}"/></svg>`;
  const IC = {
    play: sv('M8 5v14l11-7z'), pause: sv('M6 5h4v14H6zm8 0h4v14h-4z'),
    prev: sv('M6 6h2v12H6zm3.5 6L18 18V6z'), next: sv('M16 6h2v12h-2zM6 18l8.5-6L6 6z'),
    cc: sv('M19 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm-8 7H9.5v-.5h-2v3h2V13H11v1a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1zm7 0h-1.5v-.5h-2v3h2V13H18v1a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1z'),
    tr: sv('M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2 4v2h10V7zm0 4v2h10v-2zm0 4v2h7v-2z', ' fill-rule="evenodd"'),
    on: sv('M3 9v6h4l5 4V5L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z'),
    off: sv('M3 9v6h4l5 4V5L7 9H3zm13.6-.7-1.4 1.4 2.3 2.3-2.3 2.3 1.4 1.4 2.3-2.3 2.3 2.3 1.4-1.4-2.3-2.3 2.3-2.3-1.4-1.4-2.3 2.3z'),
    full: sv('M5 5h5v2H7v3H5zm9 0h5v5h-2V7h-3zM5 14h2v3h3v2H5zm12 3v-3h2v5h-5v-2z'),
    unfull: sv('M8 5h2v5H5V8h3zm6 0h2v3h3v2h-5zM5 14h5v5H8v-3H5zm9 0h5v2h-3v3h-2z'),
    replay: sv('M12 5V1.5L7 6l5 4.5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z'),
    arrow: sv('M4 11h12.2l-5.6-5.6L12 4l8 8-8 8-1.4-1.4 5.6-5.6H4z'),
    check: sv('M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z'),
    cross: sv('M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z')
  };

  /* ================= 3. Beats ================= */
  const CH = WT.chapters;
  const SPEC = {
    f1: { pre: 2, cuts: [[0, 'h1'], [0.5, 'h2']] },
    f2: { cuts: [[0, 'h3']] },
    f3: { cuts: [[0, 'h3']] },
    f4: { cuts: [[0, 'h4'], [0.46, 'panel']] },
    f5: { cuts: [[0, 'split'], [0.76, 'h5']] },
    m_hook: { who: 'marisol', cuts: [[0, 'mhook']] },
    w1: { pre: 2, cuts: [[0, 'flow']], head: 'A PLC keeps its values in registers' },
    w2: { cuts: [[0, 'flow-w2']], head: 'The server asks, and passes the values on' },
    w3: { cuts: [[0, 'flow-w3']], head: 'Three levels: channel, device and tag' },
    w4: { cuts: [[0, 'map']], head: 'One row of the map becomes one tag' },
    w5: { cuts: [[0, 'bits']], head: 'Two registers make one 32-bit value' },
    w6: { pre: 2, cuts: [[0, 'client']], head: 'What the [[testClient]] shows' },
    w7: { cuts: [[0, 'client-w7']], head: 'What Good tells you, and what it doesn\'t' },
    w8: { cuts: [[0, 'verify']], head: 'Prove it against the machine', tail: 2.4 }
  };
  /* what's on screen in each beat, for the transcript (WCAG 1.2.5: the pictures described in text) */
  const DESC = {
    f1: 'The Marlow Creek plant before dawn, then the hot-fill line with bottles of apple juice. A card reads 5:10 AM · six years ago.',
    f2: 'Owen, seen from behind, reads the morning board. The tile says Line 1 fill temperature, 88.0 °C, Good.',
    f3: 'Under the value the tile says Unchanged for 9 hours, and a flat line traces the last nine hours.',
    f4: 'Hana at the filler\'s own panel. It shows Setpoint 88.0 °C and Actual 79.4 °C, and Actual is highlighted.',
    f5: 'The board reading beside the filler\'s panel, with both 88.0 readings highlighted. Then pallets of bottles with a separate caption that reads On hold: everything Line 1 filled overnight.',
    m_hook: 'Marisol Vega, senior integration engineer at Kestrel Integration, speaking to camera.',
    w1: 'A diagram: a filler wired to a PLC. The PLC opens to show numbered registers, 40001, 40002 and on, each holding a changing value.',
    w2: 'Practice Connect appears between the PLC and Owen\'s board. Requests go from the server to the PLC, and the values flow back and on to a board tile.',
    w3: 'A tree of three levels appears beside the diagram: a channel (Modbus TCP), a device (Filler 3) and a tag (LineSpeed at 40001), each with a one-line definition.',
    w4: 'Filler 3\'s register map. The fill temperature PV row, 40013 to 40014, FLOAT32, is highlighted beside a tag: address 40013, data type Float.',
    w5: 'Registers 40013 and 40014 hold 0xCCCD and 0x42AC, sixteen bits each. Joined low word first, as the map says, they make 0x42ACCCCD, which is 86.4. Joined the other way they make 0xCCCD42AC, which reads as -1.08e+8.',
    w6: 'The [[testClient]] with one row: Filler3.FillTemp reads 86.4, quality Good, updated every second. Labels point to the value, the quality and the updated time in turn.',
    w7: 'The same row with Good highlighted, beside the sentence: ' + WT.quality + ' Then the address changes from 40013 to 40011, the setpoint, and the value becomes a steady 88.0 while Good stays lit.',
    w8: 'The tag beside Filler 3\'s own panel. Both show the same measured temperature and change together. A Verified badge appears on the tag.'
  };
  const B = [];
  CH.forEach((c, ci) => c.beats.forEach((id) => B.push(Object.assign({ id, ch: ci, text: F[id] || '' }, SPEC[id] || { cuts: [[0, 'h3']] }))));
  const N = B.length;
  B.forEach((b, i) => {
    const nx = B[i + 1];
    b.lead = 0.1 + (b.pre || 0);
    b.spd = VO[b.id] || Math.max(3, words(b.text) * 0.4 + 0.3);
    b.tail = b.tail || (nx && (nx.who || 'n') !== (b.who || 'n') ? 0.9 : 0.4);   // 1 s between a character and the narrator, 0.5 s after a narrator line
    b.dur = b.lead + b.spd + b.tail;
    b.cap = chunks(b.text);
    const tot = b.cap.reduce((n, c) => n + c.length, 0); let acc = 0;
    b.capAt = b.cap.map((c) => { const s = b.lead + (acc / tot) * b.spd; acc += c.length; return s; });
    b.cutAt = b.cuts.map((c) => (c[0] === 0 ? 0 : b.lead + c[0] * b.spd));
  });
  const START = []; let TOTAL = 0; B.forEach((b) => { START.push(TOTAL); TOTAL += b.dur; });
  function chunks(text) {
    const sents = text.match(/[^.?!]+[.?!]+["”’]?\s*/g) || [text], parts = [];
    sents.forEach((s) => {
      s = s.trim(); if (!s) return;
      if (s.length > 90) { const mid = s.length / 2; let best = -1; for (let j = s.indexOf(', '); j >= 0; j = s.indexOf(', ', j + 1)) if (best < 0 || Math.abs(j - mid) < Math.abs(best - mid)) best = j; if (best > 0) { parts.push(s.slice(0, best + 1)); parts.push(s.slice(best + 2)); return; } }
      parts.push(s);
    });
    const out = []; parts.forEach((p) => { if (out.length && (out[out.length - 1] + ' ' + p).length <= 84) out[out.length - 1] += ' ' + p; else out.push(p); });
    return out.flatMap(sentence => {
      const lines = [''];
      for (const word of sentence.split(' ')) {
        if (lines.at(-1).length + word.length > (text===F.m_hook?43:49)) lines.push('');
        lines[lines.length-1] = (lines.at(-1) + ' ' + word).trim();
      }
      return lines;
    });
  }
  const mmss = (s) => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const idx = (id) => B.findIndex((b) => b.id === id);

  /* ================= 4. The page ================= */
  const app = $('#app');
  const chapLabel = (ci) => CH[ci].label;
  const transcriptHtml = () => CH.map((c, ci) => `<h3>Part ${ci + 1}: ${esc(c.label)}</h3>${B.filter((b) => b.ch === ci).map((b) =>
    `<p><b>${b.who ? esc(PEOPLE.marisol.name) : 'Narrator'}:</b> ${esc(lab(b.text))}</p><p class="desc"><span>On screen:</span> ${esc(lab(DESC[b.id] || ''))}</p>`).join('')}`).join('');
  const chapterTimes = CH.map((c) => START[idx(c.beats[0])]);
  app.innerHTML = `
  <h1 class="sr" id="fT">Film: ${esc(WT.title)}</h1>
  <div id="player">
    <div id="pic" aria-hidden="true"><div id="stg"></div></div>
    <div class="poster" id="poster" role="group" aria-labelledby="pTtl">
      <div class="pt"><p class="ttl${EMBED ? ' sr' : ''}" id="pTtl">${esc(WT.title)}</p>
        <button class="big" type="button" id="pPlay">${IC.play}<span>Play the film</span></button>
        ${EMBED ? '' : `<p class="fine">${DISCLAIMER}</p>`}</div></div>
    <div class="endc" id="endc" hidden role="group" aria-labelledby="endT">
      <div class="ei"><p class="ttl" id="endT" tabindex="-1">${esc(WT.end)}</p>
        <div class="btns"><button class="${EMBED ? 'plain' : 'pri'}" type="button" id="eReplay">${IC.replay}Watch again</button></div></div></div>
    <button class="sblock" type="button" id="pBlocked" hidden>${IC.off}<span>Sound is blocked. Select to turn it on.</span></button>
    <span id="loading" role="status" hidden>Loading sound…</span>
    <div id="cc" class="below" aria-hidden="true"><p></p></div>
    <div id="pbar" role="group" aria-label="Film player">
      <button type="button" class="pb transport" id="bPlay" aria-label="Play">${IC.play}</button>
      <button type="button" class="pb transport" id="backTen" aria-label="Back 10 seconds">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 6H4V0L6 3a11 11 0 1 1-4 5l2 1a9 9 0 1 0 4-4Z"/><text x="4" y="18" font-weight="700" font-size="16">10</text></svg></button>
      <span class="tm transport" id="bTime">0:00 / ${mmss(TOTAL)}</span>
      <div class="seek transport">
        <span id="chapter"></span>
        <input id="timeline" aria-label="Film position" type="range" min="0" max="${TOTAL}" step="any" value="0">
        ${chapterTimes.map((s,i)=>`<i data-part="${i}" style="left:${s/TOTAL*100}%"></i>`).join('')}
      </div>
      <button type="button" class="pb" id="bCC" aria-pressed="true" aria-label="Captions">${IC.cc}</button>
      <button type="button" class="pb" id="bSnd" aria-pressed="true" aria-label="Voice">${IC.on}</button>
      <button type="button" class="pb" id="bFs" aria-label="Full screen" hidden>${IC.full}</button>
      <button type="button" class="pb" id="settings" aria-label="More settings" aria-controls="more" aria-expanded="false">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M10 2h4l.6 2.6 2 .9 2.5-1.2 2.3 3.5-1.9 2.1.1 3.4 2 2-2.3 3.7-2.7-1-2 1.2-.6 2.8h-4l-.7-2.8-2-1.2-2.7 1L2.4 15l2-2V10L2.5 8 5 4.3l2.4 1.2 2-.9ZM16 12a4 4 0 1 0-8 0 4 4 0 0 0 8 0"/></svg></button>
    </div>
    <div id="more" hidden>
      <label>Speed <select id="speed">${[0.75,1,1.25,1.5,2].map(n=>`<option value="${n}" ${n===1?'selected':''}>${n}×</option>`).join('')}</select></label>
      ${EMBED ? '' : '<button type="button" id="bTr">Transcript</button>'}
      <details><summary>Keyboard shortcuts</summary><p>In the player, press K to play or pause. C turns captions on or off. The Left and Right arrow keys move between beats. Space presses the focused button.</p><p>On the timeline, Page Up and Page Down move between parts. Home goes to the start. End goes to the end.</p></details>
    </div>
  </div>
  <div id="tip" role="tooltip" hidden></div>
  <p class="sr" id="live" aria-live="polite"></p>
  <div id="tdlg" hidden><div class="tbox" role="dialog" aria-modal="true" aria-labelledby="tT">
    <div class="th"><h2 id="tT" tabindex="-1">Transcript</h2><button class="x" type="button" id="tClose">Close</button></div>
    <div class="tb" id="tBody" tabindex="0" aria-label="Transcript text"><p class="lead">${esc(WT.title)}. The film's words, with a note of what's on screen in each part.</p>${transcriptHtml()}<p class="fine">${DISCLAIMER}</p></div>
  </div></div>`;

  const player = $('#player'), pic = $('#pic'), stg = $('#stg'), cc = $('#cc'), ccP = cc.firstChild, pbar = $('#pbar'), poster = $('#poster'), endc = $('#endc');
  const bPlay = $('#bPlay'), bCC = $('#bCC'), bSnd = $('#bSnd'), bTime = $('#bTime'), bFs = $('#bFs'), blocked = $('#pBlocked'), tdlg = $('#tdlg'), tip = $('#tip'), more = $('#more'), live = $('#live');
  const nowC = $('#chapter'), timeline = $('#timeline'), settings = $('#settings');
  function bar() {
    document.body.classList.toggle('bookend', !poster.hidden || !endc.hidden);
    document.body.classList.toggle('framed', EMBED);
  }
  bar();

  /* ================= 5. Visuals (photographs, the diagrams, cards) ================= */
  const VIS = {};            // built once, re-used on seek
  const layers = [];         // { key, v, t0 } stacked oldest first
  let topKey = '';
  const GOOD = (word) => `<span class="q good">${IC.check}<span>${word || 'Good'}</span></span>`;
  const plh = () => '<div class="plh"></div>';
  const plhName = (id) => `<div class="plhn"><span class="pk">Scene</span><b>${esc(SCENE[id] || '')}</b></div>`;
  const still = (id, pos) => (ART[id] ? `<img src="img/${id}.jpg" alt="" draggable="false"${pos ? ` style="object-position:${pos}"` : ''}>` : '');
  function mkVideo(id) {
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.tabIndex = -1; v.setAttribute('aria-hidden', 'true');
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.src = `vid/${id}.mp4`; return v;
  }
  function photoVis(key) {
    const id = key === 'cover' ? 'h3' : key === 'mhook' ? 'marisol_wide' : key;
    const clip = key === 'mhook' ? 'm_hook' : key;
    const el = div('vis shot ' + key);
    const media = div('media');
    const camera = div('camera', ART[id] ? still(id) : plhName(id));
    camera.style.setProperty('--centre', focus[key] || '50%');
    const video = useVid(clip) && !reduced() ? mkVideo(clip) : null;
    if (video) camera.append(video);
    media.append(camera);
    el.append(media);
    const bd = WT.board;
    const copy = {
      h1: '<strong>5:10 AM</strong><span>six years ago</span>',
      h3: `<span>${bd.tile}</span><strong>${bd.value}</strong><b class="signal">${IC.check}${bd.quality}</b>
        <div class="trend">${bd.since}<div></div></div>`,
      h5: `<strong>${esc(WT.hold)}</strong>`,
      mhook: `<strong>${PEOPLE.marisol.name}</strong><span>${PEOPLE.marisol.role.split('.')[0]}</span>`
    };
    if (copy[key]) el.append(div('caption',copy[key]));
    const trend = $('.trend',el);
    return {el, video, draw(b,p,T,bt,ci) {
      const start = ci ? b.cutAt[ci] : b.lead;
      const end = b.cutAt[ci+1] || b.dur;
      if (video) syncVideo(video, bt - start, VID[clip]);
      else if (!reduced()) {
        const progress = key === 'h3' ? seg(T, START[1]+.42, START[3]-.42) : seg(bt,start+.42,end-.42);
        tf(camera, `scale(${1+0.04*progress})`);
      }
      if (trend) op(trend, b.id === 'f3' ? (reduced()?1:seg(p,.57,.62)) : 0);
    }};
  }

  function temperatures(key) {
    const { panel, board } = WT;
    const paired = key === 'split';
    const el = div('vis readings ' + key, `
      ${paired ? `<div><span>${esc(WT.path.at(-1))}</span><strong>${board.value}</strong><b class="signal">${IC.check}${board.quality}</b></div>` : ''}
      <div><span>${panel.label}</span><strong class="target">${panel.sp}</strong><strong class="actual">${panel.pv}</strong></div>`);
    return {el,draw(b,p) {
      el.classList.toggle('match', paired && p>=.25);
      el.classList.toggle('measure', !paired && p>=.68);
    }};
  }

  /* ---------- the diagrams, in Practice Connect's look ---------- */
  const dgHead = () => '<p class="dg-h"><span></span></p>';
  const FILLER_SVG = `<svg class="fillsvg" viewBox="0 0 200 220" aria-hidden="true">
    <rect x="58" y="8" width="84" height="56" rx="10" class="m1"/><rect x="94" y="64" width="12" height="22" class="m2"/>
    <rect x="26" y="86" width="148" height="30" rx="6" class="m3"/>
    ${[44, 80, 116, 152].map((x) => `<rect x="${x - 4}" y="116" width="8" height="14" class="m2"/>`).join('')}
    ${[44, 80, 116, 152].map((x) => `<path d="M${x - 11} 196 v-34 q0-8 6-12 v-12 h10 v12 q6 4 6 12 v34 z" class="bt"/><rect x="${x - 10}" y="170" width="20" height="24" class="jc"/>`).join('')}
    <rect x="6" y="196" width="188" height="10" rx="3" class="m2"/>${[20, 60, 100, 140, 180].map((x) => `<circle cx="${x}" cy="212" r="5" class="m2"/>`).join('')}</svg>`;
  const REGS = ['40001', '40002', '40003', '40004', '…', '40013', '40014'];
  function regVal(r, T) {
    const bc = BC(T), pv = split32(PV(T));
    return { '40001': LS(T), '40002': 0, '40003': bc & 0xFFFF, '40004': bc >>> 16, '40013': pv.lo, '40014': pv.hi }[r];
  }
  function flowVis() {
    const el = div('vis dg flow');
    const lv = WT.levels;
    el.innerHTML = `${dgHead()}
      <svg class="wires" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#5B6B80"/></marker></defs>
        <path class="w cab" pathLength="1"/><path class="w req" marker-end="url(#ah)"/><path class="w rsp" marker-end="url(#ah)"/><path class="w out" marker-end="url(#ah)"/></svg>
      <div class="g g-fill">${FILLER_SVG}<p class="gl">Filler 3</p></div>
      <div class="g g-plc"><p class="plc-l">PLC: programmable logic controller</p>
        <div class="plc"><div class="plc-h"><b>PLC</b><span class="leds"><i></i><i></i><i></i></span></div>
          <div class="regs"><div class="rh"><span>Register</span><span>Value</span></div>
          ${REGS.map((r) => (r === '…' ? '<div class="reg gap"><span class="ra">⋮</span><span></span></div>' : `<div class="reg" data-r="${r}"><span class="ra">${r}</span><span class="rv">0</span></div>`)).join('')}</div></div></div>
      <div class="g g-pc"><div class="pc"><div class="pc-h">Practice Connect</div><div class="pc-b"><p>Connectivity server</p><p class="poll"><i></i>Polling Filler 3</p></div></div></div>
      <div class="g g-board"><p class="bl">${esc(WT.path[WT.path.length - 1])}</p><div class="btile"><p class="tl">Filler 3 line speed</p><p class="tv"><span class="num">0</span><span class="u">bottles/min</span></p><p class="tq">${IC.check}<span>Good</span></p></div></div>
      <div class="chip c-req">read 40001</div><div class="chip c-rsp"></div><div class="chip c-out"></div>
      <div class="g g-tree"><div class="tree">
        <div class="ti l0"><p class="tt"><span class="tic ch"></span><b>${esc(lv[0].term)}</b><code>Modbus TCP</code></p><p class="tp">${esc(lab(lv[0].plain))}</p></div>
        <div class="ti l1"><p class="tt"><span class="tic dv"></span><b>${esc(lv[1].term)}</b><code>Filler 3</code></p><p class="tp">${esc(lab(lv[1].plain))}</p></div>
        <div class="ti l2"><p class="tt"><span class="tic tg"></span><b>${esc(lv[2].term)}</b><code>LineSpeed · 40001 · Word</code></p><p class="tp">${esc(lab(lv[2].plain))}</p></div>
      </div></div>`;
    const g = (s) => el.querySelector(s);
    const o = { el, head: g('.dg-h span'), fill: g('.g-fill'), plc: g('.g-plc'), plcL: g('.plc-l'), plcBox: g('.plc'), regs: g('.regs'), pc: g('.g-pc'), board: g('.g-board'), tree: g('.g-tree'),
      cab: g('.cab'), req: g('.req'), rsp: g('.rsp'), out: g('.out'), cReq: g('.c-req'), cRsp: g('.c-rsp'), cOut: g('.c-out'), bnum: g('.btile .num'), poll: g('.poll i'),
      rows: Array.from(el.querySelectorAll('.reg')), vals: {}, items: Array.from(el.querySelectorAll('.ti')) };
    o.rows.forEach((r) => { if (r.dataset.r) o.vals[r.dataset.r] = r.querySelector('.rv'); });
    /* layouts for w1, w2 and w3: [left, top, scale] */
    const LAY = {
      fill: [[300, 236, 1], [16, 272, 0.7], [18, 330, 0.52]], plc: [[620, 104, 1], [188, 104, 0.85], [150, 140, 0.7]],
      pc: [[640, 240, 1], [610, 240, 1], [404, 262, 0.78]], board: [[922, 232, 1], [940, 232, 1], [922, 232, 1]], tree: [[690, 96, 1], [690, 96, 1], [652, 96, 1]]
    };
    const SZ = { fill: [200, 250], plc: [300, 420], pc: [240, 190], board: [250, 210] };
    const at = (n, e2, e3) => { const L = LAY[n]; const m = (i) => lerp(lerp(L[0][i], L[1][i], e2), L[2][i], e3); return [m(0), m(1), m(2)]; };
    const place = (e, a) => tf(e, `translate(${a[0].toFixed(1)}px, ${a[1].toFixed(1)}px) scale(${a[2].toFixed(4)})`);
    const curve = (x1, y1, x2, y2) => { const mx = (x1 + x2) / 2; return `M${x1.toFixed(1)} ${y1.toFixed(1)} C ${mx.toFixed(1)} ${y1.toFixed(1)}, ${mx.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`; };
    const chipAt = (c, x1, y1, x2, y2, f) => tf(c, `translate(${lerp(x1, x2, f).toFixed(1)}px, ${lerp(y1, y2, f).toFixed(1)}px) translate(-50%, -50%)`);
    o.draw = (b, p, T) => {
      const RD = reduced(), w = b.id, P1 = w === 'w1' ? (RD ? 1 : p) : 1, P2 = w === 'w1' ? 0 : w === 'w2' ? (RD ? 1 : p) : 1, P3 = w === 'w3' ? (RD ? 1 : p) : 0;
      txt(o.head, lab(SPEC[w].head));
      const e2 = w === 'w1' ? 0 : 1, e3 = w === 'w3' ? 1 : 0;
      /* w1: the filler, its cable, the PLC, which opens to show its registers */
      const fA = at('fill', e2, e3), pA = at('plc', e2, e3), cA = at('pc', e2, e3), bA = at('board', e2, e3), tA = at('tree', e2, e3);
      place(o.fill, fA); place(o.plc, pA); place(o.pc, cA); place(o.board, bA); place(o.tree, tA);
      op(o.fill, seg(P1, 0.02, 0.14));
      op(o.plc, seg(P1, 0.24, 0.36));
      op(o.plcL, seg(P1, 0.4, 0.5) * (1 - e2));
      const open = seg(P1, 0.39, 0.47); op(o.regs, open);
      o.rows.forEach((r, i) => op(r, seg(P1, 0.46 + i * 0.045, 0.51 + i * 0.045)));
      REGS.forEach((r) => { if (o.vals[r]) txt(o.vals[r], grp(regVal(r, T))); });
      /* wires: filler to PLC; server to PLC and back; server to board */
      const fx = fA[0] + 196 * fA[2], fy = fA[1] + 150 * fA[2], px = pA[0], py = pA[1] + 230 * pA[2], pxr = pA[0] + 300 * pA[2];
      const cx = cA[0], cy = cA[1] + 96 * cA[2], cxr = cA[0] + 240 * cA[2], bx = bA[0], by = bA[1] + 120;
      o.cab.setAttribute('d', curve(fx, fy, px, py)); o.cab.style.strokeDashoffset = (1 - seg(P1, 0.14, 0.28)).toFixed(3); op(o.cab, P1 > 0.13 ? 1 : 0);
      const pcOn = seg(P2, 0.08, 0.24), reqOn = P2 >= 0.3 ? 1 : 0, rspOn = P2 >= 0.4 ? 1 : 0, boardOn = seg(P2, 0.7, 0.82) * (1 - e3);
      op(o.pc, pcOn);
      o.req.setAttribute('d', curve(cx - 4, cy - 16, pxr + 6, py - 16)); op(o.req, reqOn);
      o.rsp.setAttribute('d', curve(pxr + 4, py + 14, cx - 6, cy + 14)); op(o.rsp, rspOn);
      o.out.setAttribute('d', curve(cxr + 4, cy, bx - 6, by)); op(o.out, boardOn > 0.5 ? 1 : 0);
      op(o.board, boardOn);
      /* the polling: a request out, a value back, the value on to the board; frozen when paused, still when motion is reduced */
      const val = String(LS(T));
      op(o.cReq, reqOn * (1-e3)); chipAt(o.cReq,cx-54,cy-60,pxr+54,py-60,.5);
      txt(o.cRsp, val); op(o.cRsp,rspOn * (1-e3)); chipAt(o.cRsp,pxr+40,py+54,cx-40,cy+54,.5);
      txt(o.cOut, val); op(o.cOut,boardOn); chipAt(o.cOut,cxr+36,cy-44,bx-36,by-44,.5);
      num(o.bnum, val);
      op(o.poll, 1);
      /* w3: the tree, one level at a time, each lighting the part of the diagram it describes */
      op(o.tree, seg(P3, 0.06, 0.18));
      const cues = [0.25, 0.48, 0.76];
      o.items.forEach((it, i) => { const e = RD ? (P3 > 0 ? 1 : 0) : seg(P3, cues[i], cues[i] + 0.07); op(it, e); tf(it, `translateY(${((1 - e) * 14).toFixed(1)}px)`); });
      const lit = w !== 'w3' ? -1 : RD ? -1 : P3 >= cues[2] ? 2 : P3 >= cues[1] ? 1 : P3 >= cues[0] ? 0 : -1;
      o.items.forEach((it, i) => it.classList.toggle('on', i === lit));
      o.req.classList.toggle('hl', lit === 0); o.rsp.classList.toggle('hl', lit === 0);
      o.plcBox.classList.toggle('hl', lit === 1);
      o.rows[0].classList.toggle('hl', lit === 2);
    };
    return o;
  }

  /* w4: Filler 3's register map; the PV row is highlighted beside a tag */
  function mapVis() {
    const m = REFS.filler, el = div('vis dg map');
    el.innerHTML = `${dgHead()}
      <div class="sheet"><p class="mk">${esc(m.maker)}</p><p class="st">${esc(m.title)}</p><p class="sn">${esc(m.note)}</p>
        <table><thead><tr>${m.cols.map((c, i) => `<th data-c="${i}">${esc(c)}</th>`).join('')}</tr></thead>
        <tbody>${m.rows.map((r, i) => `<tr data-r="${i}">${r.map((c, j) => `<td${j === 0 ? ' class="mono"' : ''}>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <table class="ghost"><tr>${m.rows[3].map((c, j) => `<td${j === 0 ? ' class="mono"' : ''}>${esc(c)}</td>`).join('')}</tr></table>
      <div class="tform"><div class="tf-h">New tag</div><div class="tf-b">
        <p class="fl">Name</p><p class="fv" data-f="0"><span></span><i></i></p>
        <p class="fl">Address</p><p class="fv mono" data-f="1"><span></span><i></i></p><p class="fh" data-h="1">The first of its two registers</p>
        <p class="fl">Data type</p><p class="fv sel" data-f="2"><span></span><i></i></p><p class="fh" data-h="2">${esc('FLOAT32 is Float')}</p>
      </div></div>`;
    const g = (s) => el.querySelector(s);
    const o = { el, head: g('.dg-h span'), sheet: g('.sheet'), ths: el.querySelectorAll('th'), row: g('tr[data-r="3"]'), ghost: g('.ghost'), form: g('.tform'),
      fv: Array.from(el.querySelectorAll('.fv span')), fc: Array.from(el.querySelectorAll('.fv i')), fh: Array.from(el.querySelectorAll('.fh')) };
    const VALS = ['FillTemp', '40013', 'Float'];
    o.draw = (b, p) => {
      const RD = reduced(); if (RD) p = 1;
      txt(o.head, lab(SPEC.w4.head));
      const sIn = seg(p, 0.0, 0.14); op(o.sheet, sIn); tf(o.sheet, `translateX(${((1 - sIn) * -60).toFixed(1)}px)`);
      const cols = [[0.31, 0], [0.44, 2], [0.56, 3]];
      o.ths.forEach((th) => th.classList.remove('hl'));
      if (!RD && p < 0.66) { let c = -1; cols.forEach((x) => { if (p >= x[0]) c = x[1]; }); if (c >= 0) o.ths[c].classList.add('hl'); }
      o.row.classList.toggle('picked', p >= .66);
      o.ghost.hidden = true;
      const fIn = seg(p, .68, .73); op(o.form, fIn); tf(o.form, `translateY(${((1 - fIn) * 16).toFixed(1)}px)`);
      VALS.forEach((v, i) => {
        const e = seg(p,.7+i*.05,.74+i*.05), n = v.length; op(o.fv[i],e);
        txt(o.fv[i], v.slice(0, n)); op(o.fc[i],0);
      });
      o.fh.forEach((h, i) => op(h, p >= 0.9 + i * 0.03 ? 1 : 0));
    };
    return o;
  }

  /* w5: two 16-bit registers join into one 32-bit float, the right way round (86.4) and the wrong way (-1.08e+8) */
  function bitsVis() {
    const el = div('vis dg bits');
    const cells = (n) => bits16(n).split('').map((c) => `<i class="b${c}">${c}</i>`).join('');
    const half = (n, cls) => `<div class="hw ${cls}"><span class="hx mono">${hex4(n)}</span><span class="cells">${cells(n)}</span></div>`;
    el.innerHTML = `${dgHead()}
      <div class="note"><p class="mk">${esc(REFS.filler.title)}</p><p>${esc('32-bit values: low word first.')}</p></div>
      ${[[W5.r1, '40013', 'First register'], [W5.r2, '40014', 'Second register']].map((r, i) => `<div class="slot s${i}"><p class="sh"><b class="mono">${r[1]}</b><span>${r[2]}</span></p>
        <p class="sv"><span class="mono hexbig">0x${hex4(r[0])}</span><span class="dec mono">${grp(r[0])}</span></p><p class="cells">${cells(r[0])}</p><p class="sb">16 bits</p></div>`).join('')}
      <div class="join j0"><p class="jl">Joined low word first, as the map says</p><div class="bar">${half(W5.r2, 'a')}${half(W5.r1, 'b')}</div>
        <p class="res ok"><span class="mono">${dp(fmtF(W5.ok))}</span><span class="rq">${IC.check}<span>A fill temperature</span></span></p></div>
      <div class="join j1"><p class="jl">Joined the other way, high word first</p><div class="bar">${half(W5.r1, 'a')}${half(W5.r2, 'b')}</div>
        <p class="res bad"><span class="mono">${dp(fmtF(W5.bad))}</span><span class="rq">${IC.cross}<span>Not a temperature</span></span></p></div>`;
    const g = (s) => el.querySelector(s);
    const o = { el, head: g('.dg-h span'), note: g('.note'), s0: g('.slot.s0'), s1: g('.slot.s1'), j: [g('.j0'), g('.j1')] };
    o.j.forEach((j) => { j.halves = j.querySelectorAll('.hw'); j.lbl = j.querySelector('.jl'); j.res = j.querySelector('.res'); });
    /* where each half comes from: the slot that holds that register (slot 0 at x 80, slot 1 at x 640), in stage px */
    const SRC = { j0: [640, 80], j1: [80, 640] };
    o.draw = (b, p) => {
      const RD = reduced(); if (RD) p = 1;
      txt(o.head, lab(SPEC.w5.head));
      op(o.s0, seg(p, 0.02, 0.1)); op(o.s1, seg(p, 0.07, 0.15));
      const jt = [[0.3, 0.5, 0.52], [0.72, 0.9, 0.92]];
      o.j.forEach((j, n) => {
        const [a, z, r] = jt[n], e = seg(p, a, z), src = SRC[n ? 'j1' : 'j0'];
        op(j.lbl, seg(p, a - 0.04, a + 0.02)); op(j.res, seg(p, r, r + 0.05));
        j.halves.forEach((hw, i) => {
          const dx = (src[i] + 24) - (60 + i * 426), dy = n ? -282 : -156;
          op(hw, e > 0 ? 1 : 0); tf(hw, `translate(${((1 - e) * dx).toFixed(1)}px, ${((1 - e) * dy).toFixed(1)}px)`);
        });
      });
      op(o.note, seg(p, 0.6, 0.67)); o.note.classList.toggle('hl', !RD && p >= 0.6 && p < 0.8);
    };
    return o;
  }

  /* w6 and w7: the [[testClient]] with one row */
  function clientVis() {
    const el = div('vis dg client');
    el.innerHTML = `${dgHead()}
      <div class="pcw"><div class="pcw-h">Practice Connect · Marlow Creek · Line 3 (practice)</div>
        <div class="tbl"><div class="tr th"><span>Tag</span><span>Value</span><span>Quality</span><span>Updated</span></div>
          <div class="tr row"><span class="c0"><b class="mono">Filler3.FillTemp</b><span class="addr mono"><span class="ad">40013</span> · Float</span></span>
            <span class="c1 mono">0</span><span class="c2">${GOOD()}</span><span class="c3 mono">05:14:02</span></div></div></div>
      <div class="calls">${[['Value', 'The number the server read'], ['Quality', 'Whether the read worked'], ['Updated', 'The time of the last update']].map((c, i) =>
        `<div class="call k${i}"><i class="up"></i><span>${c[1]}</span></div>`).join('')}</div>
      <div class="said"><p>${esc(WT.quality)}</p></div>
      <p class="spn">40011 is the setpoint row</p>`;
    const g = (s) => el.querySelector(s);
    const o = { el, head: g('.dg-h span'), win: g('.pcw'), calls: Array.from(el.querySelectorAll('.call')), said: g('.said'), val: g('.c1'), q: g('.c2'), upd: g('.c3'), ad: g('.ad'), addr: g('.addr'), spn: g('.spn') };
    let lastV = '', flashUntil = -1;
    o.draw = (b, p, T) => {
      const RD = reduced(), w6 = b.id === 'w6', P6 = w6 ? (RD ? 1 : p) : 1, P7 = w6 ? 0 : p;
      txt(o.head, lab(SPEC[b.id].head));
      op(o.win, seg(P6, 0, 0.12));
      const cues = [0.5, 0.66, 0.8];
      o.calls.forEach((c, i) => { const e = w6 ? (RD ? 1 : seg(P6, cues[i], cues[i] + 0.06)) : 0; op(c, e); tf(c, `translateY(${((1 - e) * 12).toFixed(1)}px)`); });
      /* w7: Good is ringed, the sentence comes in, then the address changes to the setpoint while Good stays lit */
      o.q.classList.toggle('ring', !w6 && P7 >= 0.02);
      const sIn = w6 ? 0 : RD ? 1 : seg(P7, 0.26, 0.34); op(o.said, sIn); tf(o.said, `translateY(${((1 - sIn) * 14).toFixed(1)}px)`);
      const moved = !w6 && P7 >= 0.72;
      txt(o.ad, moved ? '40011' : '40013'); o.addr.classList.toggle('chg', moved && (RD || P7 < 0.86));
      op(o.spn, moved ? 1 : 0);
      const v = moved ? '88.0' : fmtF(PV(T));
      if (v !== lastV) { if (lastV && !RD && playing) flashUntil = T + 0.6; lastV = v; num(o.val, v); }
      o.val.classList.toggle('flash', playing && T < flashUntil);
      txt(o.upd, CLK(T));
    };
    return o;
  }

  /* w8: the tag beside the machine's own panel, moving together, then Verified */
  function verifyVis() {
    const el = div('vis dg verify');
    el.innerHTML = `${dgHead()}
      <div class="vt"><div class="pcw-h">${esc(lab('[[testClient]]'))}</div><div class="vb">
        <p class="tn"><b class="mono">Filler3.FillTemp</b><span class="mono">40013 · Float</span></p>
        <p class="vv"><span class="mono num">0</span><span class="u">°C</span></p>
        <p class="vq">${GOOD()}<span class="ver">${IC.check}<span>Verified 05:15</span></span></p>
</div></div>
      <svg class="link" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="M612 300 H 664"/></svg><div class="eq mono">=</div>
      <div class="bez"><div class="scr"><p class="ph"><span>FILLER 3</span><span class="run"><i></i>RUNNING</span></p>
        <div class="pt main"><p>Fill temperature, measured</p><p class="d"><span class="mono num">0</span><span class="u">°C</span></p></div>
        <div class="pt"><p>Fill temperature, setpoint</p><p class="d small"><span class="mono">${dp('88.0')}</span><span class="u">°C</span></p></div></div></div>`;
    const g = (s) => el.querySelector(s);
    const o = { el, head: g('.dg-h span'), vt: g('.vt'), bez: g('.bez'), link: g('.link'), eq: g('.eq'), n1: g('.vt .num'), n2: g('.bez .num'), ver: g('.ver') };
    let lastV = '', flashUntil = -1;
    o.draw = (b, p, T) => {
      const RD = reduced();
      txt(o.head, lab(SPEC.w8.head));
      op(o.vt, RD ? 1 : seg(p, 0, 0.1));
      const pin = RD ? 1 : seg(p, 0.3, 0.42); op(o.bez, pin); tf(o.bez, `translateX(${((1 - pin) * 40).toFixed(1)}px)`);
      op(o.link, RD ? 1 : seg(p, 0.44, 0.5)); op(o.eq, RD ? 1 : seg(p, 0.44, 0.5));
      const v = fmtF(PV(T)); if (v !== lastV) { if (lastV && !RD && playing) flashUntil = T + 0.7; lastV = v; num(o.n1, v); num(o.n2, v); }
      o.eq.classList.toggle('flash', playing && T < flashUntil && p >= 0.44);
      const ve = p >= 0.8 ? (RD ? 1 : seg(p, 0.8, 0.86)) : 0; op(o.ver, ve); tf(o.ver, `scale(${lerp(0.8, 1, ve).toFixed(3)})`);
    };
    return o;
  }

  function detail(b,p,T) {
    const address = b.id === 'w7' && p >= .72 ? '40011' : '40013';
    const v = fmtF(PV(T));
    const level = p < .48 ? 0 : p < .76 ? 1 : 2;
    const term = WT.levels[level];
    const text = {
      w1:['Filler 3', 'PLC registers', '40001 · ' + LS(T) + ' bottles/min'],
      w2:['Practice Connect', 'Read 40001', `Owen’s board · ${LS(T)} bottles/min`],
      w3:[term.term, ['Modbus TCP', 'Filler 3', 'LineSpeed · 40001'][level], lab(term.plain)],
      w4:[REFS.filler.title, '40013 to 40014 · FLOAT32 · °C', p < .68 ? 'Fill temperature PV (measured)' : 'FillTemp · Address 40013 · Float'],
      w5:['40013 · CCCD     40014 · 42AC', p < .7 ? 'Low word first · 86.4' : 'High word first · ' + fmtF(W5.bad),
          p < .3 ? '16 bits per register' : p < .7 ? '0x42ACCCCD' : '0xCCCD42AC'],
      w6:[lab('[[testClient]]')+' · Filler3.FillTemp', `${v} °C · Good`, 'Updated ' + CLK(T)],
      w7:['Filler3.FillTemp · '+address, (address==='40011'?'88.0':v)+' °C · Good',address==='40011'?'40011 is the setpoint row':'Good means the read worked.'],
      w8:[lab('[[testClient]]')+'     Filler 3', `${v} °C   =   ${v} °C`, p>.8?'Verified':'Fill temperature, measured']
    }[b.id];
    const graphic = b.id==='w1' || b.id==='w2' ? FILLER_SVG : '';
    const bits = b.id==='w5' ? `<i class="words">${['CCCD','42AC'].map(word=>`<i>${parseInt(word,16).toString(2).padStart(16,'0').split('').map(bit=>`<u class="bit-${bit}"></u>`).join('')}</i>`).join('')}</i>` : '';
    return `<h2>${esc(lab(b.head))}</h2><div data-beat="${b.id}">${graphic}${bits}<span>${esc(text[0])}</span><strong>${esc(text[1])}</strong><span>${esc(text[2])}</span></div>`;
  }
  function build(key) {
    if (VIS[key]) return VIS[key];
    const kind = key.split('-')[0];
    const o = key === 'split' || key === 'panel' ? temperatures(key) : kind === 'flow' ? flowVis() : key === 'map' ? mapVis() : key === 'bits' ? bitsVis() : kind === 'client' ? clientVis() : key === 'verify' ? verifyVis() : photoVis(key);
    if (o.el.classList.contains('dg')) {
      const main = o.el;
      const group = div('vis drawing');
      const close = div('detail');
      group.append(main,close);
      const paint = o.draw;
      o.draw = (b,p,T) => {
        paint(b,p,T);
        const html = detail(b,p,T);
        if (close.dataset.last !== html) {
          close.innerHTML = html;
          close.dataset.last = html;
        }
      };
      o.el = group;
    }
    return (VIS[key] = o);
  }
  /* chapter cards and the title over the first picture */
  const chcard = div('chcard', '<div><p class="k"></p><p class="h"></p></div>');
  chcard.hidden = true;
  stg.appendChild(chcard);

  function showVis(key, T, instant) {
    if (key === topKey && layers.length) {
      if (instant) {
        layers.slice(0,-1).forEach(dropLayer);
        layers.splice(0,layers.length-1);
        layers[0].t0 = -1e9;
      }
      return;
    }
    topKey = key;
    const v = build(key);
    const i = layers.findIndex((L) => L.key === key); if (i >= 0) layers.splice(i, 1);
    layers.push({ key, v, t0: instant ? -1e9 : T });
    v.shownAt = T;
    stg.insertBefore(v.el, chcard);
    if (instant) layers.slice(0, -1).forEach(dropLayer), layers.splice(0, layers.length - 1);
    v.el.style.opacity = instant ? '1' : '0';
  }
  function dropLayer(L) { if (L.v.video) { try { L.v.video.pause(); } catch (e) { /* ignore */ } } if (L.v.el.parentNode) L.v.el.remove(); }
  const visKey = (b, bt) => { let i = 0; while (i + 1 < b.cutAt.length && bt >= b.cutAt[i + 1]) i++; return [b.cuts[i][1], i]; };

  /* keep a silent shot in step with the film clock: it follows a seek, stops on pause and holds its last frame */
  function syncVideo(v, want, len) {
    if (!v) return;
    const endT = Math.max(0, (v.duration || len || 99) - 0.06), wv = clamp(want, 0, endT);
    if (v.readyState >= 1 && Math.abs(v.currentTime - wv) > (playing && want > 0 && want < endT ? 0.10 : 0.04)) { try { v.currentTime = wv; } catch (e) { /* not seekable yet */ } }
    const run = playing && loading.hidden && want > 0 && want < endT;
    if (run && v.paused) { v.playbackRate = SPEED; const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); }
    else if (!run && !v.paused) v.pause();
  }

  /* ================= 6. Layout: the picture scales; captions and controls stay real size ================= */
  let below = true, capFont = 22, lastH = -1;
  function fit() {
    const de = document.documentElement, vw = de.clientWidth, vh = window.innerHeight;
    const narrow = vw < 700;
    document.body.classList.toggle('narrow', narrow);
    capFont = vw < 650 ? 16 : vw < 1000 ? 18 : 22;
    const bh = pbar.offsetHeight;
    const capH = vw < 650 ? 46 : Math.ceil(capFont * 2.7) + 6;
    below = true;
    const picW = Math.min(vw, Math.max(320, Math.ceil((vh-bh-capH)*2.35)));
    const picH = Math.min(Math.round(picW * 9/16), Math.max(76, vh-bh-capH));
    pic.style.width = picW+'px';
    pic.style.height = picH+'px';
    pic.style.setProperty('--unit', picW/100+'px');
    pic.classList.toggle('small',picW < 1120 || picH < 560);
    stg.style.setProperty('--zoom',Math.min(picW/W,picH/H));
    cc.style.fontSize = capFont + 'px';
    cc.style.height = capH+'px';
    cc.style.width = picW + 'px';
    /* the poster, end card and sound prompt cover the picture at real size */
    const r = pic.getBoundingClientRect(), pr = player.getBoundingClientRect();
    [poster, endc].forEach((e) => Object.assign(e.style, { left: (r.left - pr.left) + 'px', top: (r.top - pr.top) + 'px', width: picW + 'px', height: picH + 'px' }));
    Object.assign(blocked.style, { left: (r.left - pr.left + 10) + 'px', top: (r.top - pr.top + 10) + 'px' });
    poster.classList.toggle('tight', picH < 300); endc.classList.toggle('tight', picH < 300);

    player.style.setProperty('--chapter-y',(pbar.getBoundingClientRect().top + 2)+'px');
    if (!tip.hidden && tipFor) placeTip(tipFor);
    if (EMBED && lastH !== 0) {
      lastH = 0;
      parent.postMessage({type:'gqwn-film-size', h:0},'*');
    }
  }
  window.addEventListener('resize', fit);
  if (window.ResizeObserver) new ResizeObserver(() => fit()).observe(pbar);

  /* ================= 7. The film clock ================= */
  let bi = 0, t = 0, playing = false, started = false, ended = false, lastNow = 0, posted = false;
  const seen = new Set();
  function enter(i, seek, offset = 0) {
    stopAudio();
    bi = i; t = offset; seen.add(B[i].id);
    const b = B[i];
    showVis(visKey(b,t)[0], START[i] + t, !!seek);
    bar(); draw();
    announce();
  }
  function step() {
    const b = B[bi];
    if (audioFor !== bi && t >= b.lead && t < b.lead + b.spd) startAudio(t - b.lead);
    if (!tracking && t >= b.dur) { if (bi < N - 1) enter(bi + 1, false); else end(); }
  }
  function draw() {
    if (!started) { if (QAON) window.QA.state = { mode: 'film', beat: B[bi].id, index: bi, beats: N, t: 0, playing: false, started: false, ended: false, captions: ccOn, sound: soundOn, rel: REL, beatsSeen: [], posted: false, total: +TOTAL.toFixed(1), below, visual: topKey }; return; }
    const b = B[bi], T = START[bi] + Math.min(t, b.dur), p = clamp((t - b.lead) / b.spd, 0, 1);
    const [key, ci] = visKey(b, t);
    showVis(key, T, false);
    /* cross-fades between pictures run on the film clock too */
    const top = layers[layers.length - 1];
    const f = reduced() ? 1 : seg(T - top.t0, 0, 0.4);
    op(top.v.el, f);
    if (f >= 1 && layers.length > 1) { layers.slice(0, -1).forEach(dropLayer); layers.splice(0, layers.length - 1); }
    top.v.draw(b, p, T, t, ci);
    if (f < 1 && layers.length > 1) {
      const prior = layers[0].v;
      if (prior.video && !playing) prior.video.pause();
    }
    /* Each chapter starts on the same title card. */
    const pre = b.pre && started && t < b.lead - 0.05;
    if (pre) {
      chcard.classList.add('solid');
      txt(chcard.querySelector('.k'), `Part ${b.ch + 1} of ${CH.length}`); txt(chcard.querySelector('.h'), chapLabel(b.ch));
      op(chcard, reduced() ? 1 : Math.min(seg(t, 0, .36), 1 - seg(t, b.lead-.41, b.lead-.05)));
      chcard.hidden = false;
    } else if (!chcard.hidden) { chcard.hidden = true; }
    /* captions */
    let k = 0; b.capAt.forEach((s, j) => { if (t >= s) k = j; });
    const line = ccOn && poster.hidden && endc.hidden && !(t < b.lead - 0.05) ? lab(b.cap[k]) : '';
    const keyC = (b.who ? 'M|' : '') + line;
    if (ccP.dataset.k !== keyC) { ccP.dataset.k = keyC; ccP.innerHTML = line ? (b.who ? `<b>${esc(PEOPLE.marisol.name.split(' ')[0])}:</b> ${esc(line)}` : esc(line)) : ''; }
    /* the bar */
    const now = START[bi] + Math.min(t, b.dur);
    txt(bTime, mmss(now) + (innerWidth < 480 ? '' : ' / ' + mmss(TOTAL)));
    txt(nowC, pre ? '' : chapLabel(b.ch));
    timeline.value = now;
    timeline.style.setProperty('--played', (100 * now / TOTAL) + '%');
    timeline.setAttribute('aria-valuetext', mmss(now) + ', ' + chapLabel(b.ch));
    if (QAON) window.QA.state = { mode: 'film', beat: b.id, index: bi, beats: N, t: +t.toFixed(2), playing, started, ended, captions: ccOn, sound: soundOn, rel: REL,
      beatsSeen: Array.from(seen), posted, total: +TOTAL.toFixed(1), below, visual: topKey };
  }
  let lastCh = -1;
  function announce() { const c = B[bi].ch; if (c !== lastCh && started) { lastCh = c; live.textContent = `Part ${c + 1} of ${CH.length}: ${chapLabel(c)}`; } }
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = lastNow ? Math.min(0.1, (now - lastNow) / 1000) : 0; lastNow = now;
    if (!playing) return;
    const b = B[bi];
    if (audioFor === bi && tracking) {
      if (waitingForSeek) {
        loading.hidden=false;
        return;
      }
      if (voice.ended) {
        tracking = false;
        t = b.lead + b.spd;
      } else if (!voice.seeking && voice.readyState >= 2 && !voice.paused) {
        t = b.lead + Math.min(voice.currentTime, b.spd);
      }
    } else {
      const next = t + dt * SPEED;
      t = t < b.lead && next >= b.lead ? b.lead : next;
    }
    loading.hidden = !tracking || (!voice.seeking && voice.readyState >= 3);
    step(); if (playing) draw();
  }

  /* ================= 8. Sound: one clip at a time; a start click primes it; if the browser blocks it, the film carries on with captions ================= */
  const loading = $('#loading');
  let voice = new Audio(), preload, generation = 0, tracking = false, waitingForSeek=false;
  const clips=new Map();
  // A static server can ignore Range. A local blob still lets the learner seek in the clip.
  function seekClip(id, off) {
    const audio=voice, ticket=++generation;
    const src='audio/'+id+'.mp3';
    waitingForSeek=true;
    loading.hidden=false;
    if (!clips.has(id)) clips.set(id,fetch(src).then(r=>{
      if (!r.ok) throw Error(r.status);
      return r.blob();
    }).then(blob=>URL.createObjectURL(blob)));
    clips.get(id).then(url=>{
      if (generation!==ticket) return;
      audio.src=url;
      audio.currentTime=off;
      waitingForSeek=false;
      playClip();
    }).catch(()=>{
      clips.delete(id);
      if (generation!==ticket) return;
      waitingForSeek=false;
      audio.src=src;
      audio.currentTime=off;
      playClip();
    });
  }
  voice.preload = 'auto';
  let soundOn = true; try { soundOn = localStorage.getItem(SOUNDKEY) !== 'off'; } catch (e) { /* private mode */ }
  let audioFor = -1, primed = false;
  const hasClip = (id) => !!id && !!VO[id] && !MUTE && !FAST;
  const SILENT = (() => { const n = 400, buf = new Uint8Array(44 + n), dv = new DataView(buf.buffer); const s = (o, x) => { for (let i = 0; i < x.length; i++) buf[o + i] = x.charCodeAt(i); };
    s(0, 'RIFF'); dv.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, 8000, true); dv.setUint32(28, 8000, true);
    dv.setUint16(32, 1, true); dv.setUint16(34, 8, true); s(36, 'data'); dv.setUint32(40, n, true); buf.fill(128, 44); return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' })); })();
  function prime() {
    if (primed || MUTE || FAST || !Object.keys(VO).length) return; primed = true;
    try { voice.src = SILENT; voice.dataset.id = ''; const pr = voice.play(); if (pr && pr.catch) pr.catch(onPlayErr); } catch (e) { /* ignore */ }
  }
  function onPlayErr(err) { if (err && err.name === 'NotAllowedError') { blocked.hidden = false; } }
  function stopAudio() {
    waitingForSeek=false;
    generation++;
    voice.pause();
    tracking = false;
    audioFor = -1;
    loading.hidden = true;
  }
  function playClip() {
    const ticket = ++generation;
    voice.playbackRate = SPEED;
    voice.play().then(() => {
      if (ticket === generation) blocked.hidden = true;
    }).catch(err => {
      if (ticket !== generation) return;
      tracking = false;
      loading.hidden = true;
      onPlayErr(err);
    });
  }
  function startAudio(off) {
    const b = B[bi];
    audioFor = bi;
    if (!soundOn || !hasClip(b.id) || off >= b.spd) return;
    voice.pause();
    const localSeek=off>.12 && /^https?:$/.test(location.protocol);
    if (preload?.dataset.next === b.id) {
      voice = preload;
      preload = null;
    } else if (!localSeek && voice.dataset.id !== b.id) {
      voice.src = 'audio/' + b.id + '.mp3';
    }
    voice.dataset.id = b.id;
    tracking = true;
    if (localSeek) seekClip(b.id,off);
    else {
      voice.currentTime = off;
      playClip();
    }
    const next = B[bi + 1]?.id;
    if (hasClip(next) && preload?.dataset.next !== next) {
      preload = new Audio();
      preload.dataset.next = next;
      preload.preload = 'auto';
      preload.src = 'audio/' + next + '.mp3';
    }
  }
  blocked.onclick = () => { blocked.hidden = true; soundOn = true; saveSound(); setSnd(); stopAudio(); if (playing && t >= B[bi].lead) startAudio(t - B[bi].lead); if (!playing && started && !ended) play(); bPlay.focus({ preventScroll: true }); };
  function saveSound() { try { localStorage.setItem(SOUNDKEY, soundOn ? 'on' : 'off'); } catch (e) { /* private mode */ } }
  function setSnd() { bSnd.setAttribute('aria-pressed', String(soundOn)); bSnd.innerHTML = soundOn ? IC.on : IC.off; }
  bSnd.onclick = () => { soundOn = !soundOn; saveSound(); setSnd(); stopAudio(); if (soundOn) { prime(); if (playing && t >= B[bi].lead) startAudio(t - B[bi].lead); } };
  setSnd();

  /* ================= 9. Controls ================= */
  let ccOn = true;
  function setPlayBtn() { bPlay.innerHTML = playing ? IC.pause : IC.play; bPlay.setAttribute('aria-label', playing ? 'Pause' : 'Play'); }
  function play() {
    if (document.hidden) return;
    if (ended) { replay(); return; }
    poster.hidden = true; document.body.classList.remove('posterup');
    if (!started) { started = true; if (bi === 0 && t === 0) enter(0, false); }
    playing = true; lastNow = 0; bar(); setPlayBtn();
    if (tracking && !voice.ended) playClip();
    else step();
    draw();
  }
  function pause() {
    playing = false;
    if (waitingForSeek) {voice.dataset.id='';stopAudio();}
    generation++;
    voice.pause();
    loading.hidden = true;
    if (tracking && !voice.seeking && voice.readyState >= 2) t = B[bi].lead + Math.min(voice.currentTime, B[bi].spd);
    setPlayBtn();
    draw();
    layers.forEach(layer => layer.v.video?.pause());
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('pagehide', pause);
  document.addEventListener('freeze', pause);
  window.addEventListener('message', e => {
    if (EMBED && e.source === parent && e.data?.type === 'gqwn-pause') pause();
  });
  const toggle = () => (playing ? pause() : play());
  function seekTo(i, offset = 0) {
    i = clamp(i, 0, N - 1);
    endc.hidden = true; ended = false; poster.hidden = true; document.body.classList.remove('posterup');
    if (!started) started = true;
    enter(i, true, offset);
  }
  function end() {
    playing = false; ended = true; stopAudio(); setPlayBtn(); t = B[bi].dur; draw(); ccP.textContent = ''; ccP.dataset.k = '';
    const had = document.activeElement && document.activeElement !== document.body;
    endc.hidden = false; bar(); fit();
    if (!EMBED) {
      try {
        const key='gqwn-lesson-done';
        const done=JSON.parse(localStorage.getItem(key)||'{}');
        done.watch=true; localStorage.setItem(key,JSON.stringify(done));
      } catch(e) { /* Storage can be disabled. */ }
    }
    if (!posted) { posted = true; try { window.parent.postMessage({ type: 'gqwn-film-done' }, '*'); } catch (e) { /* opened on its own */ } }
    if (QAON) draw();
    if (had) $('#endT').focus({ preventScroll: true });
  }
  function replay() { endc.hidden = true; ended = false; enter(0, true); play(); }
  $('#pPlay').onclick = () => { prime(); play(); bPlay.focus({ preventScroll: true }); };
  bPlay.onclick = () => { prime(); toggle(); };
  function scrub(seconds) {
    const at = clamp(seconds, 0, TOTAL);
    let i = N - 1;
    while (i && START[i] > at) i--;
    seekTo(i, at - START[i]);
  }
  timeline.oninput = () => scrub(+timeline.value);
  timeline.onkeydown = e => {
    const keys = ['ArrowRight','ArrowLeft','PageUp','PageDown','Home','End'];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    if (e.key === 'ArrowRight') seekTo(bi + 1);
    else if (e.key === 'ArrowLeft') seekTo(t > 2 ? bi : bi - 1);
    else if (e.key === 'Home' || e.key === 'End') scrub(e.key === 'Home' ? 0 : TOTAL);
    else scrub(chapterTimes[clamp(B[bi].ch + (e.key === 'PageUp' ? 1 : -1), 0, CH.length - 1)]);
    showTip(B[bi].ch);
  };
  $('#backTen').onclick = () => scrub(START[bi] + t - 10);
  $('#speed').onchange = e => {
    SPEED = Number(e.target.value);
    if (tracking) voice.playbackRate = SPEED;
    layers.forEach(l => { if (l.v.video) l.v.video.playbackRate = SPEED; });
    lastNow = 0;
  };
  function menu(open, restore) {
    more.hidden = !open;
    settings.setAttribute('aria-expanded',String(open));
    if (restore) settings.focus({preventScroll:true});
  }
  settings.onclick = () => menu(more.hidden);
  document.addEventListener('pointerdown', e => {
    if (!settings.contains(e.target) && !more.contains(e.target)) menu(false);
  });
  document.addEventListener('focusin', e => {
    if (!settings.contains(e.target) && !more.contains(e.target)) menu(false);
  });
  bCC.onclick = () => { ccOn = !ccOn; bCC.setAttribute('aria-pressed', String(ccOn)); ccP.dataset.k = '-'; draw(); };
  $('#eReplay').onclick = () => { replay(); bPlay.focus({ preventScroll: true }); };
  /* full screen, only where the page is allowed it */
  const canFs = !!(document.documentElement.requestFullscreen && document.fullscreenEnabled !== false);
  if (canFs) {
    bFs.hidden = false;
    bFs.onclick = () => { if (document.fullscreenElement) { const pr = document.exitFullscreen(); if (pr && pr.catch) pr.catch(() => {}); } else { try { const pr = document.documentElement.requestFullscreen(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) { /* not allowed */ } } };
    document.addEventListener('fullscreenchange', () => { const on = !!document.fullscreenElement; bFs.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen'); bFs.innerHTML = on ? IC.unfull : IC.full; });
  }

  let tipFor = null;
  function placeTip(mark) {
    const r = mark.getBoundingClientRect();
    const x = clamp(r.left - tip.offsetWidth / 2, 6, innerWidth - tip.offsetWidth - 6);
    tip.style.left = x + 'px';
    tip.style.top = Math.max(2,r.top - tip.offsetHeight - 14) + 'px';
    tip.style.setProperty('--ax', r.left - x + 'px');
  }
  function showTip(i) {
    tipFor = $('[data-part="' + i + '"]');
    nowC.style.visibility=i===B[bi].ch?'hidden':'';
    tip.textContent = chapLabel(i);
    tip.hidden = false;
    placeTip(tipFor);
  }
  function hideTip() { nowC.style.visibility=''; tip.hidden = true; tipFor = null; }
  timeline.onmousemove = e => {
    const r = timeline.getBoundingClientRect();
    const i = chapterTimes.findIndex(t => Math.abs(r.left + r.width * t / TOTAL - e.clientX) < 10);
    if (i >= 0) showTip(i); else hideTip();
  };
  timeline.onfocus = () => showTip(B[bi].ch);
  timeline.onmouseleave = timeline.onblur = hideTip;

  /* transcript: focus moves in, Tab stays in, Escape closes, focus goes back */
  let trBack = null, wasPlaying = false;
  const outside = () => [player];
  function openTr() { trBack = settings; menu(false); wasPlaying = playing; if (playing) pause(); hideTip(); tdlg.hidden = false; outside().forEach((c) => c.setAttribute('inert', '')); $('#tT').focus({ preventScroll: true }); }
  function closeTr() { tdlg.hidden = true; outside().forEach((c) => c.removeAttribute('inert')); if (trBack && trBack.focus && document.contains(trBack)) trBack.focus({ preventScroll: true }); }
  if (!EMBED) $('#bTr').onclick = openTr; $('#tClose').onclick = closeTr;
  tdlg.addEventListener('click', (e) => { if (e.target === tdlg) closeTr(); });
  tdlg.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closeTr(); return; }
    if (e.key !== 'Tab') return;
    const f = [$('#tClose'), $('#tBody')], i = f.indexOf(document.activeElement);
    e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1) + f.length) % f.length].focus();
  });
  document.addEventListener('keydown', (e) => {
    if (!tdlg.hidden) return;
    if (e.key === 'Escape') { if (!more.hidden) menu(false,true); hideTip(); return; }
    if (more.contains(e.target)) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = e.target && e.target.tagName;
    if ((tag === 'INPUT' && e.target !== timeline || e.defaultPrevented) || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
    /* letter keys only while focus is inside the player, so they never fire from elsewhere on the page */
    const inPlayer = !!(e.target && player.contains(e.target));
    const letter = e.key === 'k' || e.key === 'K' || e.key === 'c' || e.key === 'C';
    if (letter && !inPlayer) return;
    if ((e.key === ' ' && tag !== 'BUTTON' && tag !== 'A') || e.key === 'k' || e.key === 'K') { e.preventDefault(); prime(); if (ended) replay(); else toggle(); }
    else if (e.key === 'ArrowRight' && poster.hidden) { e.preventDefault(); if (bi < N - 1) seekTo(bi + 1); }
    else if (e.key === 'ArrowLeft' && poster.hidden) { e.preventDefault(); seekTo(t > 2 && !ended ? bi : bi - 1); }
    else if (e.key === 'c' || e.key === 'C') { bCC.click(); }
  });

  /* ================= 10. Start: paused on the poster, over the morning board ================= */
  if (MUTE || FAST) soundOn = soundOn && !MUTE;
  document.body.classList.add('posterup');
  showVis('cover', 0, true);
  fit(); bar(); requestAnimationFrame(loop);
  /* load the moving shots and the stills ahead, so a cut never waits */
  B.forEach((b) => b.cuts.forEach((c) => { if (['flow', 'map', 'bits', 'client', 'verify'].indexOf(c[1]) < 0) build(c[1]); }));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { fit();  });

  /* ================= 11. QA (?qa=1): real clicks on real targets, after checking nothing covers them ================= */
  if (!QAON) return;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function until(fn, ms, what) { const t0 = performance.now(); for (;;) { const v = fn(); if (v) return v; if (performance.now() - t0 > (ms || 10000)) throw new Error('QA: timed out waiting for ' + (what || 'a condition')); await sleep(40); } }
  async function click(sel) {
    const e = typeof sel === 'string' ? $(sel) : sel; if (!e) throw new Error('QA: target missing: ' + sel);
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) throw new Error('QA: target has no size: ' + sel);
    const x = r.left + r.width / 2, y = r.top + r.height / 2, top = document.elementFromPoint(x, y);
    if (!top || !(top === e || e.contains(top))) throw new Error('QA: ' + sel + ' is covered by ' + (top ? top.tagName + '#' + top.id + '.' + top.className : 'nothing'));
    e.click(); return e;
  }
  if (QAON) window.QA = Object.assign(window.QA || {}, {
    click, until, sleep, state: {},
    /* jump to a moment and hold it there (for screenshots): beat id, fraction of its spoken part */
    starts: START, scrub,
    cut(i, offset) {
      playing = false; setPlayBtn();
      if (offset < 0 && i > 0) seekTo(i-1, B[i-1].dur+offset);
      else if (offset < 0) { showVis('cover',0,true); poster.hidden=false; started=false; document.body.classList.add('posterup'); bar(); fit(); }
      else {
        if (i === 0) { poster.hidden=true; started=true; document.body.classList.remove('posterup'); bar(); }
        if (bi !== i || offset < t || i===0 && offset===0) enter(i,false);
        t=offset; draw();
      }
    }, ids: B.map((b) => b.id),
    goto(id, frac) {
      const i = idx(id), b = B[i];
      playing = false; setPlayBtn();
      seekTo(i, frac < 0 ? b.lead * 0.5 : b.lead + clamp(frac, 0, 1) * b.spd);
      return window.QA.state;
    },
    async autoplay() {
      let n = 0; const c = async (s) => { await click(s); n++; await sleep(60); };
      await c('#pPlay');
      await until(() => bi >= 1, 20000, 'beat 2');
      const arrow = key => bPlay.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
      arrow('ArrowRight'); arrow('ArrowRight');
      if (bi !== 3) throw new Error('QA: Forward did not move two beats (beat ' + (bi + 1) + ')');
      arrow('ArrowLeft'); if (bi !== 2) throw new Error('QA: Back did not move one beat');
      await c('#bPlay'); if (playing) throw new Error('QA: Pause did not pause');
      const t1 = t; await sleep(500); if (t !== t1) throw new Error('QA: the clock moved while paused');
      await c('#bPlay'); if (!playing) throw new Error('QA: Play did not resume');
      timeline.value = START[idx('w5')]+0.01; timeline.dispatchEvent(new Event('input')); if (B[bi].id !== 'w5') throw new Error('QA: the seek bar did not jump to w5');
      await c('#bCC'); if (ccOn) throw new Error('QA: captions did not turn off'); await c('#bCC');
      await c('#settings');
      if (!EMBED) {
        await c('#bTr'); if (tdlg.hidden) throw new Error('QA: transcript did not open');
        await c('#tClose'); if (!tdlg.hidden) throw new Error('QA: transcript did not close');
      } else await c('#settings');
      if (!playing) await c('#bPlay');
      scrub(0); seen.clear(); seen.add(B[0].id);
      if (!playing) await c('#bPlay');
      await until(() => ended, (TOTAL * 1000) / SPEED + 30000, 'the end card');
      if (endc.hidden) throw new Error('QA: the end card is not showing');
      if (!posted) throw new Error('QA: gqwn-film-done was not posted');
      const missing = B.filter((b) => !seen.has(b.id)).map((b) => b.id);
      if (missing.length) throw new Error('QA: beats not seen: ' + missing.join(', '));
      draw();
      return { ok: true, clicks: n, beats: N, beatsSeen: Array.from(seen), total: +TOTAL.toFixed(1) };
    }
  });
  draw();
})();
