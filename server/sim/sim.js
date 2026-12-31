// The shared sky: controllers and AI traffic for every airport that has a pilot nearby.
// The multiplayer server runs one of these per room, and the game runs the same code itself when you fly alone. No page or graphics code in here.
(function () {
  const { clamp, DEG, FT, KT, wrap180, wrap360, quat, rng } = FS, MLAT = 111320, HAL = FS.World ? [...FS.World.AIRPORTS] : [];
  const field = (e, a) => FS.Weather.field(e, a);
  const ABC = 'Alpha Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey X-ray Yankee Zulu'.split(' '), DIG = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'niner'];
  const INTENTS = ['push', 'taxi', 'ready', 'takeoff', 'land', 'touch', 'goaround', 'park', 'cancel', 'weather', 'check', 'again', 'mayday'], BUSY = /inbound|approach|cleared|final|land|vector|emerg|circuit|pattern/i;
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }, n1 = x => Number.isFinite(x) ? Math.round(x) : 0;

  // Made-up island airports get the same shape of data as the Canadian ones
  let hal = null; const halden = () => hal || (hal = HAL.map(a => {
    const W = FS.World; let el = a.elev; if (el === undefined) { let s = 0, c = 0; for (let t = -1; t <= 1; t += .1) { const p = W.rwPoint(a, t * a.len / 2, 40); s += Math.max(4, W.rawHeight(p[1], p[0])); c++; } el = Math.round(s / c * 10) / 10; }
    const o = Object.create(a); Object.assign(o, { elev: el, kind: 'L', town: a.name.replace(/ (International|Regional|Municipal|Field)$/, ''), lay: null, layout: false, faces: [], freq: {}, sea: false, var: 0, x0: a.e, y0: a.n, halden: true }); const s = { apt: o, k: 0, x: 0, y: 0, hdg: a.hdg, len: a.len, wid: a.wid, surf: 0, lit: true, ils: a.ils, ids: [W.rwName(a.hdg), W.rwName((a.hdg + 180) % 360)] }; o.strips = [s]; o.ends = [0, 1].map(k => ({ apt: o, strip: s, k, id: s.ids[k], hdg: (a.hdg + 180 * k) % 360, len: a.len, name: a.id + ' ' + s.ids[k], elev: el })); return o;
  }));

  // What controllers call a pilot: an airline flight, or a Canadian registration made from the pilot's number and name
  function callsign(p) {
    const air = p.air && (FS.AIRLINES || []).find(a => a.id === p.air), h = hash(p.name + '/' + p.id), P = (FS.PLANES || {})[p.type] || {};
    if (air || P.liner) { const n = String(100 + h % 800), nm = air ? air.call || air.name : 'Halden', w = p.type === 'a388' ? ' Super' : (FS.WIDE ? FS.WIDE.has(p.type) : p.type === 'b744') ? ' Heavy' : ''; return { show: (air ? air.name : 'Halden') + ' ' + n + w, say: nm + ' ' + n.split('').map(d => DIG[+d]).join(' ') + w }; }
    const L = [h % 26, (h >>> 6) % 26, (h >>> 12) % 26]; return { show: 'C-G' + L.map(i => String.fromCharCode(65 + i)).join(''), say: 'Golf ' + L.map(i => ABC[i]).join(' ') };
  }

  class Sim {
    // o: { map, env() -> { wx, wd, wk }, layout(id) -> layout data or null (may be a promise), send(message, listener ids), maxAirports, ai }
    constructor(o) { this.o = o; this.map = o.map === 'canada' ? 'canada' : 'halden'; this.players = new Map(); this.hosts = new Map(); this.t = 0; this.sel = 0; this.rand = rng(o.seed || Math.floor(Math.random() * 1e9)); if (this.map === 'canada') FS.Geo.load(); this.list = this.map === 'canada' ? FS.Geo.all : halden(); }
    find(id) { return this.map === 'canada' ? FS.Geo.byId.get(id) : this.list.find(a => a.id === id); }
    // a wire position (Canada: degrees * 111320) as metres from an airport
    xy(a, E, N) { return a.halden ? [E - a.x0, N - a.y0] : [wrap180(E / MLAT - a.lon) * MLAT * Math.cos(a.lat * DEG), N - a.lat * MLAT]; }

    // --- pilots
    player(id, s) { // s: { E, N, alt, hdg, trk, gs, ias, vs, wow, gear, crashed, type, air, name }
      let p = this.players.get(id); if (!p) { p = { id, apt: null, f: { id: 'p' + id, pid: id, ai: false, phase: '', clr: {} }, tok: 4, at: this.t, safe: null, key: '' }; this.players.set(id, p); this.sel = 0; } p.E = s.E; p.N = s.N; p.seen = this.t; const f = p.f; Object.assign(f, { alt: s.alt - (p.dz || 0), hdg: s.hdg, trk: s.trk, gs: s.gs, ias: s.ias, vs: s.vs, wow: s.wow, gear: s.gear, crashed: !!s.crashed });
      const key = [s.type, s.air, s.name].join('|'); if (key !== p.key) { p.key = key; f.type = s.type; f.P = FS.PLANES[s.type]; f.air = s.air || ''; f.call = callsign({ id, name: s.name || '', type: s.type, air: s.air }); }
      if (p.apt) { [f.x, f.y] = this.xy(p.apt, p.E, p.N); f.agl = Math.max(0, f.alt - p.apt.elev); } return p; }
    info(id, d) { const p = this.players.get(id); if (!p || !d) return; if (Number.isFinite(d.sa)) p.safe = clamp(d.sa, 0, 7000); if (d.dest === null || typeof d.dest === 'string' && d.dest.length < 9) { const a = d.dest && this.find(d.dest); p.dest = a || null; p.f.dest = a ? { id: a.id, name: a.name } : null; } if (Number.isFinite(d.el) && p.apt && d.at === p.apt.id) p.dz = clamp(d.el - p.apt.elev, -45, 45); } // the pilot's terrain may put the field a little higher or lower
    leave(id) { const p = this.players.get(id); if (!p) return; this.tune(p, null); this.players.delete(id); }
    renew(id) { const p = this.players.get(id); if (p) { p.st = ''; const h = p.apt && this.hosts.get(p.apt.id); if (h) h.full = true; } } // somebody new is listening in this cockpit
    listeners(a) { const L = []; for (const p of this.players.values()) if (p.apt === a) L.push(p.id); return L; }

    // --- which airport each pilot is talking to
    tune(p, a) { if (p.apt === a) return; p.dz = 0; const old = p.apt && this.hosts.get(p.apt.id); if (old && old.ctl) { try { old.ctl.leave(p.f.id); } catch (e) { this.oops(e); } } p.apt = a; p.f.clr = {}; p.f.phase = ''; p.st = ''; if (!a) return; const h = this.host(a); [p.f.x, p.f.y] = this.xy(a, p.E, p.N); p.f.agl = Math.max(0, p.f.alt - a.elev); h.full = true; if (h.ctl) this.join(h, p); }
    join(h, p) { try { h.ctl.join(p.f); } catch (e) { this.oops(e); } }
    choose() {
      for (const p of this.players.values()) {
        const f = p.f, cur = p.apt; let b = null, bs = 1e12, dc = 1e12; if (cur) { if (this.t < (p.keep || 0) && !f.wow) continue; const [x, y] = this.xy(cur, p.E, p.N); dc = Math.hypot(x, y); if (f.wow && dc < 6000 && f.clr && (f.clr.push || f.clr.end || f.clr.route)) continue; if (!f.wow && dc < 110000 && (BUSY.test(f.phase || '') || f.clr && (f.clr.approach || f.clr.land || f.clr.end && dc < 25000))) continue; }
        const sea = !!(f.P && f.P.floats); for (const a of this.list) { if (!a.halden && Math.abs(a.lat * MLAT - p.N) > 90000) continue; const [x, y] = this.xy(a, p.E, p.N), d = Math.hypot(x, y); if (d > 85000 || a.sea && !sea) continue; /* a seaplane base next door never takes over an ordinary aircraft */ const s = f.wow ? d + (d > 6000 ? 1e6 : 0) : d * (a.kind === 'L' ? .55 : a.kind === 'M' ? .75 : a.sea && sea ? 1 : 1.6) + (a.kind === 'S' && d > 12000 ? 1e6 : 0); if (s < bs) { bs = s; b = a; } }
        if (b && bs > 9e5 && !f.wow) b = null; if (b === cur) continue; if (cur && b && !f.wow) { const k = cur.kind === 'L' ? .55 : cur.kind === 'M' ? .75 : 1.6; if (dc * k < bs * 1.35 + 3000) continue; } if (cur && !b && dc < 95000) continue; this.tune(p, b);
      }
    }

    // --- airports in use
    host(a) {
      let h = this.hosts.get(a.id); if (h) { h.idle = 0; return h; } h = { a, idle: 0, ctl: null, tr: null, rows: new Map(), ids: new Map(), nid: 1, full: true, fullAt: 0, ready: false, wait: [] }; this.hosts.set(a.id, h);
      const start = () => { if (this.hosts.get(a.id) !== h) return; const env = () => this.o.env() || {}, me = this;
        if (FS.Control) { try { h.ctl = new FS.Control(a, { wind: () => { const w = field(env(), a); return { dir: w.wd, kt: w.wk }; }, qnh: () => field(env(), a).qnh, sky: () => field(env(), a).sky, out: m => me.radio(h, m), mag: this.o.mag && a.var || 0, safeAlt: f => { const p = f.pid !== undefined && me.players.get(f.pid); return p && p.safe !== null ? p.safe : null; } }); for (const p of this.players.values()) if (p.apt === a) this.join(h, p); } catch (e) { h.ctl = null; this.oops(e); } }
        this.busy(h); h.ready = true; for (const f of h.wait.splice(0)) f(); };
      if (a.layout && !a.lay && this.o.layout) Promise.resolve().then(() => this.o.layout(a.id)).then(D => { if (D && !a.lay) FS.apt(a.id, D); start(); }).catch(e => { this.oops(e); start(); }); else start(); return h;
    }
    // made-up aircraft, unless real ones are known here
    busy(h) { const a = h.a, real = !!this.o.live && this.o.live(a); if (h.tr && real) { for (const f of [...h.tr.planes]) h.tr.drop(f); h.tr = null; h.full = true; return; } if (!h.tr && !real && FS.Traffic && h.ctl && (typeof this.o.ai === 'function' ? this.o.ai() : this.o.ai !== false) && !a.halden && !a.sea && a.lay && a.lay.stands.length > 3 && a.strips[0].surf === 0 && a.strips[0].len >= 1200 && a.kind !== 'S') { try { h.tr = new FS.Traffic(a, h.ctl, rng(hash(a.id) ^ Math.floor(this.rand() * 1e9))); } catch (e) { h.tr = null; this.oops(e); } } }
    drop(id) { const h = this.hosts.get(id); if (!h) return; for (const p of this.players.values()) if (p.apt === h.a) { p.apt = null; p.st = ''; } this.hosts.delete(id); if (this.o.unload) this.o.unload(h.a); }
    oops(e) { this.errors = (this.errors || 0) + 1; if (this.o.error) this.o.error(e); }

    // --- requests
    allow(p) { p.tok = Math.min(4, p.tok + (this.t - p.at) / 2); p.at = this.t; return p.tok >= 1 && (p.tok--, true); }
    ask(id, intent, o = {}) {
      const p = this.players.get(id); if (!p || !this.allow(p)) return false; let opts = {}; if (intent === 'say') { const x = String(o.text || '').slice(0, 120); if (!x.trim()) return false; const to = this.named(x, p); if (to && to !== p.apt && /\b(land|inbound|approach|ils|vectors?|full stop|touch|circuit|descend)/i.test(x)) { this.tune(p, to); p.keep = this.t + 60; } if (this.later(p, () => this.said(p, x))) return true; return this.said(p, x); }
      if (!INTENTS.includes(intent)) return false; if (typeof o.apt === 'string') { const a = this.find(o.apt); if (a && /^(land|touch)$/.test(intent)) { const [x, y] = this.xy(a, p.E, p.N); if (Math.hypot(x, y) < 160000) { this.tune(p, a); p.keep = this.t + 60; } } } if (typeof o.end === 'string' && /^\d\d?[LRC]?$/.test(o.end)) opts.end = o.end; if (o.dir === 'left' || o.dir === 'right') opts.dir = o.dir;
      if (intent === 'mayday' && !p.f.wow) { const need = (p.f.P && p.f.P.need || 0) * FT * .8, near = this.nearest(p, a => !a.sea && a.strips[0].len > need && (a.strips[0].surf === 0 || !need)); if (near) { this.tune(p, near); p.keep = this.t + 60; } }
      return this.later(p, () => this.put(p, intent, opts)) || this.put(p, intent, opts);
    }
    // an airport that is still being set up answers a moment later
    later(p, fn) { const h = p.apt && this.hosts.get(p.apt.id); if (!h || h.ready) return false; h.wait.push(() => { if (p.apt === h.a) fn(); }); return true; }
    said(p, x) { const h = this.ctl(p); if (!h) return false; let r; try { r = h.ctl.parse(x, p.f) || {}; } catch (e) { this.oops(e); return false; } const opts = { ...r, text: x }, i = r.i || r.intent || 'unknown'; delete opts.i; return this.put(p, i, opts); }
    put(p, intent, opts) { const h = this.ctl(p); if (!h) return false; try { h.ctl.ask(p.f, intent, opts); } catch (e) { this.oops(e); return false; } p.st = ''; return true;
    }
    ctl(p) { const h = p.apt && this.hosts.get(p.apt.id); return h && h.ctl ? h : null; }
    nearest(p, ok) { let b = null, bd = 250000; for (const a of this.list) { if (!ok(a)) continue; const [x, y] = this.xy(a, p.E, p.N), d = Math.hypot(x, y); if (d < bd) { bd = d; b = a; } } return b; }
    // an airport mentioned by code or by name, close enough to matter
    named(text, p) { const s = ' ' + text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ') + ' '; let b = null, bs = 0; for (const a of this.list) { const [x, y] = this.xy(a, p.E, p.N), d = Math.hypot(x, y); if (d > 160000) continue; let sc = 0; if (s.includes(' ' + a.id.toLowerCase() + ' ') || a.iata && s.includes(' ' + a.iata.toLowerCase() + ' ') && a.iata.length === 3 && !/^(yes|you)$/i.test(a.iata)) sc = 9; else for (const w of (a.name + ' ' + (a.town || '')).toLowerCase().split(/[^a-z]+/)) if (w.length > 4 && !/^(international|regional|municipal|field|island|airport|water|north|south|river|harbour)$/.test(w) && s.includes(' ' + w + ' ')) sc = Math.max(sc, 3 + (a.kind === 'L' ? 2 : a.kind === 'M' ? 1 : 0)); if (sc) sc -= d / 160000; if (sc > bs) { bs = sc; b = a; } } return b; }

    // --- run
    tick(dt) {
      this.t += dt; if ((this.sel -= dt) <= 0) { this.sel = 1; for (const p of this.players.values()) if (this.t - p.seen > 30) this.leave(p.id); this.choose(); const max = this.o.maxAirports || 4; for (const [id, h] of this.hosts) { let near = false, tuned = false; for (const p of this.players.values()) { if (p.apt === h.a) tuned = true; else { const [x, y] = this.xy(h.a, p.E, p.N); if (Math.hypot(x, y) < 50000) near = true; } } h.idle = tuned ? 0 : h.idle + (near ? .34 : 1); if (h.idle > 20 || !tuned && this.hosts.size > max) this.drop(id); } }
      for (const h of this.hosts.values()) { if (!h.ctl) continue; if (h.ready && this.o.live && (h.look = (h.look || 0) - dt) <= 0) { h.look = 5; this.busy(h); } try { h.ctl.update(dt); if (h.ctl.phaseOf) for (const p of this.players.values()) if (p.apt === h.a) p.f.phase = h.ctl.phaseOf(p.f.id); } catch (e) { this.oops(e); } if (h.tr) { const L = []; for (const p of this.players.values()) { if (p.apt === h.a) { L.push(p.f); continue; } const [x, y] = this.xy(h.a, p.E, p.N); if (Math.hypot(x, y) < 40000) L.push({ ...p.f, x, y, agl: Math.max(0, p.f.alt - h.a.elev), clr: {}, phase: 'other' }); } try { h.tr.update(dt, L); } catch (e) { this.oops(e); } } }
      if (this.t - (this.sentAt || 0) >= (this.o.every || .5) - 1e-6) { this.sentAt = this.t; this.publish(); }
    }
    radio(h, m) { const L = this.listeners(h.a); if (!L.length || !m || !m.text) return; const from = String(m.from ?? ''), to = String(m.to ?? ''), pid = s => /^p\d+$/.test(s) ? +s.slice(1) : -1; this.o.send({ t: 'r', a: h.a.id, w: String(m.who || '').slice(0, 40), x: String(m.text).slice(0, 400), s: String(m.speech || m.text).slice(0, 700), c: m.ch === 'ground' || m.ch === 'approach' ? m.ch : 'tower', fr: pid(from), to: pid(to), ...(m.dur ? { d: m.dur } : {}), ...(m.ai ? { ai: 1 } : {}) }, L); }
    // Only aircraft that changed are sent. Everything is repeated now and then, and whenever somebody new tunes in
    publish() {
      const now = this.o.now ? this.o.now() : Math.round(this.t * 1000);
      for (const h of this.hosts.values()) {
        const L = this.near(h.a); if (!L.length) { h.full = true; continue; } const lk = L.join(); if (lk !== h.lk) { h.lk = lk; h.full = true; } if (h.tr || h.rows.size) { const full = h.full || this.t - h.fullAt > 15, P = [], S = [], seen = new Set(); for (const f of h.tr ? h.tr.planes : []) { let id = h.ids.get(f.id); if (!id) h.ids.set(f.id, id = h.nid++); seen.add(id); const row = pack(f, id, h.a), k = row.join(); if (full || !h.rows.has(id)) S.push([id, f.type, String(f.air || f.airline && (f.airline.id || f.airline) || ''), f.call ? f.call.show : '', f.from && (f.from.id || f.from) || '', f.to && (f.to.id || f.to) || '']); if (full || h.rows.get(id) !== k) { h.rows.set(id, k); P.push(row); } } const X = []; for (const [k, id] of h.ids) if (!seen.has(id)) { X.push(id); h.ids.delete(k); h.rows.delete(id); } if (P.length || X.length || full) { const m = { t: 'g', a: h.a.id, n: now, p: P }; if (S.length) m.s = S; if (X.length) m.x = X; if (full) { m.f = 1; h.fullAt = this.t; } this.o.send(m, L); } } h.full = false;
      }
      // each pilot's own situation: what they can ask for, and what they are cleared to do
      for (const p of this.players.values()) { const h = this.ctl(p); let O = []; if (h) try { O = (h.ctl.options(p.f) || []).slice(0, 12).map(x => [String(x[0]), String(x[1])]); } catch (e) { this.oops(e); } const c = p.f.clr || {}, m = { t: 'f', a: p.apt ? p.apt.id : '', cs: p.f.call.show, ph: String(p.f.phase || ''), o: O, c: tidy(c) }, k = JSON.stringify(m); if (k !== p.st) { p.st = k; this.o.send(m, [p.id]); } }
    }
    // a pilot flew into one of the AI aircraft: it is gone from the airport
    strike(id, apt, n) { const p = this.players.get(id), h = this.hosts.get(apt); if (!p || !h || !h.tr) return false; let k = null; for (const [q, i] of h.ids) if (i === n) k = q; const f = h.tr.planes.find(f => f.id === k); if (!f) return false; const [x, y] = this.xy(h.a, p.E, p.N); if (Math.hypot(f.x - x, f.y - y) > 700) return false; h.tr.drop(f); return true; }
    near(a) { const L = []; for (const p of this.players.values()) { if (p.apt === a) { L.push(p.id); continue; } const [x, y] = this.xy(a, p.E, p.N); if (Math.hypot(x, y) < 55000) L.push(p.id); } return L; }
    get count() { let n = 0; for (const h of this.hosts.values()) n += h.tr ? h.tr.planes.length : 0; return n; }
  }
  // row: id, x, y, height above the field (tenths of a metre), heading, pitch, bank (tenths of a degree), speed, climb (tenths of m/s), flags, gear 0-10, flaps, engine %, stand number, boarding %
  // flags: 1 on the ground, 2 beacon, 4 landing lights, 8 engines running, 16 moving tail first, 32 jet bridge attached, 64 strobes
  const pack = (f, id, a) => { const L = f.lights || {}, n = f.n1 ?? (f.gs > .2 || !f.wow ? .4 : 0), back = f.wow && f.gs > .15 && Math.abs(wrap180((f.trk ?? f.hdg) - f.hdg)) > 110; return [id, n1(f.x * 10), n1(f.y * 10), n1((f.alt - a.elev) * 10), n1(wrap360(f.hdg || 0) * 10), n1((f.pitch || 0) * 10), n1((f.bank || 0) * 10), n1((f.gs || 0) * 10), n1((f.vs || 0) * 10), (f.wow ? 1 : 0) | (L.beacon ? 2 : 0) | (L.land ? 4 : 0) | (n > .12 ? 8 : 0) | (back ? 16 : 0) | (f.docked ? 32 : 0) | (L.strobe ? 64 : 0), n1((f.gear ?? 1) * 10), n1(f.flap || 0), n1(n * 100), f.stand ?? -1, n1((f.board || 0) * 100)]; };
  const tidy = c => { const o = {}; for (const k of ['push', 'takeoff', 'lineup', 'land', 'approach', 'goaround', 'touch']) if (c[k]) o[k] = 1; if (c.hold && (c.end || c.route)) o.hold = 1; if (c.stopAt) o.stop = [n1(c.stopAt.x), n1(c.stopAt.y)]; if (Number.isFinite(c.spd)) o.spd = Math.round(c.spd); if (c.end) o.end = String(c.end.id || c.end).slice(0, 4); if (Number.isFinite(c.hdg)) o.hdg = Math.round(c.hdg); if (Number.isFinite(c.alt)) o.alt = Math.round(c.alt); const r = c.route; if (r) { if (r.refs) o.via = r.refs.slice(0, 14).map(String); if (r.nodes) { const R = [], n = r.nodes, st = Math.max(1, Math.ceil(n.length / 110)); for (let i = 0; i < n.length; i += st) R.push(n1(n[i].x), n1(n[i].y)); const z = n[n.length - 1]; if (z && (n.length - 1) % st) R.push(n1(z.x), n1(z.y)); o.rt = R; } } return o; };
  // a multiplayer state array -> what the controllers need to know. Airspeed is estimated from ground speed, height and wind
  Sim.fromState = (d, env) => { const vn = d[7], ve = d[8], gs = Math.hypot(vn, ve), hdg = wrap360(quat.toEuler([d[3], d[4], d[5], d[6]])[2] / DEG), F = d[15], W = env && env.wx === 'live' && FS.Weather.peek(d[1] / MLAT, d[0] / MLAT) || env || {}, w = (W.wk || 0) * KT, h = Math.max(0, d[2]), wd = (W.wd || 0) * DEG, an = vn + Math.cos(wd) * w, ae = ve + Math.sin(wd) * w, wow = !!(F & 1); return { E: d[0], N: d[1], alt: d[2], hdg, trk: gs > 5 ? wrap360(Math.atan2(ve, vn) / DEG) : hdg, gs, ias: wow ? gs : Math.hypot(an, ae) * Math.pow(Math.max(.1, 1 - 2.2558e-5 * h), 2.128), vs: -d[9], wow, gear: F & 32 ? 0 : 1, crashed: !!(F & 8) }; };
  Sim.INTENTS = INTENTS; Sim.callsign = callsign; Sim.halden = halden; FS.Sim = Sim;
})();
