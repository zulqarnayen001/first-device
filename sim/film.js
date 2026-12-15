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

  /* ================= 1. Overlay anchors and camera moves: tune these once the pictures arrive =================
     Values are % of the 16:9 picture. x, y: the overlay's top-left corner; w: its width.
     Keep every overlay on a clear, dark area of the picture and never on a face. */
  const ANCHORS = {
    h1: { time: { x: 5, y: 8 } },                           // time card: top left of the plant exterior, in the sky
    h3: { tile: { x: 53.5, y: 21, w: 41 }, zoom: [74, 45] },  // board tile on the blank wall screen (Owen is lower left); zoom = point f2/f3 push toward
    h4: { panel: { x: 56, y: 13, w: 37 }, zoom: [72, 30] }, // panel readout on the filler's small screen (Hana is left of it)
    h5: { hold: { x: 71, y: 31, w: 14.2, r: 0 }, zoom: [78, 45] }, // hold words printed on the big blank red hold tag at right
    marisol_wide: { lower: { x: 3, y: 64, w: 44 } },        // lower third, bottom left, below the lamp; she sits centre right, face clear
    split: { left: '76% 28%', right: '97% 30%' }            // the part of h3 (the screen) and of h4 (the panel, Hana's face kept out) in each half of the f5 split
  };
  /* scale from, scale to, for each still on each beat (zoomed toward the picture's zoom point) */
  const KB = { 'f1:h1': [1.0, 1.06], 'f1:h2': [1.05, 1.0], 'f2:h3': [1.0, 1.035], 'f3:h3': [1.035, 1.1], 'f4:h4': [1.0, 1.045], 'f5:h5': [1.0, 1.05], 'm_hook:mhook': [1.0, 1.02] };
  /* the scene's name on a placeholder, shown only while its picture isn't there yet */
  const SCENE = {
    h1: 'Marlow Creek Beverages, before dawn', h2: 'Line 1, the hot-fill line', h3: 'The production office and the morning board',
    h4: 'Filler 1 and its operator panel', h5: 'The warehouse, pallets on hold', marisol_wide: 'Marisol Vega, Kestrel Integration'
  };

  /* ================= 2. Setup ================= */
  const q = new URLSearchParams(location.search);
  const QAON = q.get('qa') === '1', MUTE = q.get('mute') === '1', FAST = q.get('fast') === '1';
  const SPEED = FAST ? 8 : 1, EMBED = window.parent !== window;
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
    f1: { pre: 2.2, cuts: [[0, 'h1'], [0.52, 'h2']] },
    f2: { cuts: [[0, 'h3']] },
    f3: { cuts: [[0, 'h3']] },
    f4: { cuts: [[0, 'h4']] },
    f5: { cuts: [[0, 'split'], [0.76, 'h5']] },
    m_hook: { who: 'marisol', cuts: [[0, 'mhook']] },
    w1: { pre: 1.8, cuts: [[0, 'flow']], head: 'A PLC keeps its values in registers' },
    w2: { cuts: [[0, 'flow']], head: 'The server asks, and passes the values on' },
    w3: { cuts: [[0, 'flow']], head: 'Three levels: channel, device and tag' },
    w4: { cuts: [[0, 'map']], head: 'One row of the map becomes one tag' },
    w5: { cuts: [[0, 'bits']], head: 'Two registers make one 32-bit value' },
    w6: { pre: 1.8, cuts: [[0, 'client']], head: 'What the [[testClient]] shows' },
    w7: { cuts: [[0, 'client']], head: 'What Good tells you, and what it doesn\'t' },
    w8: { cuts: [[0, 'verify']], head: 'Prove it against the machine', tail: 2.4 }
  };
  /* what's on screen in each beat, for the transcript (WCAG 1.2.5: the pictures described in text) */
  const DESC = {
    f1: 'The Marlow Creek plant before dawn, then the hot-fill line with bottles of apple juice. A card reads 5:10 AM · six years ago.',
    f2: 'Owen, seen from behind, reads the morning board. The tile says Line 1 fill temperature, 88.0 °C, Good.',
    f3: 'Under the value the tile says Unchanged for 9 hours, and a flat line traces the last nine hours.',
    f4: 'Hana at the filler\'s own panel. It shows Setpoint 88.0 °C and Actual 79.4 °C, and Actual is highlighted.',
    f5: 'The board tile beside the filler\'s panel, with a line from the board\'s 88.0 to the word Setpoint. Then pallets of bottles with a tag that reads On hold: everything Line 1 filled overnight.',
    m_hook: 'Marisol Vega, senior integration engineer at Kestrel Integration, speaking to camera.',
    w1: 'A diagram: a filler wired to a PLC. The PLC opens to show numbered registers, 40001, 40002 and on, each holding a changing value.',
    w2: 'Practice Connect appears between the PLC and Owen\'s board. Requests go from the server to the PLC, and the values flow back and on to a board tile.',
    w3: 'A tree of three levels appears beside the diagram: a channel (Modbus TCP), a device (Filler 3) and a tag (LineSpeed at 40001), each with a one-line definition.',
    w4: 'Filler 3\'s register map. The fill temperature PV row, 40013 to 40014, FLOAT32, lifts out and becomes a tag form: address 40013, data type Float.',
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
    return out;
  }
  const mmss = (s) => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const idx = (id) => B.findIndex((b) => b.id === id);

  /* ================= 4. The page ================= */
  const app = $('#app');
  const chapLabel = (ci) => CH[ci].label;
  const transcriptHtml = () => CH.map((c, ci) => `<h3>Part ${ci + 1}: ${esc(c.label)}</h3>${B.filter((b) => b.ch === ci).map((b) =>
    `<p><b>${b.who ? esc(PEOPLE.marisol.name) : 'Narrator'}:</b> ${esc(lab(b.text))}</p><p class="desc"><span>On screen:</span> ${esc(lab(DESC[b.id] || ''))}</p>`).join('')}`).join('');
  const endHref = '../lesson.html#try';
  app.innerHTML = `
  <h1 class="sr" id="fT">Film: ${esc(WT.title)}</h1>
  <div id="player">
    <div id="pic" aria-hidden="true"><div id="stg"></div></div>
    <div class="poster" id="poster" role="group" aria-labelledby="pTtl">
      <div class="pt"><p class="kick">Module 2 · Watch</p><p class="ttl" id="pTtl">${esc(WT.title)}</p>
        <p class="meta">About ${Math.max(1, Math.round(TOTAL / 60))} minutes · captions on · transcript available</p>
        <button class="big" type="button" id="pPlay">${IC.play}<span>Play the film</span></button>
        <p class="fine">${DISCLAIMER}</p></div></div>
    <div class="endc" id="endc" hidden role="group" aria-labelledby="endT">
      <div class="ei"><p class="kick">End of the film</p><p class="ttl" id="endT" tabindex="-1">${esc(WT.end)}</p>
        <div class="btns">${EMBED ? '<button type="button" class="pri" id="eNext">Continue</button>' : `<a class="pri" id="eNext" href="${endHref}">Continue</a>`}
          <button type="button" id="eReplay">${IC.replay}<span>Replay</span></button><button type="button" id="eTr">Transcript</button></div></div></div>
    <button class="sblock" type="button" id="pBlocked" hidden>${IC.off}<span>Sound is blocked. Select to turn it on.</span></button>
    <div id="cc" class="below" aria-hidden="true"><p></p></div>
    <div id="pbar" role="group" aria-label="Film player">
      <p class="nowl" aria-hidden="true"><span class="nc"></span><span class="nt"></span></p>
      <button type="button" class="pb" id="bPlay" aria-label="Play">${IC.play}</button>
      <button type="button" class="pb" id="bPrev" aria-label="Back one beat">${IC.prev}</button>
      <button type="button" class="pb" id="bNext" aria-label="Forward one beat">${IC.next}</button>
      <div class="seek" role="group" aria-label="Chapters and beats">${CH.map((c, ci) => { const list = B.map((b, i) => i).filter((i) => B[i].ch === ci);
        return `<div class="chs" data-ch="${ci}" style="flex:${list.length} 1 0"><span class="chn" aria-hidden="true">${esc(c.label)}</span><div class="dots">${list.map((i) =>
          `<button type="button" data-b="${i}" aria-label="Part ${ci + 1}, ${esc(c.label)}: beat ${i + 1} of ${N}"><i></i></button>`).join('')}</div></div>`; }).join('')}</div>
      <span class="tm" id="bTime" aria-hidden="true">0:00 / ${mmss(TOTAL)}</span>
      <span class="sp"></span>
      <button type="button" class="pb" id="bCC" aria-pressed="true" aria-label="Captions">${IC.cc}</button>
      <button type="button" class="pb tx" id="bTr" aria-label="Transcript">${IC.tr}<span>Transcript</span></button>
      <button type="button" class="pb" id="bSnd" aria-pressed="true" aria-label="Voice">${IC.on}</button>
      <button type="button" class="pb" id="bFs" aria-label="Full screen" hidden>${IC.full}</button>
    </div>
    <div class="more" id="more">
      <p class="mt">${esc(WT.title)}</p>
      <ol class="mch">${CH.map((c, ci) => `<li><button type="button" data-ch="${ci}"><b>Part ${ci + 1}</b><span>${esc(c.label)}</span></button></li>`).join('')}</ol>
      <p class="fine">${DISCLAIMER}</p>
    </div>
  </div>
  <div id="tip" role="tooltip" hidden></div>
  <p class="sr" id="live" aria-live="polite"></p>
  <div id="tdlg" hidden><div class="tbox" role="dialog" aria-modal="true" aria-labelledby="tT">
    <div class="th"><h2 id="tT" tabindex="-1">Transcript</h2><button class="x" type="button" id="tClose">Close</button></div>
    <div class="tb" id="tBody" tabindex="0" aria-label="Transcript text"><p class="lead">${esc(WT.title)}. The film's words, with a note of what's on screen in each part.</p><p class="keys">Keyboard: while focus is in the player, K or Space plays and pauses, C turns captions on and off, and the Left and Right arrow keys move between beats.</p>${transcriptHtml()}<p class="fine">${DISCLAIMER}</p></div>
  </div></div>`;

  const player = $('#player'), pic = $('#pic'), stg = $('#stg'), cc = $('#cc'), ccP = cc.firstChild, pbar = $('#pbar'), poster = $('#poster'), endc = $('#endc');
  const bPlay = $('#bPlay'), bCC = $('#bCC'), bSnd = $('#bSnd'), bTime = $('#bTime'), bFs = $('#bFs'), blocked = $('#pBlocked'), tdlg = $('#tdlg'), tip = $('#tip'), more = $('#more'), live = $('#live');
  const nowC = $('.nowl .nc'), nowT = $('.nowl .nt');
  const dotEls = Array.from(document.querySelectorAll('.dots button'));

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
  function boardTile(withSince) {
    const bd = WT.board, m = /^([\d.]+)\s*(.*)$/.exec(bd.value) || [0, bd.value, ''];
    return `<div class="tile"><p class="tl">${esc(bd.tile)}</p><p class="tv"><span class="num">${dp(m[1])}</span><span class="u">${esc(m[2])}</span></p>
      <p class="tq">${IC.check}<span>${esc(bd.quality)}</span></p>${withSince ? `<div class="since"><p>${esc(bd.since)}</p>
      <svg viewBox="0 0 360 70" aria-hidden="true"><line class="ax" x1="0" y1="60" x2="360" y2="60"/><path class="sp" d="M4 30 H356" pathLength="1"/></svg>
      <p class="ends"><span>9 h ago</span><span>now</span></p></div>` : ''}</div>`;
  }
  const splitRead = (s) => { const m = /^(.*?)\s+([\d.]+\s*°C)$/.exec(s); return m ? [m[1], m[2]] : [s, '']; };
  function panelHtml() {
    const sp = splitRead(WT.panel.sp), pv = splitRead(WT.panel.pv);
    return `<div class="hmi"><p class="hl"><i></i>${esc(WT.panel.label)}</p>
      <div class="row sp"><span>${esc(sp[0])}</span><b>${dp(sp[1])}</b></div><div class="row pv"><span>${esc(pv[0])}</span><b>${dp(pv[1])}</b></div></div>`;
  }
  const pct = (a) => `left:${a.x}%;top:${a.y}%;${a.w ? `width:${a.w}%;` : ''}`;

  /* a photograph (or moving shot) with its overlays; the overlays sit inside the camera layer so they move with the picture */
  function photoVis(key) {
    const id = key === 'mhook' ? 'marisol_wide' : key, vidId = key === 'mhook' ? 'm_hook' : key;
    const a = ANCHORS[id] || {}, z = a.zoom || [50, 50];
    const el = div('vis photo ' + key), kb = div('kb'); kb.style.transformOrigin = `${z[0]}% ${z[1]}%`; el.appendChild(kb);
    const moving = useVid(vidId) && (key === 'mhook' || !reduced() || !ART[id]);
    kb.innerHTML = (ART[id] ? still(id) : (moving ? '' : plh(id)));
    if (key === 'mhook' && !ART[id] && !moving) kb.insertAdjacentHTML('beforeend', ART.marisol ? '<img class="por" src="img/marisol.jpg" alt="">' : '<span class="por ini">MV</span>');
    const v = moving ? mkVideo(vidId) : null; if (v) kb.appendChild(v);
    if (!ART[id] && !moving && key !== 'mhook') el.insertAdjacentHTML('beforeend', plhName(id));
    const o = { el, kb, video: v, key, lipsync: key === 'mhook' };
    if (key === 'h1') { const tc = div('tcard', '<b>5:10 AM</b><span>six years ago</span>'); tc.style.cssText = pct(a.time); el.appendChild(tc); o.tcard = tc; }
    if (key === 'h3') { const t = div('ovl tilew', boardTile(true)); t.style.cssText = pct(a.tile); kb.appendChild(t); o.tile = t; o.since = t.querySelector('.since'); o.spark = t.querySelector('.sp'); }
    if (key === 'h4') { const t = div('ovl panelw', panelHtml()); t.style.cssText = pct(a.panel); kb.appendChild(t); o.pvRow = t.querySelector('.row.pv'); }
    if (key === 'h5') { const t = div('ovl hold', `<i class="eye"></i><p>${esc(WT.hold)}</p>`); t.style.cssText = pct(a.hold) + `transform:rotate(${a.hold.r || 0}deg)`; kb.appendChild(t); }
    if (key === 'mhook') {
      const lw = a.lower || { x: 4, y: 63, w: 46 }, role = PEOPLE.marisol.role.split('. ')[0].replace(/\.$/, '') + '.';
      const lt = div('lower', `<b>${esc(PEOPLE.marisol.name)}</b><span>${esc(role)}</span>`); lt.style.cssText = pct(lw); el.appendChild(lt); o.lower = lt;
    }
    o.draw = (b, p, T, bt, ci) => {
      const kbv = KB[b.id + ':' + key];
      if (kbv && !o.video && !reduced()) {
        const c0 = b.cutAt[ci], c1 = ci + 1 < b.cutAt.length ? b.cutAt[ci + 1] : b.dur, lp = clamp((bt - c0) / Math.max(0.1, c1 - c0), 0, 1);
        tf(kb, `scale(${lerp(kbv[0], kbv[1], lp).toFixed(4)})`);
      } else if (reduced() || o.video) tf(kb, 'none');
      if (o.video) {
        if (o.lipsync) syncVideo(o.video, bt - b.lead, VID.m_hook);
        else syncVideo(o.video, (START[bi] + bt) - o.shownAt, VID[vidId]);
      }
      if (o.tcard) op(o.tcard, b.id === 'f1' && bt > b.lead + 0.2 ? (reduced() ? 1 : seg(bt, b.lead + 0.2, b.lead + 0.8)) : 0);
      if (o.since) {
        const on = b.id === 'f3' ? (reduced() ? 1 : seg(p, 0.58, 0.66)) : 0;
        op(o.since, on); o.spark.style.strokeDashoffset = (1 - (b.id === 'f3' ? (reduced() ? 1 : seg(p, 0.62, 0.95)) : 0)).toFixed(3);
      }
      if (o.pvRow) o.pvRow.classList.toggle('on', b.id === 'f4' && p >= 0.72);
      if (o.lower) { const s = bt - b.lead; op(o.lower, s < 0 ? 0 : reduced() ? (s < 6 ? 1 : 0) : Math.min(seg(s, 0.3, 0.9), 1 - seg(s, 5.6, 6.2))); }
    };
    return o;
  }

  /* f5: the board beside the panel, with a line from the board's 88.0 to the word Setpoint */
  function splitVis() {
    const el = div('vis split');
    el.innerHTML = `<div class="half l">${ART.h3 ? still('h3', ANCHORS.split.left) : '<div class="plh2"></div>'}</div><div class="half r">${ART.h4 ? still('h4', ANCHORS.split.right) : '<div class="plh2"></div>'}</div>
      <p class="sl l">${esc(WT.path[WT.path.length - 1])}</p><div class="ovl tilew sw">${boardTile(true)}</div><div class="ovl panelw sp2">${panelHtml()}</div>
      <svg class="link" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="" pathLength="1"/><circle r="9"/><circle r="9"/></svg>`;
    const o = { el, path: el.querySelector('.link path'), dots: el.querySelectorAll('.link circle'), val: el.querySelector('.sw .num'), spRow: el.querySelector('.sp2 .row.sp'), spWord: el.querySelector('.sp2 .row.sp span') };
    o.since = el.querySelector('.sw .since'); o.since.style.opacity = 1; el.querySelector('.sw .sp').style.strokeDashoffset = 0;
    o.draw = (b, p) => {
      const sr = stg.getBoundingClientRect(), k = sr.width / W || 1;
      const a = o.val.getBoundingClientRect(), c = o.spWord.getBoundingClientRect();
      if (!a.width) return;
      const x1 = (a.right - sr.left) / k + 10, y1 = (a.top + a.height / 2 - sr.top) / k, x2 = (c.left - sr.left) / k - 14, y2 = (c.top + c.height / 2 - sr.top) / k;
      const mx = (x1 + x2) / 2;
      o.path.setAttribute('d', `M${x1.toFixed(1)} ${y1.toFixed(1)} C ${mx.toFixed(1)} ${y1.toFixed(1)}, ${mx.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`);
      const e = reduced() ? (p >= 0.3 ? 1 : 0) : seg(p, 0.3, 0.46);
      o.path.style.strokeDashoffset = (1 - e).toFixed(3); op(o.path, e > 0 ? 1 : 0);
      o.dots[0].setAttribute('cx', x1); o.dots[0].setAttribute('cy', y1); o.dots[1].setAttribute('cx', x2); o.dots[1].setAttribute('cy', y2);
      op(o.dots[0], e > 0 ? 1 : 0); op(o.dots[1], e >= 1 ? 1 : 0);
      o.spRow.classList.toggle('on', p >= 0.44);
    };
    return o;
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
      pc: [[640, 240, 1], [566, 240, 1], [404, 262, 0.78]], board: [[922, 232, 1], [908, 232, 1], [922, 232, 1]], tree: [[690, 96, 1], [690, 96, 1], [652, 96, 1]]
    };
    const SZ = { fill: [200, 250], plc: [300, 420], pc: [240, 190], board: [250, 210] };
    const at = (n, e2, e3) => { const L = LAY[n]; const m = (i) => lerp(lerp(L[0][i], L[1][i], e2), L[2][i], e3); return [m(0), m(1), m(2)]; };
    const place = (e, a) => tf(e, `translate(${a[0].toFixed(1)}px, ${a[1].toFixed(1)}px) scale(${a[2].toFixed(4)})`);
    const curve = (x1, y1, x2, y2) => { const mx = (x1 + x2) / 2; return `M${x1.toFixed(1)} ${y1.toFixed(1)} C ${mx.toFixed(1)} ${y1.toFixed(1)}, ${mx.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`; };
    const chipAt = (c, x1, y1, x2, y2, f) => tf(c, `translate(${lerp(x1, x2, f).toFixed(1)}px, ${lerp(y1, y2, f).toFixed(1)}px) translate(-50%, -50%)`);
    o.draw = (b, p, T) => {
      const RD = reduced(), w = b.id, P1 = w === 'w1' ? (RD ? 1 : p) : 1, P2 = w === 'w1' ? 0 : w === 'w2' ? (RD ? 1 : p) : 1, P3 = w === 'w3' ? (RD ? 1 : p) : 0;
      txt(o.head, lab(SPEC[w].head));
      const e2 = seg(P2, 0, 0.14), e3 = seg(P3, 0, 0.15);
      /* w1: the filler, its cable, the PLC, which opens to show its registers */
      const fA = at('fill', e2, e3), pA = at('plc', e2, e3), cA = at('pc', e2, e3), bA = at('board', e2, e3), tA = at('tree', e2, e3);
      place(o.fill, fA); place(o.plc, pA); place(o.pc, cA); place(o.board, bA); place(o.tree, tA);
      op(o.fill, seg(P1, 0.02, 0.14));
      op(o.plc, seg(P1, 0.24, 0.36));
      op(o.plcL, seg(P1, 0.4, 0.5) * (1 - e2));
      const open = seg(P1, 0.64, 0.8); o.regs.style.height = (open * 312).toFixed(1) + 'px';
      o.rows.forEach((r, i) => op(r, seg(P1, 0.68 + i * 0.035, 0.74 + i * 0.035)));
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
      const ph = RD ? 0.5 : (T / 0.9) % 1, val = String(LS(T));
      const showChips = 1 - e3;
      op(o.cReq, reqOn * showChips * (RD ? 1 : (ph < 0.45 ? 1 : 0))); chipAt(o.cReq, cx - 30, cy - 44, pxr + 64, py - 44, RD ? 0.5 : seg(ph, 0, 0.45));
      txt(o.cRsp, val); op(o.cRsp, rspOn * showChips * (RD ? 1 : (ph >= 0.5 ? 1 : 0))); chipAt(o.cRsp, pxr + 40, py + 44, cx - 40, cy + 44, RD ? 0.5 : seg(ph, 0.5, 0.95));
      txt(o.cOut, val); op(o.cOut, (boardOn > 0.5 ? 1 : 0) * (RD ? 1 : (ph < 0.45 ? 1 : 0))); chipAt(o.cOut, cxr + 36, cy - 30, bx - 36, by - 30, RD ? 0.5 : seg(ph, 0, 0.45));
      num(o.bnum, val);
      op(o.poll, RD ? 1 : 0.35 + 0.65 * Math.abs(Math.sin(T * 3.4)));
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

  /* w4: Filler 3's register map; the PV row lifts out and becomes a tag form */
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
      /* the PV row lifts, flies to the form's place and dissolves into the form */
      const lift = seg(p, 0.66, 0.72), fly = seg(p, 0.73, 0.86);
      o.row.classList.toggle('picked', p >= 0.66);
      op(o.ghost, RD ? 0 : (lift > 0 ? 1 - seg(p, 0.84, 0.9) : 0));
      if (lift > 0 && !RD) {
        const sr = stg.getBoundingClientRect(), k = sr.width / W || 1, rr = o.row.getBoundingClientRect();
        const rx = (rr.left - sr.left) / k, ry = (rr.top - sr.top) / k;
        o.ghost.style.left = rx.toFixed(1) + 'px'; o.ghost.style.top = ry.toFixed(1) + 'px'; o.ghost.style.width = (rr.width / k).toFixed(1) + 'px';
        tf(o.ghost, `translate(${(fly * (800 - rx)).toFixed(1)}px, ${(-12 * lift + fly * (226 - ry)).toFixed(1)}px) scale(${lerp(1, 0.5, fly).toFixed(3)})`);
      }
      const fIn = seg(p, 0.8, 0.88); op(o.form, fIn); tf(o.form, `translateY(${((1 - fIn) * 16).toFixed(1)}px)`);
      VALS.forEach((v, i) => {
        const e = clamp((p - (0.86 + i * 0.035)) / 0.03, 0, 1), n = Math.round(v.length * e);
        txt(o.fv[i], v.slice(0, n)); op(o.fc[i], !RD && e > 0 && e < 1 ? 1 : 0);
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
        <div class="tabs"><span>Project</span><span class="on">${esc(lab('[[testClient]]'))}</span><span>${esc(lab('[[eventLog]]'))}</span></div>
        <div class="tbl"><div class="tr th"><span>Tag</span><span>Value</span><span>Quality</span><span>Updated</span></div>
          <div class="tr row"><span class="c0"><b class="mono">Filler3.FillTemp</b><span class="addr mono"><span class="ad">40013</span> · Float</span></span>
            <span class="c1 mono">0</span><span class="c2">${GOOD()}</span><span class="c3 mono">05:14:02</span></div></div></div>
      <div class="calls">${[['Value', 'The number the server read'], ['Quality', 'Whether the read worked'], ['Updated', 'The time of the last update']].map((c, i) =>
        `<div class="call k${i}"><i class="up"></i><b>${c[0]}</b><span>${c[1]}</span></div>`).join('')}</div>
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
      o.calls.forEach((c, i) => { const e = w6 ? (RD ? 1 : seg(P6, cues[i], cues[i] + 0.06)) : 1 - (RD ? (P7 > 0 ? 1 : 0) : seg(P7, 0, 0.08)); op(c, e); tf(c, `translateY(${((1 - e) * 12).toFixed(1)}px)`); });
      /* w7: Good is ringed, the sentence comes in, then the address changes to the setpoint while Good stays lit */
      o.q.classList.toggle('ring', !w6 && P7 >= 0.02);
      const sIn = w6 ? 0 : RD ? 1 : seg(P7, 0.26, 0.34); op(o.said, sIn); tf(o.said, `translateY(${((1 - sIn) * 14).toFixed(1)}px)`);
      const moved = !w6 && P7 >= 0.72;
      txt(o.ad, moved ? '40011' : '40013'); o.addr.classList.toggle('chg', moved && (RD || P7 < 0.86));
      op(o.spn, moved ? 1 : 0);
      const v = moved ? '88.0' : fmtF(PV(T));
      if (v !== lastV) { if (lastV && !RD && playing) flashUntil = T + 0.6; lastV = v; num(o.val, v); }
      o.val.classList.toggle('flash', T < flashUntil);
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
        <p class="cmp"><span class="btn">${esc(lab('[[compare]]'))}</span></p></div></div>
      <svg class="link" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="M612 300 H 664"/></svg><div class="eq mono">=</div>
      <div class="bez"><div class="scr"><p class="ph"><span>FILLER 3</span><span class="run"><i></i>RUNNING</span></p>
        <div class="pt main"><p>Fill temperature, measured</p><p class="d"><span class="mono num">0</span><span class="u">°C</span></p></div>
        <div class="pt"><p>Fill temperature, setpoint</p><p class="d small"><span class="mono">${dp('88.0')}</span><span class="u">°C</span></p></div></div></div>`;
    const g = (s) => el.querySelector(s);
    const o = { el, head: g('.dg-h span'), vt: g('.vt'), bez: g('.bez'), link: g('.link'), eq: g('.eq'), n1: g('.vt .num'), n2: g('.bez .num'), ver: g('.ver'), btn: g('.cmp .btn') };
    let lastV = '', flashUntil = -1;
    o.draw = (b, p, T) => {
      const RD = reduced();
      txt(o.head, lab(SPEC.w8.head));
      op(o.vt, RD ? 1 : seg(p, 0, 0.1));
      o.btn.classList.toggle('press', p >= 0.26 && p < 0.34 && !RD);
      const pin = RD ? 1 : seg(p, 0.3, 0.42); op(o.bez, pin); tf(o.bez, `translateX(${((1 - pin) * 40).toFixed(1)}px)`);
      op(o.link, RD ? 1 : seg(p, 0.44, 0.5)); op(o.eq, RD ? 1 : seg(p, 0.44, 0.5));
      const v = fmtF(PV(T)); if (v !== lastV) { if (lastV && !RD && playing) flashUntil = T + 0.7; lastV = v; num(o.n1, v); num(o.n2, v); }
      o.eq.classList.toggle('flash', T < flashUntil && p >= 0.44);
      const ve = p >= 0.8 ? (RD ? 1 : seg(p, 0.8, 0.86)) : 0; op(o.ver, ve); tf(o.ver, `scale(${lerp(0.8, 1, ve).toFixed(3)})`);
    };
    return o;
  }

  function build(key) {
    if (VIS[key]) return VIS[key];
    const o = key === 'split' ? splitVis() : key === 'flow' ? flowVis() : key === 'map' ? mapVis() : key === 'bits' ? bitsVis() : key === 'client' ? clientVis() : key === 'verify' ? verifyVis() : photoVis(key);
    return (VIS[key] = o);
  }
  /* chapter cards and the title over the first picture */
  const chcard = div('chcard', '<div><p class="k"></p><p class="h"></p></div>');
  stg.appendChild(chcard);

  function showVis(key, T, instant) {
    if (key === topKey && layers.length) return;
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
    if (v.readyState >= 1 && Math.abs(v.currentTime - wv) > (playing && want > 0 && want < endT ? 0.2 : 0.04)) { try { v.currentTime = wv; } catch (e) { /* not seekable yet */ } }
    const run = playing && want > 0 && want < endT;
    if (run && v.paused) { v.playbackRate = 1; const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); }
    else if (!run && !v.paused) v.pause();
  }

  /* ================= 6. Layout: the picture scales; captions and controls stay real size ================= */
  let below = true, capFont = 22, lastH = -1;
  function fit() {
    const de = document.documentElement, vw = de.clientWidth, vh = window.innerHeight;
    const narrow = vw < 700;
    document.body.classList.toggle('narrow', narrow);
    capFont = vw >= 1200 ? 24 : vw >= 768 ? 22 : 20;
    const lines = narrow ? 3 : 2, capH = Math.ceil(capFont * 1.4 * lines + 20);
    const bh = pbar.offsetHeight;
    let picH = vw * 9 / 16;
    /* inside the lesson page on a phone, the frame takes the film's own height: a full-width 16:9 picture, captions over its foot, the bar right under it */
    const fitFrame = EMBED && narrow;
    below = fitFrame ? false : narrow ? (vh - bh - capH >= picH * 0.6) : (vh - bh - picH >= capH);
    if (!fitFrame) picH = Math.min(picH, vh - bh - (below ? capH : 0));
    picH = Math.max(90, picH);
    let picW = picH * 16 / 9; if (picW > vw) { picW = vw; picH = vw * 9 / 16; }
    picW = Math.floor(picW); picH = Math.floor(picW * 9 / 16);
    pic.style.width = picW + 'px'; pic.style.height = picH + 'px';
    stg.style.transform = `scale(${(picW / W).toFixed(5)})`;
    cc.style.fontSize = capFont + 'px';
    if (below) { if (cc.parentNode !== player || cc.previousElementSibling !== blocked) player.insertBefore(cc, pbar); cc.className = 'below'; cc.style.minHeight = capH + 'px'; cc.style.width = (narrow ? vw : picW) + 'px'; }
    else { if (cc.parentNode !== pic) pic.appendChild(cc); cc.className = 'over'; cc.style.minHeight = ''; cc.style.width = ''; }
    /* the poster, end card and sound prompt cover the picture at real size */
    const r = pic.getBoundingClientRect(), pr = player.getBoundingClientRect();
    [poster, endc].forEach((e) => Object.assign(e.style, { left: (r.left - pr.left) + 'px', top: (r.top - pr.top) + 'px', width: picW + 'px', height: picH + 'px' }));
    Object.assign(blocked.style, { left: (r.left - pr.left + 10) + 'px', top: (r.top - pr.top + 10) + 'px' });
    poster.classList.toggle('tight', picH < 300); endc.classList.toggle('tight', picH < 300);
    more.hidden = !(narrow && below);
    if (!tip.hidden && tipFor) placeTip(tipFor);
    if (EMBED) { const h = fitFrame ? Math.ceil(picH + pbar.offsetHeight) : 0; if (h !== lastH) { lastH = h; try { window.parent.postMessage({ type: 'gqwn-film-size', h }, '*'); } catch (e) { /* no parent */ } } }
  }
  window.addEventListener('resize', fit);
  if (window.ResizeObserver) new ResizeObserver(() => fit()).observe(pbar);

  /* ================= 7. The film clock ================= */
  let bi = 0, t = 0, playing = false, started = false, ended = false, lastNow = 0, posted = false;
  const seen = new Set();
  function enter(i, seek) {
    stopAudio();
    bi = i; t = 0; seen.add(B[i].id);
    const b = B[i];
    showVis(b.cuts[0][1], START[i], !!seek);
    syncDots(); draw();
    announce();
  }
  function step() {
    const b = B[bi];
    if (audioFor !== bi && t >= b.lead && t < b.lead + b.spd - 0.2) startAudio(t - b.lead);
    if (t >= b.dur) { if (bi < N - 1) enter(bi + 1, false); else end(); }
  }
  function draw() {
    if (!started) { if (QAON) window.QA.state = { mode: 'film', beat: B[bi].id, index: bi, beats: N, t: 0, playing: false, started: false, ended: false, captions: ccOn, sound: soundOn, rel: REL, beatsSeen: [], posted: false, total: +TOTAL.toFixed(1), below, visual: topKey }; return; }
    const b = B[bi], T = START[bi] + Math.min(t, b.dur), p = clamp((t - b.lead) / b.spd, 0, 1);
    const [key, ci] = visKey(b, t);
    showVis(key, T, false);
    /* cross-fades between pictures run on the film clock too */
    const top = layers[layers.length - 1];
    const f = reduced() ? clamp((T - top.t0) / 0.2, 0, 1) : clamp((T - top.t0) / 0.4, 0, 1);
    op(top.v.el, f);
    if (f >= 1 && layers.length > 1) { layers.slice(0, -1).forEach(dropLayer); layers.splice(0, layers.length - 1); }
    top.v.draw(b, p, T, t, ci);
    /* chapter cards: over the opening picture for part 1, on their own for parts 2 and 3 */
    const pre = b.pre && started && t < b.lead - 0.05;
    if (pre) {
      chcard.classList.toggle('solid', b.ch > 0);
      txt(chcard.querySelector('.k'), `Part ${b.ch + 1} of ${CH.length}`); txt(chcard.querySelector('.h'), chapLabel(b.ch));
      op(chcard, reduced() ? 1 : Math.min(clamp(t / 0.35, 0, 1), clamp((b.lead - 0.05 - t) / 0.35, 0, 1)));
      chcard.hidden = false;
    } else if (!chcard.hidden) { chcard.hidden = true; }
    /* captions */
    let k = 0; b.capAt.forEach((s, j) => { if (t >= s) k = j; });
    const line = ccOn && poster.hidden && endc.hidden && !(t < b.lead - 0.05) ? lab(b.cap[k]) : '';
    const keyC = (b.who ? 'M|' : '') + line;
    if (ccP.dataset.k !== keyC) { ccP.dataset.k = keyC; ccP.innerHTML = line ? (b.who ? `<b>${esc(PEOPLE.marisol.name.split(' ')[0])}:</b> ${esc(line)}` : esc(line)) : ''; }
    /* the bar */
    const now = START[bi] + Math.min(t, b.dur);
    txt(bTime, mmss(now) + ' / ' + mmss(TOTAL)); txt(nowT, mmss(now) + ' / ' + mmss(TOTAL)); txt(nowC, `Part ${b.ch + 1} · ${chapLabel(b.ch)}`);
    const cur = dotEls[bi]; if (cur) cur.style.setProperty('--p', Math.round(Math.min(1, t / b.dur) * 100) + '%');
    if (QAON) window.QA.state = { mode: 'film', beat: b.id, index: bi, beats: N, t: +t.toFixed(2), playing, started, ended, captions: ccOn, sound: soundOn, rel: REL,
      beatsSeen: Array.from(seen), posted, total: +TOTAL.toFixed(1), below, visual: topKey };
  }
  function syncDots() {
    dotEls.forEach((d) => { const i = +d.dataset.b; d.className = i < bi ? 'past' : i === bi ? 'now' : ''; if (i === bi) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current'); });
    document.querySelectorAll('.chs').forEach((c) => c.classList.toggle('on', +c.dataset.ch === B[bi].ch));
    document.querySelectorAll('.mch button').forEach((c) => { if (+c.dataset.ch === B[bi].ch) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current'); });
  }
  let lastCh = -1;
  function announce() { const c = B[bi].ch; if (c !== lastCh && started) { lastCh = c; live.textContent = `Part ${c + 1} of ${CH.length}: ${chapLabel(c)}`; } }
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = lastNow ? Math.min(0.1, (now - lastNow) / 1000) : 0; lastNow = now;
    if (!playing) return;
    const b = B[bi];
    if (audioFor === bi && !voice.paused && !voice.ended && voice.currentTime > 0 && t >= b.lead && voice.dataset.id === b.id) t = Math.max(t, b.lead + voice.currentTime);
    else t += dt * SPEED;
    step(); if (playing) draw();
  }

  /* ================= 8. Sound: one clip at a time; a start click primes it; if the browser blocks it, the film carries on with captions ================= */
  const voice = new Audio(); voice.preload = 'auto';
  let soundOn = true; try { soundOn = localStorage.getItem(SOUNDKEY) !== 'off'; } catch (e) { /* private mode */ }
  let audioFor = -1, primed = false;
  const hasClip = (id) => !!VO[id] && !MUTE && !FAST;
  const SILENT = (() => { const n = 400, buf = new Uint8Array(44 + n), dv = new DataView(buf.buffer); const s = (o, x) => { for (let i = 0; i < x.length; i++) buf[o + i] = x.charCodeAt(i); };
    s(0, 'RIFF'); dv.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, 8000, true); dv.setUint32(28, 8000, true);
    dv.setUint16(32, 1, true); dv.setUint16(34, 8, true); s(36, 'data'); dv.setUint32(40, n, true); buf.fill(128, 44); return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' })); })();
  function prime() {          // inside the start click: unlocks this one audio element for every later clip
    if (primed || MUTE || FAST || !Object.keys(VO).length) return; primed = true;
    try { voice.src = SILENT; voice.dataset.id = ''; const pr = voice.play(); if (pr && pr.catch) pr.catch(onPlayErr); } catch (e) { /* ignore */ }
  }
  function onPlayErr(err) { if (err && err.name === 'NotAllowedError') { blocked.hidden = false; } }
  function stopAudio() { try { voice.pause(); } catch (e) { /* ignore */ } audioFor = -1; }
  function startAudio(off) {
    const b = B[bi]; audioFor = bi;
    if (!soundOn || !hasClip(b.id) || off > VO[b.id] - 0.15) return;
    voice.pause(); voice.dataset.id = b.id; voice.src = `audio/${b.id}.mp3`;
    if (off > 0.05) voice.addEventListener('loadedmetadata', () => { try { voice.currentTime = Math.min(off, Math.max(0, voice.duration - 0.1)); } catch (e) { /* ignore */ } }, { once: true });
    const pr = voice.play(); if (pr && pr.then) pr.then(() => { blocked.hidden = true; }, onPlayErr);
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
    if (ended) { replay(); return; }
    poster.hidden = true; document.body.classList.remove('posterup');
    if (!started) { started = true; if (bi === 0 && t === 0) enter(0, true); }
    playing = true; lastNow = 0; setPlayBtn();
    if (audioFor === bi && voice.dataset.id === B[bi].id && voice.src && voice.paused && !voice.ended) { const pr = voice.play(); if (pr && pr.catch) pr.catch(onPlayErr); }
    draw();
  }
  function pause() { playing = false; setPlayBtn(); try { voice.pause(); } catch (e) { /* ignore */ } draw(); }
  const toggle = () => (playing ? pause() : play());
  function seekTo(i) {
    i = clamp(i, 0, N - 1);
    endc.hidden = true; ended = false; poster.hidden = true; document.body.classList.remove('posterup');
    if (!started) started = true;
    enter(i, true);
  }
  function end() {
    playing = false; ended = true; stopAudio(); setPlayBtn(); t = B[bi].dur; draw(); ccP.textContent = ''; ccP.dataset.k = '';
    const had = document.activeElement && document.activeElement !== document.body;
    endc.hidden = false; fit();
    if (!posted) { posted = true; try { window.parent.postMessage({ type: 'gqwn-film-done' }, '*'); } catch (e) { /* opened on its own */ } }
    if (QAON) draw();
    if (had) $('#endT').focus({ preventScroll: true });
  }
  function replay() { endc.hidden = true; ended = false; enter(0, true); play(); }
  $('#pPlay').onclick = () => { prime(); play(); bPlay.focus({ preventScroll: true }); };
  bPlay.onclick = () => { prime(); toggle(); };
  $('#bPrev').onclick = () => seekTo(t > 2 && !ended ? bi : bi - 1);
  $('#bNext').onclick = () => { if (bi < N - 1) seekTo(bi + 1); };
  dotEls.forEach((d) => { d.onclick = () => seekTo(+d.dataset.b); });
  document.querySelectorAll('.mch button').forEach((c) => { c.onclick = () => { seekTo(B.findIndex((b) => b.ch === +c.dataset.ch)); if (!playing) play(); }; });
  bCC.onclick = () => { ccOn = !ccOn; bCC.setAttribute('aria-pressed', String(ccOn)); ccP.dataset.k = '-'; draw(); };
  $('#eReplay').onclick = () => { replay(); bPlay.focus({ preventScroll: true }); };
  $('#eNext').addEventListener('click', () => { try { window.parent.postMessage({ type: 'gqwn-film-done', action: 'next' }, '*'); } catch (e) { /* opened on its own */ } });
  /* full screen, only where the page is allowed it */
  const canFs = !!(document.documentElement.requestFullscreen && document.fullscreenEnabled !== false);
  if (canFs) {
    bFs.hidden = false;
    bFs.onclick = () => { if (document.fullscreenElement) { const pr = document.exitFullscreen(); if (pr && pr.catch) pr.catch(() => {}); } else { try { const pr = document.documentElement.requestFullscreen(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) { /* not allowed */ } } };
    document.addEventListener('fullscreenchange', () => { const on = !!document.fullscreenElement; bFs.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen'); bFs.innerHTML = on ? IC.unfull : IC.full; });
  }

  /* the seek bar's tooltip: above everything, on hover and on keyboard focus */
  let tipFor = null;
  function placeTip(d) {
    const r = d.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight, vw = document.documentElement.clientWidth;
    let x = r.left + r.width / 2 - tw / 2; x = clamp(x, 6, vw - tw - 6);
    let y = r.top - th - 8; if (y < 4) y = r.bottom + 8;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
    tip.style.setProperty('--ax', (r.left + r.width / 2 - x) + 'px');
  }
  function showTip(d, byMouse) {
    tip.classList.toggle('hov', !!byMouse);   /* only a tip opened by the pointer takes the pointer, so a keyboard tip never blocks a click */
    const i = +d.dataset.b, b = B[i], w = lab(b.text).split(' ');
    tip.innerHTML = `<b>Part ${b.ch + 1} · ${esc(chapLabel(b.ch))}</b><span>${esc(w.slice(0, 8).join(' '))}${w.length > 8 ? '…' : ''}</span><i>${mmss(START[i])}</i>`;
    tip.hidden = false; tipFor = d; placeTip(d);
  }
  function hideTip() { clearTimeout(tipT); tip.hidden = true; tipFor = null; }
  /* the tip stays while the pointer is on the beat or on the tip itself, with a short grace period to cross the gap */
  let tipT = 0, overTip = false;
  /* hover tips only where the pointer really hovers; on a touch screen a tap focuses the beat, and that tip never takes the next tap */
  const HOVER = window.matchMedia ? matchMedia('(hover: hover) and (pointer: fine)') : { matches: true };
  const laterHide = (d) => { clearTimeout(tipT); tipT = setTimeout(() => { if (!overTip && document.activeElement !== d && !(tipFor && tipFor.matches(':hover'))) hideTip(); }, 300); };
  tip.addEventListener('mouseenter', () => { overTip = true; clearTimeout(tipT); });
  tip.addEventListener('mouseleave', () => { overTip = false; if (tipFor) laterHide(tipFor); });
  dotEls.forEach((d) => {
    d.addEventListener('mouseenter', () => { if (!HOVER.matches) return; clearTimeout(tipT); showTip(d, true); }); d.addEventListener('mouseleave', () => laterHide(d));
    d.addEventListener('focus', () => showTip(d)); d.addEventListener('blur', () => { if (!overTip) hideTip(); });
  });

  /* transcript: focus moves in, Tab stays in, Escape closes, focus goes back */
  let trBack = null, wasPlaying = false;
  const outside = () => [player];
  function openTr() { trBack = document.activeElement; wasPlaying = playing; if (playing) pause(); hideTip(); tdlg.hidden = false; outside().forEach((c) => c.setAttribute('inert', '')); $('#tT').focus({ preventScroll: true }); }
  function closeTr() { tdlg.hidden = true; outside().forEach((c) => c.removeAttribute('inert')); if (trBack && trBack.focus && document.contains(trBack)) trBack.focus({ preventScroll: true }); }
  $('#bTr').onclick = openTr; $('#eTr').onclick = openTr; $('#tClose').onclick = closeTr;
  tdlg.addEventListener('click', (e) => { if (e.target === tdlg) closeTr(); });
  tdlg.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closeTr(); return; }
    if (e.key !== 'Tab') return;
    const f = [$('#tClose'), $('#tBody')], i = f.indexOf(document.activeElement);
    e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1) + f.length) % f.length].focus();
  });
  document.addEventListener('keydown', (e) => {
    if (!tdlg.hidden) return;
    if (e.key === 'Escape') { if (!tip.hidden) hideTip(); return; }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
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
  showVis('h3', 0, true); build('h3').draw(B[idx('f2')], 0.5, 0, B[idx('f2')].lead, 0);
  fit(); syncDots(); requestAnimationFrame(loop);
  /* load the moving shots and the stills ahead, so a cut never waits */
  B.forEach((b) => b.cuts.forEach((c) => { if (['flow', 'map', 'bits', 'client', 'verify'].indexOf(c[1]) < 0) build(c[1]); }));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { fit(); if (!started) build('h3').draw(B[idx('f2')], 0.5, 0, B[idx('f2')].lead, 0); });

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
    ids: B.map((b) => b.id),
    goto(id, frac) { const i = idx(id); poster.hidden = true; document.body.classList.remove('posterup'); started = true; endc.hidden = true; ended = false; playing = false; setPlayBtn(); enter(i, true); const b = B[i]; t = frac < 0 ? b.lead * 0.5 : b.lead + clamp(frac, 0, 1) * b.spd; draw(); return window.QA.state; },
    async autoplay() {
      let n = 0; const c = async (s) => { await click(s); n++; await sleep(60); };
      await c('#pPlay');
      await until(() => bi >= 1, 20000, 'beat 2');
      await c('#bNext'); await c('#bNext');
      if (bi !== 3) throw new Error('QA: Forward did not move two beats (beat ' + (bi + 1) + ')');
      await c('#bPrev'); if (bi !== 2) throw new Error('QA: Back did not move one beat');
      await c('#bPlay'); if (playing) throw new Error('QA: Pause did not pause');
      const t1 = t; await sleep(500); if (t !== t1) throw new Error('QA: the clock moved while paused');
      await c('#bPlay'); if (!playing) throw new Error('QA: Play did not resume');
      await c(`[data-b="${idx('w5')}"]`); if (B[bi].id !== 'w5') throw new Error('QA: the seek bar did not jump to w5');
      await c('#bCC'); if (ccOn) throw new Error('QA: captions did not turn off'); await c('#bCC');
      await c('#bTr'); if (tdlg.hidden) throw new Error('QA: transcript did not open');
      await c('#tClose'); if (!tdlg.hidden) throw new Error('QA: transcript did not close');
      if (!playing) await c('#bPlay');
      await c(`[data-b="0"]`); seen.clear(); seen.add(B[0].id);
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
