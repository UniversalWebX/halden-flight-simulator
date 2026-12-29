// Multiplayer client: connects to the relay, sends our state, and plays back the other pilots smoothly.
(function () {
  const { clamp, lerp } = FS, LIVE = 'wss://halden-flight-server.onrender.com', local = ['localhost', '127.0.0.1'].includes(location.hostname), BASE = local ? 'ws://localhost:8173' : LIVE, RATE = 100, DELAY = 170;
  const N = {
    crew: null, cbuf: [], coff: 0, base: BASE, state: 'off', msg: '', room: '', id: 0, players: new Map(), on: () => { }, off_: 0, ws: null, want: null, getState: null,
    status() { return fetch(BASE.replace(/^ws/, 'http') + '/status', { cache: 'no-store' }).then(r => r.json()); },
    connect(o) { N.disconnect(true); N.want = { ...o, t0: Date.now(), tries: 0 }; N.open(); },
    open() {
      const o = N.want; if (!o) return; N.state = 'connecting'; N.on('state'); let w; try { w = new WebSocket(BASE + '/ws'); } catch (e) { return N.retry(); } N.ws = w; const slow = setTimeout(() => { if (w.readyState === 0) w.close(); }, 25000);
      w.onopen = () => { w.send(JSON.stringify({ t: 'h', v: 2, k: o.sky ? 1 : 0, n: o.name, r: o.room, c: o.color, p: o.plane, a: o.air || '', e: o.env() })); };
      w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } N.recv(m); };
      w.onclose = e => { clearTimeout(slow); if (N.ws !== w) return; N.ws = null; clearInterval(N.timer); N.dropCrew(); N.players.clear(); if (N.full) { N.full = false; N.want = null; N.state = 'off'; N.msg = 'That room is full (16 pilots). Try another code.'; return N.on('state'); } N.retry(); };
    },
    retry() { // a sleeping free server needs up to a minute to wake
      const o = N.want; if (!o) return; if (N.state === 'on') { o.t0 = Date.now(); o.tries = 0; N.lost = true; } if (Date.now() - o.t0 > 120000) { N.want = null; N.state = 'off'; N.msg = 'Could not reach the multiplayer server. Try again in a minute.'; return N.on('state'); }
      N.state = 'connecting'; N.on('state'); clearTimeout(N.rt); N.rt = setTimeout(N.open, Math.min(1000 * 1.6 ** o.tries++, 6000) * (.8 + Math.random() * .4));
    },
    disconnect(quiet) { N.want = null; clearTimeout(N.rt); clearInterval(N.timer); const w = N.ws; N.ws = null; if (w) { try { w.readyState === 1 && w.send('{"t":"z"}'); } catch (e) { } w.close(); } N.dropCrew(); N.players.clear(); N.state = 'off'; N.msg = ''; N.lost = false; if (!quiet) N.on('state'); },
    recv(m) {
      if (m.t === 'i') { N.id = m.id; N.slot = m.s | 0; N.tuned = 0; N.room = m.room; N.sky = m.v >= 2 && !!m.sky; N.state = 'on'; N.msg = ''; N.off_ = Date.now() - m.now; N.players.clear(); m.p.forEach(N.add); N.crew = null; N.pairs = new Map(); (m.b || []).forEach(N.pair); clearInterval(N.timer); N.timer = setInterval(N.push, RATE); N.last = ''; for (const q of m.p) if (N.players.get(q.id)) N.players.get(q.id).v = q.v; N.on('welcome', { env: m.env, age: m.age, again: N.lost }); N.lost = false; N.on('state'); }
      else if (m.t === 'x') { N.full = true; }
      else if (m.t === 'pk') N.on('aboard', m.d); else if (m.t === 'g' || m.t === 'r' || m.t === 'f') { if (FS.Sky) FS.Sky.recv(m); }
      else if (m.t === 'bk') { if (FS.Breakup) FS.Breakup.recv(m); } else if (m.t === 'hit') N.on('hit', m);
      else if (m.t === 'v') N.on('voice', m); else if (m.t === 'vb') N.on('voicebusy'); else if (m.t === 'y') { const p = N.players.get(m.id); if (p) { const was = p.v; p.v = m.on; if (m.on && !was) N.on('voiceon', p); } N.on('state'); }
      else if (m.t === 'j') { const had = N.players.has(m.id); if (had) Object.assign(N.players.get(m.id), { p: m.p, a: m.a || '' }); else setTimeout(() => N.on('state'), 0); N.add(m); if (!had) N.on('join', N.players.get(m.id)); N.on('state'); }
      else if (m.t === 'l') { const p = N.players.get(m.id); N.players.delete(m.id); if (N.tuned === m.id) N.tuned = 0; if (p) N.on('leave', p); N.on('state'); }
      else if (m.t === 'q') N.on('ask', m); else if (m.t === 'n') N.on('refused', { ...m, p: N.players.get(m.id) }); else if (m.t === 'o') N.on('op', m.a);
      else if (m.t === 'b') N.pair(m); else if (m.t === 'e') { N.pairs.delete(m.h); if (N.crew && N.crew.h === m.h) { const c = N.crew; N.crew = null; N.on('crew', { ended: c }); } N.on('state'); }
      else if (m.t === 'c') { if (!Array.isArray(m.d) || m.d.length !== N.CLEN || !m.d.every(Number.isFinite)) return; const o = performance.now() - m.d[0]; N.coff = N.cbuf.length ? Math.min(N.coff + .3, o) : o; N.cbuf.push(m.d); if (N.cbuf.length > 30) N.cbuf.shift(); }
      else if (m.t === 'w') { const now = Date.now(); for (const s of m.p) { const p = N.players.get(s[0]); if (!p) continue; N.off_ = Math.min(N.off_ + .6, now - s[1]); p.buf.push(s); if (p.buf.length > 20) p.buf.shift(); } }
    },
    // Positions travel as metres on the made-up map and as degrees * 111320 in Canada. sky.js fills these in
    wire: (n, e) => [e, n], unwire: (E, n) => [n, E], sky: false,
    // the pilot channel this radio transmits on: 0 for everyone, or a pilot's id
    slot: 0, tuned: 0, tune(id) { N.tuned = id; N.tx({ t: 'ch', c: id }); },
    // --- shared cockpit
    CLEN: 54, pairs: new Map(), mirror: () => !!N.crew && N.crew.f !== N.id, mateId: () => N.crew ? (N.crew.h === N.id ? N.crew.g : N.crew.h) : 0, mate: () => N.players.get(N.mateId()),
    pair(m) { N.pairs.set(m.h, m); if (m.h === N.id || m.g === N.id) { const was = N.crew; N.crew = m; if (!was || was.f !== m.f) { N.cbuf = []; N.on('crew', { start: !was, was }); } } N.on('state'); },
    dropCrew() { if (N.crew) { const c = N.crew; N.crew = null; N.on('crew', { ended: c }); } N.pairs.clear(); },
    tx(o) { if (N.ws && N.ws.readyState === 1) N.ws.send(JSON.stringify(o)); },
    ask(id) { N.tx({ t: 'q', to: id }); }, answer(id, ok) { N.tx({ t: 'a', to: id, ok: ok ? 1 : 0 }); }, fly(id) { N.tx({ t: 'k', f: id }); }, op(a) { N.tx({ t: 'o', a }); }, leaveCrew() { N.tx({ t: 'u' }); },
    sendCockpit(d) { if (N.crew && N.crew.f === N.id) { d = d.slice(); const [E, n] = N.wire(d[2], d[1]); d[1] = Math.round(E * 1e3) / 1e3; d[2] = Math.round(n * 1e3) / 1e3; } if (N.crew && N.crew.f === N.id && N.ws && N.ws.bufferedAmount < 16384) N.tx({ t: 'c', d }); },
    // cockpit data at playback time: [older, newer, blend]
    cockpit() { const b = N.cbuf; if (!b.length) return null; const loc = d => { const q = d.slice(); [q[2], q[1]] = N.unwire(d[1], d[2]); return q; }, T = performance.now() - N.coff - 110; let i = b.length - 1; while (i > 0 && b[i][0] > T) i--; const A = loc(b[i]), B = b[i + 1] ? loc(b[i + 1]) : A; return [A, B, B === A ? 0 : clamp((T - A[0]) / Math.max(1, B[0] - A[0]), 0, 1), B === A ? clamp((T - A[0]) / 1000, 0, .5) : 0]; },
    add(m) { const o = N.players.get(m.id); N.players.set(m.id, { id: m.id, n: String(m.n), c: m.c | 0, p: m.p, s: m.s | 0, a: typeof m.a === 'string' ? m.a : '', buf: o ? o.buf : [], prop: 0, cur: null, v: m.v ? 1 : 0 }); },
    push() { const w = N.ws; if (!w || w.readyState !== 1 || w.bufferedAmount > 8192 || !N.getState) return; const s = N.getState(); if (!s) return; const [E, n] = N.wire(s[1], s[0]); s[0] = Math.round(E * 100) / 100; s[1] = Math.round(n * 100) / 100; const j = JSON.stringify({ t: 's', d: s }), now = Date.now(); if (j === N.last && now - N.lastT < 2000) return; N.last = j; N.lastT = now; w.send(j); },
    // state of every other pilot at the playback time
    sample(dt) {
      const T = Date.now() - N.off_ - DELAY, out = [];
      const hide = new Set(); for (const c of N.pairs.values()) { hide.add(c.f === c.h ? c.g : c.h); if (c.h === N.id || c.g === N.id) { hide.add(c.h); hide.add(c.g); } }
      for (const p of N.players.values()) {
        if (hide.has(p.id)) continue; const b = p.buf; if (!b.length) continue; let i = b.length - 1; while (i > 0 && b[i][1] > T) i--; const A = b[i], B = b[i + 1], c = p.cur = p.cur || {};
        const vel = s => [s[10], s[9], -s[11]], pos = s => { const q = N.unwire(s[2], s[3]); return [q[1], q[0], s[4]]; }; // east, north, up. Converted at playback, so moving the map frame never disturbs it
        if (B && T >= A[1]) { const h = Math.max((B[1] - A[1]) / 1000, .001), t = clamp((T - A[1]) / 1000 / h, 0, 1), t2 = t * t, t3 = t2 * t, pa = pos(A), pb = pos(B), va = vel(A), vb = vel(B), jump = Math.hypot(pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]) > 120 + 400 * h; c.pos = jump ? pb : pa.map((x, k) => (2 * t3 - 3 * t2 + 1) * x + (t3 - 2 * t2 + t) * h * va[k] + (3 * t2 - 2 * t3) * pb[k] + (t3 - t2) * h * vb[k]); const s = A[5] * B[5] + A[6] * B[6] + A[7] * B[7] + A[8] * B[8] < 0 ? -1 : 1, q = [5, 6, 7, 8].map(k => lerp(A[k], B[k] * s, t)), l = Math.hypot(...q) || 1; c.q = q.map(x => x / l); c.v = va.map((x, k) => lerp(x, vb[k], t)); c.r = A.map((x, k) => k > 11 && k < 17 ? lerp(x, B[k], t) : x); }
        else { const e = clamp((T - A[1]) / 1000, 0, 1.2), v = vel(A); c.pos = pos(A).map((x, k) => x + v[k] * e); const l = Math.hypot(A[5], A[6], A[7], A[8]) || 1; c.q = [5, 6, 7, 8].map(k => A[k] / l); c.v = v; c.r = A; }
        c.stale = T - b[b.length - 1][1] > 6000; c.flags = c.r[17]; c.prop = p.prop = (p.prop + c.r[16] / 60 * 6.28318 * dt) % 6283.18; out.push(p);
      } return out;
    }
  };
  // Paint accents, indexed by the colour number sent over the network
  FS.PAINTS = [['Red', [.30, .018, .02]], ['Blue', [.02, .07, .34]], ['Green', [.02, .17, .05]], ['Orange', [.55, .14, .01]], ['Purple', [.16, .03, .28]], ['Teal', [.01, .20, .22]], ['Gold', [.46, .28, .03]], ['Black', [.015, .015, .018]]];
  addEventListener('pagehide', () => { try { N.ws && N.ws.readyState === 1 && N.ws.send('{"t":"z"}'); } catch (e) { } });
  FS.Net = N;
})();
