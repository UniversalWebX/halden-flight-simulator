// Floats on water: bow spray, touchdown splashes, the spreading V wake, propeller ripples and their sounds. GL axes (x east, y up, z south).
(function () {
  const { clamp, lerp, smooth, DEG } = FS, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), STRIDE = 13, MAXV = 7200;
  // half: sideways distance of each float. bow, step: how far ahead of the centre of gravity they are. prop: where the propeller blows down on the water
  const DEF = { dhc2: { half: 1.45, bow: 3.6, step: -.35, hump: 9.5, size: 1, prop: 2.6 }, dhc6: { half: 1.9, bow: 5.0, step: -.5, hump: 12.5, size: 1.35, prop: 1.6 }, c172f: { half: 1.15, bow: 2.9, step: -.3, hump: 9, size: .75, prop: 2.2 } };
  const shape = type => { const P = FS.PLANES && FS.PLANES[type] || {}, F = P.floats || {}, B = P.B || 11, d = DEF[type] || { half: B * .11, bow: B * .24, step: -.3, hump: (P.v ? P.v.r : 50) * .5144 * .42, size: clamp(B / 14.6, .6, 1.8), prop: 2 }, w = F.wake || {}; return { ...d, ...w }; };
  const MINE = 260, ROOM = 650; // our share of the particle list, and the point where we stop adding so explosions always have space
  const K = FS.Wake = {
    boats: new Map(), dens: 1, mine: 0, on: true, buf: new Float32Array(MAXV * STRIDE), n: 0, t: 0, sound: null, events: [],
    life: () => 12 + 16 * clamp(K.dens, .3, 1.25),
    // helper: one entry from simulator values. pos = [north, east, height], vel = [north, east, down], hdg in degrees true
    boat: (id, type, pos, vel, hdg, onWater, o = {}) => ({ id, type, pos: [pos[1], pos[2], -pos[0]], vel: [vel[1], -vel[2], -vel[0]], hdg, onWater: +onWater || 0, power: o.power || 0, water: o.water ?? 0, me: !!o.me }),
    reset() { K.boats.clear(); K.n = 0; K.sound && K.sound.quiet(); }, clear(id) { K.boats.delete(id); },
    // the map moved its origin: fn(north, east) -> [north, east]
    shift(fn) { for (const b of K.boats.values()) { for (const s of b.trail) { const [n, e] = fn(-s.z, s.x); s.x = e; s.z = -n; } b.last = null; } },
    puff(p, v, size, grow, life, o) { const X = FS.FX; if (!X || K.mine >= MINE * Math.min(1, K.dens) || X.list.length >= ROOM) return false; const n = X.list.length; X.add(4, p, v, size, grow, life, o); if (X.list.length > n) { X.list[n].wake = 1; K.mine++; } return true; },
    // what the water is doing for a given speed: r is speed over the hump speed
    regime(v, hump) { const r = v / hump, build = smooth(.30, 1, r), step = smooth(1.15, 2.1, r); return { r, step, amount: build * (1 - .60 * step), aft: smooth(.55, 1.9, r), high: build * (1 - .72 * step), wide: lerp(1, .42, step) }; },

    // list: entries from boat(). env: { wind: [x, 0, z] m/s, cam: [x, y, z], inside, paused }
    update(dt, list, env = {}) {
      const X = FS.FX, wind = env.wind || [0, 0, 0], ws = Math.hypot(wind[0], wind[2]), chop = clamp(ws / 11, .06, 1.6), life = K.life(); K.events.length = 0; if (env.paused) { K.sound && K.sound.update([], env, chop, dt); return; } dt = Math.min(dt, .1); K.t += dt; K.mine = 0; if (X) for (const p of X.list) if (p.wake) K.mine++; const seen = new Set();
      for (const q of list) {
        seen.add(q.id); let b = K.boats.get(q.id); if (!b || b.type !== q.type) { b = { id: q.id, type: q.type, trail: [], e: 0, up: q.onWater > 0 ? 0 : 9, g: shape(q.type), slap: rnd(.5), was: q.onWater > 0 }; K.boats.set(q.id, b); }
        const S = b.g, h = q.hdg * DEG, f = [Math.sin(h), -Math.cos(h)], r = [Math.cos(h), Math.sin(h)], on = q.onWater > 0, load = clamp(q.onWater === true ? 1 : q.onWater, 0, 1) || 0, y = q.water, v = Math.hypot(q.vel[0], q.vel[2]), way = q.vel[0] * f[0] + q.vel[2] * f[1], R = K.regime(Math.max(0, way), S.hump), P = (x, s) => [q.pos[0] + f[0] * x + r[0] * s, y + .06, q.pos[2] + f[1] * x + r[1] * s], near = env.cam ? Math.hypot(q.pos[0] - env.cam[0], q.pos[2] - env.cam[2]) : 60, detail = clamp(1.25 - near / 900, 0, 1) * Math.sqrt(S.size);
        b.v = v; b.load = load; b.R = R; b.near = near; b.on = on; b.me = q.me; b.power = q.power;
        // touching down: a burst sized by the sink rate and speed, with a smaller one for each skip
        if (on && !b.was && (b.up > .35 || !q.me && b.up > .8)) { const sink = Math.max(0, b.vy || 0), k = clamp(.25 + sink * .42 + v * .008, .25, 1.8) * S.size; if (v > 6) { const N = Math.round(34 * k * K.dens * (.3 + .7 * detail)); for (let i = 0; i < N; i++) { const s = i & 1 ? 1 : -1, out = rnd(1.2, 6.5) * Math.sqrt(k), a = rnd(-.6, 1.4); K.puff(P(S.step + a, s * (S.half + rnd(.1, .5))), [q.vel[0] * rnd(.35, .75) + r[0] * s * out, rnd(1.2, 5.2) * Math.sqrt(k), q.vel[2] * rnd(.35, .75) + r[1] * s * out], rnd(.09, .24) * S.size, rnd(.4, 1.25) * S.size, rnd(.5, 1.4), { up: -9.8, drag: .7, floor: y, a: rnd(.35, .7) }); } K.events.push({ kind: 'touch', k, near, me: q.me }); } }
        b.up = on ? 0 : b.up + dt; b.was = on; b.vy = lerp(b.vy || 0, -q.vel[1], on ? 1 : Math.min(1, dt * 12));
        if (on && load > 0) {
          // spray sheets: from the bow when ploughing, further aft and flatter as the floats climb onto the step
          const rate = 190 * R.amount * detail * K.dens * (.35 + .65 * load) * S.size; b.e = Math.min(b.e + rate * dt, 24); while (b.e >= 1) { b.e--; const s = Math.random() < .5 ? -1 : 1, x = lerp(S.bow * .72, S.step + .5, R.aft) + rnd(-.45, .45) * S.size, side = Math.random() < .72 ? 1 : -.8, out = (1.0 + 3.4 * R.amount) * rnd(.55, 1.25) * R.wide * side, high = (1.1 + 4.6 * R.high) * rnd(.4, 1.15), drag = lerp(.75, .30, R.step), z = rnd(.07, .17) * S.size; K.puff(P(x, s * (S.half + .22 * side)), [q.vel[0] * drag + r[0] * s * out + wind[0] * .06, high, q.vel[2] * drag + r[1] * s * out + wind[2] * .06], z, rnd(.25, .5 + .45 * R.amount) * S.size, rnd(.4, .95) * (.75 + .4 * R.high), { up: -9.8, drag: .9, floor: y, a: rnd(.22, .34 + .3 * R.amount) }); }
          // the rooster tail behind the step
          if (R.step > .15) { b.e2 = Math.min((b.e2 || 0) + 34 * R.step * detail * K.dens * dt, 8); while (b.e2 >= 1) { b.e2--; const s = Math.random() < .5 ? -1 : 1; K.puff(P(S.step - rnd(1, 2.6), s * S.half + rnd(-.15, .15)), [q.vel[0] * .5 + rnd(-.4, .4), rnd(.8, 2.4), q.vel[2] * .5 + rnd(-.4, .4)], .13 * S.size, .75 * S.size, rnd(.35, .75), { up: -8, drag: 1.1, floor: y, a: .42 }); } }
          // chop hitting the floats
          if ((b.slap -= dt * (.35 + v * .16) * (.4 + chop)) <= 0) { b.slap = rnd(.55, 1.35); const k = clamp(chop * (.25 + v / 22) * (1 - .45 * R.step), .04, 1); K.events.push({ kind: 'slap', k, near, me: q.me }); if (k > .3) for (let i = 0; i < 5 * k * detail * K.dens; i++) { const s = Math.random() < .5 ? -1 : 1; K.puff(P(S.bow * .8, s * S.half), [q.vel[0] * .6 + r[0] * s * rnd(.5, 2), rnd(.8, 2.6) * Math.sqrt(k), q.vel[2] * .6 + r[1] * s * rnd(.5, 2)], .13 * S.size, .7 * S.size, rnd(.4, .8), { up: -9.8, drag: .8, floor: y, a: .5 }); } }
        }
        // wake samples, laid where the floats leave the water
        const T = b.trail, gap = clamp(v * life / 130, .7, 9); for (const s of T) s.t += dt; while (T.length && T[0].t > life) T.shift(); const c = P(S.step - .8, 0), d = b.last ? Math.hypot(c[0] - b.last[0], c[2] - b.last[2]) : 1e9; if (on && (d > gap || !T.length)) { if (d > 120 && d < 1e9) T.length = 0; T.push({ x: c[0], z: c[2], y, rx: r[0], rz: r[1], t: 0, s: b.laid ? clamp(v / 5, 0, 1) * (.35 + .65 * load) : 0, v, cut: !b.laid }); b.last = c; b.laid = true; if (T.length > 150) T.shift(); } if (!on) b.laid = false; b.head = on ? { x: c[0], z: c[2], y, rx: r[0], rz: r[1], t: 0, s: clamp(v / 5, 0, 1) * (.35 + .65 * load), v } : null;
        b.ring = lerp(b.ring || 0, on ? clamp(q.power, 0, 1) * smooth(5, 1.5, v) : 0, Math.min(1, dt * 1.5)); b.rp = P(S.prop - 3.4, 0); b.f = f; b.r = r; b.y = y;
      }
      for (const [id, b] of K.boats) if (!seen.has(id)) { for (const s of b.trail) s.t += dt; while (b.trail.length && b.trail[0].t > life) b.trail.shift(); b.on = false; b.head = null; b.ring = 0; b.was = false; b.laid = false; if (!b.trail.length) K.boats.delete(id); }
      K.sound && K.sound.update([...K.boats.values()], env, chop, dt);
    },

    // half width of the V for a sample: a fast bow wave that then keeps spreading at the speed waves travel
    spread: (s, g) => g.half + .5 + Math.min(s.v * .34, 1.1 + s.v * .05) * s.t * Math.pow(1 + s.t * .06, -.5) + .25,
    // vertices: position, sideways metres, half width, age 0..1, strength, kind, sideways direction, float half spacing, age s, size
    mesh() {
      const o = K.buf, life = K.life(), room = Math.max(8, Math.floor(MAXV / 6 / Math.max(1, K.boats.size)) - 2); let n = 0;
      const edge = (s, side, g) => { const w = s.w, q = n * STRIDE; o[q] = s.x + s.rx * w * side; o[q + 1] = s.y + .05; o[q + 2] = s.z + s.rz * w * side; o[q + 3] = w * side; o[q + 4] = w; o[q + 5] = s.t / life; o[q + 6] = s.s; o[q + 7] = 0; o[q + 8] = s.rx; o[q + 9] = s.rz; o[q + 10] = g.half; o[q + 11] = s.t; o[q + 12] = g.size; n++; };
      for (const b of K.boats.values()) {
        const g = b.g, T = b.trail, N = T.length + (b.head && T.length ? 1 : 0), skip = Math.max(1, Math.ceil(N / room)); let P = null, cut = false;
        for (let i = 0; i < N; i++) { const s = i < T.length ? T[i] : b.head; cut = cut || !!s.cut; if (i % skip && i !== N - 1) continue; s.w = K.spread(s, g); if (P && !cut && n + 6 <= MAXV) { edge(P, -1, g); edge(P, 1, g); edge(s, 1, g); edge(P, -1, g); edge(s, 1, g); edge(s, -1, g); } P = s; cut = false; }
        if (b.ring > .02 && n + 6 <= MAXV) { const R = 13 * g.size + 5, c = b.rp; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) o.set([c[0] + (b.r[0] * i + b.f[0] * j) * R, b.y + .04, c[2] + (b.r[1] * i + b.f[1] * j) * R, i * R, R, j, b.ring, 1, b.r[0], b.r[1], g.half, K.t, g.size], n++ * STRIDE); }
      }
      return K.n = n;
    },
    // called by the renderer before particles are drawn
    draw(R, vp, cam) {
      if (!K.on || !R.p.wake || !K.boats.size) return; const n = K.mesh(); if (!n) return; const gl = R.gl; if (!K.v || K.v.gl !== gl) { K.v = { gl, vao: gl.createVertexArray(), b: gl.createBuffer() }; gl.bindVertexArray(K.v.vao); gl.bindBuffer(gl.ARRAY_BUFFER, K.v.b); gl.bufferData(gl.ARRAY_BUFFER, K.buf.byteLength, gl.DYNAMIC_DRAW); [[0, 3, 0], [1, 4, 12], [2, 4, 28], [3, 2, 44]].forEach(([l, k, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, STRIDE * 4, o); }); }
      R.use(R.p.wake); R.set({ u_vp: vp }); gl.bindVertexArray(K.v.vao); gl.bindBuffer(gl.ARRAY_BUFFER, K.v.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, K.buf.subarray(0, n * STRIDE)); const cull = gl.isEnabled(gl.CULL_FACE); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -24); gl.drawArrays(gl.TRIANGLES, 0, n); gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND); if (cull) gl.enable(gl.CULL_FACE);
    }
  };

  // --- the painted water
  if (FS.GLSL && FS.GLSL.COMMON) {
    const { HEAD, COMMON, BEND } = FS.GLSL;
    FS.GLSL.WAKE_V = HEAD + BEND + `layout(location=0) in vec3 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; layout(location=3) in vec2 d; uniform mat4 u_vp; uniform vec3 u_cam; out vec3 v_w; out vec4 v_b, v_c; out vec2 v_d; void main(){ v_w = a; v_b = b; v_c = c; v_d = d; gl_Position = u_vp * vec4(bend(a - u_cam), 1.); }`;
    FS.GLSL.WAKE_F = HEAD + COMMON + `in vec3 v_w; in vec4 v_b, v_c; in vec2 v_d; out vec4 o; // v_b: sideways m, half width, age 0..1, strength. v_c: kind, direction, float spacing. v_d: age s, size
void main(){ vec3 rel = v_w - u_cam; float D = length(rel); vec3 V = -rel / D; vec2 p = v_w.xz; float px = max(length(fwidth(p)) * .7, .002); vec3 light = u_sunC * cloudShadow(v_w) * max(u_sun.y, 0.) / PI + u_amb; vec2 lat = normalize(v_c.yz + 1e-5); float foam = 0., wave = 0., tilt = 0.; // foam noise is stretched along the wake, so it reads as streaks
  vec2 fw = vec2(lat.y, -lat.x), sp = vec2(dot(p, lat), dot(p, fw)); float st = mix(texture(u_noise, sp * vec2(.62, .11)).g * .5 + texture(u_noise, sp * vec2(1.7, .34) + .3).r * .5, .5, smoothstep(.5, 2.5, px));
  float n = mix(texture(u_noise, p / 3.1 + u_time * .012).r * .55 + texture(u_noise, p / 1.15 - u_time * .02).g * .45, .5, smoothstep(.6, 3., px)), m = texture(u_noise, p / 13.7).g; vec3 N;
  if (v_c.x < .5) { float s = abs(v_b.x), hw = v_b.y, t = v_d.x, fade = 1. - smoothstep(.45, 1., v_b.z), k = v_b.w; float w = .22 + .10 * t, e = (hw - .25 - w - s) / w; float crest = exp(-e * e); tilt = -e * crest * 1.6 * sign(v_b.x) * exp(-t / 9.);
    float inner = sin((hw - s) * (3.6 / (1. + t * .16))) * smoothstep(0., .8, hw - s) * exp(-(hw - s) / (1.4 + t * .35)) * exp(-t / 7.); tilt += inner * .5 * sign(v_b.x); wave = clamp(crest * .8 + abs(inner) * .6, 0., 1.) * exp(-t / 10.);
    float cw = .30 * v_d.y + .20 * t, q = (s - v_c.w * exp(-t / 9.)) / cw; float churn = exp(-q * q) * exp(-t / 8.5), arm = crest * exp(-t / 4.2) * .85; float nn = mix(st, n, smoothstep(1., 7., t)) + .16 * (m - .5), th = mix(.40, .64, smoothstep(0., 9., t)); foam = (churn * .95 + arm * .62) * smoothstep(th - .06, th + .22, nn) + churn * .20 * exp(-t / 4.); foam *= k * fade; wave *= k * fade; N = normalize(vec3(lat.x * tilt * .34 + (n - .5) * .12, 1., lat.y * tilt * .34 + (m - .5) * .12)); }
  else { vec2 q = vec2(v_b.x, v_b.z * v_b.y); float r = length(q * vec2(1., .82)), f = smoothstep(v_b.y, v_b.y * .25, r) * smoothstep(.2, 2., r); float a = sin(r * 5.2 - u_time * 11. + n * 2.4) * .6 + sin(r * 8.7 - u_time * 15. + m * 5.) * .4; f *= mix(1., smoothstep(1.6, .25, px), .85); tilt = a * f; wave = f * v_b.w * smoothstep(.05, .7, abs(a)) * .55; vec2 g = normalize(lat * q.x + vec2(lat.y, -lat.x) * q.y + 1e-4); N = normalize(vec3(g.x * tilt * .20, 1., g.y * tilt * .20)); foam = v_b.w * smoothstep(4.2, 1.2, r) * smoothstep(.52, .8, n) * .35; }
  foam = clamp(foam, 0., 1.); wave = clamp(wave, 0., 1.); float fr = .02 + .98 * pow(1. - max(dot(N, V), 0.), 5.); fr = min(fr, .62); vec3 R = reflect(-V, N); R.y = abs(R.y) + .02; vec3 H = normalize(V + u_sun); vec3 wc = mix(vec3(.010, .034, .046) * light, skyRad(normalize(R)), fr) + u_sunC * pow(max(dot(N, H), 0.), 220.) * .9 * cloudShadow(v_w); float a = 1. - (1. - foam * .86) * (1. - wave * .72); vec3 c = mix(wc, vec3(.74, .79, .80) * light * (.85 + .3 * n), clamp(foam * .86 / max(a, .001), 0., 1.)); if (a < .004) discard; o = vec4(haze(c, rel) * a, a); }`;
  }

  // --- sound: a wash and a hiss for our floats, another pair for the nearest other seaplane, and one-off slaps and splashes. Feeds the main mix of FS.Sound
  FS.WakeSound = class {
    constructor(snd) { this.snd = snd; K.sound = this; }
    build() {
      const s = this.snd, c = s && s.c; if (!c || !s.out) return false; if (this.c === c) return true; this.c = c; const N = Math.round(c.sampleRate * 3), nb = c.createBuffer(1, N, c.sampleRate), d = nb.getChannelData(0), bb = c.createBuffer(1, N, c.sampleRate), e = bb.getChannelData(0); let b = 0; for (let i = 0; i < N; i++) { d[i] = Math.random() * 2 - 1; b = (b + .03 * (Math.random() * 2 - 1)) / 1.03; e[i] = b * 3.2; }
      this.mix = c.createBiquadFilter(); this.mix.type = 'lowpass'; this.mix.frequency.value = 9000; this.mix.connect(s.out); const loop = (buf, type, f, q) => { const a = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(); a.buffer = buf; a.loop = true; a.loopStart = Math.random(); k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; a.connect(k); k.connect(g); g.connect(this.mix); a.start(0, Math.random() * 2); return { f: k.frequency, g: g.gain }; }; this.sets = [0, 1].map(() => ({ wash: loop(bb, 'lowpass', 420, .5), hiss: loop(nb, 'bandpass', 2400, .45), bub: loop(nb, 'bandpass', 620, .8) }));
      // a slap: a dull thump with a wet tail. A splash: longer and brighter
      const make = (L, fn) => { const q = c.createBuffer(1, Math.round(c.sampleRate * L), c.sampleRate), x = q.getChannelData(0); let l = 0, l2 = 0; for (let i = 0; i < x.length; i++) { const t = i / c.sampleRate, w = Math.random() * 2 - 1; l += (w - l) * .05; l2 += (w - l2) * .32; x[i] = fn(t, l, l2, w); } return q; }; this.slaps = [0, 1, 2].map(i => make(.42, (t, l, l2) => Math.sin(6.28 * (92 + i * 17) * t * (1 - t * .7)) * Math.exp(-t * (26 + i * 5)) * .7 + l * 5 * Math.exp(-t * 20) + l2 * .9 * Math.exp(-t * (9 + i * 2)) * Math.min(1, t * 60))); this.splash = make(1.7, (t, l, l2, w) => l * 6 * Math.exp(-t * 7) + (l2 * 1.1 + w * .22) * Math.exp(-t * 2.6) * Math.min(1, t * 22) * (.8 + .2 * Math.sin(t * 41)) + Math.sin(6.28 * 58 * t) * Math.exp(-t * 13) * .8); return true;
    }
    // falling off with distance; our own aircraft is already scaled by the main mix
    gain(me, near) { return me ? 1 : clamp(26 / Math.max(near, 12), 0, 1.4) * smooth(1400, 500, near); }
    // continuous levels for a boat, kept separate so they can be tested without audio
    static levels(b, chop) { if (!b || !b.on) return { wash: 0, hiss: 0, bub: 0, f: 400 }; const v = b.v, R = b.R, k = .3 + .7 * b.load; return { wash: k * (clamp(v / 14, 0, 1) * .36 + R.amount * .39) * (1 - .35 * R.step), hiss: k * (R.step * .30 + R.amount * .08) * clamp(v / 12, 0, 1.6), bub: k * (.012 + .05 * chop * smooth(9, 1, v) + .05 * smooth(1, 5, v) * (1 - R.step)), f: 300 + v * 22 }; }
    hit(buf, vol, rate) { const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(this.mix); s.start(); }
    update(boats, env, chop, dt) {
      if (!this.build()) return; const t = this.c.currentTime, S = (p, v, k = .12) => p.setTargetAtTime(v, t, k), me = boats.find(b => b.me), other = boats.filter(b => !b.me && b.on).sort((a, b) => a.near - b.near)[0]; this.mix.frequency.setTargetAtTime(env.inside ? 1500 : 11000, t, .1); const inside = env.inside ? .75 : 1; [me, other].forEach((b, i) => { const l = FS.WakeSound.levels(b, chop), g = b ? this.gain(!!b.me, b.near) * inside : 0, q = this.sets[i]; S(q.wash.g, l.wash * g); S(q.wash.f, l.f); S(q.hiss.g, l.hiss * g); S(q.hiss.f, 1900 + (b ? b.v : 0) * 55); S(q.bub.g, l.bub * g); });
      for (const e of K.events) { const g = this.gain(e.me, e.near) * inside; if (g < .02) continue; if (e.kind === 'slap') this.hit(this.slaps[Math.random() * 3 | 0], e.k * .55 * g, rnd(.8, 1.2)); else this.hit(this.splash, clamp(e.k, .2, 1.4) * .75 * g, rnd(.85, 1.1)); }
    }
    quiet() { if (!this.sets) return; const t = this.c.currentTime; for (const q of this.sets) for (const k in q) q[k].g.setTargetAtTime(0, t, .05); }
  };
})();
