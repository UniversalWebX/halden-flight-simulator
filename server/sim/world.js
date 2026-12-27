// Procedural world: an island region ~100 km across. One height grid feeds both physics and graphics, so wheels touch what you see.
function worldModule(FS) {
  const { clamp, lerp, smooth, DEG, rng } = FS;
  const N = 2048, CELL = 50, HALF = N * CELL / 2;
  // --- gradient noise
  const P = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
  { const r = rng(90210), a = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) P[i] = a[i & 255]; for (let i = 0; i < 256; i++) { const t = r() * 6.2831853; GX[i] = Math.cos(t); GY[i] = Math.sin(t); } }
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, X = xi & 255, Y = yi & 255;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const a = P[P[X] + Y], b = P[P[X + 1] + Y], c = P[P[X] + Y + 1], d = P[P[X + 1] + Y + 1];
    const n0 = GX[a] * fx + GY[a] * fy, n1 = GX[b] * (fx - 1) + GY[b] * fy, n2 = GX[c] * fx + GY[c] * (fy - 1), n3 = GX[d] * (fx - 1) + GY[d] * (fy - 1);
    return ((n0 + (n1 - n0) * u) * (1 - v) + (n2 + (n3 - n2) * u) * v) * 1.5;
  }
  const fbm = (x, y, o) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 - 9.4; a *= .5; } return s; };
  function ridged(x, y, o) { let s = 0, a = .55, w = 1; for (let i = 0; i < o; i++) { let r = 1 - Math.abs(noise(x, y)); r *= r; r *= w; w = clamp(r * 1.9, 0, 1); s += a * r; x = x * 2.07 + 5.3; y = y * 2.07 + 11.7; a *= .48; } return s; }

  // Broad shapes (coast, ranges, rivers) change slowly, so the generator samples them every 200 m and interpolates; fine detail is evaluated in full.
  const broad = (x, y, o, k) => { const wx = fbm(x * .045 + 3.1, y * .045, 3) * 9, wy = fbm(x * .045 - 8.2, y * .045 + 4.4, 3) * 9, r = Math.hypot((x + wx) / 47, (y + wy) / 45); o[k] = wx; o[k + 1] = wy; o[k + 2] = 1.05 - r * r * r * 1.15 + fbm(x * .05 + 40, y * .05, 4) * .75; o[k + 3] = .42 + fbm(x * .03 + 11, y * .03 - 7, 3) * 1.1 + (x * .55 + y * .84) * .021; o[k + 4] = noise(x * .042 + wx * .035 + 60, y * .042 + wy * .035 + 20) + noise(x * .21, y * .21) * .09; };
  function detail(x, y, f, o) {
    const cont = smooth(.30, .56, f[o + 2]); if (cont <= 0) return -40; const wx = f[o], wy = f[o + 1], mt = smooth(.02, .85, f[o + 3]), hill = fbm(x * .13, y * .13, 5), roll = fbm(x * .5 + 9, y * .5, 4);
    let h = 26 + (hill + .32) * 105 * (.35 + mt) + roll * 26; if (mt > 0) h += mt * mt * ridged((x + wx * .3) * .062 + 2, (y + wy * .3) * .062, 7) * 2050 * (.55 + .45 * mt);
    const rv = Math.abs(f[o + 4]), k = (1 - smooth(.016, .10, rv)) * (1 - smooth(.10, .42, mt)); h = lerp(h, -5 + Math.max(0, h) * .04, smooth(0, 1, k * 1.15)); return lerp(-40, Math.max(h, k > .4 ? -9 : 3), smooth(0, 1, cont));
  }
  const one = new Float64Array(5); function rawHeight(e, n) { const x = e / 1000, y = n / 1000; if (x * x + y * y > 4300) return -40; broad(x, y, one, 0); return detail(x, y, one, 0); }

  // hdg = lower-numbered end heading (true). ils=true for approach lights/ILS.
  const AIRPORTS = [];
  const TOWNS = [];
  const ROADS = [];

  const W = {
    N, CELL, HALF, AIRPORTS, TOWNS, ROADS, noise, fbm, rawHeight, H: null, cover: null,
    STRIPS: AIRPORTS.slice(), height(n, e) { // bilinear, sea clamped to 0
      if (W.map === 'canada') return FS.Geo.height(n, e);
      const x = clamp((e + HALF) / CELL, 0, N - 1.001), y = clamp((n + HALF) / CELL, 0, N - 1.001), i = x | 0, j = y | 0, fx = x - i, fy = y - j, H = W.H, k = j * N + i;
      const h = (H[k] * (1 - fx) + H[k + 1] * fx) * (1 - fy) + (H[k + N] * (1 - fx) + H[k + N + 1] * fx) * fy; return h > 0 ? h : 0;
    },
    normal(n, e) { const d = 20, dn = (W.height(n + d, e) - W.height(n - d, e)) / (2 * d), de = (W.height(n, e + d) - W.height(n, e - d)) / (2 * d), l = Math.hypot(dn, de, 1); return [-dn / l, -de / l, -1 / l]; },
    coverAt(n, e, c) { if (W.map === 'canada') return FS.Geo.cover(n, e, c); const i = clamp(Math.round((e + HALF) / CELL), 0, N - 1), j = clamp(Math.round((n + HALF) / CELL), 0, N - 1); return W.cover[(j * N + i) * 4 + c] / 255; },
    // position in runway frame: [along from centre, right of centreline]
    rwLocal(a, n, e) { const c = Math.cos(a.hdg * DEG), s = Math.sin(a.hdg * DEG), dn = n - a.n, de = e - a.e; return [dn * c + de * s, -dn * s + de * c]; },
    rwPoint(a, along, right) { const c = Math.cos(a.hdg * DEG), s = Math.sin(a.hdg * DEG); return [a.n + along * c - right * s, a.e + along * s + right * c]; },
    wet(n, e) { return W.map === 'canada' ? FS.Geo.wetness(n, e) > .5 : W.height(n, e) <= .02; },
    surface(n, e) {
      if (W.map === 'canada') return FS.Geo.surface(n, e);
      for (const a of AIRPORTS) {
        if (Math.abs(n - a.n) + Math.abs(e - a.e) > a.len * 1.6 + 900) continue; const [x, y] = W.rwLocal(a, n, e), hl = a.len / 2;
        if (Math.abs(y) < a.wid / 2 + 2 && Math.abs(x) < hl + 60) return 'paved';
        if (W.taxi(a, x, y)) return 'paved';
      }
      return W.height(n, e) <= .02 ? 'water' : 'grass';
    },
    // Rising and sinking air: wind over slopes, plus sun-driven thermals under fair-weather skies. Returns [up m/s, roughness]
    air(n, e, h, agl, wind, sun, cover, t) {
      const d = 160, gn = (W.height(n + d, e) - W.height(n - d, e)) / (2 * d), ge = (W.height(n, e + d) - W.height(n, e - d)) / (2 * d), w = wind.kt * .5144, a = wind.dir * DEG, o = clamp((-Math.cos(a) * gn - Math.sin(a) * ge) * w * .95, -7, 7) * Math.exp(-agl / 480) * smooth(4, 60, agl); let up = o, rough = o < -.6 ? Math.min(2, -o * .55) : 0; const s = Math.max(0, sun - .15) * (1 - clamp((cover - .5) * 2.4, 0, 1)) * 3.4; if (s > .05 && agl > 20) { const top = 1450, G = 1900, i0 = Math.floor(e / G), j0 = Math.floor(n / G), T = Math.floor(t / 900); let th = 0; for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) { const q = Math.sin(i * 127.1 + j * 311.7 + T * 74.7) * 43758.5453, r0 = q - Math.floor(q), q2 = Math.sin(i * 269.5 + j * 183.3 + T * 19.1) * 43758.5453, r1 = q2 - Math.floor(q2); if (r0 > .62) continue; const ce = (i + .2 + r0 * .95) * G, cn = (j + .2 + r1 * .6) * G; if (W.height(cn, ce) <= 0) continue; const R = 170 + r1 * 150 + agl * .06, x = Math.hypot(e - ce - wind.kt * .5144 * Math.sin(a) * -agl * .12, n - cn + wind.kt * .5144 * Math.cos(a) * agl * .12) / R; th += (1.35 * Math.exp(-x * x) - .38 * Math.exp(-(x - 1.7) * (x - 1.7) * 2.2)) * (.6 + r1 * .8); } const z = clamp(agl / top, 0, 1.2); up += s * th * Math.pow(z, .33) * Math.max(0, 1 - z * .85) * 1.35; rough += s * .22 * (1 - Math.min(1, z)); } return [up, rough];
    },
    // Taxiway layout (mirrored in the terrain shader): parallel taxiway, stubs, apron
    taxi(a, x, y) { const hl = a.len / 2, ty = a.ty, tw = a.tw / 2; return Math.abs(y - ty) < tw && Math.abs(x) < hl || y > 0 && y < ty && (Math.abs(Math.abs(x) - hl + tw + 4) < tw || Math.abs(x) < tw) || Math.abs(x - a.ax) < a.al / 2 && y >= ty && y < ty + a.aw; },
    ends() { if (W.map === 'canada') return FS.Geo.all.flatMap(a => a.ends); return AIRPORTS.flatMap(a => [0, 1].map(k => { const p = W.rwPoint(a, (k ? 1 : -1) * a.len / 2, 0), hdg = (a.hdg + k * 180) % 360; return { apt: a, strip: a, k, id: rwName(hdg), n: p[0], e: p[1], elev: a.elev, hdg, len: a.len, name: a.id + ' ' + rwName(hdg) }; })); }
  };
  const rwName = h => String(Math.round(h / 10) || 36).padStart(2, '0'); W.rwName = rwName;

  const defA = (id, name, e, n, hdg, len, wid, ils, town) => { const big = len > 2000; AIRPORTS.push({ id, name, e, n, hdg, len, wid, ils, ty: big ? 170 : 95, tw: big ? 23 : 12, ax: big ? 100 : -len * .12, al: big ? 760 : 260, aw: big ? 260 : 110, big }); if (town) TOWNS.push({ e: e + town[0], n: n + town[1], r: town[2], name }); };
  // id, name, east, north, heading, length, width, ILS, town [de, dn, radius]
  defA('KPHN', 'Port Halden International', -18200, -10800, 100, 3000, 45, true, [-1500, 6800, 3900]);
  defA('KEMR', 'Eastmere Regional', 1000, -10000, 40, 2100, 45, true, [3500, 3000, 2100]);
  defA('KLQF', 'Lindqvist Field', -3200, -27800, 60, 1500, 30, false, [3300, -2600, 1500]);
  defA('KWPT', 'Westpoint', -39300, -10700, 80, 1200, 23, false, [2600, 1500, 1000]);
  defA('KNVL', 'Norvale Municipal', -28700, 4200, 170, 1600, 30, false, [2700, 2000, 1600]);
  defA('KASH', 'Ashford Ridge', -9400, 13600, 20, 1000, 20, false, [-1500, -2300, 700]);
  defA('KGUL', 'Gull Island', 11300, -37700, 75, 850, 18, false, null);
  defA('KSTH', 'Southmark International', -12600, -32000, 45, 3600, 60, true, [2400, 5200, 2300]);
  defA('KBRA', 'Brannoch Regional', -27000, -23200, 120, 2400, 45, true, [-2200, 3600, 1300]);
  defA('KNCF', 'Northcliff Regional', -25900, 12900, 150, 2200, 45, true, [2900, 3000, 1100]);
  defA('KHGM', 'Highmoor', -17500, 3300, 135, 1300, 30, false, null);
  defA('KOAK', 'Oakhollow', 4200, -19600, 0, 1400, 30, false, [-2400, 900, 800]);
  defA('KCED', 'Cedar Flats', 18200, -28400, 60, 1200, 23, false, [1900, -1700, 600]);
  defA('KSUM', 'Summit Ridge', 39200, -7400, 165, 1100, 23, false, null);
  defA('KBAY', 'Harrow Bay', 2100, -36300, 165, 1200, 23, false, [2200, 900, 700]);

  W.STRIPS = AIRPORTS.slice(); for (const a of AIRPORTS) { a.strips = [a]; a.faces = []; a.surf = 0; a.lit = true; }
  function finishAirports() { for (const a of AIRPORTS) { let s = 0, c = 0; for (let t = -1; t <= 1; t += .1) { const p = W.rwPoint(a, t * a.len / 2, 40); s += Math.max(4, rawHeight(p[1], p[0])); c++; } a.elev = a.fixElev ?? Math.round(s / c * 10) / 10; } }
  function flatten(h, e, n, near = AIRPORTS) {
    for (const a of near) {
      const R = a.len / 2 + 4200; if (Math.abs(e - a.e) > R || Math.abs(n - a.n) > R) continue; const [x, y] = W.rwLocal(a, n, e), hl = a.len / 2;
      const dx = Math.max(0, Math.abs(x) - hl - 260), dy = Math.max(0, y - (a.ty + a.aw + 90), -y - 160), d = Math.hypot(dx, dy);
      const w = 1 - smooth(0, a.big ? 1100 : 700, d); h = lerp(h, a.elev, w);
      // keep a clear approach corridor off each end
      if (Math.abs(x) > hl) { const dd = Math.abs(x) - hl, lim = a.elev + dd * .028, side = 1 - smooth(250 + dd * .08, 700 + dd * .16, Math.abs(y)), fade = 1 - smooth(3000, 4200, dd); if (h > lim) h = lerp(h, lim, side * fade); }
    }
    return h;
  }

  // Heights and land cover for grid rows j0..j1. Pure function of the seed, so rows can be split across workers.
  W.rows = function (j0, j1) {
    if (AIRPORTS[0].elev === undefined) finishAirports();
    const top = Math.min(N, j1 + 1), H = new Float32Array((top - j0) * N), C = new Uint8Array((j1 - j0) * N * 4), M = new Uint8Array((j1 - j0) * N * 4);
    const Q = 4, gw = N / Q + 2, gj = Math.floor(j0 / Q), gh = Math.ceil(top / Q) - gj + 2, G = new Float64Array(gw * gh * 5), f = new Float64Array(5), n0 = j0 * CELL - HALF, n1 = top * CELL - HALF; for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) broad((i * Q * CELL - HALF) / 1000, ((j + gj) * Q * CELL - HALF) / 1000, G, (j * gw + i) * 5);
    const nearA = AIRPORTS.filter(a => a.n > n0 - a.len / 2 - 4200 && a.n < n1 + a.len / 2 + 4200), nearT = TOWNS.filter(T => T.n > n0 - T.r * 1.5 && T.n < n1 + T.r * 1.5);
    for (let j = j0; j < top; j++) { const n = j * CELL - HALF; const y = n / 1000, fj = j / Q - gj, jj = fj | 0, v = fj - jj; for (let i = 0; i < N; i++) { const e = i * CELL - HALF, x = e / 1000; if (x * x + y * y > 4300) { H[(j - j0) * N + i] = -40; continue; } const ii = i / Q | 0, u = i / Q - ii, k = (jj * gw + ii) * 5, k2 = k + gw * 5; for (let c = 0; c < 5; c++) f[c] = (G[k + c] * (1 - u) + G[k + 5 + c] * u) * (1 - v) + (G[k2 + c] * (1 - u) + G[k2 + 5 + c] * u) * v; const h = detail(x, y, f, 0); H[(j - j0) * N + i] = nearA.length ? flatten(h, e, n, nearA) : h; } }
    // cover: R forest, G urban, B farmland, A distance to nearest road
    for (let j = j0; j < j1; j++) {
      const n = j * CELL - HALF;
      for (let i = 0; i < N; i++) {
        const k = (j - j0) * N + i, h = H[k], o = k * 4; C[o + 3] = 255; if (h <= .5) continue; const e = i * CELL - HALF, x = e / 1000, y = n / 1000;
        const i1 = Math.min(i + 1, N - 1), jn = Math.min(j + 1, N - 1), sl = Math.hypot(H[(j - j0) * N + i1] - h, H[(jn - j0) * N + i] - h) / CELL;
        let ur = 0; for (const T of nearT) { const d = Math.hypot(e - T.e, n - T.n); if (d < T.r * 1.5) ur = Math.max(ur, smooth(1.15, .75, d / T.r + noise(x * 1.3, y * 1.3) * .5)); } ur *= 1 - smooth(.12, .22, sl); if (h < 2) ur = 0;
        const fn = noise(x * .33 + 5, y * .33) * .6 + noise(x * 1.1, y * 1.1) * .35 + noise(x * 3.7, y * 3.7) * .2;
        let fo = smooth(-.02, .16, fn + smooth(60, 420, h) * .42 - .08) * (1 - smooth(1050, 1380, h + fn * 200)) * (1 - smooth(.62, .95, sl)) * smooth(2, 7, h), fa = (1 - smooth(.05, .13, sl)) * (1 - smooth(190, 380, h)) * smooth(3, 8, h);
        let ap = 1; for (const a of nearA) { if (Math.abs(e - a.e) > a.len + 1500 || Math.abs(n - a.n) > a.len + 1500) continue; const [ax, ay] = W.rwLocal(a, n, e), dx = Math.max(0, Math.abs(ax) - a.len / 2 - 300), dy = Math.max(0, ay - (a.ty + a.aw + 60), -ay - 130); ap = Math.min(ap, smooth(0, 160, Math.hypot(dx, dy)) * (Math.abs(ay) < 220 && Math.abs(ax) < a.len / 2 + 1100 ? 0 : 1)); }
        fo *= ap * (1 - ur); fa *= ap * (1 - ur) * (1 - fo); ur *= ap; C[o] = fo * 255; C[o + 1] = ur * 255; C[o + 2] = fa * 255;
      }
    }
    // shaded map picture
    for (let j = j0; j < j1; j++) for (let i = 0; i < N; i++) { const k = (j - j0) * N + i, h = H[k], o = k * 4; let r, g, b; if (h <= 0) { const t = clamp(-h / 40, 0, 1); r = lerp(62, 28, t); g = lerp(124, 66, t); b = lerp(158, 102, t); } else { const F = C[o] / 255 * .75, U = C[o + 1] / 255, t = clamp(h / 1900, 0, 1); r = lerp(lerp(150, 176, t), 82, F); g = lerp(lerp(162, 158, t), 118, F); b = lerp(lerp(108, 136, t), 70, F); if (h > 1450) r = g = b = 225; r = lerp(r, 196, U); g = lerp(g, 176, U); b = lerp(b, 140, U); const s = clamp(1 + (h - H[i ? k - 1 : k] + h - H[Math.min(H.length - 1, k + N)]) / CELL * 1.1, .45, 1.45); r *= s; g *= s; b *= s; } M[o] = Math.min(255, r); M[o + 1] = Math.min(255, g); M[o + 2] = Math.min(255, b); M[o + 3] = 255; }
    return { H: H.slice(0, (j1 - j0) * N), C, M };
  };
  W.generate = async function (progress) {
    finishAirports(); const H = W.H = new Float32Array(N * N), C = W.cover = new Uint8Array(N * N * 4), M = W.pic = new Uint8ClampedArray(N * N * 4), STEP = 64; let next = 0, made = 0;
    const put = (j0, r) => { H.set(r.H, j0 * N); C.set(r.C, j0 * N * 4); const row = N * 4, m = r.M.length / row; for (let j = 0; j < m; j++) M.set(r.M.subarray(j * row, (j + 1) * row), (N - 1 - j0 - j) * row); made += STEP; progress && progress(made / N * .97); };
    const lanes = typeof Worker === 'undefined' || typeof Blob === 'undefined' ? 0 : clamp((navigator.hardwareConcurrency || 4) - 2, 1, 6); let ok = lanes > 0;
    if (ok) {
      const url = URL.createObjectURL(new Blob(['const FS={};(' + mathModule + ')(FS);(' + worldModule + ')(FS);onmessage=m=>{const r=FS.World.rows(m.data,m.data+' + STEP + ');postMessage({j:m.data,r},[r.H.buffer,r.C.buffer,r.M.buffer])}'], { type: 'text/javascript' }));
      try { await Promise.all([...Array(lanes)].map(() => new Promise((res, rej) => { const w = new Worker(url), go = () => { if (next < N) { w.postMessage(next); next += STEP; } else { w.terminate(); res(); } }; w.onmessage = m => { put(m.data.j, m.data.r); go(); }; w.onerror = e => { w.terminate(); rej(e); }; go(); }))); } catch (e) { ok = false; made = 0; }
    }
    if (!ok) for (let j = 0; j < N; j += STEP) { put(j, W.rows(j, j + STEP)); if (progress) await new Promise(r => setTimeout(r, 0)); }
    // roads: midpoint-displaced polylines stored as a distance field
    const r = rng(77); const pts = [...TOWNS.map(T => [T.e, T.n])]; const done = new Set();
    const link = (a, b) => { let L = [a, b]; for (let s = 0; s < 6; s++) { const M = [L[0]]; for (let i = 1; i < L.length; i++) { const p = L[i - 1], q = L[i], dx = q[0] - p[0], dy = q[1] - p[1], k = (r() - .5) * .26; M.push([(p[0] + q[0]) / 2 - dy * k, (p[1] + q[1]) / 2 + dx * k], q); } L = M; } ROADS.push(L); };
    pts.forEach((p, i) => pts.map((q, j) => [Math.hypot(p[0] - q[0], p[1] - q[1]), j]).sort((a, b) => a[0] - b[0]).slice(1, 3).forEach(([d, j]) => { const key = Math.min(i, j) + '-' + Math.max(i, j); if (d < 45000 && !done.has(key)) { done.add(key); link(p, pts[j]); } }));
    for (const a of AIRPORTS) { const p = W.rwPoint(a, a.ax, a.ty + a.aw + 40); let best = null, bd = 1e9; for (const T of TOWNS) { const d = Math.hypot(T.e - p[1], T.n - p[0]); if (d < bd) { bd = d; best = T; } } if (best && bd < 15000) link([p[1], p[0]], [best.e, best.n]); }
    for (const L of ROADS) for (let i = 1; i < L.length; i++) {
      const [ax, ay] = L[i - 1], [bx, by] = L[i], R = 260, i0 = Math.max(0, Math.floor((Math.min(ax, bx) - R + HALF) / CELL)), i1 = Math.min(N - 1, Math.ceil((Math.max(ax, bx) + R + HALF) / CELL)), j0 = Math.max(0, Math.floor((Math.min(ay, by) - R + HALF) / CELL)), j1 = Math.min(N - 1, Math.ceil((Math.max(ay, by) + R + HALF) / CELL)), dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      for (let j = j0; j <= j1; j++) for (let ii = i0; ii <= i1; ii++) { const px = ii * CELL - HALF - ax, py = j * CELL - HALF - ay, tt = clamp((px * dx + py * dy) / l2, 0, 1), d = Math.hypot(px - dx * tt, py - dy * tt), o = (j * N + ii) * 4 + 3; if (d < R) C[o] = Math.min(C[o], d / R * 255); }
    }
    for (const a of AIRPORTS) { const R = a.len / 2 + 500; const i0 = Math.max(0, Math.floor((a.e - R + HALF) / CELL)), j0 = Math.max(0, Math.floor((a.n - R + HALF) / CELL)), m = Math.ceil(2 * R / CELL); for (let j = j0; j < Math.min(N, j0 + m); j++) for (let i = i0; i < Math.min(N, i0 + m); i++) { const [x, y] = W.rwLocal(a, j * CELL - HALF, i * CELL - HALF); if (Math.abs(x) < a.len / 2 + 350 && y > -140 && y < a.ty + a.aw - 10) C[(j * N + i) * 4 + 3] = 255; } }
    progress && progress(1);
  };
  FS.World = W;
}
worldModule(FS);
