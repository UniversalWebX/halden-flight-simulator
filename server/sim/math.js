// Shared namespace + small maths helpers. Classic scripts so index.html works by double-click (file://).
var FS = globalThis.FS = globalThis.FS || {};
function mathModule(FS) {
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const DEG = Math.PI / 180;
  const wrap180 = d => { d = (d + 180) % 360; if (d < 0) d += 360; return d - 180; };
  const wrap360 = d => { d %= 360; return d < 0 ? d + 360 : d; };
  // piecewise-linear table lookup
  const table = (xs, ys, x) => {
    if (x <= xs[0]) return ys[0];
    for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return lerp(ys[i - 1], ys[i], (x - xs[i - 1]) / (xs[i] - xs[i - 1]));
    return ys[ys.length - 1];
  };
  const v3 = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: a => Math.hypot(a[0], a[1], a[2]),
    norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  };
  // Quaternion [w,x,y,z], body -> NED
  const quat = {
    fromEuler(phi, th, psi) {
      const c1 = Math.cos(phi / 2), s1 = Math.sin(phi / 2), c2 = Math.cos(th / 2), s2 = Math.sin(th / 2), c3 = Math.cos(psi / 2), s3 = Math.sin(psi / 2);
      return [c1 * c2 * c3 + s1 * s2 * s3, s1 * c2 * c3 - c1 * s2 * s3, c1 * s2 * c3 + s1 * c2 * s3, c1 * c2 * s3 - s1 * s2 * c3];
    },
    toEuler(q) {
      const [w, x, y, z] = q;
      return [Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y)), Math.asin(clamp(2 * (w * y - z * x), -1, 1)), Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z))];
    },
    toMat(q) { // row-major 3x3
      const [w, x, y, z] = q;
      return [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];
    }
  };
  const m3 = {
    mul: (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]],
    tmul: (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]]
  };
  // Column-major 4x4 for WebGL
  const m4 = {
    ident: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
    persp(fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; },
    trans: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
    rot(axis, a) { const [x, y, z] = v3.norm(axis), c = Math.cos(a), s = Math.sin(a), t = 1 - c; return [t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0, t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0, t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0, 0, 0, 0, 1]; },
    // rotate about an axis passing through point p
    hinge(p, axis, a) { return m4.mul(m4.mul(m4.trans(p[0], p[1], p[2]), m4.rot(axis, a)), m4.trans(-p[0], -p[1], -p[2])); },
    view(right, up, back) { return [right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0, 0, 0, 0, 1]; } // rotation only (camera-relative rendering)
  };
  // GL frame is x=right/east, y=up, z=back/south. Aero frame is x=fwd/north, y=right/east, z=down.
  const toGL = v => [v[1], -v[2], -v[0]];
  const bodyToGL = q => { const R = quat.toMat(q); const cx = toGL([R[1], R[4], R[7]]), cy = toGL([-R[2], -R[5], -R[8]]), cz = toGL([-R[0], -R[3], -R[6]]); return [cx[0], cx[1], cx[2], 0, cy[0], cy[1], cy[2], 0, cz[0], cz[1], cz[2], 0, 0, 0, 0, 1]; };
  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  Object.assign(FS, { clamp, lerp, smooth, DEG, wrap180, wrap360, table, v3, quat, m3, m4, toGL, bodyToGL, rng, KT: 0.514444, FT: 0.3048, NM: 1852 });
}
mathModule(FS);
