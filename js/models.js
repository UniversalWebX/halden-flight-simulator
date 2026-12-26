// Procedural geometry: Cessna 172 exterior, cockpit interior, windsock. Body frame: x right, y up, z aft, metres, origin at CG.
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

  FS.buildAircraft = function () {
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

  // Cockpit interior. Panel canvas maps to a 1.06 x 0.53 m board.
  FS.PANEL = { x0: -.53, x1: .53, y0: -.147, y1: .383, z: -.85 }; FS.EYE = [-.28, .60, -.10];
  FS.buildCockpit = function () {
    const parts = {}, mk = n => parts[n] = new Mesh(), P = FS.PANEL; const DK = [.032, .033, .036], GR = [.17, .165, .155], LG = [.27, .26, .245], BL = [.012, .012, .013];
    const pn = mk('panel'); pn.quad([P.x0, P.y0, P.z + .03], [P.x1, P.y0, P.z + .03], [P.x1, P.y1, P.z], [P.x0, P.y1, P.z], [1, 1, 1], 4, [[0, 1], [1, 1], [1, 0], [0, 0]]);
    const c = mk('interior');
    // glareshield with a rolled lip, curving down at the sides
    const gx = [-.555, -.50, -.40, 0, .40, .50, .555], gy = [.330, .375, .400, .412, .400, .375, .330]; for (let k = 0; k < gx.length - 1; k++) { const a = [gx[k], gy[k], -.800], b = [gx[k + 1], gy[k + 1], -.800], e = [gx[k + 1] * .98, gy[k + 1] - .012, -1.06], f = [gx[k] * .98, gy[k] - .012, -1.06]; c.quad(a, b, e, f, BL, 5); c.quad([a[0], a[1] - .014, a[2] + .003], [b[0], b[1] - .014, b[2] + .003], b, a, BL, 5); c.quad([a[0], a[1] - .015, a[2]], [b[0], b[1] - .015, b[2]], [b[0], b[1] - .015, P.z], [a[0], a[1] - .015, P.z], BL, 5); }
    c.box([0, P.y0 - .06, P.z + .05], [1.08, .12, .04], DK, 5); c.box([0, -.30, P.z - .06], [1.12, .56, .04], DK, 5);
    for (const s of [-1, 1]) {
      c.loft([[s * .545, .345, -.86], [s * .515, .905, -.20]].map(p => [[-.017, 0, -.022], [.017, 0, -.022], [.017, 0, .022], [-.017, 0, .022]].map(q => v3.add(p, q))), LG, 5); // windshield post
      c.box([s * .553, -.13, -.16], [.03, .92, 1.6], GR, 5); c.box([s * .543, .335, -.10], [.055, .035, 1.5], LG, 5); // door and sill
      c.box([s * .545, .62, .40], [.035, .60, .075], LG, 5); c.box([s * .53, .895, .1], [.07, .05, 1.0], LG, 5); c.box([s * .50, .1, -.48], [.07, .03, .26], DK, 5);
      c.box([s * .555, -.10, 1.0], [.03, .94, .95], GR, 5); c.box([s * .53, .87, .95], [.05, .08, .9], LG, 5);
      // seats
      const sx = s * .28; c.box([sx, -.22, .10], [.42, .12, .46], [.10, .075, .05], 5); c.box([sx, .10, .36], [.42, .58, .10], [.12, .09, .06], 5); c.box([sx, .47, .40], [.24, .17, .07], [.12, .09, .06], 5);
      // sun visor
      c.box([s * .28, .885, -.18], [.30, .012, .12], [.05, .06, .05], 5);
    }
    c.box([0, .925, .45], [1.1, .02, 1.35], LG, 5); c.box([0, .90, -.18], [1.05, .035, .05], LG, 5); c.box([0, -.56, 0], [1.1, .02, 2.2], [.06, .06, .065], 5); c.box([0, .2, 1.45], [1.05, .9, .03], GR, 5);
    c.box([0, -.36, -.62], [.17, .36, .30], DK, 5); // pedestal
    c.tube([0, .885, -.24], [0, .80, -.30], .008, .008, DK, 5, 6); 
    const kn = (n, col, r) => { const m = mk(n); m.tube([0, 0, -.06], [0, 0, .035], .006, .006, MET, 3, 8); m.tube([0, 0, .03], [0, 0, .062], r, r * .92, col, 2, 16); }; kn('knobT', [.02, .02, .02], .021); kn('knobM', [.35, .015, .015], .019);
    const col = mk('column'); col.tube([0, 0, -.45], [0, 0, 0], .014, .014, [.05, .05, .055], 2, 10);
    const y = mk('yoke'); y.box([0, 0, .015], [.10, .055, .04], BL, 2); for (const s of [-1, 1]) { y.tube([s * .04, 0, .015], [s * .135, .008, .015], .013, .013, BL, 2, 8); y.tube([s * .135, -.02, .015], [s * .148, .095, .022], .0155, .0135, BL, 2, 10); y.box([s * .149, .10, .02], [.024, .016, .03], s < 0 ? [.3, .02, .02] : BL, 2); }
    const cmp = mk('compass'); cmp.box([0, .775, -.31], [.085, .062, .05], BL, 2);
    return parts;
  };
  FS.buildSock = function () { const m = new Mesh(); [...Array(5)].forEach((_, k) => { const z0 = k * .72, r0 = .42 - k * .055, r1 = r0 - .055; m.tube([0, 0, z0], [0, 0, z0 + .72], r0, r1, k % 2 ? [.6, .6, .58] : [.62, .13, .02], 0, 10); }); return m; };
  FS.buildPole = function () { const m = new Mesh(); m.tube([0, 0, 0], [0, 6, 0], .07, .05, [.6, .6, .6], 0, 6); return m; };
  FS.Mesh = Mesh;
})();
