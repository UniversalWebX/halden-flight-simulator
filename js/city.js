// Real buildings. Outlines from OpenStreetMap tiles become boxes the renderer already knows how to draw: houses with gabled roofs, blocks and towers.
function cityModule(FS) {
  const STRIDE = 9; // u, v (0..1 across the tile, v down), yaw, width, depth, height, base above ground, kind, colour (packed)
  const PAL = [[.42, .39, .34], [.33, .19, .14], [.50, .48, .44], [.36, .31, .24], [.29, .31, .33], [.46, .40, .30], [.44, .45, .44]], TALL = [[.30, .34, .38], [.38, .41, .43], [.46, .45, .42], [.25, .30, .35], [.42, .38, .33], [.34, .37, .37]];
  const area = r => { let s = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) s += r[j] * r[i + 1] - r[i] * r[j + 1]; return s / 2; };
  const rgb = s => { const m = /^#([0-9a-f]{6})$/i.exec(s || ''); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => Math.min(.44, Math.max(.05, Math.pow(v / 255, 2.2) * .8))); };
  const pack = c => Math.round(c[0] * 63) * 4096 + Math.round(c[1] * 63) * 64 + Math.round(c[2] * 63), hash = (x, y) => { const q = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return q - Math.floor(q); };
  // keep the part of an outline with u between a and b
  const slab = (P, a, b) => { for (const [lim, s] of [[a, 1], [b, -1]]) { const o = []; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { const p = (P[j] - lim) * s, q = (P[i] - lim) * s; if (p >= 0 !== q >= 0) { const t = p / (p - q); o.push(P[j] + (P[i] - P[j]) * t, P[j + 1] + (P[i + 1] - P[j + 1]) * t); } if (q >= 0) o.push(P[i], P[i + 1]); } P = o; if (P.length < 6) return null; } return P; };
  // smallest rectangle around an outline (metres, y up), tried along each of its longer edges
  function rect(r) {
    let best = null; const E = []; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const dx = r[i] - r[j], dy = r[i + 1] - r[j + 1], l = Math.hypot(dx, dy); if (l > .5) E.push([l, dx / l, dy / l]); } E.sort((a, b) => b[0] - a[0]);
    for (let k = 0; k < Math.min(10, E.length); k++) { const [, c, s] = E[k]; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let i = 0; i < r.length; i += 2) { const u = r[i] * c + r[i + 1] * s, v = -r[i] * s + r[i + 1] * c; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; } const A = (u1 - u0) * (v1 - v0); if (!best || A < best.A) best = { A, c, s, u0, u1, v0, v1 }; }
    if (best && best.u1 - best.u0 < best.v1 - best.v0) { const b = best; best = { A: b.A, c: -b.s, s: b.c, u0: b.v0, u1: b.v1, v0: -b.u1, v1: -b.u0 }; } return best;
  }
  // raw tile -> Float32Array of boxes. size: ground metres across the tile
  function decode(raw, size) {
    const L = raw && raw.length ? FS.MVT.decode(raw, ['building']).building : null, out = []; if (!L) return new Float32Array(0); const E = L.extent, k = size / E;
    for (const f of L.f) {
      if (f.type !== 3 || f.p.hide_3d || !f.g.length) continue; const hv = +f.p.render_height, H = hv > 0 ? Math.min(hv, 560) : 5, base = Math.max(0, +f.p.render_min_height || 0), own = rgb(f.p.colour), sg = Math.sign(area(f.g[0]));
      for (const g of f.g) {
        const a0 = area(g); if (Math.sign(a0) !== sg) continue; const A = Math.abs(a0) * k * k; if (A < 24) continue; const r = new Array(g.length); let cu = 0, cv = 0; for (let i = 0; i < g.length; i += 2) { cu += g[i]; cv += g[i + 1]; } cu /= g.length / 2; cv /= g.length / 2; if (cu < 0 || cv < 0 || cu >= E || cv >= E) continue; for (let i = 0; i < g.length; i += 2) { r[i] = (g[i] - cu) * k; r[i + 1] = -(g[i + 1] - cv) * k; }
        const q = rect(r); if (!q || q.A < 1) continue; const rnd = hash(Math.round(cu), Math.round(cv)), fill = A / q.A, tall = H - base > 16 || base > 0, house = A < 420 && H <= 11 && base === 0, kind = house ? 0 : A > 1800 && H < 13 ? 2 : 1, col = pack(own && rnd < .8 ? own : tall ? TALL[Math.floor(rnd * TALL.length)] : PAL[Math.floor(rnd * PAL.length)]), yaw = Math.atan2(q.s, q.c), h = house ? Math.max(H, 5.4) + rnd * 1.8 : Math.max(3.5, H - base);
        const put = (u, v, w, d) => out.push((cu + (u * q.c - v * q.s) / k) / E, (cv - (u * q.s + v * q.c) / k) / E, yaw, w, d, h, base, kind, col);
        if (fill > .66 || q.A < 500) { const s = Math.sqrt(Math.min(1, fill + .04)); put((q.u0 + q.u1) / 2, (q.v0 + q.v1) / 2, (q.u1 - q.u0) * s, (q.v1 - q.v0) * s); continue; }
        const P = new Array(r.length); for (let i = 0; i < r.length; i += 2) { P[i] = r[i] * q.c + r[i + 1] * q.s; P[i + 1] = -r[i] * q.s + r[i + 1] * q.c; } const w = q.u1 - q.u0, n = Math.max(2, Math.min(7, Math.ceil(w / 16))); // L, U and curved shapes: a row of slices
        for (let i = 0; i < n; i++) { const a = q.u0 + w * i / n, b = a + w / n, S = slab(P, a, b); if (!S) continue; let v0 = 1e9, v1 = -1e9; for (let j = 1; j < S.length; j += 2) { v0 = Math.min(v0, S[j]); v1 = Math.max(v1, S[j]); } const sf = Math.min(1, Math.abs(area(S)) / ((v1 - v0) * (b - a) || 1)); if (v1 - v0 < 1.5) continue; let m = (v0 + v1) / 2; { let s1 = 0, s2 = 0; for (let j = 1; j < S.length; j += 2) { s1 += S[j]; s2++; } m += (s1 / s2 - m) * (1 - sf); } put((a + b) / 2, m, b - a + .05, (v1 - v0) * Math.max(.35, sf)); }
      }
    } return new Float32Array(out);
  }
  FS.CityTile = { decode, rect, STRIDE, unpack: c => [Math.floor(c / 4096) / 63, (Math.floor(c / 64) & 63) / 63, (c & 63) / 63] };
}
cityModule(FS);

