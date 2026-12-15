/* engine.js: the sample system behind the lab. A small working model of three Modbus TCP machines and a connectivity
   server project ("Practice Connect", a fictional connectivity server). Pure JavaScript, no DOM. Loads in the browser as
   window.Engine and in Node through module.exports, so tools/test_engine.mjs can check it.

   The machines are the truth. The project is what the learner builds. Each scan reads a tag by this model's rules:
   find the controller by driver, IP address, port and unit ID, read 1 or 2 holding registers (or a coil) from the tag's
   offset, and decode them with the tag's data type and the device's word order. Steps and scores are worked out from this
   state, never from which button was clicked. Everything here is fictional (BUILD_BRIEF.md section 4). */
(function (root, factory) {
  'use strict';
  const E = factory();
  if (typeof module === 'object' && module.exports) module.exports = E;
  else root.Engine = E;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------------- deterministic signals ---------------- */
  function hash(n, seed) {
    let x = Math.imul(n | 0, 374761393) ^ Math.imul(seed | 0, 668265263);
    x = Math.imul(x ^ (x >>> 13), 1274126177); x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  }
  const roundTo = (v, step) => Number((Math.round(v / step) * step).toFixed(4));
  /* a value that wanders between lo and hi, changing every `period` seconds, in steps of `step` */
  function wander(t, lo, hi, step, period, seed) {
    const k = Math.floor(Math.max(0, t) / period), mid = (lo + hi) / 2, a = (hi - lo) / 2;
    const v = mid + a * (0.62 * Math.sin(k * 0.41 + seed) + 0.38 * (hash(k, seed) * 2 - 1));
    return Math.min(hi, Math.max(lo, roundTo(v, step)));
  }
  /* a counter that rises by rate(t)/60 each second, where rate changes every `period` seconds (prefix sums are cached) */
  function counter(start, rateFn, period) {
    const pre = [0];
    return function (t) {
      t = Math.max(0, t);
      const k = Math.floor(t / period);
      while (pre.length <= k) { const j = pre.length - 1; pre.push(pre[j] + rateFn(j * period) * period / 60); }
      return start + Math.floor(pre[k] + rateFn(k * period) * (t - k * period) / 60 + 1e-9);
    };
  }

  const fillerSpeed = (t) => wander(t, 238, 246, 1, 2, 11);
  const labellerSpeed = (t) => wander(t, 236, 244, 1, 2, 29);
  /* starting counts (FIX_ROUND_2 1.4): every count is past 65,535, so a Word read of any of them shows an obviously wrong
     number, and nothing downstream has counted more than the machine before it (filler > capper > labeller) */
  const bottles = counter(70960, fillerSpeed, 2);
  const labels = counter(69480, labellerSpeed, 2);

  /* ---------------- the machines (truth) ---------------- */
  /* off = holding register offset (0-based) or coil number; type = how the machine stores it; dec = decimals on the panel */
  const MACHINES = {
    filler3: {
      id: 'filler3', name: 'Filler 3', maker: 'Brandt HF-12 hot filler', ip: '10.20.3.15', port: 502, unitId: 1, wordOrder: 'low',
      validHolding: [0, 39], validCoils: null,
      signals: {
        speed:   { label: 'Line speed', off: 0, type: 'UINT16', unit: 'bottles/min', fn: fillerSpeed },
        bottles: { label: 'Bottle count, this shift', off: 2, type: 'UINT32', unit: 'bottles', fn: bottles },
        fillSP:  { label: 'Fill temperature, setpoint (SP)', off: 10, type: 'FLOAT32', unit: '°C', dec: 1, fn: () => 88.0 },
        fillPV:  { label: 'Fill temperature, measured (PV)', off: 12, type: 'FLOAT32', unit: '°C', dec: 1, fn: (t) => wander(t, 85.6, 87.2, 0.1, 2, 5) }
      }
    },
    capper3: {
      id: 'capper3', name: 'Capper 3', maker: 'Halvern CT-200 capper', ip: '10.20.3.22', port: 502, unitId: 3, wordOrder: 'high',
      validHolding: [0, 39], validCoils: [0, 7],
      signals: {
        caps:         { label: 'Caps applied, this shift', off: 4, type: 'UINT32', unit: 'caps', fn: (t) => 70112 + Math.floor(Math.max(0, t) * 4.04) },
        recipe:       { label: 'Recipe number', off: 7, type: 'UINT16', unit: '', fn: () => 12 },
        rejects:      { label: 'Reject count, this shift', off: 8, type: 'UINT16', unit: 'bottles', fn: (t) => 3 + Math.floor(Math.max(0, t) / 25) },
        limit:        { label: 'Reject limit', off: 9, type: 'UINT16', unit: 'bottles', fn: () => 25 },
        torque:       { label: 'Cap torque, measured', off: 20, type: 'FLOAT32', unit: 'N·m', dec: 2, fn: (t) => wander(t, 1.85, 1.98, 0.01, 2, 17) },
        torqueTarget: { label: 'Cap torque, target', off: 22, type: 'FLOAT32', unit: 'N·m', dec: 2, fn: () => 1.90 },
        running:      { label: 'Capper running', off: 0, coil: true, type: 'BOOL', unit: '', fn: () => true }
      }
    },
    labeller3: {
      id: 'labeller3', name: 'Labeller 3', maker: 'Orrin L-40 labeller', ip: '10.20.3.31', port: 502, unitId: 1, wordOrder: 'high',
      validHolding: [0, 39], validCoils: null,
      signals: {
        lpm:     { label: 'Labels per minute', off: 0, type: 'UINT16', unit: 'labels/min', fn: labellerSpeed },
        applied: { label: 'Labels applied, this shift', off: 4, type: 'UINT32', unit: 'labels', fn: labels },
        glueSP:  { label: 'Glue temperature, setpoint (SP)', off: 10, type: 'FLOAT32', unit: '°C', dec: 1, fn: () => 150.0 },
        gluePV:  { label: 'Glue temperature, measured (PV)', off: 12, type: 'FLOAT32', unit: '°C', dec: 1, fn: (t) => wander(t, 147.6, 149.4, 0.1, 2, 23) }
      }
    }
  };

  /* faults an instructor can inject (free mode): 'offline' | 'unitId' | 'swapWords' */
  const FAULTS = {};
  const OTHER_UNIT = { filler3: 7, capper3: 9, labeller3: 7 };
  function inject(machineId, fault) {
    if (!MACHINES[machineId]) throw new Error('No machine ' + machineId);
    if (!fault || fault === 'clear') delete FAULTS[machineId]; else FAULTS[machineId] = fault;
    return Object.assign({}, FAULTS);
  }
  const machineOrder = (m, faults) => ((faults || FAULTS)[m.id] === 'swapWords' ? (m.wordOrder === 'high' ? 'low' : 'high') : m.wordOrder);
  const machineUnit = (m, faults) => ((faults || FAULTS)[m.id] === 'unitId' ? OTHER_UNIT[m.id] : m.unitId);

  /* ---------------- words and bits ---------------- */
  const buf = new DataView(new ArrayBuffer(4));
  const f32bits = (v) => { buf.setFloat32(0, v); return buf.getUint32(0); };
  const bitsF32 = (u) => { buf.setUint32(0, u >>> 0); return buf.getFloat32(0); };
  function split32(u, order) { const hi = (u >>> 16) & 0xFFFF, lo = u & 0xFFFF; return order === 'low' ? [lo, hi] : [hi, lo]; }
  function join32(a, b, order) { return order === 'low' ? (((b << 16) | a) >>> 0) : (((a << 16) | b) >>> 0); }

  function truth(machineId, key, t) {
    const m = MACHINES[machineId], s = m && m.signals[key];
    if (!s) throw new Error('No signal ' + machineId + '.' + key);
    return s.fn(t);
  }
  /* the machine's 40 holding registers at time t, each signal stored in the machine's own word order */
  function holding(machineId, t, faults) {
    const m = MACHINES[machineId], r = new Array(m.validHolding[1] + 1).fill(0), order = machineOrder(m, faults);
    Object.keys(m.signals).forEach((k) => {
      const s = m.signals[k]; if (s.coil) return;
      const v = s.fn(t);
      if (s.type === 'UINT16') r[s.off] = v & 0xFFFF;
      else { const w = split32(s.type === 'FLOAT32' ? f32bits(v) : (v >>> 0), order); r[s.off] = w[0]; r[s.off + 1] = w[1]; }
    });
    return r;
  }
  function coils(machineId, t) {
    const m = MACHINES[machineId]; if (!m.validCoils) return [];
    const c = new Array(m.validCoils[1] + 1).fill(false);
    Object.keys(m.signals).forEach((k) => { const s = m.signals[k]; if (s.coil) c[s.off] = !!s.fn(t); });
    return c;
  }

  /* ---------------- data types and addresses ---------------- */
  const TYPES = [
    { id: 'Boolean', label: 'Boolean', regs: 1, coil: true },
    { id: 'Word', label: 'Word (UINT16)', regs: 1 },
    { id: 'Short', label: 'Short (INT16)', regs: 1 },
    { id: 'DWord', label: 'DWord (UINT32)', regs: 2 },
    { id: 'Long', label: 'Long (INT32)', regs: 2 },
    { id: 'Float', label: 'Float (FLOAT32)', regs: 2 }
  ];
  const TYPE = {}; TYPES.forEach((x) => { TYPE[x.id] = x; });
  const DRIVERS = [
    { id: 'modbus-tcp', label: 'Modbus TCP' },
    { id: 'simulator', label: 'Simulator (test data)' },
    { id: 'opc-client', label: 'OPC UA client' }
  ];
  const DRIVER = {}; DRIVERS.forEach((x) => { DRIVER[x.id] = x; });
  const SCANS = [250, 1000, 5000];

  /* "40001" or "400001" = holding register 1 = offset 0; "00001" or "000001" = coil 1 = offset 0 */
  function parseAddress(a) {
    const s = String(a == null ? '' : a).trim();
    const m = /^([04])(\d{4,5})$/.exec(s);
    if (!m) return null;
    const n = parseInt(m[2], 10);
    if (n < 1) return null;
    return { area: m[1] === '4' ? 'holding' : 'coil', number: n, offset: n - 1, text: s };
  }
  const MSG = {
    address: 'An address looks like 40001 for a holding register, or 00001 for a coil.',
    boolHolding: 'Boolean is for a coil. A coil address looks like 00001.',
    coilType: 'A coil holds one value that is on or off, so its data type is Boolean.',
    name: 'Give it a name.',
    nameUsed: 'That name is already used here. Choose another.',
    nameChars: 'Use letters, numbers, spaces, hyphens and underscores.',
    driver: 'Choose a driver.',
    ip: 'An IP address looks like 10.20.3.15: four numbers from 0 to 255, with dots between them.',
    port: 'A port is a whole number from 1 to 65535. Modbus TCP usually uses 502.',
    unitId: 'Use a whole number from 0 to 255.',
    type: 'Choose a data type.',
    scan: 'Choose a scan rate.'
  };
  const nameOk = (s) => /^[A-Za-z0-9 _-]{1,40}$/.test(s);
  function checkName(v, siblings, selfId) {
    const s = String(v || '').trim();
    if (!s) return MSG.name;
    if (!nameOk(s)) return MSG.nameChars;
    if ((siblings || []).some((x) => x.id !== selfId && x.name.trim().toLowerCase() === s.toLowerCase())) return MSG.nameUsed;
    return null;
  }
  function validateChannel(f, project, selfId) {
    const e = {};
    const n = checkName(f.name, project ? project.channels : [], selfId); if (n) e.name = n;
    if (!DRIVER[f.driver]) e.driver = MSG.driver;
    return e;
  }
  function validIp(s) {
    const p = String(s || '').trim().split('.');
    return p.length === 4 && p.every((x) => /^\d{1,3}$/.test(x) && +x <= 255);
  }
  function validateDevice(f, channel, selfId) {
    const e = {};
    const n = checkName(f.name, channel ? channel.devices : [], selfId); if (n) e.name = n;
    if (!validIp(f.ip)) e.ip = MSG.ip;
    const port = String(f.port).trim();
    if (!/^\d{1,5}$/.test(port) || +port < 1 || +port > 65535) e.port = MSG.port;
    const u = String(f.unitId).trim();
    if (!/^\d{1,3}$/.test(u) || +u > 255) e.unitId = MSG.unitId;
    return e;
  }
  function validateTag(f, device, selfId) {
    const e = {};
    const n = checkName(f.name, device ? device.tags : [], selfId); if (n) e.name = n;
    const a = parseAddress(f.address);
    if (!a) e.address = MSG.address;
    if (!TYPE[f.dataType]) e.dataType = MSG.type;
    else if (a && a.area === 'holding' && f.dataType === 'Boolean') e.dataType = MSG.boolHolding;
    else if (a && a.area === 'coil' && f.dataType !== 'Boolean') e.dataType = MSG.coilType;
    if (f.scanMs != null && SCANS.indexOf(+f.scanMs) < 0) e.scanMs = MSG.scan;
    return e;
  }

  /* ---------------- one read ---------------- */
  /* cfg = { driver, ip, port, unitId, wordOrder, address, dataType }; env = { machines: [ids on the network], faults } */
  function findMachine(cfg, env) {
    const on = (env && env.machines) || Object.keys(MACHINES), faults = (env && env.faults) || FAULTS;
    for (const id of on) {
      const m = MACHINES[id];
      if (m.ip === String(cfg.ip).trim() && m.port === +cfg.port && machineUnit(m, faults) === +cfg.unitId && faults[id] !== 'offline') return m;
    }
    return null;
  }
  function readConfig(cfg, t, env) {
    const faults = (env && env.faults) || FAULTS;
    if (cfg.driver !== 'modbus-tcp') return { quality: 'Bad', value: null, err: 'driver' };
    const m = findMachine(cfg, env);
    if (!m) return { quality: 'Bad', value: null, err: 'noresp' };
    const a = parseAddress(cfg.address), ty = TYPE[cfg.dataType];
    if (!a || !ty) return { quality: 'Bad', value: null, err: 'config', machine: m.id };
    if (a.area === 'coil') {
      if (!ty.coil) return { quality: 'Bad', value: null, err: 'config', machine: m.id };
      if (!m.validCoils || a.offset < m.validCoils[0] || a.offset > m.validCoils[1]) return { quality: 'Bad', value: null, err: 'illegal', machine: m.id };
      return { quality: 'Good', value: !!coils(m.id, t)[a.offset], machine: m.id };
    }
    if (ty.coil) return { quality: 'Bad', value: null, err: 'config', machine: m.id };
    const last = a.offset + ty.regs - 1;
    if (a.offset < m.validHolding[0] || last > m.validHolding[1]) return { quality: 'Bad', value: null, err: 'illegal', machine: m.id };
    const r = holding(m.id, t, faults), w0 = r[a.offset], w1 = r[a.offset + 1];
    let v;
    switch (cfg.dataType) {
      case 'Word': v = w0; break;
      case 'Short': v = w0 > 0x7FFF ? w0 - 0x10000 : w0; break;
      case 'DWord': v = join32(w0, w1, cfg.wordOrder); break;
      case 'Long': v = join32(w0, w1, cfg.wordOrder) | 0; break;
      case 'Float': v = bitsF32(join32(w0, w1, cfg.wordOrder)); break;
      default: v = null;
    }
    return { quality: 'Good', value: v, raw: ty.regs === 2 ? [w0, w1] : [w0], machine: m.id };
  }

  /* ---------------- the project ---------------- */
  function locate(project, id) {
    for (const ch of project.channels) {
      if (ch.id === id) return { kind: 'channel', node: ch, channel: ch };
      for (const dv of ch.devices) {
        if (dv.id === id) return { kind: 'device', node: dv, channel: ch, device: dv };
        for (const tg of dv.tags) if (tg.id === id) return { kind: 'tag', node: tg, channel: ch, device: dv, tag: tg };
      }
    }
    return null;
  }
  function allTags(project) {
    const out = [];
    project.channels.forEach((ch) => ch.devices.forEach((dv) => dv.tags.forEach((tg) => out.push({ channel: ch, device: dv, tag: tg }))));
    return out;
  }
  const cfgOf = (ch, dv, tg) => ({ driver: ch.driver, ip: dv.ip, port: dv.port, unitId: dv.unitId, wordOrder: dv.wordOrder, address: tg.address, dataType: tg.dataType, name: tg.name, device: dv.name });
  function readTag(project, tagOrId, t, env) {
    const L = locate(project, typeof tagOrId === 'string' ? tagOrId : tagOrId.id);
    if (!L || L.kind !== 'tag') return { quality: 'Bad', value: null, err: 'missing' };
    return readConfig(cfgOf(L.channel, L.device, L.tag), t, env);
  }

  /* ---------------- display ---------------- */
  const grp = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  function formatInt(v) { return (v < 0 ? '-' : '') + grp(Math.abs(Math.trunc(v))); }
  function formatValue(v, dataType) {
    if (v == null) return '';
    if (dataType === 'Boolean') return v ? 'true' : 'false';
    if (dataType !== 'Float') return formatInt(v);
    if (Number.isNaN(v)) return 'NaN';
    if (!Number.isFinite(v)) return v > 0 ? 'Infinity' : '-Infinity';
    const a = Math.abs(v);
    if (a === 0) return '0.0';
    if (a < 0.001 || a >= 1e6) return v.toExponential(2);            // for example -1.08e+8 or 4.59e-41
    const s = (Math.round(a * 100) / 100).toFixed(2).replace(/0$/, '');   // up to 2 decimals, at least 1
    const p = s.split('.');
    return (v < 0 ? '-' : '') + grp(p[0]) + '.' + p[1];
  }
  /* how the machine's own panel shows a signal */
  function formatPanel(machineId, key, v) {
    const s = MACHINES[machineId].signals[key];
    if (s.coil) return v ? 'On' : 'Off';
    if (s.type === 'FLOAT32') return v.toFixed(s.dec == null ? 1 : s.dec);
    return grp(v);
  }
  function clock(t, base) {
    const s = Math.floor((base || 0) + Math.max(0, t)), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60, x = s % 60;
    const p = (n) => (n < 10 ? '0' : '') + n;
    return p(h) + ':' + p(m) + ':' + p(x);
  }

  /* ---------------- truth checks ---------------- */
  const PROBES = [0, 17, 61, 1300];   // a coincidence (a measured value passing through its setpoint) must not count as right
  /* the type a register map gives, and the one data type in this server that is right for it. Short and Long are never
     right for these maps, even while today's small positive value reads the same (FIX_ROUND_2 1.1) */
  const MAP_TYPE = { UINT16: 'Word', UINT32: 'DWord', FLOAT32: 'Float', BOOL: 'Boolean' };
  function sigRef(ref) {
    if (!ref) return null;
    if (typeof ref === 'string') { const p = ref.split('.'); return { machine: p[0], signal: p[1] }; }
    return ref;
  }
  const signalOf = (ref) => { const r = sigRef(ref); return r && MACHINES[r.machine] && MACHINES[r.machine].signals[r.signal] ? r : null; };
  function equalsTruth(v, machineId, key, t) {
    const s = MACHINES[machineId].signals[key], tv = s.fn(t);
    if (v == null) return false;
    if (s.coil) return typeof v === 'boolean' && v === tv;
    if (typeof v !== 'number' || !Number.isFinite(v)) return false;
    return s.type === 'FLOAT32' ? Math.abs(v - tv) <= 0.005 : v === tv;
  }
  /* the decoded values agree with the signal now and at every probe (so a passing coincidence fails) */
  function configCorrect(cfg, ref, t, env) {
    const r = signalOf(ref); if (!r || !cfg) return false;
    return PROBES.every((d) => {
      const x = readConfig(cfg, t + d, env);
      return x.quality === 'Good' && x.machine === r.machine && equalsTruth(x.value, r.machine, r.signal, t + d);
    });
  }
  /* set up exactly as the map says for that signal: the right machine, the right table and row, the map's own data type,
     and values that agree at every probe (which also proves the word order). This is what "right" means in every grader. */
  function configExact(cfg, ref, t, env) {
    const r = signalOf(ref); if (!r || !cfg) return false;
    const s = MACHINES[r.machine].signals[r.signal], a = parseAddress(cfg.address);
    if (!a || a.area !== (s.coil ? 'coil' : 'holding') || a.offset !== s.off) return false;
    if (cfg.dataType !== MAP_TYPE[s.type]) return false;
    return configCorrect(cfg, r, t, env);
  }
  /* why a tag doesn't stand for a signal: 'bad' (no reading), 'value' (the numbers didn't agree), 'type' (the same numbers
     today, but not the map's data type) or 'reading' (it agreed only by coincidence: it reads a different row) */
  function whyNot(cfg, ref, t, env) {
    const r = signalOf(ref);
    if (!r) return 'reading';
    if (configExact(cfg, r, t, env)) return null;
    const x = readConfig(cfg, t, env);
    if (x.quality !== 'Good') return 'bad';
    if (!(x.machine === r.machine && equalsTruth(x.value, r.machine, r.signal, t))) return 'value';
    if (configCorrect(cfg, r, t, env)) return 'type';
    return 'reading';
  }
  /* right for the signal (by default the one the learner chose in Compare): see configExact */
  function tagIsCorrect(project, tag, t, ref, env) {
    const L = locate(project, typeof tag === 'string' ? tag : tag.id); if (!L || L.kind !== 'tag') return false;
    ref = ref || (L.tag.verified && L.tag.verified.signal) || L.tag.intent;
    return configExact(cfgOf(L.channel, L.device, L.tag), ref, t, env);
  }
  /* a tag is currently verified for a signal when its latest Compare was against that signal's panel reading and the
     tag really reads that signal (a "They match" on numbers that didn't match never counts) */
  function verifiedFor(x, sig, t, env) {
    const v = x.tag.verified;
    return !!(v && v.signal === sig && v.wasCorrect) && configExact(cfgOf(x.channel, x.device, x.tag), sig, t, env);
  }

  /* ---------------- the Do list and the task ---------------- */
  const DO_ITEMS = [
    { key: 'caps', signal: 'caps', words: /caps|applied/i },
    { key: 'rejects', signal: 'rejects', words: /reject/i },
    { key: 'torque', signal: 'torque', words: /torque/i },
    { key: 'running', signal: 'running', words: /run/i }
  ];
  const TASK_TAGS = [
    { id: 'tg-lpm', name: 'LabelsPerMinute', signal: 'lpm', faulty: false },
    { id: 'tg-applied', name: 'LabelsApplied', signal: 'applied', faulty: true },
    { id: 'tg-glue', name: 'GlueTemp', signal: 'gluePV', faulty: true }
  ];
  /* which list item a tag (or a snapshot of one) seems to stand for: the reading chosen in Compare, then its name, then its
     address. Used for the tracker, the hints and for naming a row; never to award points. */
  function itemFor(machineId, info) {
    const m = MACHINES[machineId];
    const ref = sigRef(info.signal);
    if (ref && ref.machine === machineId) { const it = DO_ITEMS.find((x) => x.signal === ref.signal); if (it) return it.key; }
    const byName = ['torque', 'rejects', 'running', 'caps'].map((k) => DO_ITEMS.find((x) => x.key === k)).find((x) => x.words.test(info.name || ''));
    if (byName) return byName.key;
    const a = parseAddress(info.address);
    if (a) {
      const it = DO_ITEMS.find((x) => { const s = m.signals[x.signal]; return (s.coil ? 'coil' : 'holding') === a.area && s.off === a.offset; });
      if (it) return it.key;
    }
    return null;
  }
  /* item key -> { channel, device, tag } for the tracker; verified tags win when two tags seem to stand for the same item */
  function matchItems(project, machineId) {
    machineId = machineId || 'capper3';
    const out = {}, list = allTags(project);
    const score = (x) => (x.tag.verified ? 2 : 0) + (x.tag.intent ? 1 : 0);
    list.slice().sort((a, b) => score(b) - score(a)).forEach((x) => {
      const k = itemFor(machineId, { signal: x.tag.verified ? x.tag.verified.signal : x.tag.intent, name: x.tag.name, address: x.tag.address });
      if (k && !out[k]) out[k] = x;
    });
    return out;
  }
  /* a frozen copy of tags (by default the verified ones) as they stood at time t: settings, Verified mark and the value the
     board would show. The hand-over keeps this, so the grade and the review never read the live project. */
  function snapTags(project, t, env, filter) {
    return allTags(project).filter(filter || ((x) => !!x.tag.verified)).map((x) => {
      const cfg = cfgOf(x.channel, x.device, x.tag), r = readConfig(cfg, t, env);
      return { id: x.tag.id, name: x.tag.name, device: x.device.name, address: x.tag.address, dataType: x.tag.dataType, cfg,
        verified: x.tag.verified ? Object.assign({}, x.tag.verified) : null,
        quality: r.quality, value: r.quality === 'Good' ? r.value : null, board: r.quality === 'Good' ? formatValue(r.value, x.tag.dataType) : '' };
    });
  }

  /* ---------------- grading ---------------- */
  /* rec: { verifs: [{ tagId, at, signal, wasCorrect, cfg, env }], owen: 'A'|'B'|'C'|null, hints: n, handover: { t, tagIds, tags } } */
  function grade(taskId, project, rec, t) {
    rec = rec || {};
    if (taskId === 'do') return gradeDo(project, rec, t);
    if (taskId === 'task' || taskId === 'p1') return gradeTask(project, t, rec.env);
    if (taskId === 'try') return gradeTry(project, t, rec.env);
    throw new Error('No task ' + taskId);
  }
  /* Do (Capper 3), scored from the frozen hand-over (FIX_ROUND_2 1.1):
     - a requested signal is ok only if a tag in the hand-over is set up exactly right for it and is currently verified
       against that signal's own panel reading;
     - 20 points if the first time the learner marked that signal verified it was right, 10 if the first mark was wrong
       and they fixed it, 0 if it is missing or wrong at hand-over;
     - every tag in the hand-over, extras and duplicates included, must be right for the reading it was verified against;
       one wrong tag sets "nothing wrong" to 0 and blocks a pass;
     - pass = 80 or more, all four ok and nothing wrong. */
  function gradeDo(project, rec, t) {
    const M = 'capper3', OWEN = { A: 0, B: 10, C: 5 };
    const env = rec.env;
    const ho = rec.handover || null, tEnd = ho ? ho.t : t;
    const sent = ho ? (ho.tags || snapTags(project, tEnd, env, (x) => ho.tagIds.indexOf(x.tag.id) >= 0)) : snapTags(project, tEnd, env);
    const itemOfSig = (sig) => { const r = signalOf(sig); const it = r && r.machine === M ? DO_ITEMS.find((i) => i.signal === r.signal) : null; return it ? it.key : null; };
    const judged = sent.map((s) => {
      const v = s.verified, sig = v ? v.signal : null, r = signalOf(sig);
      const ok = !!(v && r && configExact(s.cfg, sig, v.at, env) && configExact(s.cfg, sig, tEnd, env));
      return {
        id: s.id, name: s.name, device: s.device, address: s.address, dataType: s.dataType, signal: sig, ok,
        item: itemOfSig(sig) || itemFor(M, { name: s.name, address: s.address }),
        why: ok ? null : whyNot(s.cfg, sig, v ? v.at : tEnd, env),
        board: s.board, verifiedAt: v ? v.at : null,
        panel: r ? formatPanel(r.machine, r.signal, truth(r.machine, r.signal, tEnd)) : '', panelLabel: r ? MACHINES[r.machine].signals[r.signal].label : '',
        unit: r ? MACHINES[r.machine].signals[r.signal].unit : '', coil: !!(r && MACHINES[r.machine].signals[r.signal].coil),
        result: ok ? 'ok' : 'wrong'
      };
    });
    const items = DO_ITEMS.map((it) => {
      const sig = M + '.' + it.signal;
      const okTags = judged.filter((j) => j.ok && j.signal === sig);
      const relTags = judged.filter((j) => j.item === it.key);
      const show = okTags[0] || relTags.find((j) => !j.ok) || null;
      const ok = okTags.length > 0;
      /* the learner's marks for this signal: every Compare against its reading, and any wrong Compare of a tag that stands for it */
      const ids = {}; relTags.concat(okTags).forEach((j) => { ids[j.id] = true; });
      const marks = (rec.verifs || []).filter((v) => v.signal === sig || (ids[v.tagId] && !configExact(v.cfg, v.signal, v.at, v.env || env)))
        .sort((a, b) => a.at - b.at);
      const first = marks.length ? (marks[0].signal === sig && configExact(marks[0].cfg, sig, marks[0].at, marks[0].env || env)) : null;
      const pts = ok ? (first === false ? 10 : 20) : 0;
      return {
        key: it.key, signal: it.signal, tagId: show ? show.id : null, tagName: show ? show.name : null, points: pts, firstVerifyCorrect: first,
        handedOver: !!show, correct: ok, result: ok ? 'ok' : show ? 'wrong' : 'missing', why: show && !ok ? show.why : null,
        board: show ? show.board : '', machine: formatPanel(M, it.signal, truth(M, it.signal, tEnd)), unit: MACHINES[M].signals[it.signal].unit
      };
    });
    const shownIds = items.map((x) => x.tagId).filter(Boolean);
    const extras = judged.filter((j) => shownIds.indexOf(j.id) < 0);
    const wrongTags = judged.filter((j) => !j.ok);
    const nothingWrong = wrongTags.length === 0, allOk = items.every((x) => x.result === 'ok');
    const tagPts = items.reduce((s, x) => s + x.points, 0);
    const owenPts = rec.owen ? (OWEN[rec.owen] || 0) : 0;
    const cleanPts = ho && nothingWrong ? 10 : 0;
    const hintPts = -5 * (rec.hints || 0);
    const total = Math.max(0, tagPts + owenPts + cleanPts + hintPts);
    const passed = !!ho && total >= 80 && allOk && nothingWrong;
    return { task: 'do', items, sent: judged, extras, wrong: wrongTags.length, tagPts, owenPts, cleanPts, hintPts, total, nothingWrong, allOk, passed,
      state: !nothingWrong ? 'poor' : allOk ? 'good' : 'short', sentCount: judged.length };
  }
  /* the Labeller 3 task (FIX_ROUND_2 1.2): for each planted fault, 1 point for the exact configuration (found by signal, so a
     rebuilt tag with a new name counts) and 1 for a current, correct verification against that signal's reading.
     LabelsPerMinute must still be right and verified, or 1 point comes off (never below 0). */
  function gradeTask(project, t, env) {
    const M = 'labeller3', tags = allTags(project);
    let pts = 0;
    const rows = TASK_TAGS.map((tt) => {
      const sig = M + '.' + tt.signal;
      const cfgOk = (x) => configExact(cfgOf(x.channel, x.device, x.tag), sig, t, env);
      const verOk = (x) => verifiedFor(x, sig, t, env);
      const x = tags.find(verOk) || tags.find(cfgOk) || tags.find((y) => y.tag.id === tt.id)
        || tags.find((y) => y.tag.name.toLowerCase() === tt.name.toLowerCase()) || tags.find((y) => y.tag.verified && y.tag.verified.signal === sig) || null;
      const c = !!(x && cfgOk(x)), v = !!(x && verOk(x));
      const state = v ? 'ok' : c ? (x.tag.verified ? 'misverified' : 'unverified') : 'wrong';
      if (tt.faulty) pts += (c ? 1 : 0) + (v ? 1 : 0);
      else if (!v) pts -= 1;
      return { tag: tt.name, signal: tt.signal, tagName: x ? x.tag.name : null, state, configured: c, verified: v, planted: !!tt.faulty };
    });
    return { task: 'p1', points: Math.max(0, Math.min(4, pts)), rows };
  }
  /* Try: a signal counts only through a tag verified against that signal's own reading */
  function gradeTry(project, t, env) {
    const M = 'filler3', want = { speed: 0, fillPV: 0, bottles: 0 };
    allTags(project).forEach((x) => {
      Object.keys(want).forEach((k) => { if (verifiedFor(x, M + '.' + k, t, env)) want[k] = 1; });
    });
    return { task: 'try', verifiedCorrect: want.speed + want.fillPV + want.bottles, items: want };
  }

  /* ---------------- a running server: the project, scans, the event log and verifications ---------------- */
  function createSim(o) {
    o = o || {};
    const env = { machines: o.machines || Object.keys(MACHINES), faults: o.faults || FAULTS };
    const sim = {
      project: o.project || { channels: [] }, env, log: [], logV: 0, live: {}, verifs: [], marks: [], owen: null, hints: 0, handover: null,
      t: 0, seq: o.seq || 0, next: {}, dev: {}, onEvent: null
    };
    const uid = (p) => p + (++sim.seq);
    function event(sev, msg, key, t, every) {
      const old = key ? sim.log.find((e) => e.key === key) : null;
      if (old && every && t - old.last < every) return;
      if (old) { old.count++; old.t = t; old.last = t; sim.log.splice(sim.log.indexOf(old), 1); sim.log.unshift(old); }
      else sim.log.unshift({ id: uid('ev'), t, last: t, sev, msg, key: key || null, count: 1 });
      if (sim.log.length > 200) sim.log.length = 200;
      sim.logV++;
      if (sim.onEvent) sim.onEvent(sim.log[0]);
    }
    sim.event = event;
    function reset(tagIds) { tagIds.forEach((id) => { delete sim.next[id]; delete sim.live[id]; }); }
    const tagIdsOf = (node, kind) => (kind === 'tag' ? [node.id] : kind === 'device' ? node.tags.map((x) => x.id) : node.devices.reduce((a, d) => a.concat(d.tags.map((x) => x.id)), []));

    sim.scan = function (t) {
      sim.t = t;
      sim.project.channels.forEach((ch) => ch.devices.forEach((dv) => {
        const ds = sim.dev[dv.id] || (sim.dev[dv.id] = { ok: null });
        dv.tags.forEach((tg) => {
          if (sim.next[tg.id] != null && t < sim.next[tg.id]) return;
          sim.next[tg.id] = t + (tg.scanMs || 1000) / 1000;
          const r = readConfig(cfgOf(ch, dv, tg), t, env);
          const prev = sim.live[tg.id];
          const text = r.quality === 'Good' ? formatValue(r.value, tg.dataType) : '';
          const changed = !prev || prev.text !== text || prev.quality !== r.quality;
          sim.live[tg.id] = { value: r.value, text, quality: r.quality, ts: t, err: r.err || null, machine: r.machine || null,
            updates: (prev ? prev.updates : 0) + (changed ? 1 : 0), changedAt: changed ? t : prev.changedAt, qualityChanged: !prev || prev.quality !== r.quality };
          if (r.err === 'noresp' || r.err === 'driver') {
            if (ds.ok !== false) ds.ok = false;
            if (r.err === 'driver') event('Error', dv.name + ' can\'t connect, because its channel uses the ' + DRIVER[ch.driver].label + ' driver. The machines on Line 3 speak Modbus TCP.', 'drv:' + dv.id, t, 3);
            else event('Error', dv.name + ' is not responding. Check the IP address, the port and the [[unitId]].', 'noresp:' + dv.id, t, 3);
          } else {
            if (ds.ok !== true) { ds.ok = true; event('Info', dv.name + ' is connected at ' + dv.ip + ', port ' + dv.port + '.', 'conn:' + dv.id + ':' + (++sim.seq), t); }
            if (r.err === 'illegal') event('Warning', dv.name + '.' + tg.name + ': the device rejected address ' + tg.address + ' (illegal data address).', 'illegal:' + tg.id + ':' + tg.address, t, 3);
          }
        });
      }));
      return sim;
    };

    sim.addChannel = function (f, t) {
      const ch = { id: uid('ch'), name: String(f.name).trim(), driver: f.driver, devices: [] };
      sim.project.channels.push(ch);
      event('Info', 'Added channel ' + ch.name + ' (' + DRIVER[ch.driver].label + ').', null, t == null ? sim.t : t);
      return ch;
    };
    sim.addDevice = function (chId, f, t) {
      const L = locate(sim.project, chId); if (!L || L.kind !== 'channel') throw new Error('No channel ' + chId);
      const dv = { id: uid('dv'), name: String(f.name).trim(), ip: String(f.ip).trim(), port: +f.port || 502, unitId: f.unitId == null || f.unitId === '' ? 1 : +f.unitId,
        wordOrder: f.wordOrder === 'low' ? 'low' : 'high', timeoutMs: 1000, tags: [] };
      L.node.devices.push(dv);
      event('Info', 'Added device ' + dv.name + ' (' + dv.ip + ', port ' + dv.port + ').', null, t == null ? sim.t : t);
      return dv;
    };
    sim.addTag = function (dvId, f, t) {
      const L = locate(sim.project, dvId); if (!L || L.kind !== 'device') throw new Error('No device ' + dvId);
      const tg = { id: f.id || uid('tg'), name: String(f.name).trim(), address: String(f.address).trim(), dataType: f.dataType, scanMs: +f.scanMs || 1000, verified: null, intent: null };
      L.node.tags.push(tg);
      event('Info', 'Added tag ' + L.node.name + '.' + tg.name + ' at ' + tg.address + ' (' + tg.dataType + ').', null, t == null ? sim.t : t);
      return tg;
    };
    /* save changed properties; a change that alters what a tag reads clears its Verified mark */
    sim.update = function (id, f, t) {
      const L = locate(sim.project, id); if (!L) throw new Error('No node ' + id);
      const n = L.node, before = JSON.stringify(n);
      let reread = false, only32 = null;
      if (L.kind === 'channel') {
        if (f.name != null) n.name = String(f.name).trim();
        if (f.driver != null && f.driver !== n.driver) { n.driver = f.driver; reread = true; }
      } else if (L.kind === 'device') {
        if (f.name != null) n.name = String(f.name).trim();
        let link = false, order = false;
        ['ip', 'port', 'unitId', 'wordOrder'].forEach((k) => {
          if (f[k] == null) return;
          const v = k === 'ip' ? String(f[k]).trim() : k === 'wordOrder' ? (f[k] === 'low' ? 'low' : 'high') : +f[k];
          if (v !== n[k]) { n[k] = v; reread = true; if (k === 'wordOrder') order = true; else link = true; }
        });
        /* the word order only changes how 32-bit values are joined, so a 16-bit tag or a coil keeps its Verified mark */
        if (order && !link) only32 = true;
      } else {
        if (f.name != null) n.name = String(f.name).trim();
        if (f.address != null && String(f.address).trim() !== n.address) { n.address = String(f.address).trim(); reread = true; }
        if (f.dataType != null && f.dataType !== n.dataType) { n.dataType = f.dataType; reread = true; }
        if (f.scanMs != null) n.scanMs = +f.scanMs;
      }
      let ids = tagIdsOf(n, L.kind);
      if (only32) ids = ids.filter((tid) => TYPE[locate(sim.project, tid).tag.dataType].regs === 2);
      if (reread) {
        ids.forEach((tid) => { const x = locate(sim.project, tid).tag; x.verified = null; });
        reset(ids);
        if (L.kind !== 'tag') { (L.kind === 'device' ? [n] : n.devices).forEach((d) => { delete sim.dev[d.id]; }); }
      } else ids.forEach((tid) => { delete sim.next[tid]; });
      if (JSON.stringify(n) !== before) event('Info', 'Saved ' + (L.kind === 'tag' ? L.device.name + '.' : '') + n.name + '.', null, t == null ? sim.t : t);
      return { node: n, reread };
    };
    sim.remove = function (id, t) {
      const L = locate(sim.project, id); if (!L) return false;
      const ids = tagIdsOf(L.node, L.kind);
      if (L.kind === 'channel') sim.project.channels.splice(sim.project.channels.indexOf(L.node), 1);
      else if (L.kind === 'device') L.channel.devices.splice(L.channel.devices.indexOf(L.node), 1);
      else L.device.tags.splice(L.device.tags.indexOf(L.node), 1);
      reset(ids);
      event('Info', 'Deleted ' + (L.kind === 'tag' ? L.device.name + '.' : '') + L.node.name + '.', null, t == null ? sim.t : t);
      return true;
    };
    /* the learner says the tag matches the chosen panel reading; recorded silently, with whether it really does. A tag with
       no Good reading can't be marked verified. */
    sim.verify = function (tagId, signal, t) {
      const L = locate(sim.project, tagId); if (!L || L.kind !== 'tag') throw new Error('No tag ' + tagId);
      t = t == null ? sim.t : t;
      const cfg = cfgOf(L.channel, L.device, L.tag), r = readConfig(cfg, t, env), sr = signalOf(signal);
      if (r.quality !== 'Good') return { tagId, at: t, signal, wasCorrect: false, matched: false, refused: 'bad' };
      const matched = !!(sr && r.machine === sr.machine && equalsTruth(r.value, sr.machine, sr.signal, t));
      const wasCorrect = configExact(cfg, signal, t, env);
      L.tag.verified = { at: t, wasCorrect, signal, matched };
      L.tag.intent = signal;
      const rec = { tagId, at: t, signal, wasCorrect, matched, cfg, env: { machines: env.machines.slice(), faults: Object.assign({}, env.faults) } };
      sim.verifs.push(rec);
      return rec;
    };
    /* "They don't match": noted, and the tag's Verified mark is cleared */
    sim.mismatch = function (tagId, signal, t) {
      const L = locate(sim.project, tagId); if (!L || L.kind !== 'tag') throw new Error('No tag ' + tagId);
      t = t == null ? sim.t : t;
      if (signal) L.tag.intent = signal;
      const cfg = cfgOf(L.channel, L.device, L.tag), r = readConfig(cfg, t, env), sr = signalOf(signal);
      const matched = !!(sr && r.quality === 'Good' && r.machine === sr.machine && equalsTruth(r.value, sr.machine, sr.signal, t));
      const rec = { tagId, at: t, signal, wasCorrect: configExact(cfg, signal, t, env), matched, cleared: !!L.tag.verified };
      L.tag.verified = null;
      sim.marks.push(rec);
      return rec;
    };
    /* the hand-over is frozen: the list actually sent, with each tag's settings, Verified mark and board value */
    sim.handOver = function (t) {
      t = t == null ? sim.t : t;
      const tags = snapTags(sim.project, t, env);
      sim.handover = { t, tagIds: tags.map((x) => x.id), tags, all: snapTags(sim.project, t, env, () => true) };
      return sim.handover;
    };
    sim.read = (tagId, t) => readTag(sim.project, tagId, t == null ? sim.t : t, env);
    sim.reachable = function (dvId, t) {
      const L = locate(sim.project, dvId); if (!L || L.kind !== 'device') return false;
      return L.channel.driver === 'modbus-tcp' && !!findMachine({ ip: L.node.ip, port: L.node.port, unitId: L.node.unitId }, env);
    };
    sim.inject = (machineId, fault) => inject(machineId, fault);
    sim.grade = (taskId, t) => grade(taskId, sim.project, sim, t == null ? sim.t : t);
    return sim;
  }

  /* the Labeller 3 task: three tags, two planted faults (BUILD_BRIEF.md 5.6) */
  function taskProject() {
    return { channels: [{ id: 'ch-l3', name: 'Line3', driver: 'modbus-tcp', devices: [{
      id: 'dv-l3', name: 'Labeller3', ip: '10.20.3.31', port: 502, unitId: 1, wordOrder: 'high', timeoutMs: 1000, tags: [
        { id: 'tg-lpm', name: 'LabelsPerMinute', address: '40001', dataType: 'Word', scanMs: 1000, verified: null, intent: null },
        { id: 'tg-applied', name: 'LabelsApplied', address: '40005', dataType: 'Word', scanMs: 1000, verified: null, intent: null },
        { id: 'tg-glue', name: 'GlueTemp', address: '40011', dataType: 'Float', scanMs: 1000, verified: null, intent: null }
      ] }] }] };
  }

  return {
    MACHINES, TYPES, TYPE, DRIVERS, DRIVER, SCANS, MSG, DO_ITEMS, TASK_TAGS, FAULTS,
    truth, holding, coils, parseAddress, validateChannel, validateDevice, validateTag, validIp,
    readConfig, readTag, locate, allTags, formatValue, formatPanel, formatInt, clock,
    tagIsCorrect, configCorrect, configExact, whyNot, verifiedFor, snapTags, MAP_TYPE, itemFor, matchItems, grade, inject, createSim, taskProject,
    _f32bits: f32bits, _bitsF32: bitsF32
  };
});
