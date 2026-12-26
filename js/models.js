// Procedural geometry: aircraft exteriors, cockpit interiors, windsock. Body frame: x right, y up, z aft, metres, origin at CG.
(function () {
  const { v3 } = FS;
  class Mesh {
    constructor() { this.v = []; this.i = []; }
    vert(p, n, c, m, t) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], m / 10, t ? t[0] : 0, t ? t[1] : 0); return this.v.length / 12 - 1; }
    quad(a, b, c, d, col, m, uv) { const n = v3.norm(v3.cross(v3.sub(b, a), v3.sub(d, a))), k = [a, b, c, d].map((p, i) => this.vert(p, n, col, m, uv && uv[i])); this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); }
    box(c, s, col, m, R) { // centre, full size, optional rotation fn
      const f = R || (p => p), h = s.map(x => x / 2), P = (x, y, z) => { const q = f([x * h[0], y * h[1], z * h[2]]); return [q[0] + c[0], q[1] + c[1], q[2] + c[2]]; };
      for (const [a, b, cc, d] of [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]]) this.quad(P(...a), P(...b), P(...cc), P(...d), col, m);
    }
    loft(rings, col, m, caps = true) { // rings: arrays of points, closed loops
      const R = rings.length, K = rings[0].length, base = this.v.length / 12, ctr = rings.map(r => r.reduce((s, p) => v3.add(s, p), [0, 0, 0]).map(x => x / K));
      for (let r = 0; r < R; r++) for (let k = 0; k < K; k++) { const a = rings[Math.max(r - 1, 0)][k], b = rings[Math.min(r + 1, R - 1)][k], c = rings[r][(k + K - 1) % K], d = rings[r][(k + 1) % K]; let n = v3.norm(v3.cross(v3.sub(d, c), v3.sub(b, a))); if (v3.dot(n, v3.sub(rings[r][k], ctr[r])) < 0) n = n.map(x => -x); this.vert(rings[r][k], n, typeof col === 'function' ? col(rings[r][k]) : col, m); }
      for (let r = 0; r < R - 1; r++) for (let k = 0; k < K; k++) { const a = base + r * K + k, b = base + r * K + (k + 1) % K; this.i.push(a, b, b + K, a, b + K, a + K); }
      if (caps) for (const r of [0, R - 1]) { const n = v3.norm(v3.sub(ctr[r], ctr[r ? R - 2 : Math.min(1, R - 1)])), c0 = typeof col === 'function' ? col(ctr[r]) : col, c = this.vert(ctr[r], n, c0, m), b = this.v.length / 12; rings[r].forEach(p => this.vert(p, n, c0, m)); for (let k = 0; k < K; k++) this.i.push(c, b + k, b + (k + 1) % K); }
    }
    tube(a, b, ra, rb, col, m, K = 10, sq = 1) { const d = v3.norm(v3.sub(b, a)), u = v3.norm(v3.cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), w = v3.cross(d, u), ring = (p, r) => [...Array(K)].map((_, k) => { const t = k / K * 6.28318; return v3.add(p, v3.add(v3.scale(u, Math.cos(t) * r), v3.scale(w, Math.sin(t) * r * sq))); }); this.loft([ring(a, ra), ring(b, rb)], col, m); }
    lathe(axisP, prof, col, m, K = 18) { this.loft(prof.map(([x, r]) => [...Array(K)].map((_, k) => { const t = k / K * 6.28318; return [axisP[0] + x, axisP[1] + Math.cos(t) * r, axisP[2] + Math.sin(t) * r]; })), col, m); }
    data() { return { v: new Float32Array(this.v), i: new Uint32Array(this.i) }; }
  }
  const WHITE = [.70, .70, .68], RED = [.30, .018, .02], RUB = [.022, .022, .024], MET = [.45, .46, .48];
  const airfoil = (t, x) => 5 * t * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1015 * x ** 4), camber = x => x < .4 ? .02 / .16 * (.8 * x - x * x) : .02 / .36 * (.2 + .8 * x - x * x);
  // section between chord fractions x0..x1; orient: 'h' (wing) or 'v' (fin)
  function section(le, chord, x0, x1, t, orient, cam = 1, K = 9) { const P = []; const pt = (x, s) => { const y = cam * camber(x) + s * airfoil(t, x); return orient === 'h' ? [le[0], le[1] + y * chord, le[2] + x * chord] : [le[0] + y * chord, le[1], le[2] + x * chord]; }; for (let k = 0; k <= K; k++) { const u = k / K; P.push(pt(x0 + (x1 - x0) * (x0 === 0 ? 1 - Math.cos(u * Math.PI / 2) : u), 1)); } for (let k = K; k >= (x0 === 0 ? 1 : 0); k--) { const u = k / K; P.push(pt(x0 + (x1 - x0) * (x0 === 0 ? 1 - Math.cos(u * Math.PI / 2) : u), -1)); } return P; }
  const chordAt = x => x < 2.6 ? 1.63 : 1.63 - (x - 2.6) / 2.9 * .50, leAt = x => x < 2.6 ? -.46 : -.46 + (x - 2.6) / 2.9 * .16, yAt = x => .90 + (x - .5) * .030;
  const wingSec = (s, x, a, b, t = .125) => section([s * x, yAt(x), leAt(x)], chordAt(x), a, b, x > 5.3 ? t * .6 : t, 'h');

  function superRing(z, w, yT, yB, e, K = 28) { const c = (yT + yB) / 2, h = (yT - yB) / 2; return [...Array(K)].map((_, k) => { const t = k / K * 6.28318, C = Math.cos(t), S = Math.sin(t); return [w * Math.sign(C) * Math.pow(Math.abs(C), 2 / e), c + h * Math.sign(S) * Math.pow(Math.abs(S), 2 / e), z]; }); }

  const build = {}; build.c172 = function () {
    const parts = {}; const mk = n => parts[n] = parts[n] || new Mesh();
    // cowling (visible from the cockpit too) and cabin/tail cone
    const cowl = mk('cowl'); const cs = [[-2.08, .26, .13, -.20, 2.3], [-2.03, .37, .19, -.28, 2.6], [-1.85, .445, .245, -.38, 2.9], [-1.5, .50, .305, -.47, 3], [-1.15, .53, .345, -.54, 3.1], [-.93, .545, .37, -.57, 3.2]]; cowl.loft(cs.map(c => superRing(...c)), WHITE, 1, true);
    const hull = mk('hull'); const hs = [[-.93, .545, .37, -.57, 3.2], [-.80, .55, .46, -.58, 3.3], [-.5, .56, .68, -.59, 3.6], [-.14, .565, .90, -.60, 4], [.5, .565, .915, -.60, 4], [1.05, .55, .90, -.57, 4], [1.45, .49, .72, -.50, 3.4], [1.9, .42, .53, -.41, 2.9], [2.8, .30, .42, -.22, 2.5], [3.9, .18, .35, -.02, 2.3], [4.8, .08, .30, .12, 2.1], [5.05, .03, .27, .19, 2]]; hull.loft(hs.map(c => superRing(...c)), WHITE, 1);
    const sp = mk('spinner'); sp.loft([[-2.42, .01], [-2.36, .07], [-2.25, .12], [-2.10, .155]].map(([z, r]) => superRing(z, r, r - .02, -r - .02, 2, 16)), MET, 3);
    // wings
    const w = mk('wing'); for (const s of [-1, 1]) {
      const wc = p => Math.abs(p[0]) > 5.25 ? RED : WHITE;
      w.loft([.45, 1.5, 2.6].map(x => wingSec(s, x, 0, .72)), wc, 0); w.loft([2.6, 3.6, 4.6, 5.2].map(x => wingSec(s, x, 0, .76)), wc, 0); w.loft([5.2, 5.4, 5.5].map(x => wingSec(s, x, 0, 1)), wc, 0);
      w.loft([[s * .53, -.42, .02], [s * 2.55, .905, .10]].map(p => [[0, .022, -.07], [0, .03, 0], [0, .015, .07], [0, -.015, .07], [0, -.03, 0], [0, -.022, -.07]].map(q => v3.add(p, q))), WHITE, 0);
      const fl = mk(s < 0 ? 'flapL' : 'flapR'); fl.loft([.62, 1.6, 2.58].map(x => wingSec(s, x, .725, 1)), WHITE, 0);
      const ai = mk(s < 0 ? 'ailL' : 'ailR'); ai.loft([2.62, 3.9, 5.18].map(x => wingSec(s, x, .765, 1)), WHITE, 0);
      w.box([s * 5.5, yAt(5.5) + .03, -.05], [.05, .05, .13], s < 0 ? [.6, .02, .02] : [.02, .5, .06], 0);
    }
    w.box([0, .955, .32], [1.0, .06, 1.35], WHITE, 0);
    // tail
    const t = mk('tail'); const hz = (x, a, b) => section([x, .235, 4.02 + Math.abs(x) * .10], 1.08 - Math.abs(x) * .16, a, b, .09, 'h', 0); t.loft([-1.7, -.05, .05, 1.7].map(x => hz(x, 0, .58)), WHITE, 0);
    const fz = (y, a, b) => { const k = (y - .28) / 1.22; return section([0, y, 3.62 + k * .98], 1.45 - k * .62, a, b, .085, 'v', 0); }; t.loft([.26, .8, .995, 1.005, 1.5].map(y => fz(y, 0, .60)), p => p[1] > 1.0 ? RED : WHITE, 0); t.loft([[0, .37, 2.7], [0, .52, 3.75]].map((p, i) => [[-.012 - i * .03, 0, .02], [0, .02 + i * .05, 0], [.012 + i * .03, 0, .02], [.03 + i * .02, -.2, .1], [-.03 - i * .02, -.2, .1]].map(q => v3.add(p, q))), WHITE, 0);
    mk('elev').loft([-1.7, -.05, .05, 1.7].map(x => hz(x, .59, 1)), WHITE, 0); mk('rud').loft([.30, .8, .995, 1.005, 1.48].map(y => fz(y, .61, 1)), p => p[1] > 1.0 ? RED : WHITE, 0);
    // gear
    const g = mk('gear'); for (const s of [-1, 1]) g.tube([s * .42, -.50, .30], [s * 1.17, -1.0, .36], .055, .035, WHITE, 0, 8, .45);
    g.tube([0, -.40, -1.28], [0, -.90, -1.34], .045, .04, MET, 3); const wheel = (n, r, wd) => { const m = mk(n); m.lathe([0, 0, 0], [[-wd * .5, r * .55], [-wd * .5, r * .86], [-wd * .3, r], [wd * .3, r], [wd * .5, r * .86], [wd * .5, r * .55]], RUB, 2, 20); m.lathe([0, 0, 0], [[-wd * .52, r * .1], [-wd * .52, r * .5], [wd * .52, r * .5], [wd * .52, r * .1]], MET, 3, 10); }; wheel('wheel', .215, .15); wheel('nwheel', .18, .13);
    const nf = mk('nfork'); nf.box([-.1, .09, 0], [.02, .26, .05], MET, 3); nf.box([.1, .09, 0], [.02, .26, .05], MET, 3); nf.box([0, .21, 0], [.22, .03, .06], MET, 3);
    const sprof = (m, c, L) => { m.loft([-1, -.75, -.3, .2, .6, .9, 1].map((u, i) => { const h = [.02, .10, .15, .15, .11, .05, .01][i], wd = [.01, .07, .105, .105, .07, .03, .005][i]; return superRing(c[2] + u * L, wd, c[1] + h, c[1] - h * .7, 2.4, 14).map(p => [p[0] + c[0], p[1], p[2]]); }), WHITE, 0); }; const pm = mk('pants'); for (const s of [-1, 1]) sprof(pm, [s * 1.24, -.99, .40], .42); const pn = mk('npant'); sprof(pn, [0, .03, .04], .36);
    // propeller blades and blur disc
    const p = mk('prop'); for (const s of [1, -1]) p.loft([[.10, .05, .035, .9], [.3, .07, .028, .75], [.6, .075, .018, .5], [.88, .06, .010, .36], [.965, .03, .005, .3]].map(([r, c, th, a]) => [[-c, 0], [0, th], [c, 0], [0, -th]].map(([u, q]) => [s * (u * Math.cos(a) - q * Math.sin(a)), s * r, u * Math.sin(a) + q * Math.cos(a)])), q => Math.abs(q[1]) > .86 ? [.7, .55, .08] : [.04, .04, .045], 2);
    const d = mk('disc'); { const n = [0, 0, -1], c0 = d.vert([0, 0, 0], n, RUB, 2), K = 48; for (let k = 0; k <= K; k++) d.vert([Math.cos(k / K * 6.28318), Math.sin(k / K * 6.28318), 0], n, RUB, 2); for (let k = 0; k < K; k++) d.i.push(c0, c0 + k + 1, c0 + k + 2); }
    const an = mk('misc'); an.tube([.1, .96, .7], [.1, 1.28, .95], .008, .004, RUB, 2, 5); an.tube([0, 1.5, 4.72], [0, 1.58, 4.74], .035, .025, [.5, .02, .02], 0, 8);
    return parts;
  };
  // Where moving parts pivot, and where lights sit. C172 values; others override.
  const M172 = { prop: [0, -.02, -2.17], flap: [1.6, .90, .72, .20, -.04], ail: [3.9, .965, .76, 0], elev: [.235, 4.72, 28, 23], rud: [.9, 4.98, .25], wheels: [[-1.24, -1.005, .36, 1, 'wheel'], [1.24, -1.005, .36, 2, 'wheel']], nose: [0, -1.04, -1.33, 0], tips: [5.56, 1.06, -.05], tail: [0, .26, 5.1], beacon: [0, 1.62, 4.74], lamp: [-2.6, .93, -.5], fp: ['cowl', 'spinner', 'wing'], ext: ['hull', 'tail', 'misc', 'gear', 'pants'] };

  // --- tools for the other aircraft
  const GLASS = [.010, .012, .015], secAt = (secs, z) => { let i = 0; while (i < secs.length - 2 && z > secs[i + 1][0]) i++; const a = secs[i], b = secs[i + 1], t = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0]))); return a.map((v, k) => v + (b[k] - v) * t); };
  const surf = (secs, z, t) => { const [, w, yT, yB, e] = secAt(secs, z), c = (yT + yB) / 2, h = (yT - yB) / 2, C = Math.cos(t), S = Math.sin(t); return [w * Math.sign(C) * Math.pow(Math.abs(C), 2 / e), c + h * Math.sign(S) * Math.pow(Math.abs(S), 2 / e), z]; };
  const angY = (secs, z, y) => { const [, , yT, yB, e] = secAt(secs, z), k = Math.max(-1, Math.min(1, (y - (yT + yB) / 2) / ((yT - yB) / 2))); return Math.asin(Math.sign(k) * Math.pow(Math.abs(k), e / 2)); };
  // glass or paint patch lying on a fuselage; corners are [z, angle] in order around the patch
  function patch(m, secs, q, col, mat, off = .007, N = 8) { const P = [], base = m.v.length / 12; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const u = i / N, v = j / N, f = k => (q[0][k] * (1 - u) + q[1][k] * u) * (1 - v) + (q[3][k] * (1 - u) + q[2][k] * u) * v; P.push([f(0), f(1)]); } for (const [z, t] of P) { const a = surf(secs, z, t), b = surf(secs, z, t + .02), c = surf(secs, z + .02, t); let n = v3.norm(v3.cross(v3.sub(b, a), v3.sub(c, a))); const [, , yT, yB] = secAt(secs, z); if (v3.dot(n, [a[0], a[1] - (yT + yB) / 2, 0]) < 0) n = n.map(x => -x); m.vert(v3.add(a, v3.scale(n, off)), n, col, mat); } for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = base + j * (N + 1) + i; m.i.push(k, k + 1, k + N + 2, k, k + N + 2, k + N + 1); } }
  const sidePatch = (m, secs, c, col, mat, off) => { for (const s of [0, 1]) patch(m, secs, c.map(([z, y]) => { const a = angY(secs, z, y); return [z, s ? Math.PI - a : a]; }), col, mat, off); };
  const body = (m, secs, col, mat, sub = 3) => { const R = []; for (let i = 0; i < secs.length - 1; i++) for (let k = 0; k < sub; k++) { const z = secs[i][0] + (secs[i + 1][0] - secs[i][0]) * k / sub, q = secAt(secs, z); R.push(superRing(z, q[1], q[2], q[3], q[4], 32)); } const e = secs[secs.length - 1]; R.push(superRing(...e, 32)); m.loft(R, col, mat); };
  // tapered wing or tail surface with separate control surfaces. o: { half, x0, le(x), ch(x), y(x), t }
  function wingSet(mk, o) {
    const sec = (s, x, a, b) => section([s * x, o.y(x), o.le(x)], o.ch(x), a, b, o.t * (x > o.half - .06 ? .5 : 1), 'h', o.cam ?? 1), w = mk('wing'), lin = (a, b, n) => [...Array(n + 1)].map((_, i) => a + (b - a) * i / n);
    for (const s of [-1, 1]) { const cuts = []; if (o.flap) cuts.push([o.flap[0], o.flap[1], o.flap[2], s < 0 ? 'flapL' : 'flapR']); cuts.push([o.ail[0], o.ail[1], o.ail[2], s < 0 ? 'ailL' : 'ailR']); let x = o.x0; for (const [a, b, f, n] of cuts) { if (a > x + .01) w.loft(lin(x, a, 2).map(q => sec(s, q, 0, 1)), o.col, 0); w.loft(lin(a, b, 4).map(q => sec(s, q, 0, f)), o.col, 0); mk(n).loft(lin(a + .015, b - .015, 3).map(q => sec(s, q, f + .005, 1)), o.colC || o.col, 0); x = b; } w.loft([x, (x + o.half) / 2, o.half - .05, o.half].map(q => sec(s, q, 0, 1)), o.tip || o.col, 0); w.box([s * (o.half + .01), o.y(o.half) + .01, o.le(o.half) + o.ch(o.half) * .3], [.04, .045, .12], s < 0 ? [.6, .02, .02] : [.02, .5, .06], 0); }
  }
  function tailSet(mk, h, f, col, tip) { // h: { half, y, le, ch, cut } f: { y0, y1, le, ch, cut }
    const T = mk('tail'), hs = (x, a, b) => section([x, h.y, h.le(Math.abs(x))], h.ch(Math.abs(x)), a, b, .09, 'h', 0), X = [-h.half, -h.half * .5, -.04, .04, h.half * .5, h.half]; T.loft(X.map(x => hs(x, 0, h.cut)), col, 0); mk('elev').loft(X.map(x => hs(x, h.cut + .005, 1)), col, 0);
    const fs = (y, a, b) => section([0, y, f.le(y)], f.ch(y), a, b, .085, 'v', 0), ym = f.y0 + (f.y1 - f.y0) * .55, Y = [f.y0, (f.y0 + ym) / 2, ym - .005, ym + .005, f.y1], fc = p => p[1] > ym ? tip : col; T.loft(Y.map(y => fs(y, 0, f.cut)), fc, 0); mk('rud').loft(Y.map(y => fs(y, f.cut + .005, 1)), fc, 0);
  }
  const wheelPart = (m, r, wd) => { m.lathe([0, 0, 0], [[-wd * .5, r * .55], [-wd * .5, r * .86], [-wd * .3, r], [wd * .3, r], [wd * .5, r * .86], [wd * .5, r * .55]], RUB, 2, 20); m.lathe([0, 0, 0], [[-wd * .52, r * .1], [-wd * .52, r * .5], [wd * .52, r * .5], [wd * .52, r * .1]], MET, 3, 10); };
  function propSet(mk, R, blades, hub, col = [.04, .04, .045]) { const p = mk('prop'), k = R / .965; for (let b = 0; b < blades; b++) { const A = b / blades * 6.28318, ca = Math.cos(A), sa = Math.sin(A); p.loft([[.10, .05, .035, .9], [.3, .075, .028, .75], [.6, .08, .018, .5], [.88, .062, .010, .36], [.965, .03, .005, .3]].map(([r0, c, th, a]) => [[-c, 0], [0, th], [c, 0], [0, -th]].map(([u, q]) => { const x = u * Math.cos(a) - q * Math.sin(a), y = r0 * k; return [x * ca - y * sa, x * sa + y * ca, u * Math.sin(a) + q * Math.cos(a)]; })), q => Math.hypot(q[0], q[1]) > .86 * k ? [.7, .7, .68] : col, 2); }
    const sp = mk('spinner'); sp.loft([[-.30 * hub, .01], [-.24 * hub, .055 * hub], [-.10 * hub, .115 * hub], [.06, .15 * hub]].map(([z, r0]) => superRing(z, r0, r0, -r0, 2, 18)), MET, 3); const d = mk('disc'), n = [0, 0, -1], c0 = d.vert([0, 0, 0], n, RUB, 2), K = 48; for (let i = 0; i <= K; i++) d.vert([Math.cos(i / K * 6.28318) * R, Math.sin(i / K * 6.28318) * R, 0], n, RUB, 2); for (let i = 0; i < K; i++) d.i.push(c0, c0 + i + 1, c0 + i + 2); }
  const moved = (m, d) => { for (let i = 0; i < m.v.length; i += 12) { m.v[i] += d[0]; m.v[i + 1] += d[1]; m.v[i + 2] += d[2]; } };
  const kit = () => { const parts = {}; return [parts, n => parts[n] = parts[n] || new Mesh()]; }, ACC = RED;

  build.cub = function () {
    const [parts, mk] = kit(), YL = [.60, .33, .012], S = [[-1.42, .25, .20, -.34, 2.4], [-1.32, .33, .27, -.42, 2.8], [-1.0, .36, .33, -.50, 3.2], [-.62, .37, .42, -.55, 3.6], [-.30, .37, .88, -.56, 4.2], [.55, .37, .92, -.55, 4.2], [1.15, .35, .80, -.47, 3.8], [2.0, .27, .55, -.34, 3.4], [3.2, .17, .38, -.14, 3], [4.55, .04, .26, .02, 2.4]];
    body(mk('cowl'), S.slice(0, 3), YL, 0); body(mk('hull'), S.slice(2), YL, 0); const g = mk('glass'); sidePatch(g, S, [[-.42, .40], [.62, .40], [.70, .80], [-.28, .80]], GLASS, 6); sidePatch(g, S, [[.72, .42], [1.05, .46], [.98, .74], [.78, .80]], GLASS, 6); patch(g, S, [[-.60, .62], [-.30, 1.05], [-.30, Math.PI - 1.05], [-.60, Math.PI - .62]], GLASS, 6);
    const c = mk('cowl'); for (const s of [-1, 1]) for (const z of [-1.24, -.98]) c.box([s * .43, .02, z], [.22, .17, .17], [.05, .05, .055], 2); sidePatch(mk('hull'), S, [[-.6, -.02], [3.9, .13], [3.9, .19], [-.6, .10]], ACC, 0, .004); 
    wingSet(mk, { half: 5.37, x0: .30, le: x => -.42 + Math.max(0, x - 4.9) * .55, ch: x => 1.60 - Math.max(0, x - 4.9) * 1.1, y: x => .93 + x * .016, t: .13, col: YL, ail: [2.7, 4.9, .76] }); mk('wing').box([0, .955, .32], [.8, .05, 1.4], YL, 0);
    for (const s of [-1, 1]) for (const z of [-.10, .72]) mk('wing').tube([s * .37, -.46, .18], [s * 2.75, .95, z], .021, .021, YL, 0, 8, 1.9);
    tailSet(mk, { half: 1.45, y: .22, le: x => 3.72 + x * x * .22, ch: x => 1.08 - x * x * .30, cut: .52 }, { y0: .20, y1: 1.22, le: y => 3.95 + (y - .2) * (y - .2) * .42, ch: y => .98 - (y - .2) * (y - .2) * .48, cut: .42 }, YL, YL);
    const ge = mk('gear'); for (const s of [-1, 1]) { ge.tube([s * .30, -.50, -.62], [s * .84, -1.03, -.42], .024, .022, YL, 0, 8); ge.tube([s * .30, -.50, -.05], [s * .84, -1.03, -.42], .024, .022, YL, 0, 8); ge.tube([0, -.72, -.38], [s * .84, -1.03, -.42], .018, .018, YL, 0, 6); } ge.tube([0, .02, 4.2], [0, -.26, 4.32], .016, .014, MET, 3, 6);
    wheelPart(mk('wheel'), .25, .17); wheelPart(mk('nwheel'), .08, .05); propSet(mk, .915, 2, .5, [.24, .10, .03]); return parts;
  };
  build.sr22 = function () {
    const [parts, mk] = kit(), S = [[-2.12, .28, .08, -.24, 2.2], [-2.05, .40, .16, -.34, 2.4], [-1.75, .50, .25, -.44, 2.6], [-1.25, .575, .33, -.52, 2.7], [-.95, .60, .40, -.55, 2.7], [-.35, .625, .78, -.57, 2.5], [.25, .63, .90, -.57, 2.4], [.95, .60, .80, -.53, 2.4], [1.7, .47, .56, -.42, 2.3], [2.8, .28, .38, -.22, 2.2], [4.0, .15, .30, -.02, 2.1], [4.95, .03, .22, .12, 2]];
    body(mk('cowl'), S.slice(0, 5), WHITE, 0); body(mk('hull'), S.slice(4), WHITE, 0); const g = mk('glass'); patch(g, S, [[-.92, .58], [-.34, .72], [-.34, Math.PI - .72], [-.92, Math.PI - .58]], GLASS, 6); sidePatch(g, S, [[-.62, .34], [.30, .32], [.30, .70], [-.22, .64]], GLASS, 6); sidePatch(g, S, [[.38, .32], [1.15, .36], [.98, .60], [.38, .70]], GLASS, 6);
    const h = mk('hull'); sidePatch(h, S, [[-.9, -.02], [4.4, .13], [4.4, .19], [-.9, .13]], ACC, 0, .004); sidePatch(h, S, [[-.9, -.07], [4.4, .10], [4.4, .115], [-.9, -.045]], [.02, .02, .025], 0, .004); sidePatch(mk('cowl'), S, [[-2.0, -.10], [-.95, -.02], [-.95, .13], [-2.0, .0]], ACC, 0, .004); mk('cowl').box([0, -.18, -2.07], [.44, .09, .06], [.01, .01, .01], 2);
    wingSet(mk, { half: 5.84, x0: .50, le: x => -.48 + x * .045, ch: x => 1.52 - x * .115, y: x => -.44 + x * .078, t: .15, col: WHITE, tip: ACC, flap: [.72, 3.0, .74], ail: [3.05, 5.3, .77] });
    tailSet(mk, { half: 1.95, y: .22, le: x => 3.95 + x * .10, ch: x => .98 - x * .17, cut: .60 }, { y0: .20, y1: 1.62, le: y => 3.55 + (y - .2) * .72, ch: y => 1.35 - (y - .2) * .46, cut: .66 }, WHITE, ACC);
    const ge = mk('gear'); for (const s of [-1, 1]) ge.tube([s * 1.45, -.36, .36], [s * 1.62, -.92, .40], .05, .035, WHITE, 0, 8, .6); ge.tube([0, -.42, -1.45], [0, -.86, -1.60], .035, .03, WHITE, 0, 8); wheelPart(mk('wheel'), .19, .14); wheelPart(mk('nwheel'), .165, .12);
    const pod = (m, c, L) => m.loft([-1, -.75, -.3, .2, .6, .9, 1].map((u, i) => { const hh = [.02, .11, .165, .165, .12, .05, .01][i], wd = [.01, .07, .105, .105, .07, .03, .005][i]; return superRing(c[2] + u * L, wd, c[1] + hh, c[1] - hh * .55, 2.3, 14).map(p => [p[0] + c[0], p[1], p[2]]); }), WHITE, 0); for (const s of [-1, 1]) pod(mk('pants'), [s * 1.62, -.96, .44], .48); pod(mk('npant'), [0, .02, .04], .40); propSet(mk, .99, 3, 1.05); return parts;
  };
  build.extra = function () {
    const [parts, mk] = kit(), S = [[-1.92, .30, .14, -.30, 2.2], [-1.84, .42, .24, -.42, 2.4], [-1.4, .47, .31, -.50, 2.6], [-.85, .47, .37, -.54, 2.6], [-.3, .45, .42, -.54, 2.6], [.5, .43, .46, -.52, 2.6], [1.3, .37, .46, -.44, 2.6], [2.4, .25, .38, -.28, 2.5], [3.6, .12, .26, -.08, 2.3], [4.35, .03, .20, .04, 2]];
    body(mk('cowl'), S.slice(0, 4), WHITE, 0); body(mk('hull'), S.slice(3), WHITE, 0); const C = [[-.62, .02, .40, .36, 2], [-.42, .20, .62, .34, 2], [-.05, .30, .84, .34, 2.1], [.45, .33, .93, .34, 2.1], [.95, .29, .84, .34, 2.1], [1.45, .16, .62, .36, 2], [1.75, .02, .46, .40, 2]]; body(mk('glass'), C, GLASS, 6); const h = mk('hull'); h.box([0, .36, .35], [.70, .10, 1.7], [.03, .03, .035], 2);
    for (const [z0, z1, y0, y1] of [[.6, 1.5, -.40, .28], [1.75, 2.5, -.24, .30], [2.75, 3.4, -.10, .24]]) sidePatch(h, S, [[z0, y0], [z0 + .42, y0], [z1 + .32, y1], [z1 - .10, y1]], ACC, 0, .004); sidePatch(mk('cowl'), S, [[-1.78, -.22], [-.86, -.12], [-.86, .12], [-1.78, .06]], ACC, 0, .004); mk('cowl').box([0, -.10, -1.90], [.50, .13, .06], [.01, .01, .01], 2);
    wingSet(mk, { half: 4.0, x0: .46, le: x => -.62 + x * .16, ch: x => 1.92 - x * .27, y: x => -.10 + x * .004, t: .15, cam: 0, col: WHITE, tip: ACC, ail: [.62, 3.85, .72] }); { const w = mk('wing'); for (const s of [-1, 1]) for (const x of [1.4, 2.1, 2.8]) w.box([s * x, .055, .05 + x * .02], [.34, .012, .85], ACC, 0); }
    tailSet(mk, { half: 1.6, y: .14, le: x => 3.30 + x * .20, ch: x => 1.0 - x * .18, cut: .48 }, { y0: .14, y1: 1.32, le: y => 3.35 + (y - .1) * .42, ch: y => 1.22 - (y - .1) * .36, cut: .42 }, WHITE, ACC);
    const ge = mk('gear'); for (const s of [-1, 1]) ge.tube([s * .30, -.50, -.50], [s * .84, -1.0, -.42], .055, .035, WHITE, 0, 8, .4); ge.tube([0, -.02, 3.75], [0, -.20, 3.92], .014, .012, MET, 3, 6); wheelPart(mk('wheel'), .18, .13); wheelPart(mk('nwheel'), .07, .05); propSet(mk, 1.0, 3, 1.1); return parts;
  };
  build.cj1 = function () {
    const [parts, mk] = kit(), S = [[-5.95, .03, -.12, -.22, 2], [-5.75, .20, .02, -.38, 2], [-5.2, .43, .20, -.60, 2.1], [-4.55, .62, .34, -.74, 2.2], [-3.95, .72, .80, -.80, 2.2], [-3.3, .78, .94, -.82, 2.2], [1.6, .78, .94, -.80, 2.2], [2.8, .66, .90, -.60, 2.2], [4.2, .38, .78, -.18, 2.1], [5.5, .12, .66, .28, 2], [6.05, .03, .58, .42, 2]];
    body(mk('cowl'), S.slice(0, 4), WHITE, 0); body(mk('hull'), S.slice(3), WHITE, 0); const g = mk('glass'); patch(g, S, [[-4.42, .62], [-3.72, .80], [-3.72, 1.53], [-4.42, 1.52]], GLASS, 6); patch(g, S, [[-4.42, Math.PI - .62], [-3.72, Math.PI - .80], [-3.72, Math.PI - 1.53], [-4.42, Math.PI - 1.52]], GLASS, 6); sidePatch(g, S, [[-4.10, .32], [-3.42, .30], [-3.42, .66], [-3.80, .62]], GLASS, 6); for (let i = 0; i < 6; i++) { const z = -2.3 + i * .72; sidePatch(g, S, [[z, .20], [z + .34, .20], [z + .34, .56], [z, .56]], GLASS, 6); }
    const h = mk('hull'); sidePatch(h, S, [[-4.5, -.16], [5.2, .34], [5.2, .42], [-4.5, .0]], ACC, 0, .005); sidePatch(h, S, [[-4.5, -.24], [5.2, .28], [5.2, .30], [-4.5, -.20]], [.02, .025, .05], 0, .005); sidePatch(mk('cowl'), S, [[-5.7, -.24], [-4.56, -.17], [-4.56, .0], [-5.7, -.16]], ACC, 0, .005);
    wingSet(mk, { half: 7.13, x0: .60, le: x => -.95 + x * .10, ch: x => 2.55 - x * .245, y: x => -.62 + x * .085, t: .13, col: WHITE, tip: ACC, flap: [.95, 4.3, .74], ail: [4.35, 6.7, .76] });
    { const T = mk('tail'), hs = (x, a, b) => section([x, 3.02, 5.62 + Math.abs(x) * .30], 1.30 - Math.abs(x) * .22, a, b, .09, 'h', 0), X = [-2.8, -1.4, -.05, .05, 1.4, 2.8]; T.loft(X.map(x => hs(x, 0, .66)), WHITE, 0); mk('elev').loft(X.map(x => hs(x, .665, 1)), WHITE, 0); const fs = (y, a, b) => section([0, y, 3.55 + (y - .7) * .88], 2.45 - (y - .7) * .42, a, b, .10, 'v', 0), Y = [.62, 1.5, 1.995, 2.005, 3.06], fc = p => p[1] > 2 ? ACC : WHITE; T.loft(Y.map(y => fs(y, 0, .72)), fc, 0); mk('rud').loft([.95, 1.5, 1.995, 2.005, 2.90].map(y => fs(y, .725, 1)), fc, 0); }
    const n = mk('tail'); for (const s of [-1, 1]) { const at = q => q.map(p => [p[0] + s * 1.28, p[1] + .56, p[2]]); n.loft([[1.30, .30], [1.36, .345], [1.7, .385], [2.5, .38], [3.2, .29], [3.45, .235]].map(([z, r0]) => at(superRing(z, r0, r0, -r0, 2, 22))), p => p[2] < 1.38 ? MET : WHITE, 0); n.loft([[1.33, .27], [1.60, .24]].map(([z, r0]) => at(superRing(z, r0, r0, -r0, 2, 20))), [.012, .012, .014], 2); n.loft([[3.30, .19], [3.58, .15]].map(([z, r0]) => at(superRing(z, r0, r0, -r0, 2, 18))), [.03, .03, .032], 2); n.box([s * .92, .56, 2.35], [.45, .10, 1.2], WHITE, 0); }
    const ge = mk('gearL'); ge.tube([-1.95, -.42, .50], [-1.95, -1.12, .50], .055, .05, MET, 3, 8); const gr = mk('gearR'); gr.tube([1.95, -.42, .50], [1.95, -1.12, .50], .055, .05, MET, 3, 8); mk('gearN').tube([0, -.55, -4.1], [0, -1.15, -4.1], .045, .04, MET, 3, 8); wheelPart(mk('wheel'), .26, .19); wheelPart(mk('nwheel'), .21, .13); return parts;
  };
  const metas = { c172: M172,
    cub: { ...M172, prop: [0, -.05, -1.52], flap: null, ail: [3.8, .985, .80, .016], elev: [.22, 4.29, 27, 27], rud: [.7, 4.42, .1], wheels: [[-.92, -1.03, -.42, 1, 'wheel'], [.92, -1.03, -.42, 2, 'wheel']], nose: [0, -.30, 4.30, 0], tips: [5.40, 1.02, .1], tail: [0, .3, 5.0], beacon: [0, 1.0, .3], lamp: null, ext: ['hull', 'glass', 'tail', 'gear'] },
    sr22: { ...M172, prop: [0, -.06, -2.20], flap: [1.86, -.30, .62, .10, -.03], ail: [4.2, -.12, .55, .078], elev: [.22, 4.58, 25, 20], rud: [.9, 4.72, .28], wheels: [[-1.62, -.97, .40, 1, 'wheel'], [1.62, -.97, .40, 2, 'wheel']], nose: [0, -.995, -1.62, 0], tips: [5.88, .03, .0], tail: [0, 1.55, 5.3], beacon: [0, 1.70, 4.95], lamp: [0, -.15, -2.1], ext: ['hull', 'glass', 'tail', 'gear', 'pants'] },
    extra: { ...M172, prop: [0, -.03, -2.0], flap: null, ail: [2.2, -.09, .67, 0], elev: [.14, 3.82, 30, 30], rud: [.7, 3.98, .15], wheels: [[-.90, -1.04, -.42, 1, 'wheel'], [.90, -1.04, -.42, 2, 'wheel']], nose: [0, -.23, 3.90, 0], tips: [4.02, -.08, .1], tail: [0, 1.25, 4.6], beacon: [0, .97, .45], lamp: null, ext: ['hull', 'glass', 'tail', 'gear'] },
    cj1: { ...M172, prop: null, flap: [2.6, -.42, .90, .16, -.05], ail: [5.5, -.17, .70, .085], elev: [3.02, 6.55, 20, 15], rud: [1.9, 6.0, .85], wheels: [[-1.95, -1.12, .50, 1, 'wheel', 'gearL'], [1.95, -1.12, .50, 2, 'wheel', 'gearR']], nose: [0, -1.17, -4.1, 0, 'gearN'], tips: [7.16, .0, .1], tail: [0, 3.02, 6.95], beacon: [0, 1.0, .5], lamp: [-1.9, -.5, -.9], fp: ['cowl', 'wing'], ext: ['hull', 'glass', 'tail'] } };
  FS.buildAircraft = id => { const m = metas[id] || M172, parts = (build[id] || build.c172)(); if (id !== 'c172' && m.prop) moved(parts.spinner, m.prop); return { parts, meta: m }; };

  // Cockpit interior. Panel canvas maps to a 1.06 x 0.53 m board.
  FS.PANEL = { x0: -.53, x1: .53, y0: -.147, y1: .383, z: -.85 }; 
  FS.buildCockpit = function (kind = 'side', roof = 'high') {
    const parts = {}, mk = n => parts[n] = new Mesh(), P = FS.PANEL; const DK = [.032, .033, .036], GR = [.17, .165, .155], LG = [.27, .26, .245], BL = [.012, .012, .013];
    const pn = mk('panel'); pn.quad([P.x0, P.y0, P.z + .03], [P.x1, P.y0, P.z + .03], [P.x1, P.y1, P.z], [P.x0, P.y1, P.z], [1, 1, 1], 4, [[0, 1], [1, 1], [1, 0], [0, 0]]);
    if (kind === 'tandem') { // narrow single-seat cockpit: instruments only, control stick, no radio stack
      const t = parts.panel = new Mesh(), u0 = 112 / 2048, u1 = 1078 / 2048, hw = (u1 - u0) * 1.06 / 2; t.quad([-hw, P.y0, P.z + .03], [hw, P.y0, P.z + .03], [hw, P.y1, P.z], [-hw, P.y1, P.z], [1, 1, 1], 4, [[u0, 1], [u1, 1], [u1, 0], [u0, 0]]);
      const c = mk('interior'), gx = [-.40, -.33, -.22, 0, .22, .33, .40], gy = [.30, .355, .395, .412, .395, .355, .30]; for (let k = 0; k < 6; k++) { const a = [gx[k], gy[k], -.80], b = [gx[k + 1], gy[k + 1], -.80], e = [gx[k + 1], gy[k + 1] - .01, -1.12], f = [gx[k], gy[k] - .01, -1.12]; c.quad(a, b, e, f, BL, 5); c.quad([a[0], a[1] - .016, a[2]], [b[0], b[1] - .016, b[2]], b, a, BL, 5); c.quad([a[0], a[1] - .016, a[2]], [b[0], b[1] - .016, b[2]], [b[0], b[1] - .016, P.z - .01], [a[0], a[1] - .016, P.z - .01], BL, 5); }
      c.box([0, .08, P.z - .035], [.80, .60, .03], DK, 5); c.box([0, -.40, P.z - .06], [.8, .5, .04], DK, 5); c.box([0, -.58, 0], [.8, .02, 2.2], [.06, .06, .065], 5); c.box([0, -.20, .16], [.42, .12, .46], [.10, .06, .04], 5); c.box([0, .16, .42], [.44, .66, .09], [.12, .07, .05], 5); c.box([0, .1, .75], [.8, .9, .03], GR, 5);
      const y = roof === 'high' ? .22 : .30; for (const s of [-1, 1]) { c.box([s * .40, (y - .58) / 2, -.12], [.03, y + .58, 1.75], roof === 'high' ? [.42, .24, .02] : GR, 5); c.box([s * .392, y, -.12], [.05, .035, 1.75], LG, 5); if (roof === 'high') { c.tube([s * .375, .28, -.86], [s * .36, .93, -.34], .013, .013, LG, 5, 8); c.tube([s * .375, .24, .30], [s * .36, .93, .30], .013, .013, LG, 5, 8); c.box([s * .36, .92, .1], [.05, .03, 1.0], LG, 5); } } if (roof === 'high') { c.box([0, .94, .42], [.76, .02, 1.1], [.42, .24, .02], 5); c.tube([-.36, .93, -.34], [.36, .93, -.34], .013, .013, LG, 5, 8); c.tube([-.36, .93, -.34], [.36, .93, .30], .009, .009, LG, 5, 6); c.tube([.36, .93, -.34], [-.36, .93, .30], .009, .009, LG, 5, 6); }
      const kn = (n, col) => { const m = mk(n); m.tube([0, -.06, 0], [0, .03, 0], .006, .006, MET, 3, 8); m.tube([0, .03, 0], [0, .065, 0], .016, .015, col, 2, 14); }; kn('knobT', [.02, .02, .02]); kn('knobM', [.35, .015, .015]); kn('knobP', [.02, .06, .32]); const st = mk('stick'); st.tube([0, 0, 0], [0, .34, .02], .013, .012, MET, 3, 8); st.tube([0, .30, .018], [0, .43, .026], .019, .017, BL, 2, 10); return parts;
    }
    const c = mk('interior');
    // glareshield with a rolled lip, curving down at the sides
    const gx = [-.555, -.50, -.40, 0, .40, .50, .555], gy = [.330, .375, .400, .412, .400, .375, .330]; for (let k = 0; k < gx.length - 1; k++) { const a = [gx[k], gy[k], -.800], b = [gx[k + 1], gy[k + 1], -.800], e = [gx[k + 1] * .98, gy[k + 1] - .012, -1.06], f = [gx[k] * .98, gy[k] - .012, -1.06]; c.quad(a, b, e, f, BL, 5); c.quad([a[0], a[1] - .014, a[2] + .003], [b[0], b[1] - .014, b[2] + .003], b, a, BL, 5); c.quad([a[0], a[1] - .015, a[2]], [b[0], b[1] - .015, b[2]], [b[0], b[1] - .015, P.z], [a[0], a[1] - .015, P.z], BL, 5); }
    c.box([0, P.y0 - .06, P.z + .05], [1.08, .12, .04], DK, 5); c.box([0, -.30, P.z - .06], [1.12, .56, .04], DK, 5);
    for (const s of [-1, 1]) {
      c.loft([[s * .545, .345, -.86], [s * .515, .905, -.20]].map(p => [[-.017, 0, -.022], [.017, 0, -.022], [.017, 0, .022], [-.017, 0, .022]].map(q => v3.add(p, q))), LG, 5); // windshield post
      c.box([s * .553, -.13, -.16], [.03, .92, 1.6], GR, 5); c.box([s * .543, .335, -.10], [.055, .035, 1.5], LG, 5); // door and sill
      c.box([s * .545, .62, .40], [.035, .60, .075], LG, 5); if (roof === 'jet') c.box([s * .545, .62, .02], [.04, .60, .05], LG, 5); c.box([s * .53, .895, .1], [.07, .05, 1.0], LG, 5); c.box([s * .50, .1, -.48], [.07, .03, .26], DK, 5);
      c.box([s * .555, -.10, 1.0], [.03, .94, .95], GR, 5); c.box([s * .53, .87, .95], [.05, .08, .9], LG, 5);
      // seats
      const sx = s * .28; c.box([sx, -.22, .10], [.42, .12, .46], [.10, .075, .05], 5); c.box([sx, .10, .36], [.42, .58, .10], [.12, .09, .06], 5); c.box([sx, .47, .40], [.24, .17, .07], [.12, .09, .06], 5);
      // sun visor
      c.box([s * .28, .885, -.18], [.30, .012, .12], [.05, .06, .05], 5);
    }
    c.box([0, .925, .45], [1.1, .02, 1.35], LG, 5); c.box([0, .90, -.18], [1.05, .035, .05], LG, 5); c.box([0, -.56, 0], [1.1, .02, 2.2], [.06, .06, .065], 5); c.box([0, .2, 1.45], [1.05, .9, .03], GR, 5);
    if (roof === 'jet') c.loft([[0, .40, -.98], [0, .90, -.24]].map(p => [[-.016, 0, -.02], [.016, 0, -.02], [.016, 0, .02], [-.016, 0, .02]].map(q => v3.add(p, q))), LG, 5);
    c.box([0, -.36, -.62], [.17, .36, .30], DK, 5); // pedestal
    c.tube([0, .885, -.24], [0, .80, -.30], .008, .008, DK, 5, 6); 
    const kn = (n, col, r) => { const m = mk(n); m.tube([0, 0, -.06], [0, 0, .035], .006, .006, MET, 3, 8); m.tube([0, 0, .03], [0, 0, .062], r, r * .92, col, 2, 16); }; kn('knobT', [.02, .02, .02], .021); kn('knobM', [.35, .015, .015], .019); kn('knobP', [.02, .06, .32], .019);
    const col = mk('column'); col.tube([0, 0, -.45], [0, 0, 0], .014, .014, [.05, .05, .055], 2, 10);
    const y = mk('yoke'); y.box([0, 0, .015], [.10, .055, .04], BL, 2); for (const s of [-1, 1]) { y.tube([s * .04, 0, .015], [s * .135, .008, .015], .013, .013, BL, 2, 8); y.tube([s * .135, -.02, .015], [s * .148, .095, .022], .0155, .0135, BL, 2, 10); y.box([s * .149, .10, .02], [.024, .016, .03], s < 0 ? [.3, .02, .02] : BL, 2); }
    const cmp = mk('compass'); cmp.box([0, .775, -.31], [.085, .062, .05], BL, 2);
    return parts;
  };
  FS.buildSock = function () { const m = new Mesh(); [...Array(5)].forEach((_, k) => { const z0 = k * .72, r0 = .42 - k * .055, r1 = r0 - .055; m.tube([0, 0, z0], [0, 0, z0 + .72], r0, r1, k % 2 ? [.6, .6, .58] : [.62, .13, .02], 0, 10); }); return m; };
  FS.buildPole = function () { const m = new Mesh(); m.tube([0, 0, 0], [0, 6, 0], .07, .05, [.6, .6, .6], 0, 6); return m; };
  FS.Mesh = Mesh;
})();
