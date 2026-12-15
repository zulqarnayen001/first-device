/* Good quality, wrong number: one script for the home page, the lesson page and the design page.
   Data comes from script tags (sim/lines.js and assets/track.js), never from fetch, so every page works from file://.
   Nothing on these pages is ever locked: Continue only reveals the next section, and every section opens from the
   contents list or the step bar. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var page = document.body.getAttribute('data-page');
  var T = window.TRACK || null;
  var LBL = window.LABELS || null;
  var LN = window.LINES || null;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function store(kind) { try { var s = window[kind]; s.setItem('__t', '1'); s.removeItem('__t'); return s; } catch (e) { return null; } }
  var LS = store('localStorage'), SS = store('sessionStorage');
  function getJ(s, k, d) { if (!s) return d; try { var v = JSON.parse(s.getItem(k)); return v === null || v === undefined ? d : v; } catch (e) { return d; } }
  function setJ(s, k, v) { if (s) try { s.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } }
  /* ?rel=r2 shows release 8.1's screen names on this page and in the film, lab and check it opens */
  var REL = /[?&]rel=r2(&|$)/.test(location.search) ? 'r2' : 'r1';
  function withRel(src) { return REL === 'r2' && src && src.indexOf('rel=') < 0 ? src + (src.indexOf('?') < 0 ? '?' : '&') + 'rel=r2' : src; }
  function label(key, rel) { var r = LBL && LBL[rel || REL]; return (r && r[key]) || key; }
  function resolve(str, rel) { return String(str).replace(/\[\[(\w+)\]\]/g, function (m, k) { return label(k, rel); }); }
  function hm(min) {
    var h = Math.floor(min / 60), m = min % 60, out = [];
    if (h) out.push(h + (h === 1 ? ' hour' : ' hours'));
    if (m || !h) out.push(m + (m === 1 ? ' minute' : ' minutes'));
    return out.join(' ');
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function scrollTo(el, block) { if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: block || 'start' }); }
  function focusSoft(el) { if (!el) return; setTimeout(function () { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }, reduce ? 0 : 380); }

  var ICON = {
    check: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    half: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>',
    skip: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 6l7 6-7 6M14 6l5 6-5 6"/></svg>',
    play: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
    plan: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
    chev: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
    x: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    down: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12l7 7 7-7"/></svg>',
    cross: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
  };
  var STATUS_ICON = { required: ICON.check, recommended: ICON.half, skip: ICON.skip };

  /* ---------- pictures: a file that isn't there shows its styled placeholder, or its band folds away ---------- */
  all('img').forEach(function (img) {
    var miss = function () { img.classList.add('missing'); var band = img.closest('.band'); if (band) band.classList.add('missing'); };
    var ok = function () { img.classList.remove('missing'); var band = img.closest('.band'); if (band) band.classList.remove('missing'); };
    if (img.complete && img.getAttribute('src') && img.naturalWidth === 0) miss();
    img.addEventListener('error', miss);
    img.addEventListener('load', ok);
  });

  /* ---------- one section at a time, with Continue buttons that are never locked ---------- */
  function sections(order, names, key, onReveal) {
    var shown = 0;
    var saved = getJ(SS, key, 0);
    if (typeof saved === 'number') shown = Math.max(0, Math.min(order.length - 1, saved));
    var hashAt = order.indexOf((location.hash || '').slice(1));
    if (hashAt > shown) shown = hashAt;
    function reveal(upTo) {
      if (upTo > shown) shown = upTo;
      order.forEach(function (id, i) {
        var sec = $(id);
        if (sec) {
          var was = sec.hidden;
          sec.hidden = i > shown;
          if (was && !sec.hidden && onReveal) onReveal(id);
        }
        var c = $('cont-' + id);
        if (c) c.hidden = i < shown;
      });
      setJ(SS, key, shown);
      var oa = $('openAll'); if (oa) oa.hidden = shown >= order.length - 1;
    }
    order.slice(0, -1).forEach(function (id, i) {
      var sec = $(id);
      if (!sec) return;
      var hosts = sec.querySelectorAll(':scope > .wrap, :scope > .col');
      var host = hosts.length ? hosts[hosts.length - 1] : sec;
      var wrap = document.createElement('div');
      wrap.className = 'cont'; wrap.id = 'cont-' + id;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'btn ghost';
      b.innerHTML = esc(names[i + 1]) + ' ' + ICON.down;
      b.addEventListener('click', function () {
        reveal(i + 1);
        var nxt = $(order[i + 1]);
        scrollTo(nxt);
        focusSoft(nxt && nxt.querySelector('h2'));
      });
      wrap.appendChild(b);
      host.appendChild(wrap);
    });
    function jump(id) {
      var at = order.indexOf(id);
      if (at < 0) return;
      reveal(at);
      focusSoft($(id).querySelector('h2'));
    }
    window.addEventListener('hashchange', function () { jump((location.hash || '').slice(1)); });
    reveal(shown);
    /* arriving at a section by its link (the lab and the check link back to lesson.html#do and #check): start there */
    if (hashAt >= 0) setTimeout(function () { var sec = $(order[hashAt]); if (sec) { scrollTo(sec); focusSoft(sec.querySelector('h2')); } }, 0);
    return { reveal: reveal, jump: jump, all: function () { reveal(order.length - 1); }, index: function () { return shown; } };
  }

  /* ======================================================================================================== */
  /* HOME                                                                                                      */
  /* ======================================================================================================== */
  if (page === 'home') home();
  if (page === 'lesson') lesson();
  if (page === 'design') design();

  /* a narrow card never breaks a long word without a hyphen: long words get a soft hyphen at a syllable, so they break as
     "Trouble-shooting" whether or not the browser has a hyphenation dictionary */
  function softBreaks(t) {
    var soft = { troubleshooting: 'trouble\u00ADshooting', connectivity: 'connec\u00ADtivity' };
    return String(t).replace(/[A-Za-z]{12,}/g, function (w) { var k = soft[w.toLowerCase()]; return k ? (w.charAt(0) + k.slice(1)) : w; });
  }

  function home() {
    var ORDER = ['track', 'who', 'formats', 'built', 'system', 'instructor', 'current', 'made'];
    var NAMES = ['The track', 'Continue to Who it\'s for', 'Continue to Why each format', 'Continue to the built lesson', 'Continue to the sample system',
                 'Continue to For the instructor', 'Continue to Keeping it current', 'Continue to How I made it'];
    var S = sections(ORDER, NAMES, 'gqwn-home-shown');
    all('.toc a').forEach(function (a) {
      a.addEventListener('click', function () { var id = a.getAttribute('href').slice(1); S.jump(id); });
    });
    var oa = $('openAll');
    if (oa) oa.addEventListener('click', function () { S.all(); oa.hidden = true; var t = $('h-track'); scrollTo($('track')); focusSoft(t); });

    placeholders();
    if (!T) return;

    /* ---------- the track and the personas ---------- */
    var persona = getJ(SS, 'gqwn-persona', T.builtFor);
    if (!T.paths[persona]) persona = T.builtFor;
    var openN = 0;
    var rail = $('rail'), panelHome = $('panelHome');
    var narrow = window.matchMedia('(max-width: 720px)');
    var panel = document.createElement('div');
    panel.className = 'mod-panel'; panel.id = 'modPanel'; panel.setAttribute('role', 'region'); panel.setAttribute('aria-labelledby', 'modPanelH'); panel.hidden = true;

    function pName(id) { var p = T.personas.filter(function (x) { return x.id === id; })[0]; return p ? p : T.personas[0]; }
    function totals(id) {
      var t = { required: 0, recommended: 0, skip: 0, req: [], rec: [], skp: [] };
      T.paths[id].forEach(function (s, i) {
        var m = T.modules[i];
        if (s[0] === 'required') { t.required += m.min; t.req.push(m.n); }
        else if (s[0] === 'recommended') { t.recommended += m.min; t.rec.push(m.n); }
        else { t.skip += m.min; t.skp.push(m.n); }
      });
      t.total = t.required + t.recommended;
      return t;
    }
    function list(ns) { if (!ns.length) return 'none'; if (ns.length === 1) return String(ns[0]); return ns.slice(0, -1).join(', ') + ' and ' + ns[ns.length - 1]; }

    function drawTrack() {
      var path = T.paths[persona];
      rail.innerHTML = '';
      T.modules.forEach(function (m, i) {
        var st = path[i][0], why = path[i][1];
        var li = document.createElement('li');
        li.className = (m.status === 'built' ? 'built ' : '') + st;
        li.id = 'mod-' + m.n;
        var build = m.status === 'built'
          ? '<span class="chip built">' + ICON.play + 'Built: play it</span>'
          : '<span class="chip planned">' + ICON.plan + 'Planned</span>';
        li.innerHTML =
          '<span class="node" aria-hidden="true">' + m.n + '</span>' +
          '<button type="button" class="mod-card" id="modBtn' + m.n + '" aria-expanded="' + (openN === m.n) + '" aria-controls="modPanel">' +
            '<span class="m">Module ' + m.n + ' · ' + m.min + ' min · ' + esc(m.short) + '</span>' +
            '<span class="t" lang="en">' + esc(softBreaks(m.title)) + '</span>' +
            '<span class="chips">' + build + '<span class="chip ' + st + '">' + STATUS_ICON[st] + esc(T.statusWords[st]) + '</span></span>' +
            '<span class="why">' + esc(cap(why)) + '.</span>' +
            '<span class="open">Details' + ICON.chev + '</span>' +
          '</button>' +
          (m.status === 'built' ? '<a class="play-link" href="lesson.html">' + ICON.play + 'Play Module 2</a>' : '');
        rail.appendChild(li);
      });
      all('.mod-card', rail).forEach(function (b, i) {
        b.addEventListener('click', function () { toggle(T.modules[i].n); });
      });
      var t = totals(persona);
      var meta = $('trackMeta');
      if (meta) meta.innerHTML = 'Showing the path for <b>' + esc(pName(persona).short) + '</b>: ' + esc(hm(t.total)) +
        ' of required and recommended time. <a href="#who" id="changeWho">Choose another learner</a>';
      var cw = $('changeWho');
      if (cw) cw.addEventListener('click', function () { S.jump('who'); });
      if (openN) placePanel();
    }

    function fillPanel(n) {
      var m = T.modules[n - 1];
      var groups = { required: [], recommended: [], skip: [] };
      T.personas.forEach(function (p) { groups[T.paths[p.id][n - 1][0]].push(p.name); });
      var who = ['required', 'recommended', 'skip'].filter(function (k) { return groups[k].length; }).map(function (k) {
        return '<span class="who-line"><b>' + esc(T.statusWords[k]) + ':</b> ' + esc(groups[k].join(', ')) + '</span>';
      }).join('');
      var rows = [
        ['Who it\'s for', who],
        ['What you\'ll be able to do', esc(m.objective)],
        ['Format and why', '<b>' + esc(m.format) + '.</b> ' + esc(m.why)],
        ['For the student', esc(m.student) + '.'],
        ['For the instructor', esc(m.instructor.replace(/\.$/, '')) + '.'],
        ['Sample system', esc(m.system) + '.'],
        ['Keeping it current', esc(m.current)]
      ];
      panel.innerHTML =
        '<div class="ph-head"><div><h3 id="modPanelH" tabindex="-1">Module ' + m.n + ': ' + esc(m.title) + '</h3>' +
        '<p>' + m.min + ' minutes · ' + (m.status === 'built' ? 'Built: play it' : 'Planned') + '</p></div>' +
        '<button type="button" class="close-x" aria-label="Close the details for Module ' + m.n + '">' + ICON.x + '</button></div>' +
        '<dl>' + rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>' +
        (m.status === 'built' ? '<div class="btns"><a class="btn sm" href="lesson.html">Play the lesson</a><a class="btn ghost sm" href="design.html">Read the design</a></div>' : '');
      panel.querySelector('.close-x').addEventListener('click', function () { toggle(n, true); });
    }
    function placePanel() {
      if (!openN) return;
      if (narrow.matches) { var li = $('mod-' + openN); if (li && panel.parentNode !== li) li.appendChild(panel); }
      else if (panel.parentNode !== panelHome) panelHome.appendChild(panel);
    }
    function toggle(n, returnFocus) {
      if (openN === n) {
        openN = 0; panel.hidden = true;
        all('.mod-card', rail).forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
        if (returnFocus) { var b = $('modBtn' + n); if (b) b.focus(); }
        return;
      }
      openN = n;
      fillPanel(n);
      all('.mod-card', rail).forEach(function (b, i) { b.setAttribute('aria-expanded', String(T.modules[i].n === n)); });
      panel.hidden = false;
      placePanel();
      var r = panel.getBoundingClientRect();
      if (r.top > window.innerHeight - 140 || r.top < 0) scrollTo(panel, narrow.matches ? 'start' : 'nearest');
    }
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !openN) return;
      var a = document.activeElement, b = $('modBtn' + openN);
      if (panel.contains(a) || a === b) { e.stopPropagation(); toggle(openN, true); }
    });
    if (narrow.addEventListener) narrow.addEventListener('change', placePanel);

    /* persona cards: a native radio group, the whole card selects */
    var pgrid = $('pgrid');
    T.personas.forEach(function (p) {
      var d = document.createElement('div');
      d.className = 'pcard';
      d.innerHTML = '<label class="top"><input type="radio" name="persona" value="' + p.id + '" aria-describedby="pd-' + p.id + '"><span class="nm">' + esc(p.name) + '</span></label>' +
        '<div id="pd-' + p.id + '"><p>' + esc(p.desc) + '</p><dl><dt>Already knows</dt><dd>' + esc(p.knows) + '</dd><dt>Needs</dt><dd>' + esc(p.needs) + '</dd></dl></div>' +
        (p.id === T.builtFor ? '<span class="built-for">The lesson was built for this learner</span>' : '');
      d.addEventListener('click', function (e) {
        if (e.target.closest('input, label, a')) return;
        var inp = d.querySelector('input'); if (!inp.checked) { inp.checked = true; inp.dispatchEvent(new Event('change', { bubbles: true })); }
      });
      pgrid.appendChild(d);
    });
    function drawSum(announce) {
      var t = totals(persona);
      $('pathTotal').textContent = 'Required and recommended time for this learner: ' + hm(t.total) + '.';
      $('pathCounts').innerHTML =
        '<li><span class="chip required">' + ICON.check + 'Required</span> ' + (t.req.length ? 'Modules ' + list(t.req) : 'None') + '</li>' +
        '<li><span class="chip recommended">' + ICON.half + 'Recommended</span> ' + (t.rec.length ? 'Modules ' + list(t.rec) : 'None') + '</li>' +
        '<li><span class="chip skip">' + ICON.skip + 'Skip</span> ' + (t.skp.length ? 'Modules ' + list(t.skp) : 'None') + '</li>';
      all('.pcard', pgrid).forEach(function (c) { var inp = c.querySelector('input'); inp.checked = inp.value === persona; c.classList.toggle('on', inp.checked); });
      if (announce) $('pathLive').textContent = 'The track is re-drawn for ' + pName(persona).short + '. Required: ' + (t.req.length ? 'modules ' + list(t.req) : 'none') +
        '. Recommended: ' + (t.rec.length ? 'modules ' + list(t.rec) : 'none') + '. Skip: ' + (t.skp.length ? 'modules ' + list(t.skp) : 'none') +
        '. Required and recommended time: ' + hm(t.total) + '.';
    }
    pgrid.addEventListener('change', function (e) {
      if (!e.target || e.target.name !== 'persona') return;
      persona = e.target.value; setJ(SS, 'gqwn-persona', persona);
      drawTrack(); drawSum(true);
    });
    var see = $('seeTrack');
    if (see) see.addEventListener('click', function () { S.jump('track'); });
    drawTrack(); drawSum(false);

    /* the modality table */
    var mb = document.querySelector('#modality tbody');
    if (mb) mb.innerHTML = T.modality.map(function (r) {
      return '<tr><th scope="row">' + esc(r[0]) + '</th><td data-label="Format" class="fmt">' + esc(r[1]) + '</td><td data-label="Why">' + esc(r[2]) + '</td></tr>';
    }).join('');

    releasePreview();
    tour(S);
  }

  /* ---------- accessibility placeholders: shown as a neat "being tested" line until the session fills them in ---------- */
  function placeholders() {
    all('.ph-text').forEach(function (s) {
      if (!/^\s*\{\{[A-Z_]+\}\}\s*$/.test(s.textContent)) return;
      s.classList.add('pending');
      s.textContent = s.getAttribute('data-ph') === 'tested'
        ? 'Being tested now. This list is filled in once each check has been run.'
        : 'Listed here once testing is finished.';
    });
  }

  /* ---------- keeping it current: the release-impact preview, computed from lines.js and the manifest ---------- */
  function impactData() {
    if (!LBL || !LN || !LBL.r1 || !LBL.r2) return null;
    var r1 = LBL.r1, r2 = LBL.r2;
    var changed = Object.keys(r2).filter(function (k) { return k !== 'name' && r1[k] !== r2[k]; });
    var SPOKEN = ['FILM', 'COACH', 'OWEN', 'OUTCOME'];
    var onScreen = [], spoken = [], tokens = 0;
    function walk(v, path) {
      if (typeof v === 'string') {
        var hits = [], re = /\[\[(\w+)\]\]/g, m;
        while ((m = re.exec(v))) if (changed.indexOf(m[1]) >= 0) hits.push(m[1]);
        if (!hits.length) return;
        if (SPOKEN.indexOf(path[0]) >= 0) spoken.push({ sec: path[0], id: path[1], text: v, hits: hits });
        else { onScreen.push({ path: path, text: v, hits: hits }); tokens += 1; }   /* a line counts once, even with two labels in it */
      } else if (Array.isArray(v)) v.forEach(function (x, i) { walk(x, path.concat(i)); });
      else if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { walk(v[k], path.concat(k)); });
    }
    Object.keys(LN).forEach(function (sec) { walk(LN[sec], [sec]); });
    var pdfs = (T ? T.manifest : []).filter(function (d) {
      if (d.labels === 'all') return changed.length > 0;
      return d.labels.some(function (k) { return changed.indexOf(k) >= 0; });
    });
    var R = T ? T.rates : { onScreen: 0, spoken: 10, pdf: 15, screenshot: 0, review: 60 };
    var mins = tokens * R.onScreen + spoken.length * R.spoken + pdfs.length * R.pdf + 0 * R.screenshot + R.review;
    return { changed: changed, onScreen: onScreen, tokens: tokens, spoken: spoken, pdfs: pdfs, rates: R, mins: mins };
  }
  function swapHtml(text) {
    var r1 = LBL.r1, r2 = LBL.r2;
    return esc(text).replace(/\[\[(\w+)\]\]/g, function (m, k) {
      if (r1[k] === r2[k]) return esc(r1[k] || k);
      return '<span class="swap"><s>' + esc(r1[k]) + '</s><span class="arr" aria-hidden="true">&rarr;</span><span class="sr"> becomes </span><ins>' + esc(r2[k]) + '</ins></span>';
    });
  }
  function whoSaid(sec, id) {
    if (sec === 'OWEN') return 'Owen Tully';
    if (sec === 'COACH' || id === 'm_hook') return 'Marisol Vega';
    return 'Narrator';
  }
  function wherePath(p) {
    var s = p[0];
    if (s === 'TRY' && p[1] === 'steps') { var st = LN.TRY.steps[p[2]]; return 'Try it, step ' + st.id + ', the "Do this" line'; }
    if (s === 'TRY' && p[1] === 'questions') return 'Try it, question ' + p[2] + ', option ' + (LN.TRY.questions[p[2]].options[p[4]] || {}).id;
    if (s === 'DO' && p[1] === 'decision') return 'On your own, Owen\'s question, option ' + (LN.DO.decision.options[p[3]] || {}).id;
    if (s === 'DO' && p[1] === 'hints') return 'On your own, the "' + p[2] + '" hint';
    if (s === 'CHECK' && p[1] === 'items') { var it = LN.CHECK.items[p[2]]; return 'Module check, question ' + it.id + (p[3] === 'stem' ? ', the question' : p[3] === 'options' ? ', option ' + it.options[p[4]].id : ', ' + p[3]); }
    if (s === 'REFS') return 'Your references, the ' + (p[1] === 'site' ? 'site sheet\'s column heading' : p[1]);
    return p.join('.');
  }
  function releasePreview() {
    var sw = $('relSwitch'), box = $('impact'), off = $('impactOff'), ren = $('renames');
    if (!sw || !box) return;
    var D = impactData();
    if (ren && LBL && LBL.r2) {
      ren.innerHTML = Object.keys(LBL.r2).filter(function (k) { return k !== 'name' && LBL.r1[k] !== LBL.r2[k]; }).map(function (k) {
        return '<li><s>' + esc(LBL.r1[k]) + '</s><span aria-hidden="true">&rarr;</span><span class="sr">becomes</span><b>' + esc(LBL.r2[k]) + '</b></li>';
      }).join('');
    }
    if (!D) {
      off.textContent = 'The lesson\'s script file (sim/lines.js) couldn\'t be read here, so the preview can\'t count anything.';
      sw.disabled = true; return;
    }
    var R = D.rates;
    var row = function (what, n, takes, est) { return '<tr><th scope="row">' + what + '</th><td data-label="How many" class="num">' + n + '</td><td data-label="What it takes">' + takes + '</td><td data-label="Estimate" class="num">' + est + '</td></tr>'; };
    var each = function (rate, n) { return rate + ' minutes each' + (n ? ' <span class="muted">(' + esc(hm(rate * n)) + ')</span>' : ''); };
    var NUMW = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
    var nW = NUMW[D.spoken.length] || String(D.spoken.length);
    var html =
      '<p class="rel-note">The ' + nW + ' spoken line' + (D.spoken.length === 1 ? '' : 's') + ' below still say' + (D.spoken.length === 1 ? 's' : '') + ' the 8.0 names. That is the re-recording the estimate counts.</p>' +
      '<table class="tbl"><caption class="sr">What release 8.1 would touch in this module</caption>' +
      '<thead><tr><th scope="col">What changes</th><th scope="col">How many</th><th scope="col">What it takes</th><th scope="col">Estimate</th></tr></thead><tbody>' +
      row('On-screen lines that update by themselves', D.tokens, 'Nothing. They read the new names.', R.onScreen + ' minutes') +
      row('Spoken lines to record again', D.spoken.length + ', listed below', 'Record, level and check each clip.', each(R.spoken, D.spoken.length)) +
      row('PDFs to regenerate', D.pdfs.length, 'Rebuild from the same source and proofread.', each(R.pdf, D.pdfs.length)) +
      row('Screenshots to retake', '0 <span class="muted">(the lesson has none)</span>', 'The practice is the live sample system.', '0 minutes') +
      row('Review by a subject expert', 1, 'One pass through the changed lesson.', R.review + ' minutes') +
      '</tbody></table>' +
      '<p class="total">Estimated effort for this module: about ' + esc(hm(D.mins)) + '.</p>' +
      '<p class="small">The rates are illustrative. I\'d replace them with the team\'s own numbers after the first two releases.</p>' +
      '<h3 class="gap-top" style="margin-top:34px">Spoken lines to record again</h3>' +
      (D.spoken.length ? '<ul class="spoken">' + D.spoken.map(function (s) {
        return '<li><span class="id">' + esc(s.id) + '</span><span class="who">' + esc(whoSaid(s.sec, s.id)) + '</span><q>' + swapHtml(s.text) + '</q></li>';
      }).join('') + '</ul>' : '<p>None.</p>') +
      '<h3 style="margin-top:30px">PDFs to regenerate</h3>' +
      '<p>' + (D.pdfs.length ? esc(D.pdfs.map(function (d) { return d.name; }).join(', ')) + '. The exam blueprint and the measurement plan use none of the renamed screens.' : 'None.') + '</p>' +
      '<details class="more"><summary>Where the ' + D.tokens + ' on-screen lines are</summary><ul>' +
      D.onScreen.map(function (o) { return '<li>' + swapHtml(o.text) + ' <span class="where">' + esc(wherePath(o.path)) + '</span></li>'; }).join('') +
      '</ul></details>';
    box.innerHTML = html;
    sw.addEventListener('click', function () {
      var on = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', String(on));
      sw.querySelector('.st').textContent = on ? 'On' : 'Off';
      box.hidden = !on; off.hidden = on;
    });
    window.GQWN_IMPACT = D;
  }

  /* ---------- the guided tour: five stops, starts once by itself, never steals focus or traps it ---------- */
  function tour(S) {
    var STOPS = [
      ['track', 'The track', 'This is the whole track. Module 2 is built. Select any card to see what I\'d build and why.'],
      ['who', 'Who it\'s for', 'Choose a learner here and the track above re-draws for them.'],
      ['built', 'The built lesson', 'This is the module you can play. Each part has its own link if you\'re short on time.'],
      ['system', 'The sample system', 'The practice runs on a working model, and you can open it freely here.'],
      ['current', 'Keeping it current', 'Turn on the release preview to see what a software update would cost in rework.']
    ];
    var KEY = 'gqwn-tour';
    var at = -1, card = null, target = null;
    var btn = $('tourBtn'), live = $('tourLive');
    var ORDER = ['track', 'who', 'formats', 'built', 'system', 'instructor', 'current', 'made'];
    function close(returnFocus) {
      if (card) { var had = card.contains(document.activeElement); card.remove(); card = null; if ((had || returnFocus) && btn) btn.focus(); }
      if (target) { target.classList.remove('tour-target'); target = null; }
      at = -1;
      document.removeEventListener('keydown', onKey);
    }
    function onKey(e) { if (e.key === 'Escape' && card) { close(card.contains(document.activeElement)); } }
    function show(i, moveFocus, doScroll) {
      if (card) card.remove();
      if (target) target.classList.remove('tour-target');
      at = i;
      var s = STOPS[i], sec = $(s[0]);
      S.reveal(ORDER.indexOf(s[0]));
      var h = sec.querySelector('h2');
      var after = h.closest('.sec-head') || h;
      card = document.createElement('aside');
      card.className = 'tour';
      card.setAttribute('aria-labelledby', 'tourStep');
      card.innerHTML = '<p class="step" id="tourStep">Tour · ' + (i + 1) + ' of ' + STOPS.length + ' · ' + esc(s[1]) + '</p><p>' + esc(s[2]) + '</p>' +
        '<div class="tb"><button type="button" class="skipt">Skip the tour</button><span class="sp"></span>' +
        (i > 0 ? '<button type="button" class="back">Back</button>' : '') +
        '<button type="button" class="go">' + (i === STOPS.length - 1 ? 'Done' : 'Next') + '</button></div>';
      after.parentNode.insertBefore(card, after.nextSibling);
      target = h; h.classList.add('tour-target');
      card.querySelector('.skipt').addEventListener('click', function () { close(true); });
      var bk = card.querySelector('.back'); if (bk) bk.addEventListener('click', function () { show(i - 1, true, true); });
      card.querySelector('.go').addEventListener('click', function () { if (i === STOPS.length - 1) close(true); else show(i + 1, true, true); });
      if (doScroll) scrollTo(sec);
      if (moveFocus) focusSoft(card.querySelector('.go'));
      document.addEventListener('keydown', onKey);
    }
    function start(userAsked) {
      if (LS) try { LS.setItem(KEY, 'seen'); } catch (e) { /* blocked */ }
      if (live) live.textContent = 'A five-stop tour of this page has started. Press Escape to close it.';
      show(0, userAsked, userAsked || (window.scrollY < 120 && !touched));
    }
    if (btn) btn.addEventListener('click', function () { start(true); });
    var touched = false;
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (ev) { window.addEventListener(ev, function () { touched = true; }, { once: true, passive: true }); });
    var qs = location.search || '';
    var seen = LS ? LS.getItem(KEY) : 'seen';
    if (!seen && !reduce && !location.hash && !/[?&](notour|qa)=1/.test(qs)) {
      setTimeout(function () { if (at < 0) start(false); }, 1200);
    }
    window.GQWN_TOUR = { start: start, close: close, at: function () { return at; } };
  }

  /* ======================================================================================================== */
  /* LESSON                                                                                                    */
  /* ======================================================================================================== */
  function lesson() {
    all('[data-src]').forEach(function (el) { el.setAttribute('data-src', withRel(el.getAttribute('data-src'))); });
    all('a[href^="sim/"]').forEach(function (a) { var h = a.getAttribute('href'), i = h.indexOf('#'); a.setAttribute('href', i < 0 ? withRel(h) : withRel(h.slice(0, i)) + h.slice(i)); });
    var ORDER = ['before', 'watch', 'try', 'do', 'check', 'take'];
    var NAMES = ['Before you start', 'Continue to Watch', 'Continue to Try it', 'Continue to On your own', 'Continue to the module check', 'Continue to Take it with you'];
    var KEY_DONE = 'gqwn-lesson-done', KEY_PRED = 'gqwn-predict';
    var done = getJ(LS, KEY_DONE, {}) || {};
    var answers = getJ(LS, KEY_PRED, {}) || {};
    var S = sections(ORDER, NAMES, 'gqwn-lesson-shown', function (id) { if (id === 'watch') loadFilm(); if (id === 'take') drawRecap(); });
    if (!$('watch').hidden) loadFilm();
    all('.steps a').forEach(function (a) {
      a.addEventListener('click', function () { S.jump(a.getAttribute('href').slice(1)); });
    });

    /* titles from the script, so the wording lives in one place */
    all('[data-line]').forEach(function (el) {
      var v = LN; el.getAttribute('data-line').split('.').forEach(function (k) { v = v && v[k]; });
      if (typeof v === 'string') el.textContent = resolve(v);
    });

    /* people from the script */
    var P = LN && LN.PEOPLE;
    all('[data-person]').forEach(function (el) {
      var p = P && P[el.getAttribute('data-person')];
      if (!p) return;
      var b = el.querySelector('b'), r = el.querySelector('.r');
      if (b) b.textContent = p.name;
      if (r) r.textContent = p.role;
    });

    /* ---------- before you start: one statement at a time, Agree or Disagree, no feedback yet ---------- */
    var PR = LN && LN.PREDICT;
    var pi = 0;
    function drawPred() {
      var box = $('pred');
      if (!box || !PR) return;
      var it = PR.items[pi], a = answers[it.id];
      box.innerHTML =
        '<div class="pred-card"><p class="count">Statement ' + (pi + 1) + ' of ' + PR.items.length + '</p>' +
        '<p class="stmt" id="stmt">' + esc(it.text) + '</p>' +
        '<div class="choice" role="group" aria-labelledby="stmt">' +
          '<button type="button" data-a="agree" aria-pressed="' + (a === 'agree') + '">' + esc(PR.agree) + '</button>' +
          '<button type="button" data-a="disagree" aria-pressed="' + (a === 'disagree') + '">' + esc(PR.disagree) + '</button></div></div>' +
        '<div class="pred-nav"><button type="button" class="btn ghost sm" id="pPrev"' + (pi === 0 ? ' disabled' : '') + '>Previous</button>' +
        '<button type="button" class="btn ghost sm" id="pNext"' + (pi === PR.items.length - 1 ? ' disabled' : '') + '>Next statement</button>' +
        '<span class="count2">' + Object.keys(answers).filter(function (k) { return PR.items.some(function (x) { return x.id === k; }); }).length + ' of ' + PR.items.length + ' answered</span></div>';
      all('[data-a]', box).forEach(function (b) {
        b.addEventListener('click', function () {
          answers[it.id] = b.getAttribute('data-a');
          setJ(LS, KEY_PRED, answers); toLMS();
          var n = PR.items.filter(function (x) { return answers[x.id]; }).length;
          $('predSaved').textContent = n === PR.items.length
            ? 'All three saved. You\'ll see them again at the end, in Take it with you.'
            : 'Saved. ' + n + ' of ' + PR.items.length + ' answered.';
          if (n === PR.items.length) { done.before = true; saveDone(); }
          var keep = pi;
          drawPred();
          var same = $('pred').querySelector('[data-a="' + answers[it.id] + '"]');
          if (pi === keep && same) same.focus();
        });
      });
      $('pPrev').addEventListener('click', function () { if (pi > 0) { pi--; drawPred(); var b = $('pPrev'); if (b.disabled) $('pNext').focus(); else b.focus(); } });
      $('pNext').addEventListener('click', function () { if (pi < PR.items.length - 1) { pi++; drawPred(); var b = $('pNext'); if (b.disabled) $('pPrev').focus(); else b.focus(); } });
    }
    if (PR) {
      var t = $('predTitle'); if (t) t.textContent = PR.title;
      var l = $('predLead'); if (l) l.textContent = PR.lead;
      var firstOpen = PR.items.findIndex ? PR.items.findIndex(function (x) { return !answers[x.id]; }) : 0;
      pi = firstOpen < 0 ? 0 : firstOpen;
      drawPred();
    }

    /* ---------- the film, and its transcript built from the same script ---------- */
    function loadFilm() { var f = $('filmFrame'); if (f && !f.getAttribute('src')) f.setAttribute('src', f.getAttribute('data-src')); }
    var tr = $('transcriptBody');
    if (tr && LN && LN.WATCH && LN.FILM) {
      tr.innerHTML = LN.WATCH.chapters.map(function (c) {
        return '<h3>' + esc(c.label) + '</h3>' + c.beats.map(function (b) {
          return '<p><b>' + (b === 'm_hook' ? 'Marisol Vega' : 'Narrator') + ':</b> ' + esc(resolve(LN.FILM[b] || '')) + '</p>';
        }).join('');
      }).join('');
    }

    /* ---------- the practice launchers: a large in-page frame on wide screens, the same tab below 900 px ---------- */
    var wide = window.matchMedia('(min-width: 900px)');
    var SCO = !!(window.GQWN_SCORM && window.GQWN_SCORM.active);
    if (SCO) all('a[href^="sim/"]').forEach(function (a) { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); });
    all('[data-launch]').forEach(function (b) {
      var k = b.getAttribute('data-launch');
      b.addEventListener('click', function () {
        var src = b.getAttribute('data-src');
        /* inside an LMS the page must not navigate away (that would end the session), so the frame is used at every width */
        if (!wide.matches && !SCO) { location.href = src; return; }
        var st = $('stage-' + k), f = st && st.querySelector('iframe');
        if (!st || !f) { location.href = src; return; }
        st.hidden = false;
        if (!f.getAttribute('src')) f.setAttribute('src', src);
        scrollTo(st);
        setTimeout(function () { try { f.focus(); } catch (e) { /* frame not ready */ } }, reduce ? 50 : 500);
      });
    });
    all('[data-close]').forEach(function (b) {
      b.addEventListener('click', function () { closeStage(b.getAttribute('data-close')); });
    });

    /* ---------- messages from the film, the lab and the check (only from this page's own frames) ---------- */
    var FRAMES = { watch: 'filmFrame', 'try': 'frame-try', 'do': 'frame-do', check: 'frame-check' };
    function fromFrame(src) {
      var hit = null;
      Object.keys(FRAMES).forEach(function (k) { var f = $(FRAMES[k]); if (f && f.contentWindow && src === f.contentWindow) hit = k; });
      return hit;
    }
    /* close a practice frame and put focus back on the button that opened it */
    function closeStage(k) {
      var st = $('stage-' + k);
      if (st) st.hidden = true;
      var open = document.querySelector('[data-launch="' + k + '"]');
      if (open) { scrollTo(open.closest('section'), 'start'); focusSoft(open); }
    }
    /* move on to a section: open it, scroll to it, focus its heading */
    function goTo(id) {
      var at = ORDER.indexOf(id);
      if (at < 0) return;
      S.reveal(at);
      var sec = $(id);
      scrollTo(sec);
      focusSoft(sec && sec.querySelector('h2'));
    }
    window.addEventListener('message', function (e) {
      var d = e.data;
      if (!d || typeof d !== 'object' || typeof d.type !== 'string' || d.type.indexOf('gqwn-') !== 0) return;
      var who = fromFrame(e.source);
      if (!who) return;
      /* on a phone the film says how tall it is, so its frame has no empty space under the controls */
      if (d.type === 'gqwn-film-size' && who === 'watch') {
        var ff = $('filmFrame'), box = ff && ff.parentNode, h = Math.round(Number(d.h) || 0);
        if (box) { if (h > 0 && h < 2000) { box.style.height = h + 'px'; box.classList.add('fit'); } else { box.style.height = ''; box.classList.remove('fit'); } }
        return;
      }
      if (d.type === 'gqwn-film-done') {
        done.watch = true; saveDone();
        if (d.action === 'next' && who === 'watch') goTo('try');
        return;
      }
      if (d.type === 'gqwn-check-done') { done.check = { points: Number(d.points) || 0, passed: !!d.passed }; saveDone(); return; }
      if (d.type === 'gqwn-lab-done' && (d.mode === 'try' || d.mode === 'do') && d.mode === who) {
        var r = { score: Number(d.score) || 0, passed: !!d.passed };
        if (d.mode === 'try') r.of = 3;
        done[d.mode] = r; saveDone(); return;
      }
      /* the lab's "next" on its finished screen: close the frame and carry on to the next section */
      if (d.type === 'gqwn-lab-next' && (who === 'try' || who === 'do')) {
        var st = $('stage-' + who); if (st) st.hidden = true;
        goTo(who === 'try' ? 'do' : 'check');
        return;
      }
      if (d.type === 'gqwn-close' || d.type === 'gqwn-lab-close' || d.type === 'gqwn-lab-back') { if (who !== 'watch') closeStage(who); return; }
    });
    /* merge with what the film, lab or check saved in the meantime (a phone opens them in this tab), then redraw */
    function saveDone() {
      var cur = getJ(LS, KEY_DONE, {}) || {};
      Object.keys(done).forEach(function (k) { if (k !== 'attempts') cur[k] = done[k]; });
      done = cur; setJ(LS, KEY_DONE, done); drawDone(); toLMS();
    }
    function reloadDone() { var cur = getJ(LS, KEY_DONE, {}) || {}; Object.keys(cur).forEach(function (k) { done[k] = cur[k]; }); drawDone(); toLMS(); }
    function toLMS() { if (window.GQWN_SCORM) window.GQWN_SCORM.report(); }
    /* coming back from a part opened in this tab (the Back button can restore this page from memory), or from another tab */
    window.addEventListener('pageshow', function (e) { if (e.persisted) reloadDone(); });
    window.addEventListener('storage', function (e) { if (e.key === KEY_DONE) reloadDone(); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) reloadDone(); });
    var STATUS = {
      before: function () { return 'Your three answers are saved.'; },
      watch: function () { return 'Film finished. Carry on when you\'re ready.'; },
      'try': function () { var r = done['try']; return 'Coached practice finished.' + (r && typeof r === 'object' && r.of ? ' You verified ' + r.score + ' of ' + r.of + ' tags against the panel.' : ''); },
      'do': function () { var r = done['do']; return 'Capper 3 finished.' + (r && typeof r === 'object' ? ' Your score: ' + r.score + ' out of 100. ' + (r.passed ? 'Passed.' : 'Not yet passed. You can run it again.') : ''); },
      check: function () { var c = done.check; return 'Module check submitted: ' + c.points + ' of 10. ' + (c.passed ? 'Passed.' : 'Not yet passed. You can take it again.'); }
    };
    function drawDone() {
      ['before', 'watch', 'try', 'do', 'check'].forEach(function (k) {
        var on = !!done[k];
        var a = document.querySelector('.steps a[href="#' + k + '"]');
        if (a) {
          a.classList.toggle('ok', on);
          var sr = a.querySelector('.sr'); if (!sr) { sr = document.createElement('span'); sr.className = 'sr'; a.appendChild(sr); }
          sr.textContent = on ? ' (done)' : '';
        }
        var chip = $('done-' + k); if (chip) chip.hidden = !on;
        var st = $('st-' + k); if (st) { var txt = on ? STATUS[k]() : ''; if (st.textContent !== txt) { st.textContent = txt; st.className = 'status' + (on ? ' ok' : ''); } }
      });
    }
    drawDone(); toLMS();

    /* ---------- take it with you: the predictions again ---------- */
    function drawRecap() {
      var box = $('recap');
      if (!box || !PR) return;
      box.innerHTML = PR.items.map(function (it) {
        var a = answers[it.id];
        var said = a ? (a === 'agree' ? PR.agree : PR.disagree) : 'Not answered';
        var verdict = it.truth
          ? '<span class="verdict">' + ICON.check + 'It\'s true.</span> '
          : '<span class="verdict">' + ICON.cross + 'It isn\'t true.</span> ';
        return '<li><p class="stmt">' + esc(it.text) + '</p><dl><dt>' + esc(PR.youSaid) + '</dt><dd>' + esc(said) + '</dd>' +
          '<dt>' + esc(PR.lessonShowed) + '</dt><dd>' + verdict + esc(it.after) + '</dd></dl></li>';
      }).join('');
    }
    if (!$('take').hidden) drawRecap();

    /* the step bar shows where you are */
    var links = all('.steps a');
    if ('IntersectionObserver' in window) {
      var so = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          links.forEach(function (a) { if (a.getAttribute('href') === '#' + e.target.id) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); });
        });
      }, { rootMargin: '-35% 0px -60% 0px' });
      ORDER.forEach(function (id) { var s = $(id); if (s) so.observe(s); });
    }
    window.GQWN_LESSON = { done: function () { return done; }, answers: function () { return answers; }, reveal: S.reveal };
  }

  /* ======================================================================================================== */
  /* DESIGN                                                                                                    */
  /* ======================================================================================================== */
  function design() {
    if (!T) return;
    var pc = $('personaCards');
    if (pc) pc.innerHTML = T.personas.map(function (p) {
      return '<li>' + (p.id === T.builtFor ? '<span class="built-for">The lesson was built for this learner</span>' : '') +
        '<h3>' + esc(p.name) + '</h3><p>' + esc(p.desc) + '</p><p><b>Already knows:</b> ' + esc(p.knows) + '</p><p><b>Needs:</b> ' + esc(p.needs) + '</p></li>';
    }).join('');
    var eb = document.querySelector('#effort tbody');
    if (eb) {
      var sum = 0;
      eb.innerHTML = T.modules.map(function (m) {
        sum += T.build[m.n];
        return '<tr><th scope="row">Module ' + m.n + ': ' + esc(m.title) + '</th><td data-label="Format">' + esc(m.format) + '</td><td data-label="Learner time" class="num">' + m.min + ' min</td>' +
          '<td data-label="Design and build (illustrative)" class="num">' + T.build[m.n] + ' days</td><td data-label="Status">' + (m.status === 'built' ? 'Built' : 'Planned') + '</td></tr>';
      }).join('') +
        '<tr><th scope="row">The sample system</th><td data-label="Format">Three simulated controllers, shared by Modules 2, 3, 5 and 6</td><td data-label="Learner time" class="num">None</td>' +
        '<td data-label="Design and build (illustrative)" class="num">' + T.build.system + ' days</td><td data-label="Status">Built for Module 2</td></tr>';
      sum += T.build.system;
      var s = $('effortSum'); if (s) s.textContent = 'About ' + sum + ' person-days in all, before reviews and pilots. These figures are illustrative.';
    }
  }
})();
