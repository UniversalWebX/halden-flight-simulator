// Everything the shared sky tells this pilot: controllers, their calls, and AI aircraft.
// In a room it listens to the server. Alone, it runs the same simulation (sim.js) here. Either way the rest of the game sees one interface.
(function () {
  const { clamp, lerp, smooth, DEG, wrap180, wrap360, quat } = FS, MLAT = 111320, N = FS.Net;
  const S = FS.Sky = { on: true, ai: true, tuned: null, call: '', phase: '', options: [], clr: {}, radio: () => { }, change: () => { }, planes: [], apts: new Map(), sim: null, t: 0, room: false };

  // --- positions. Near an airport everybody measures from that airport, so pilots whose maps are centred far apart still agree to the centimetre
  const canada = () => FS.World.map === 'canada' && FS.Geo.frame;
  N.wire = (n, e) => { if (!canada()) return [e, n]; const [la, lo] = FS.Geo.ll(n, e); return [(lo - near0(n, e, la, lo)) * MLAT, la * MLAT]; };
  // east in the local frame <-> longitude, corrected so distances near an airport use that airport's own scale
  function near0(n, e, la, lo) { const G = FS.Geo; let s = 0, c = 0, m = 0; for (const a of G.near) { const dn = n - a.n0, de = e - a.e0; if (Math.abs(dn) > 22000 || Math.abs(de) > 22000) continue; const d = Math.hypot(dn, de); if (d > 22000) continue; const w = smooth(22000, 9000, d), q = w / (d ** 4 + 1e6); s += q; m = Math.max(m, w); c += q * (lo - (a.lon + de / (MLAT * Math.cos(a.lat * DEG)))); } return s ? c / s * m : 0; }
  N.unwire = (E, Nn) => { if (!canada()) return [Nn, E]; const la = Nn / MLAT; let lo = E / MLAT, [n, e] = FS.Geo.xy(la, lo); for (let k = 0; k < 3; k++) { const [E2] = N.wire(n, e); e += wrap180((E - E2) / MLAT) * FS.Geo.frame.kx; } return [n, e]; };

  // --- messages, from the server or from the local simulation
  S.recv = m => {
    if (m.t === 'r') { const crew = N.crew, me = m.fr === S.myId() || !!crew && m.fr === crew.h; S.radio({ who: me ? 'You' : m.w, text: m.x, speech: m.s, ch: m.c, secs: m.d || 0, ai: !!m.ai, me, mine: m.to === S.myId() || !!crew && m.to === crew.h, apt: m.a }); }
    else if (m.t === 'f') { S.tuned = m.a || null; S.call = m.cs || ''; S.phase = m.ph || ''; S.options = m.o || []; S.clr = m.c || {}; S.change(); }
    else if (m.t === 'g') {
      let A = S.apts.get(m.a); if (!A) S.apts.set(m.a, A = { p: new Map(), off: Infinity }); const now = clock(); A.at = now; A.off = Math.min(A.off + .5, now - m.n); if (m.f) for (const [id, p] of A.p) if (!m.p.some(r => r[0] === id)) A.p.delete(id);
      for (const s of m.s || []) { const p = A.p.get(s[0]); const st = { type: String(s[1]), air: String(s[2]), call: String(s[3]), from: String(s[4] || ''), to: String(s[5] || '') }; if (p) Object.assign(p, st); else A.p.set(s[0], { id: m.a + ':' + s[0], apt: m.a, b: [], prop: 0, wheel: 0, ...st }); }
      // an aircraft left out of a message has not moved, so its last row is repeated just before the new one
      for (const r of m.p) { const p = A.p.get(r[0]); if (!p) continue; const l = p.b[p.b.length - 1]; if (l && m.n - l.t > 900) p.b.push({ t: m.n - 500, r: l.r }); p.b.push({ t: m.n, r }); if (p.b.length > 12) p.b.shift(); } for (const id of m.x || []) A.p.delete(id);
    }
  };
  const clock = () => S.room ? Date.now() : S.t * 1000; S.myId = () => S.room ? N.id : 0;
  const at = (p, T) => { const b = p.b; let i = b.length - 1; while (i > 0 && b[i].t > T) i--; const A = b[i], B = b[i + 1]; if (!A) return null; const v = r => { const h = r[4] / 10 * DEG, g = r[7] / 10 * (r[9] & 16 ? -1 : 1); return [Math.sin(h) * g, Math.cos(h) * g, r[8] / 10]; }, x = r => [r[1] / 10, r[2] / 10, r[3] / 10]; if (!B || T < A.t) { const e = clamp((T - A.t) / 1000, 0, 1.5), q = x(A.r), w = v(A.r); return { p: q.map((k, j) => k + w[j] * e), v: w, r: A.r, hdg: A.r[4] / 10, pitch: A.r[5] / 10, bank: A.r[6] / 10, gs: A.r[7] / 10 }; } const h = (B.t - A.t) / 1000, t = clamp((T - A.t) / 1000 / h, 0, 1), t2 = t * t, t3 = t2 * t, pa = x(A.r), pb = x(B.r), va = v(A.r), vb = v(B.r), m = k => lerp(A.r[k], B.r[k], t) / 10; return { p: pa.map((k, j) => (2 * t3 - 3 * t2 + 1) * k + (t3 - 2 * t2 + t) * h * va[j] + (3 * t2 - 2 * t3) * pb[j] + (t3 - t2) * h * vb[j]), v: va.map((k, j) => lerp(k, vb[j], t)), r: t > .5 ? B.r : A.r, hdg: wrap360(A.r[4] / 10 + wrap180((B.r[4] - A.r[4]) / 10) * t), pitch: m(5), bank: m(6), gs: m(7), gear: m(10) }; };
  function sample(dt) { // AI aircraft in the local frame, ready to draw
    const L = []; for (const [aid, A] of S.apts) { if (clock() - A.at > 40000) { S.apts.delete(aid); continue; } const a = FS.Geo && canada() ? FS.Geo.byId.get(aid) : null; if (!a || a.e0 === undefined) continue; const T = clock() - A.off - (S.room ? 750 : 550); for (const p of A.p.values()) { if (FS.Breakup && FS.Breakup.gone.has(p.id)) continue; const s = p.b.length && at(p, T); if (!s) continue; const F = s.r[9], e = a.e0 + s.p[0], n = a.n0 + s.p[1], h = a.elev + s.p[2], run = !!(F & 8), P = (FS.PLANES || {})[p.type] || (FS.AIPLANES || {})[p.type]; p.spin = (p.spin || 0) + ((run ? P && P.eng && P.eng.type === 'jet' ? 1500 : 1100 : 0) - (p.spin || 0)) * Math.min(1, dt * .6); p.prop = (p.prop + p.spin / 60 * 6.28318 * dt) % 6283.18; p.wheel = (p.wheel + (F & 1 ? s.gs * dt / .5 : 0)) % 6.28318; const q = quat.fromEuler(s.bank * DEG, s.pitch * DEG, s.hdg * DEG);
      L.push({ id: p.id, ai: true, apt: aid, type: p.type, air: p.air, call: p.call, from: p.from, to: p.to, n, e, alt: h, h: s.p[2], hdg: s.hdg, q, v: s.v, gs: s.gs, vs: s.v[2], wow: !!(F & 1), flags: F, gearPos: s.gear ?? s.r[10] / 10, flap: s.r[11], n1: s.r[12] / 100, stand: s.r[13], board: s.r[14] / 100, docked: !!(F & 32), strobe: !!(F & 64), rpm: p.spin, prop: p.prop, wheel: p.wheel, running: run, beacon: !!(F & 2), landing: !!(F & 4) }); } } if (FS.Live && canada() && S.at) L.push(...FS.Live.update(dt, ...S.at, S.ai && FS.Live.want)); return S.planes = L; }
  // The same aircraft in the shape Renderer.frame expects in `others`
  const NG = [0, 1, 2].map(() => ({ comp: .03 }));
  S.draw = () => S.planes.map(p => { const gnd = p.alt - p.h; return { id: p.id, type: p.type, air: p.air, pos: [p.e, p.alt, -p.n], rot: FS.bodyToGL(p.q), agl: Math.max(0, p.h), gnd, ail: 0, ele: 0, rud: 0, flap: p.flap, rpm: p.rpm, prop: p.prop, wheel: [p.wheel, p.wheel, p.wheel], gear: NG, gearPos: p.gearPos, steer: 0, liv: [.3, .018, .02], crew: null, ai: true }; });

  // --- run. me: { n, e, alt, hdg, trk, gs, ias, vs, wow, gear, crashed, type, air, name, dest } in m, m/s and degrees
  let sent = {}, safeT = 0, safe = null, simKey = '';
  const terrain = (n, e) => { let m = 0; for (let k = 0; k < 8; k++) for (const r of [2500, 6500, 12000]) m = Math.max(m, FS.World.height(n + Math.cos(k * .7854) * r, e + Math.sin(k * .7854) * r)); return Math.max(m, FS.World.height(n, e)); };
  const clearAll = () => { S.apts.clear(); S.planes = []; S.tuned = null; S.options = []; S.clr = {}; S.phase = ''; S.change(); };
  S.update = (dt, me, env) => {
    S.at = canada() ? FS.Geo.ll(me.n, me.e) : null; S.t += dt; const room = N.state === 'on' && N.sky, key = room ? 'room' + N.room + N.id : 'solo' + FS.World.map; if (key !== simKey) { simKey = key; S.room = !!room; S.sim = null; sent = {}; clearAll(); }
    if ((safeT -= dt) <= 0) { safeT = 4; safe = me.wow ? null : Math.round(terrain(me.n, me.e)); } const dest = me.dest || null;
    if (S.room) { if (S.on && (sent.sa !== safe && (safe === null || sent.sa == null || Math.abs(sent.sa - safe) > 40) || sent.dest !== dest || sent.at !== S.tuned)) { const a = canada() && S.tuned && FS.Geo.byId.get(S.tuned); sent = { sa: safe, dest, at: S.tuned }; N.tx({ t: 'd', sa: safe ?? undefined, dest, ...(a ? { at: S.tuned, el: a.elev } : {}) }); } }
    else if (S.on && N.state !== 'connecting') {
      if (!S.sim) { S.env = env; S.sim = new FS.Sim({ map: FS.World.map, every: .4, maxAirports: 2, ai: () => S.ai, live: () => !!(FS.Live && FS.Live.on), env: () => S.env, send: S.recv, layout: id => { const a = FS.Geo.byId.get(id); return FS.Geo.ready(a, 12000).then(() => null); }, error: e => { if (!S.err) { S.err = String(e && e.message || e); console.warn('Traffic:', e); } } }); } S.env = env;
      const [E, Nn] = N.wire(me.n, me.e); S.sim.player(0, { ...me, E, N: Nn }); S.sim.info(0, { sa: safe ?? undefined, dest }); S.acc = Math.min(.6, (S.acc || 0) + dt); if (S.acc >= .1) { S.sim.tick(S.acc); S.acc = 0; }
    } else if (S.sim) { S.sim = null; clearAll(); }
    return sample(dt);
  };
  S.reset = () => { if (S.sim) { S.sim.leave(0); } clearAll(); }; // a new flight
  // ask('taxi'), ask('land', { apt: 'CYYJ' }), ask('push', { dir: 'left' })
  S.ask = (intent, o = {}) => { if (S.room) N.tx({ t: 'g', i: intent, ...(o.apt ? { a: o.apt } : {}), ...(o.end ? { e: o.end } : {}), ...(o.dir ? { d: o.dir } : {}) }); else if (S.sim) S.sim.ask(0, intent, o); };
  S.say = text => { text = String(text).trim().slice(0, 120); if (!text) return; if (S.room) N.tx({ t: 'g', i: 'say', x: text }); else if (S.sim) S.sim.ask(0, 'say', { text }); };
})();
