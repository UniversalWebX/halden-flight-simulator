// Floatplane exteriors: de Havilland Beaver, Twin Otter and a Cessna 172 on floats. Body frame: x right, y up, z aft, metres, origin at CG.
(function () {
  const { v3 } = FS, { Mesh, section, superRing, body, patch, sidePatch, wingSet, tailSet, propSet, kit, moved, angY, M172, WHITE, RUB, MET, GLASS, ACC } = FS.Geom, NAVY = [.02, .025, .05], ALU = [.50, .51, .52], DARK = [.035, .036, .04], LINE = [.20, .20, .20], GRIP = [.06, .06, .062];

  // a strip between two long lines, shaded smoothly along its length and with a hard edge at each side
  function strip(m, A, B, col, mat, out) {
    const n = A.length, base = m.v.length / 12;
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); let q = v3.norm(v3.cross(v3.sub(B[i], A[i]), v3.sub(v3.add(A[b], B[b]), v3.add(A[a], B[a])))); if (v3.dot(q, out) < 0) q = q.map(x => -x); m.vert(A[i], q, col, mat); m.vert(B[i], q, col, mat); }
    for (let i = 0; i < n - 1; i++) { const k = base + i * 2; m.i.push(k, k + 1, k + 3, k, k + 3, k + 2); }
  }
  // stations from bow to step, then step to stern: [along, keel, chine, deck, half width at chine, half width at deck]; heights and widths as fractions
  const FORE = [[0, .80, .85, .92, .16, .12], [.03, .62, .77, .955, .42, .33], [.10, .40, .64, .98, .68, .52], [.21, .21, .50, .995, .87, .66], [.36, .08, .38, 1, .97, .74], [.55, .02, .31, 1, 1, .77], [.80, 0, .28, 1, 1, .77], [1, 0, .27, 1, 1, .77]],
    AFT = [[0, .10, .34, 1, .97, .77], [.25, .15, .37, 1, .92, .74], [.55, .26, .43, .985, .76, .63], [.82, .40, .53, .955, .54, .46], [1, .50, .60, .92, .38, .33]];
  // o: { x, z0 bow, zs step, z1 stern, keel, H, w }
  function floats(mk, o) {
    const m = mk('floats'), yq = f => o.keel + f * o.H;
    for (const s of [-1, 1]) {
      const X = q => s * o.x + q * o.w, sec = [FORE.map(q => [o.z0 + (o.zs - o.z0) * q[0], ...q.slice(1)]), AFT.map(q => [o.zs + (o.z1 - o.zs) * q[0], ...q.slice(1)])];
      for (const S of sec) {
        const ln = (f, w) => S.map(q => [X(w(q)), yq(f(q)), q[0]]), keel = ln(q => q[1], () => 0);
        for (const e of [-1, 1]) {
          const chine = ln(q => q[2], q => e * q[4]), rail = ln(q => q[2] - .035, q => e * (q[4] + .035)), mid = ln(q => q[2] + (q[3] - q[2]) * .60, q => e * (q[4] * .99)), edge = ln(q => q[3] - .03, q => e * q[5] * 1.03), top = ln(q => q[3] + .015, q => e * q[5] * .55), crown = ln(q => q[3] + .03, () => 0);
          strip(m, keel, chine, ALU, 0, [e * .4, -1, 0]); strip(m, chine, rail, ALU, 0, [0, -1, 0]); strip(m, rail, chine, ALU, 0, [0, 1, 0]); strip(m, chine, mid, WHITE, 0, [e, .1, 0]); strip(m, mid, edge, WHITE, 0, [e, .4, 0]); strip(m, edge, top, ALU, 0, [e * .4, 1, 0]); strip(m, top, crown, GRIP, 2, [0, 1, 0]);
          // painted band along the side
          strip(m, ln(q => q[2] + (q[3] - q[2]) * .22, q => e * (q[4] * .997 + .012)), ln(q => q[2] + (q[3] - q[2]) * .46, q => e * (q[4] * .994 + .012)), ACC, 0, [e, .05, 0]);
        }
      }
      const F = sec[0][FORE.length - 1], A = sec[1][0], E = sec[1][AFT.length - 1], B = sec[0][0], P = (q, w, f, z) => [X(w), yq(f), z];
      for (const e of [-1, 1]) { m.quad(...(e < 0 ? [P(0, 0, F[1], o.zs), P(0, 0, A[1], o.zs), P(0, e * A[4], A[2], o.zs), P(0, e * F[4], F[2], o.zs)] : [P(0, 0, F[1], o.zs), P(0, e * F[4], F[2], o.zs), P(0, e * A[4], A[2], o.zs), P(0, 0, A[1], o.zs)]), ALU, 0); m.quad(...(e < 0 ? [P(0, 0, E[1], o.z1), P(0, 0, E[3] + .03, o.z1), P(0, e * E[5], E[3], o.z1), P(0, e * E[4], E[2], o.z1)] : [P(0, 0, E[1], o.z1), P(0, e * E[4], E[2], o.z1), P(0, e * E[5], E[3], o.z1), P(0, 0, E[3] + .03, o.z1)]), ALU, 0); }
      // rubber bumper at the bow, keel strip, hatches and cleats
      m.loft([[-.10, .10, .055], [-.05, .30, .11], [.03, .42, .13]].map(([z, w, h]) => superRing(o.z0 + z * o.H * 1.4, w * o.w, yq(.87) + h * o.H, yq(.87) - h * o.H, 2.2, 14).map(p => [p[0] + s * o.x, p[1], p[2]])), RUB, 2);
      m.box([X(0), yq(-.008), o.zs - (o.zs - o.z0) * .16], [.035, .03, (o.zs - o.z0) * .30], MET, 3);
      for (const t of [.22, .45, .68, .90]) { const z = o.z0 + (o.z1 - o.z0) * t; m.loft([[0, .11], [.018, .11], [.024, .09]].map(([y, r]) => [...Array(14)].map((_, k) => [X(0) + Math.cos(k * .4488) * r, yq(1.03) + y, z + Math.sin(k * .4488) * r])), MET, 3); }
      for (const t of [.10, .50, .93]) { const z = o.z0 + (o.z1 - o.z0) * t; m.box([X(.45), yq(1.05), z], [.03, .05, .05], MET, 3); m.box([X(.45), yq(1.05) + .03, z], [.03, .02, .16], MET, 3); }
      // water rudder: hinged on the stern post, swings with the pedals
      const r = mk(s < 0 ? 'wrudL' : 'wrudR'), z = o.z1 + .05, y1 = yq(.78), y0 = yq(-.10), c = o.H * .42; r.tube([s * o.x, yq(.45), z], [s * o.x, y1 + .06, z], .022, .022, MET, 3, 8); r.loft([[y1, .10, .0], [yq(.45), .5, .0], [yq(.12), 1, .02], [y0, .72, .05]].map(([y, k, back]) => [[-.004, back - .04], [.016, back + c * k * .3], [.004, back + c * k], [-.004, back + c * k], [-.016, back + c * k * .3], [-.012, back - .04]].map(([dx, dz]) => [s * o.x + dx, y, z + dz])), ALU, 3); r.box([s * o.x, y1 + .04, z], [.34, .025, .05], MET, 3);
    }
  }
  // struts from the cabin to the float decks, spreader bars and bracing wires. L: [x, y, z at the body, z at the deck]
  function rigging(mk, o, L, bars, r = .045) {
    const m = mk('floats'), y = o.keel + o.H * 1.0; for (const s of [-1, 1]) for (const [x, y0, z0, z1, q = 1] of L) { m.tube([s * x, y0, z0], [s * (o.x - o.w * .30), y, z1], r * q, r * q, WHITE, 0, 10, 1.9); m.box([s * (o.x - o.w * .30), y + .01, z1], [.13, .05, .26], MET, 3); }
    for (const z of bars) m.tube([-(o.x - o.w * .7), y - .05, z], [o.x - o.w * .7, y - .05, z], r * .95, r * .95, ALU, 0, 10, 1.7);
    const [a, b] = [bars[0], bars[bars.length - 1]]; for (const s of [-1, 1]) m.tube([-s * (o.x - o.w * .7), y - .03, a], [s * (o.x - o.w * .7), y - .03, b], .007, .007, MET, 3, 5); for (const s of [-1, 1]) m.tube([s * L[0][0], L[0][1], L[0][2]], [s * (o.x - o.w * .3), y, L[L.length - 1][3]], .008, .008, MET, 3, 5);
  }
  const both = f => { for (const s of [-1, 1]) f(s); }, frameLine = (m, S, pts, wd = .012) => { for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy) || 1, nz = -dy / l * wd, ny = dz / l * wd; sidePatch(m, S, [[a[0], a[1]], [b[0], b[1]], [b[0] + nz, b[1] + ny], [a[0] + nz, a[1] + ny]], LINE, 0, .006); } };
  // window with a dark rubber surround, so panes read clearly against white paint
  const pane = (h, g, S, c) => { const mz = c.reduce((s, p) => s + p[0], 0) / 4, my = c.reduce((s, p) => s + p[1], 0) / 4; sidePatch(h, S, c.map(([z, y]) => [z + Math.sign(z - mz) * .025, y + Math.sign(y - my) * .025]), DARK, 0, .006); sidePatch(g, S, c, GLASS, 6, .012); };
  // painted stripe along both sides, in short steps so it keeps its height round the corners. P: [z, bottom, top]
  const band = (m, S, P, col, off = .008) => { for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]], n = Math.max(2, Math.ceil((b[0] - a[0]) / .28)), at = t => a.map((v, k) => v + (b[k] - v) * t); for (let j = 0; j < n; j++) { const p = at(j / n), q = at((j + 1) / n); for (const e of [0, 1]) { const A = (z, y) => { const t = angY(S, z, y); return [z, e ? Math.PI - t : t]; }; patch(m, S, [A(p[0], p[1]), A(q[0], q[1]), A(q[0], q[2]), A(p[0], p[2])], col, 0, off, 2); } } } };
  const tailplane = (mk, h, f, col) => { const X = [-1, -.93, -.8, -.5, -.02, .02, .5, .8, .93, 1].map(k => k * h.half), at = (x, a, b) => section([x, h.y, h.le(Math.abs(x))], h.ch(Math.abs(x)), a, b, .09, 'h', 0); mk('tail').loft(X.map(x => at(x, 0, h.cut)), col, 0); mk('elev').loft(X.map(x => at(x, h.cut + .005, 1)), col, 0); };
  const wires = (m, x) => both(s => m.tube([s * x[0], x[1], x[2]], [s * x[3], x[4], x[5]], .006, .004, RUB, 2, 5));

  // the float shape comes from the flight model, so what you see is what touches the water
  const shape = (id, o) => { const f = FS.PLANES[id] && FS.PLANES[id].floats; return f ? { x: f.y, z0: -f.bow, zs: -f.step, z1: -f.stern, keel: -f.z, H: f.depth, w: f.beam / 2 } : o; };
  const ladder = (m, x0, x1, y0, y1, z, w, r, n) => both(s => { for (const q of [0, w]) m.tube([s * x0, y0, z + q], [s * x1, y1, z + q], r, r, MET, 3, 6); for (let k = 1; k <= n; k++) { const t = k / (n + .6), x = s * (x0 + (x1 - x0) * t), y = y0 + (y1 - y0) * t; m.tube([x, y, z], [x, y, z + w], r * .9, r * .9, MET, 3, 6); } });

  // --- de Havilland Canada DHC-2 Beaver
  const B_F = shape('dhc2', { x: 1.48, z0: -3.55, zs: .42, z1: 4.35, keel: -1.92, H: .78, w: .40 }), B_P = [0, -.11, -2.98];
  function beaver() {
    const [parts, mk] = kit(), S = [[-2.84, .53, .42, -.64, 2], [-2.74, .60, .49, -.71, 2], [-2.35, .635, .525, -.745, 2.05], [-1.78, .635, .52, -.75, 2.3], [-1.70, .60, .49, -.72, 2.5], [-1.45, .635, .53, -.72, 3], [-1.18, .65, .57, -.73, 3.4], [-.62, .66, .95, -.73, 3.8], [-.1, .66, .985, -.73, 4], [1.75, .65, .975, -.71, 4], [2.35, .585, .88, -.62, 3.2], [3.3, .43, .67, -.42, 2.7], [4.6, .25, .50, -.14, 2.4], [5.8, .09, .40, .12, 2.1], [6.10, .03, .36, .20, 2]];
    // open cowl with the radial engine inside it
    const c = mk('cowl'), rings = []; for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { const a = S[i], b = S[i + 1], t = k / 3; rings.push(superRing(...a.map((v, j) => v + (b[j] - v) * t), 32)); } rings.push(superRing(...S[4], 32)); c.loft(rings, p => p[2] > -2.60 && p[2] < -2.38 ? ACC : WHITE, 0, false); c.loft([superRing(-2.84, .53, .42, -.64, 2, 32), superRing(-2.80, .50, .39, -.61, 2, 32), superRing(-2.45, .50, .39, -.61, 2, 32)], DARK, 2, false); c.loft([superRing(-2.44, .50, .39, -.61, 2, 32), superRing(-2.43, .02, -.09, -.13, 2, 32)], [.012, .012, .013], 2, false);
    c.loft([[-2.44, .24], [-2.66, .22], [-2.80, .13], [-2.90, .10]].map(([z, r]) => superRing(z, r, -.11 + r, -.11 - r, 2, 18)), [.22, .23, .24], 3); for (let k = 0; k < 9; k++) { const t = k / 9 * 6.28318 + Math.PI / 2, C = Math.cos(t), Q = Math.sin(t); for (const [r, w] of [[.27, .125], [.32, .13], [.37, .135], [.42, .125]]) c.box([C * r, -.11 + Q * r, -2.60], [.035, w, .16], r > .4 ? [.10, .10, .11] : [.17, .17, .175], 2, p => [p[0] * C - p[1] * Q, p[0] * Q + p[1] * C, p[2]]); }
    c.tube([.34, -.70, -2.05], [.40, -.86, -1.45], .062, .058, [.16, .12, .09], 3, 12); c.box([0, .56, -2.10], [.20, .09, .46], WHITE, 0); c.box([0, .56, -2.34], [.16, .06, .01], [.01, .01, .01], 2); c.box([0, -.80, -2.0], [.30, .14, .42], WHITE, 0); c.box([0, -.80, -2.215], [.25, .10, .01], [.01, .01, .01], 2);
    const h = mk('hull'), g = mk('glass'); body(h, S.slice(4), WHITE, 0, 4); const PI = Math.PI;
    for (const [a, b] of [[.70, 1.535]]) for (const k of [0, 1]) { const q = [[-1.14, a - .12], [-.68, a + .10], [-.68, b], [-1.14, b]].map(([z, t]) => [z, k ? PI - t : t]); patch(g, S, q, GLASS, 6, .012); }
    // front door window, big cabin door window, rear windows and roof lights
    pane(h, g, S, [[-.98, .30], [-.60, .20], [-.60, .68], [-.80, .66]]); pane(h, g, S, [[-.50, .18], [.10, .16], [.10, .70], [-.50, .70]]); pane(h, g, S, [[.24, .14], [.98, .14], [.98, .70], [.24, .70]]); pane(h, g, S, [[1.14, .22], [1.50, .24], [1.50, .64], [1.14, .68]]); for (const k of [0, 1]) patch(g, S, [[-.52, 1.10], [.05, 1.10], [.05, 1.42], [-.52, 1.42]].map(([z, t]) => [z, k ? PI - t : t]), GLASS, 6, .01);
    frameLine(h, S, [[-.56, -.62], [.15, -.62], [.15, .76], [-.56, .76]]); frameLine(h, S, [[.19, -.62], [1.05, -.62], [1.05, .76], [.19, .76]]); both(s => { h.box([s * .668, .02, .10], [.02, .03, .10], MET, 3); h.box([s * .668, .02, .95], [.02, .03, .10], MET, 3); });
    // livery
    band(h, S, [[-1.60, -.24, -.02], [1.6, -.22, -.02], [3.0, -.10, .10], [5.5, .16, .32]], ACC); band(h, S, [[-1.60, -.32, -.275], [1.6, -.30, -.255], [3.0, -.175, -.135], [5.2, .07, .10]], NAVY);
    const w = mk('wing'); wingSet(mk, { half: 7.30, x0: .55, le: x => -.50 + Math.max(0, x - 6.9) * .35, ch: x => 1.60 - Math.max(0, x - 6.9) * .7, y: x => .93 + x * .034, t: .145, col: WHITE, tip: ACC, flap: [.72, 4.05, .74], ail: [4.10, 6.9, .76] }); w.box([0, 1.0, .28], [1.2, .10, 1.44], WHITE, 0);
    both(s => { w.tube([s * .62, -.66, -.10], [s * 3.55, .98, .05], .055, .045, WHITE, 0, 10, 2.1); for (const x of [1.6, 3.2]) w.box([s * x, .86 + x * .034, .62], [.03, .14, .34], ALU, 0); for (const x of [4.9, 6.2]) w.box([s * x, .88 + x * .034, .60], [.03, .11, .30], ALU, 0); w.box([s * 4.6, 1.02, -.52], [.18, .10, .02], [.55, .55, .5], 6); });
    // tailplane, and the Beaver's tall rounded fin
    tailplane(mk, { half: 2.40, y: .42, le: x => 4.88 + x * .05 + Math.max(0, x - 1.9) ** 2 * .9, ch: x => 1.24 - x * .06 - Math.max(0, x - 1.9) ** 2 * 1.1, cut: .56 }, null, WHITE, ACC);
    const t = mk('tail'), Y = [.28, .5, .8, 1.045, 1.055, 1.3, 1.52, 1.70, 1.84, 1.93, 1.975], hinge = y => 5.62 + (y - .3) * .16, round = y => Math.sqrt(Math.max(.02, 1 - (Math.max(0, y - 1.30) / .70) ** 2.4)), fr = y => .92 - (y - .3) * .24, bk = y => .72 - (y - .3) * .06, fin = (y, z0, z1, a) => [[-.004, 0], [-.055 * a, .30], [-.05 * a, 1], [.05 * a, 1], [.055 * a, .30], [.004, 0]].map(([x, k]) => [x, y, z0 + (z1 - z0) * k]), rud = (y, z0, z1, a) => [[-.05 * a, 0], [-.030 * a, .5], [-.003, 1], [.003, 1], [.030 * a, .5], [.05 * a, 0]].map(([x, k]) => [x, y, z0 + (z1 - z0) * k]), two = p => p[1] > 1.05 ? ACC : WHITE;
    t.loft(Y.map(y => fin(y, hinge(y) - fr(y) * round(y), hinge(y), .4 + .6 * round(y))), two, 0); mk('rud').loft(Y.slice(0, -1).map((y, i) => rud(i ? y : .34, hinge(y) + .012, hinge(y) + .012 + bk(y) * round(y), .4 + .6 * round(y))), two, 0); t.loft([[3.2, .015, .72, .62], [4.2, .03, .88, .50], [4.95, .05, 1.08, .36]].map(([z, x, y1, y0]) => [[-x, y0, z], [x, y0, z], [x * .5, y1, z + .04], [-x * .5, y1, z + .04]]), WHITE, 0); t.loft([[4.4, .012, -.13, -.20], [5.0, .02, -.06, -.52], [5.75, .02, .08, -.50]].map(([z, x, y1, y0]) => [[-x, y0, z], [x, y0, z], [x, y1, z], [-x, y1, z]]), WHITE, 0); both(s => t.tube([s * .13, -.02, 5.45], [s * 1.25, .40, 5.35], .018, .018, WHITE, 0, 6, 1.6));
    const mi = mk('misc'); mi.tube([0, 1.03, 1.2], [0, 1.45, 1.42], .009, .004, RUB, 2, 5); mi.tube([.2, 1.04, .2], [.2, 1.24, .30], .008, .004, RUB, 2, 5); mi.tube([0, 1.96, 5.86], [0, 2.04, 5.87], .035, .025, [.5, .02, .02], 0, 8); mi.tube([-5.6, 1.10, -.45], [-5.6, 1.06, -.95], .012, .010, MET, 3, 6);
    floats(mk, B_F); rigging(mk, B_F, [[.52, -.70, -1.35, -1.75], [.52, -.70, -1.35, -.70, .8], [.50, -.68, 1.35, 1.10], [.50, -.68, 1.35, 1.95, .8]], [-1.70, 1.35], .042); ladder(mk('floats'), .58, B_F.x - B_F.w * .7, -.70, B_F.keel + B_F.H, -.42, .40, .015, 3);
    propSet(mk, 1.295, 3, .8); moved(parts.spinner, B_P); return parts;
  }

  // --- de Havilland Canada DHC-6 Twin Otter
  const T_F = shape('dhc6', { x: 1.86, z0: -5.05, zs: .52, z1: 5.55, keel: -2.32, H: 1.02, w: .54 }), T_E = [2.82, .92, -2.52];
  function otter() {
    const [parts, mk] = kit(), PI = Math.PI, S = [[-6.05, .04, -.16, -.28, 2], [-5.95, .20, -.02, -.42, 2], [-5.60, .38, .13, -.60, 2.1], [-4.9, .60, .27, -.78, 2.4], [-4.25, .76, .40, -.86, 2.8], [-3.98, .80, .47, -.87, 3], [-3.30, .865, .99, -.88, 3.7], [-2.7, .88, 1.05, -.88, 4.2], [2.9, .88, 1.05, -.88, 4.2], [4.2, .74, 1.02, -.64, 3.6], [6.2, .46, .93, -.16, 3], [8.2, .22, .82, .28, 2.6], [9.35, .07, .74, .50, 2.2], [9.60, .03, .70, .56, 2]];
    body(mk('cowl'), S.slice(0, 5), WHITE, 0, 4); const h = mk('hull'), g = mk('glass'); body(h, S.slice(4), WHITE, 0, 4); patch(mk('cowl'), S, [[-5.55, .75], [-4.28, .75], [-4.28, PI - .75], [-5.55, PI - .75]], [.03, .03, .032], 2, .006); // black anti-glare nose
    for (const k of [0, 1]) { const f = t => k ? PI - t : t; patch(g, S, [[-3.94, .66], [-3.40, .86], [-3.40, 1.52], [-3.94, 1.52]].map(([z, t]) => [z, f(t)]), GLASS, 6, .012); } pane(h, g, S, [[-3.80, .26], [-3.30, .16], [-3.30, .74], [-3.48, .74]]); pane(h, g, S, [[-3.20, .10], [-2.64, .10], [-2.64, .74], [-3.20, .74]]);
    for (let i = 0; i < 7; i++) { const z = -2.05 + i * .74; pane(h, g, S, [[z, .10], [z + .40, .10], [z + .40, .56], [z, .56]]); }
    frameLine(h, S, [[-3.28, -.76], [-2.58, -.76], [-2.58, .82], [-3.28, .82]]); frameLine(h, S, [[1.55, -.80], [2.80, -.80], [2.80, .78], [1.55, .78]]); both(s => { h.box([s * .89, -.05, -2.66], [.02, .03, .10], MET, 3); h.box([s * .89, -.05, 1.66], [.02, .03, .10], MET, 3); });
    band(h, S, [[-4.24, -.36, -.10], [2.4, -.36, -.10], [4.2, -.20, .08], [8.7, .46, .66]], ACC); band(mk('cowl'), S, [[-5.75, -.32, -.20], [-4.25, -.36, -.10]], ACC); band(h, S, [[-4.24, -.46, -.41], [2.4, -.46, -.41], [4.2, -.30, -.25], [8.3, .32, .37]], NAVY);
    const wy = x => 1.12 + x * .05, w = mk('wing'); wingSet(mk, { half: 9.88, x0: .80, le: x => -.60 + Math.max(0, x - 9.5) * .5, ch: x => 1.98 - Math.max(0, x - 9.5) * .9, y: wy, t: .16, col: WHITE, tip: ACC, flap: [.98, 5.55, .70], ail: [5.60, 9.45, .72] }); w.box([0, 1.14, .36], [1.75, .22, 1.80], WHITE, 0);
    both(s => { w.tube([s * .84, -.72, .02], [s * 4.35, 1.24, .12], .085, .07, WHITE, 0, 12, 2.1); for (const x of [1.6, 3.6, 5.2, 6.8, 8.6]) w.box([s * x, wy(x) - .16, 1.0], [.045, .22, .62], WHITE, 0); });
    // turboprop nacelles under the leading edge: chin intake, exhaust stubs each side
    both(s => { const [ex, ey] = T_E, at = q => q.map(p => [p[0] + s * ex, p[1] + ey, p[2]]), R = [[-2.44, .17, .17, -.20], [-2.36, .225, .22, -.27], [-2.05, .29, .28, -.40], [-1.5, .33, .32, -.44], [-.75, .345, .36, -.42], [.1, .335, .40, -.38], [.9, .27, .36, -.26], [1.45, .10, .26, .02]]; w.loft(R.map(([z, a, b, c]) => at(superRing(z, a, b, c, 2.4, 24))), WHITE, 0); w.box([s * ex, ey - .30, -2.30], [.26, .10, .02], [.01, .01, .01], 2); w.loft([[-1.35, 0], [-1.15, 0]].map(([z]) => at(superRing(z, .345, .335, -.447, 2.4, 24))), ACC, 0, false); for (const e of [-1, 1]) w.tube([s * ex + e * .24, ey - .02, -1.98], [s * ex + e * .46, ey - .10, -1.66], .085, .075, [.15, .12, .10], 3, 12); });
    // tail: large fin with a fillet, high-set tailplane, and the small extra fins floatplanes carry
    tailSet(mk, { half: 3.15, y: 1.22, le: x => 8.02 + x * .05, ch: x => 1.52 - x * .09, cut: .58 }, { y0: .72, y1: 3.42, le: y => 7.15 + (y - .72) * .46, ch: y => 2.62 - (y - .72) * .46, cut: .58 }, WHITE, ACC);
    const t = mk('tail'); t.loft([[5.2, .015, 1.0, .90], [6.6, .05, 1.28, .80], [7.75, .09, 1.85, .72]].map(([z, x, y1, y0]) => [[-x, y0, z], [x, y0, z], [x * .4, y1, z + .05], [-x * .4, y1, z + .05]]), WHITE, 0); both(s => { t.loft([.80, 1.22, 1.72].map((y, i) => section([s * 2.35, y, 8.18 + i * .12], .95 - i * .16, 0, 1, .08, 'v', 0)), p => p[1] > 1.4 ? ACC : WHITE, 0); });
    const mi = mk('misc'); mi.tube([0, 1.24, -.9], [0, 1.55, -.72], .010, .005, RUB, 2, 5); mi.tube([.3, 1.05, 2.2], [.3, 1.36, 2.38], .010, .005, RUB, 2, 5); mi.tube([0, 3.40, 9.0], [0, 3.50, 9.02], .045, .03, [.5, .02, .02], 0, 8); wires(mi, [.66, .20, -5.05, .80, .12, -5.30]);
    floats(mk, T_F); rigging(mk, T_F, [[.70, -.84, -2.35, -2.75], [.70, -.84, -2.35, -1.55, .8], [.70, -.84, 1.85, 1.45], [.70, -.84, 1.85, 2.65, .8]], [-2.6, 1.7], .062); for (const z of [-3.12, 1.96]) ladder(mk('floats'), .84, T_F.x - T_F.w * .7, -.84, T_F.keel + T_F.H, z, .42, .018, 4);
    propSet(mk, 1.295, 3, 1.15); { const a = parts.spinner, b = new Mesh(); b.v = a.v.slice(); b.i = a.i.slice(); moved(a, [-T_E[0], T_E[1], T_E[2]]); moved(b, T_E); const k = a.v.length / 12; a.v.push(...b.v); a.i.push(...b.i.map(i => i + k)); } return parts;
  }

  // --- Cessna 172 on floats: the ordinary aircraft with its wheels replaced
  const C_F = shape('c172f', { x: 1.06, z0: -2.62, zs: .34, z1: 3.35, keel: -1.72, H: .60, w: .335 });
  function skyhawk() { const { parts } = FS.buildAircraft('c172'), mk = n => parts[n] = parts[n] || new Mesh(); for (const n of ['gear', 'wheel', 'nwheel', 'pants', 'npant', 'nfork']) delete parts[n]; floats(mk, C_F); rigging(mk, C_F, [[.42, -.52, -1.00, -1.25], [.42, -.52, -1.00, -.45, .8], [.42, -.56, .95, .70], [.42, -.56, .95, 1.40, .8]], [-1.15, .95], .034); const t = mk('tail'); t.loft([[3.3, .010, -.06, -.12], [3.9, .016, .02, -.40], [4.75, .014, .14, -.34]].map(([z, x, y1, y0]) => [[-x, y0, z], [x, y0, z], [x, y1, z], [-x, y1, z]]), WHITE, 0); return parts; }

  const none = { wheels: [], nose: [0, 0, 0, 0], ext: ['hull', 'glass', 'tail', 'misc'], fp: ['cowl', 'spinner', 'wing', 'floats'] }, water = o => ({ floats: o, wrud: [-1, 1].map(s => [s * o.x, o.keel + o.H * .45, o.z1 + .05]) });
  FS.MODELS = FS.MODELS || {};
  FS.MODELS.dhc2 = { build: beaver, meta: { ...M172, ...none, ...water(B_F), prop: B_P, flap: [2.4, 1.01, .68, .22, -.06, 0, .034], ail: [5.5, 1.11, .72, .034], elev: [.42, 5.58, 28, 20], rud: [1.1, 5.748, .16], tips: [7.36, 1.20, .02], tail: [0, .36, 6.25], beacon: [0, 2.06, 5.87], lamp: [-4.6, 1.02, -.56] } };
  FS.MODELS.dhc6 = { build: otter, meta: { ...M172, ...none, ...water(T_F), prop: [-T_E[0], T_E[1], T_E[2]], props: [[-T_E[0], T_E[1], T_E[2]], T_E], flap: [3.2, 1.28, .79, .28, -.08, 0, .05], ail: [7.5, 1.50, .83, .05], elev: [1.22, 8.93, 26, 14], rud: [2.0, 9.02, .20], tips: [9.95, 1.62, -.02], tail: [0, .66, 9.72], beacon: [0, 3.52, 9.02], lamp: [-5.8, 1.36, -.64] } };
  FS.MODELS.c172f = { build: skyhawk, meta: { ...M172, ...none, ...water(C_F), ext: ['hull', 'tail', 'misc'] } };
})();
