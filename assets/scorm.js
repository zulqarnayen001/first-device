/* scorm.js — the SCORM 1.2 wrapper for the lesson page.
   Loaded before site.js. If no LMS API is found, it does nothing and logs nothing, so the page works the same on the web.
   With an API it: initializes; sets lesson_status to incomplete on the first launch; restores the learner's progress from
   cmi.suspend_data before the page reads it; reports the module check's score and passed/failed when the check finishes;
   reports completed if the check was never taken but every other part is done; saves progress to cmi.suspend_data after
   each change; and commits and finishes when the page is closed. */
(function () {
  'use strict';
  var KEY_DONE = 'gqwn-lesson-done', KEY_PRED = 'gqwn-predict';
  var PARTS = ['before', 'watch', 'try', 'do'];

  function findAPI(win) {
    var n = 0;
    try {
      while (win && !win.API && win.parent && win.parent !== win && n < 10) { n++; win = win.parent; }
      return win && win.API ? win.API : null;
    } catch (e) { return null; }
  }
  var api = findAPI(window);
  if (!api && window.opener) api = findAPI(window.opener);
  if (!api) return;

  var live = false, finished = false;
  function call(name) {
    var args = Array.prototype.slice.call(arguments, 1);
    try { return String(api[name].apply(api, args)); } catch (e) { return ''; }
  }
  live = call('LMSInitialize', '') === 'true';
  if (!live) return;
  document.documentElement.classList.add('scorm');
  /* the brand link would leave the lesson and end the LMS session */
  var brand = document.querySelector('.site-head .brand'); if (brand) { brand.removeAttribute('href'); brand.setAttribute('aria-disabled', 'true'); }

  function getJ(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function setJ(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } }

  /* restore: what the LMS kept is the record for this learner, so it replaces what this browser holds */
  var status = call('LMSGetValue', 'cmi.core.lesson_status');
  var saved = null;
  try { saved = JSON.parse(call('LMSGetValue', 'cmi.suspend_data') || 'null'); } catch (e) { saved = null; }
  if (saved && typeof saved === 'object') {
    if (saved.d && typeof saved.d === 'object') setJ(KEY_DONE, saved.d);
    if (saved.p && typeof saved.p === 'object') setJ(KEY_PRED, saved.p);
  } else {
    /* a first launch starts clean, so an earlier visit in this browser doesn't count for this learner */
    try { localStorage.removeItem(KEY_DONE); localStorage.removeItem(KEY_PRED); } catch (e) { /* ignore */ }
  }
  if (status === 'not attempted' || status === '' || status === 'browsed') { call('LMSSetValue', 'cmi.core.lesson_status', 'incomplete'); call('LMSCommit', ''); status = 'incomplete'; }

  var lastSent = '';
  function report() {
    if (!live || finished) return;
    var done = getJ(KEY_DONE) || {}, pred = getJ(KEY_PRED) || {};
    var keep = {};
    Object.keys(done).forEach(function (k) { if (k !== 'attempts') keep[k] = done[k]; });
    var data = JSON.stringify({ v: 1, d: keep, p: pred });
    if (data.length > 4096) data = JSON.stringify({ v: 1, d: keep, p: {} });
    var next = status;
    var c = done.check;
    if (c && typeof c === 'object' && isFinite(+c.points)) {
      next = c.passed ? 'passed' : (status === 'passed' ? 'passed' : 'failed');
    } else if (PARTS.every(function (k) { return !!done[k]; }) && status !== 'passed' && status !== 'failed') {
      next = 'completed';
    }
    var sig = data + '|' + next + '|' + (c ? c.points : '');
    if (sig === lastSent) return;
    lastSent = sig;
    call('LMSSetValue', 'cmi.suspend_data', data);
    if (c && typeof c === 'object' && isFinite(+c.points) && !(status === 'passed' && !c.passed)) {
      /* the check is out of 10; the LMS gets a percentage, so the manifest's mastery score of 80 matches the pass mark of 8 */
      call('LMSSetValue', 'cmi.core.score.raw', String(Math.round(+c.points * 10)));
      call('LMSSetValue', 'cmi.core.score.min', '0');
      call('LMSSetValue', 'cmi.core.score.max', '100');
    }
    if (next !== status) { call('LMSSetValue', 'cmi.core.lesson_status', next); status = next; }
    call('LMSCommit', '');
  }
  function finish() {
    if (!live || finished) return;
    report();
    call('LMSSetValue', 'cmi.core.exit', 'suspend');
    call('LMSCommit', '');
    call('LMSFinish', '');
    finished = true;
  }
  window.addEventListener('pagehide', finish);
  window.addEventListener('beforeunload', finish);
  window.GQWN_SCORM = { active: true, report: report, finish: finish };
})();