(function () {
  const Z = 14, MLAT = 111320, DEG = Math.PI / 180, { STRIDE, unpack } = FS.CityTile;
  // Downtowns whose towers should be on the skyline long before the houses below them load
  const CORES = [[49.284, -123.118], [49.227, -123.002], [49.267, -123.003], [49.205, -122.911], [49.17, -123.137], [49.189, -122.848], [49.277, -122.8], [48.426, -123.366], [49.887, -119.494], [51.047, -114.067], [53.543, -113.494], [52.129, -106.662], [50.449, -104.61], [49.892, -97.139], [43.647, -79.383], [43.671, -79.386], [43.707, -79.398], [43.766, -79.413], [43.59, -79.643], [43.773, -79.257], [43.627, -79.478], [43.794, -79.527], [43.256, -79.87], [42.984, -81.248], [43.451, -80.491], [42.317, -83.039], [45.421, -75.697], [45.427, -75.713], [45.502, -73.567], [45.557, -73.722], [45.523, -73.52], [46.809, -71.217], [44.648, -63.575], [46.09, -64.775], [45.273, -66.063], [47.563, -52.709]];
  // reach: every building within (m). core: distance for downtown towers. cap: boxes drawn. agl: highest height above ground where houses still load
  const Q = [{ reach: 1700, core: 12000, cap: 5000, agl: 900 }, { reach: 2600, core: 16000, cap: 12000, agl: 1300 }, { reach: 3800, core: 22000, cap: 26000, agl: 1900 }, { reach: 5400, core: 26000, cap: 52000, agl: 2600 }];
  const tx = lon => (lon + 180) / 360 * 2 ** Z, ty = lat => { const s = Math.sin(lat * DEG); return (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** Z; }, lonOf = x => x / 2 ** Z * 360 - 180, latOf = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** Z))) / DEG;
  let wk = null, jid = 0; const jobs = new Map();
  const decode = (raw, size) => { if (typeof Worker === 'undefined' || typeof document === 'undefined' || wk === false) return Promise.resolve(FS.CityTile.decode(raw, size)); if (!wk) try { wk = new Worker(URL.createObjectURL(new Blob(['const FS={};globalThis.FS=FS;(' + mvtModule + ')(FS);(' + cityModule + ')(FS);onmessage=m=>{let r;try{r=FS.CityTile.decode(m.data.raw,m.data.size)}catch(e){r=new Float32Array(0)}postMessage({id:m.data.id,r},[r.buffer])}'], { type: 'text/javascript' }))); wk.onmessage = m => { const j = jobs.get(m.data.id); jobs.delete(m.data.id); j && j(m.data.r); }; wk.onerror = () => { for (const j of jobs.values()) j(new Float32Array(0)); jobs.clear(); wk = false; }; } catch (e) { wk = false; return decode(raw, size); } return new Promise(r => { const id = ++jid; jobs.set(id, r); const c = raw.slice(); wk.postMessage({ id, raw: c, size }, [c.buffer]); }); }; // a copy: the tile cache keeps the original

  FS.City = class {
    constructor(R, W) { this.R = R; this.W = W; this.t = new Map(); this.groups = []; this.busy = 0; this.next = 0; this.count = 0; this.gen = 0; this.stats = { tiles: 0, bytes: 0, place: 0 }; }
    clear() { for (const t of this.t.values()) this.drop(t); this.t.clear(); this.groups = []; this.count = 0; this.gen++; }
    drop(t) { if (!t.g) return; const gl = this.R.gl; for (const m of t.g.m) if (m) { gl.deleteVertexArray(m.vao); m.b && gl.deleteBuffer(m.b); } t.g = null; t.n = 0; }
    // call every frame before drawing. quality: 0 to 3, or the renderer's quality object
    update(cam, quality) {
      const G = FS.Geo, W = this.W; if (W.map !== 'canada' || !G.win) { if (this.t.size) this.clear(); return; } if (typeof quality === 'object') quality = quality.trees < 2000 ? 0 : quality.trees < 3000 ? 1 : quality.trees < 5000 ? 2 : 3; const q = Q[quality] || Q[2];
      if (this.frame !== G.frame) { this.frame = G.frame; for (const t of this.t.values()) if (t.g) { t.keepY = true; this.place(t, t.lod); } this.list(); }
      const now = performance.now(); if (now < this.next) return; this.next = now + 120;
      const e = cam.pos[0], n = -cam.pos[2], agl = cam.pos[1] - W.height(n, e), [lat, lon] = G.ll(n, e), size = 40075017 * Math.cos(lat * DEG) / 2 ** Z, want = new Map(), add = (x, y, lod, d) => { const k = x + ',' + y, w = want.get(k); if (!w) want.set(k, { k, x, y, lod, d }); else if (lod > w.lod) w.lod = lod; };
      const cx = tx(lon), cy = ty(lat), reach = agl < q.agl ? q.reach : agl < q.agl * 2.2 ? q.reach * .6 : 0, r = Math.ceil(reach / size); if (reach) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const x = Math.floor(cx) + i, y = Math.floor(cy) + j, d = Math.hypot(Math.max(0, Math.abs(x + .5 - cx) - .5), Math.max(0, Math.abs(y + .5 - cy) - .5)) * size; if (d < reach) add(x, y, 2, d); }
      if (agl < 6500) for (const [la, lo] of CORES) { const [cn, ce] = G.xy(la, lo); if (Math.hypot(cn - n, ce - e) > q.core) continue; const X = tx(lo), Y = ty(la); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const x = Math.floor(X) + i, y = Math.floor(Y) + j; add(x, y, 1, Math.hypot(x + .5 - cx, y + .5 - cy) * size + 800); } }
      const L = [...want.values()].sort((a, b) => a.d - b.d); let room = q.cap, changed = false, placed = 0;
      for (const w of L) {
        let t = this.t.get(w.k); if (!t) { if (this.busy >= 3) continue; t = { ...w, box: null, g: null, n: 0, lod: 0 }; this.t.set(w.k, t); this.load(t); continue; } t.seen = now; if (!t.box || !this.inside(t)) continue;
        const full = t.box.length / STRIDE, lod = w.lod === 2 && full <= room - q.cap * .12 ? 2 : 1, late = t.waits && t.waits.some(a => a.lay); if (room <= 0) { if (t.g) { this.drop(t); changed = true; } continue; } if (t.g !== null && t.lod === lod && !late || t.empty === lod && !late) { room -= t.n; continue; } if (placed) continue; if (late) t.keepY = false; this.place(t, lod); room -= t.n; placed++; changed = true;
      }
      for (const [k, t] of this.t) if (!want.has(k) && t.box && now - (t.seen || 0) > 2500) { this.drop(t); this.t.delete(k); changed = true; } if (changed) this.list();
    }
    inside(t) { const w = FS.Geo.win, h = w.N * w.cell / 2 - 4200, [n, e] = FS.Geo.xy(latOf(t.y + .5), lonOf(t.x + .5)); return Math.abs(e - w.cx) < h && Math.abs(n - w.cy) < h; }
    list() { this.groups = []; this.count = 0; for (const t of this.t.values()) if (t.g) { this.groups.push(t.g); this.count += t.n; } }
    async load(t) { this.busy++; const gen = this.gen; try { const raw = await FS.Stream.tile(Z, t.x, t.y); if (raw) { this.stats.tiles++; this.stats.bytes += raw.length; } const box = raw && raw.length ? await decode(raw, 40075017 * Math.cos(latOf(t.y + .5) * DEG) / 2 ** Z) : new Float32Array(0); if (gen === this.gen) { t.box = box; t.seen = performance.now(); } } catch (e) { t.box = new Float32Array(0); } finally { this.busy--; } }
    // buildings within r metres that an aircraft can run into
    solid(n, e, r) { const L = [], F = FS.Geo.frame, G = FS.Geo; for (const t of this.t.values()) { const B = t.box, ys = t.ys; if (!B || !ys || !t.n) continue; const la0 = latOf(t.y), la1 = latOf(t.y + .5), la2 = latOf(t.y + 1), c2 = 2 * (la0 + la2 - 2 * la1), c1 = la2 - la0 - c2, lo0 = lonOf(t.x), dl = 360 / 2 ** Z, e0 = (lo0 - F.lon) * F.kx, e1 = (lo0 + dl - F.lon) * F.kx, n0 = (la0 - F.lat) * MLAT, n1 = (la2 - F.lat) * MLAT; if (e < Math.min(e0, e1) - r || e > Math.max(e0, e1) + r || n < Math.min(n0, n1) - r || n > Math.max(n0, n1) + r) continue; let vi = 0; for (let i = 0; i < B.length && L.length < 400; i += STRIDE) { const w = B[i + 3], d = B[i + 4], h = B[i + 5]; if (t.lod < 2 && h + B[i + 6] < 24 && w * d < 5000) continue; const y = ys[vi++], v = B[i + 1], be = (lo0 + dl * B[i] - F.lon) * F.kx, bn = (la0 + v * (c1 + v * c2) - F.lat) * MLAT; if (y !== y || Math.abs(be - e) > r + w || Math.abs(bn - n) > r + w) continue; const c = Math.cos(B[i + 2]), s = Math.sin(B[i + 2]); L.push({ low: y + B[i + 6], top: y + B[i + 6] + h, k: h < 12 && w * d < 500 ? FS.Crash.OBJECT.house : h > 60 ? FS.Crash.OBJECT.tower : FS.Crash.OBJECT.building, name: h < 12 && w * d < 500 ? 'a house' : 'a building', has: (E, N, m) => { const x = E - be, z = -(N - bn), a = c * x - s * z, b = s * x + c * z; return Math.abs(a) < w / 2 + m && Math.abs(b) < d / 2 + m; } }); } } return L; }
    // turn stored boxes into drawable instances on the current ground. lod 1 keeps only towers and very large buildings
    place(t, lod) {
      const t0 = performance.now(), G = FS.Geo, W = this.W, B = t.box, arr = [[], []], y0 = t.keepY ? t.ys : null, ys = []; let vi = 0; const la0 = latOf(t.y), la1 = latOf(t.y + .5), la2 = latOf(t.y + 1), c2 = 2 * (la0 + la2 - 2 * la1), c1 = la2 - la0 - c2, lo0 = lonOf(t.x), dl = 360 / 2 ** Z, F = G.frame, [mn, me] = G.xy(la1, lo0 + dl / 2), near = G.near.filter(a => !a.sea && Math.hypot(a.n0 - mn, a.e0 - me) < a.reach + 1500), b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; t.waits = near.filter(a => a.layout && !a.lay);
      for (let i = 0; i < B.length; i += STRIDE) {
        const w = B[i + 3], d = B[i + 4], h = B[i + 5], kind = B[i + 7]; if (lod < 2 && h + B[i + 6] < 24 && w * d < 5000) continue; const v = B[i + 1], e = (lo0 + dl * B[i] - F.lon) * F.kx, n = (la0 + v * (c1 + v * c2) - F.lat) * MLAT; let y;
        if (y0) y = y0[vi]; else { let skip = false; for (const a of near) { const x = e - a.e0, z = n - a.n0; if (Math.abs(x) + Math.abs(z) > a.reach) continue; if (a.lay ? a.lay.inBld(x, z, 3) || a.lay.onRunway(x, z, 30) : a.strips.some(s => { const p = W.rwLocal(s, n, e); return Math.abs(p[0]) < s.len / 2 + 60 && Math.abs(p[1]) < s.wid / 2 + 25; })) { skip = true; break; } } if (skip) y = NaN; else { const c = Math.cos(B[i + 2]), s = Math.sin(B[i + 2]), p = w * .5, r = d * .5; y = Math.min(W.height(n + s * p + c * r, e + c * p - s * r), W.height(n + s * p - c * r, e + c * p + s * r), W.height(n - s * p + c * r, e - c * p - s * r), W.height(n - s * p - c * r, e - c * p + s * r)) - .4; } } ys[vi++] = y; if (y !== y) continue;
        const base = B[i + 6], g = kind === 0 ? 0 : 1, c = unpack(B[i + 8]), top = h + .4, m = Math.max(w, d) * .75; arr[g].push(e, y + base, -n, B[i + 2], w, top, d, c[0], c[1], c[2], kind); b[0] = Math.min(b[0], e - m); b[1] = Math.min(b[1], y); b[2] = Math.min(b[2], -n - m); b[3] = Math.max(b[3], e + m); b[4] = Math.max(b[4], y + base + top); b[5] = Math.max(b[5], -n + m);
      }
      this.drop(t); t.ys = ys; t.keepY = false; t.lod = lod; t.n = (arr[0].length + arr[1].length) / 11; t.empty = t.n ? 0 : lod; if (t.n) { t.g = this.R.boxes({ a: arr, b }); t.g.a = null; } this.stats.place = Math.max(this.stats.place, performance.now() - t0);
    }
  };
})();
