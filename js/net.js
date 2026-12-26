// Multiplayer client: connects to the relay, sends our state, and plays back the other pilots smoothly.
(function () {
  const { clamp, lerp } = FS, LIVE = 'wss://halden-flight-server.onrender.com', local = ['localhost', '127.0.0.1'].includes(location.hostname), BASE = local ? 'ws://localhost:8173' : LIVE, RATE = 100, DELAY = 170;
  const N = {
    base: BASE, state: 'off', msg: '', room: '', id: 0, players: new Map(), on: () => { }, off_: 0, ws: null, want: null, getState: null,
    status() { return fetch(BASE.replace(/^ws/, 'http') + '/status', { cache: 'no-store' }).then(r => r.json()); },
    connect(o) { N.disconnect(true); N.want = { ...o, t0: Date.now(), tries: 0 }; N.open(); },
    open() {
      const o = N.want; if (!o) return; N.state = 'connecting'; N.on('state'); let w; try { w = new WebSocket(BASE + '/ws'); } catch (e) { return N.retry(); } N.ws = w; const slow = setTimeout(() => { if (w.readyState === 0) w.close(); }, 25000);
      w.onopen = () => { w.send(JSON.stringify({ t: 'h', n: o.name, r: o.room, c: o.color, p: o.plane, e: o.env() })); };
      w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } N.recv(m); };
      w.onclose = e => { clearTimeout(slow); if (N.ws !== w) return; N.ws = null; clearInterval(N.timer); N.players.clear(); if (N.full) { N.full = false; N.want = null; N.state = 'off'; N.msg = 'That room is full (16 pilots). Try another code.'; return N.on('state'); } N.retry(); };
    },
    retry() { // a sleeping free server needs up to a minute to wake
      const o = N.want; if (!o) return; if (N.state === 'on') { o.t0 = Date.now(); o.tries = 0; N.lost = true; } if (Date.now() - o.t0 > 120000) { N.want = null; N.state = 'off'; N.msg = 'Could not reach the multiplayer server. Try again in a minute.'; return N.on('state'); }
      N.state = 'connecting'; N.on('state'); clearTimeout(N.rt); N.rt = setTimeout(N.open, Math.min(1000 * 1.6 ** o.tries++, 6000) * (.8 + Math.random() * .4));
    },
    disconnect(quiet) { N.want = null; clearTimeout(N.rt); clearInterval(N.timer); const w = N.ws; N.ws = null; if (w) w.close(); N.players.clear(); N.state = 'off'; N.msg = ''; N.lost = false; if (!quiet) N.on('state'); },
    recv(m) {
      if (m.t === 'i') { N.id = m.id; N.room = m.room; N.state = 'on'; N.msg = ''; N.off_ = Date.now() - m.now; N.players.clear(); m.p.forEach(N.add); clearInterval(N.timer); N.timer = setInterval(N.push, RATE); N.last = ''; N.on('welcome', { env: m.env, age: m.age, again: N.lost }); N.lost = false; N.on('state'); }
      else if (m.t === 'x') { N.full = true; }
      else if (m.t === 'j') { const had = N.players.has(m.id); N.add(m); if (!had) N.on('join', N.players.get(m.id)); N.on('state'); }
      else if (m.t === 'l') { const p = N.players.get(m.id); N.players.delete(m.id); if (p) N.on('leave', p); N.on('state'); }
      else if (m.t === 'w') { const now = Date.now(); for (const s of m.p) { const p = N.players.get(s[0]); if (!p) continue; N.off_ = Math.min(N.off_ + .6, now - s[1]); p.buf.push(s); if (p.buf.length > 20) p.buf.shift(); } }
    },
    add(m) { const o = N.players.get(m.id); N.players.set(m.id, { id: m.id, n: String(m.n), c: m.c | 0, p: m.p, buf: o ? o.buf : [], prop: 0, cur: null }); },
    push() { const w = N.ws; if (!w || w.readyState !== 1 || w.bufferedAmount > 8192 || !N.getState) return; const s = N.getState(); if (!s) return; const j = JSON.stringify({ t: 's', d: s }), now = Date.now(); if (j === N.last && now - N.lastT < 2000) return; N.last = j; N.lastT = now; w.send(j); },
    // state of every other pilot at the playback time
    sample(dt) {
      const T = Date.now() - N.off_ - DELAY, out = [];
      for (const p of N.players.values()) {
        const b = p.buf; if (!b.length) continue; let i = b.length - 1; while (i > 0 && b[i][1] > T) i--; const A = b[i], B = b[i + 1], c = p.cur = p.cur || {};
        const vel = s => [s[10], s[9], -s[11]], pos = s => [s[2], s[3], s[4]]; // east, north, up
        if (B && T >= A[1]) { const h = Math.max((B[1] - A[1]) / 1000, .001), t = clamp((T - A[1]) / 1000 / h, 0, 1), t2 = t * t, t3 = t2 * t, pa = pos(A), pb = pos(B), va = vel(A), vb = vel(B), jump = Math.hypot(pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]) > 120 + 400 * h; c.pos = jump ? pb : pa.map((x, k) => (2 * t3 - 3 * t2 + 1) * x + (t3 - 2 * t2 + t) * h * va[k] + (3 * t2 - 2 * t3) * pb[k] + (t3 - t2) * h * vb[k]); const s = A[5] * B[5] + A[6] * B[6] + A[7] * B[7] + A[8] * B[8] < 0 ? -1 : 1, q = [5, 6, 7, 8].map(k => lerp(A[k], B[k] * s, t)), l = Math.hypot(...q) || 1; c.q = q.map(x => x / l); c.v = va.map((x, k) => lerp(x, vb[k], t)); c.r = A.map((x, k) => k > 11 && k < 17 ? lerp(x, B[k], t) : x); }
        else { const e = clamp((T - A[1]) / 1000, 0, 1.2), v = vel(A); c.pos = pos(A).map((x, k) => x + v[k] * e); const l = Math.hypot(A[5], A[6], A[7], A[8]) || 1; c.q = [5, 6, 7, 8].map(k => A[k] / l); c.v = v; c.r = A; }
        c.stale = T - b[b.length - 1][1] > 6000; c.flags = c.r[17]; c.prop = p.prop = (p.prop + c.r[16] / 60 * 6.28318 * dt) % 6283.18; out.push(p);
      } return out;
    }
  };
  // Paint accents, indexed by the colour number sent over the network
  FS.PAINTS = [['Red', [.30, .018, .02]], ['Blue', [.02, .07, .34]], ['Green', [.02, .17, .05]], ['Orange', [.55, .14, .01]], ['Purple', [.16, .03, .28]], ['Teal', [.01, .20, .22]], ['Gold', [.46, .28, .03]], ['Black', [.015, .015, .018]]];
  FS.Net = N;
})();
