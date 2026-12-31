// The aircraft picker: every card is the game's own 3D model, drawn with the game's own aircraft shader in a small view of its own.
// The selected card and the one under the pointer turn slowly; drag any card to turn it. The still pictures stay underneath and show whenever 3D is not available.
(function () {
  if (typeof document === 'undefined' || !FS.Renderer) return; const { m4, v3, clamp, DEG } = FS, G = FS.GLSL, KEEP = 28;
  // what a card is painted in unless it is the one you picked: an airline that flies the type
  const WEAR = { ACA: 'b77w b789 a333 b788 dh8 bcs3 e190', WJA: 'b73m', SWA: 'b738 b732 b737', UAL: 'b772 b763 b78x b764 b753', DAL: 'a332 dc9 b739 a339 a359 b717 md80 bcs1', AAL: 'b762 a321 b752 e170 crj9', FDX: 'md11 dc10', UPS: 'b748', DLH: 'b742 a343 b744 a346', BAW: 'a318 vc10 ba11 a388 a35k conc', JBU: 'a20c', FFT: 'a320 a319' }, wear = {}; for (const a in WEAR) for (const id of WEAR[a].split(' ')) wear[id] = a;
  const V = FS.Showroom = { on: false, dead: false, drawn: 0, wear, cards: new Map() };
  // the full light and weather code is for the world outside: a plain studio sky does here
  const STUB = `uniform vec3 u_cam, u_sun, u_sunC, u_amb; uniform sampler2D u_noise; uniform vec4 u_sc; const float PI = 3.14159265;
vec3 skyRad(vec3 d){ return mix(mix(vec3(.10, .11, .13), vec3(.62, .70, .80), smoothstep(-.15, .25, d.y)), vec3(.24, .38, .62), smoothstep(.1, 1., d.y)); }
float smap(int l, vec3 r){ return 1.; } float sunShadow(vec3 w, vec3 N){ return 1.; }
vec3 tone(vec3 x){ x = max(x, 0.); vec3 a = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); return pow(clamp(a, 0., 1.), vec3(1. / 2.2)); } vec3 haze(vec3 c, vec3 rel){ return tone(c); }
`;
  class Room {
    constructor(w, h) {
      const c = this.c = document.createElement('canvas'); c.width = w; c.height = h; const gl = this.gl = c.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' }); if (!gl) throw new Error('no 3D'); c.addEventListener('webglcontextlost', e => { e.preventDefault(); V.stop(); });
      this.models = {}; this.p = {}; this.pend = []; this.aniso = gl.getExtension('EXT_texture_filter_anisotropic'); this.par = gl.getExtension('KHR_parallel_shader_compile'); if (!G.AC_F.includes(G.COMMON)) throw new Error('shader changed'); this.p.ac = this.prog(G.AC_V, G.AC_F.replace(G.COMMON, STUB), 'card');
      const n = 128, d = new Uint8Array(n * n * 4); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let ch = 0; ch < 4; ch++) for (const [q, k] of [[8, .5], [32, .3], [128, .2]]) { const g = Array.from({ length: q * q }, r); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x * q / n, v = y * q / n, i = u | 0, j = v | 0, a = u - i, b = v - j, at = (e, f) => g[(f % q) * q + e % q]; d[(y * n + x) * 4 + ch] += 255 * k * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b); } }
      this.noise = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.noise); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D);
    }
    ready() { const q = this.p.ac.q; return !q || !this.par || this.gl.getProgramParameter(this.p.ac.p, this.par.COMPLETION_STATUS_KHR); }
    model(id) {
      let m = this.models[id]; if (!m) { const { parts, meta } = FS.buildAircraft(id); m = this.models[id] = { meta, p: {}, r: 1, lo: 1e9, hi: -1e9 }; let z0 = 1e9, z1 = -1e9; for (const k in parts) { m.p[k] = this.mesh(parts[k]); if (/wheel|npant|nfork|prop|disc|^gear.$/.test(k)) continue; const v = parts[k].v; for (let i = 0; i < v.length; i += 12) { m.lo = Math.min(m.lo, v[i + 1]); m.hi = Math.max(m.hi, v[i + 1]); z0 = Math.min(z0, v[i + 2]); z1 = Math.max(z1, v[i + 2]); m.r = Math.max(m.r, Math.abs(v[i])); } } m.z = (z0 + z1) / 2; m.r = Math.max(m.r, (z1 - z0) / 2); }
      m.t = ++V.drawn; const L = Object.keys(this.models); if (L.length > KEEP) { const o = L.reduce((a, b) => this.models[a].t < this.models[b].t ? a : b); for (const k in this.models[o].p) { const q = this.models[o].p[k]; this.gl.deleteVertexArray(q.vao); q.bufs.forEach(b => this.gl.deleteBuffer(b)); } delete this.models[o]; } return m;
    }
    shot(id, yaw, pitch, air) {
      const gl = this.gl, w = this.c.width, h = this.c.height, P = FS.PLANES[id], m = this.model(id), f = 22 * DEG, asp = w / h, y = (m.lo + m.hi) / 2; gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
      const t = Math.tan(f / 2), d = Math.max(m.r / (t * asp), ((m.hi - m.lo) / 2 * Math.cos(pitch) + m.r * .8 * Math.abs(Math.sin(pitch))) / t) * .93 + m.r * .62, cam = [0, Math.sin(pitch) * d, Math.cos(pitch) * d], vp = m4.mul(m4.persp(f, asp, d * .05, d * 4), m4.view([1, 0, 0], [0, Math.cos(pitch), -Math.sin(pitch)], [0, Math.sin(pitch), Math.cos(pitch)])), B = m4.mul(m4.rot([0, 1, 0], yaw), m4.trans(0, -y, -m.z));
      this.use(this.p.ac); this.set({ u_vp: vp, u_cam: cam, u_crv: 0, u_sun: v3.norm([.45, .75, .55]), u_sunC: [3.4, 3.2, 2.9], u_amb: [.62, .68, .78], u_sc: [0, 0, 0, 0], u_shad: [0, 0, 0, 0], u_tm: 0, u_expo: 1, u_csh: 1, u_sl: 0, u_panel: 0, u_cab: 0, u_char: 0 });
      const zero = { comp: 0 }; this.aircraft(B, { type: id, air, flap: 0, ail: 0, ele: 0, rud: 0, steer: 0, gearPos: 1, gear: Array(24).fill(zero), wheel: Array(24).fill(0), rpm: 0, prop: .6 }, true);
    }
  }
  Object.setPrototypeOf(Room.prototype, FS.Renderer.prototype); // the drawing code itself is the game's
  let room = null, last = 0, hover = null, slow = 0, eye = null; const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion:reduce)');
  V.stop = () => { V.dead = true; V.on = false; for (const c of V.cards.values()) if (c.cv) { c.cv.remove(); c.cv = null; } };
  // o: { air() → the airline you fly for, shown on the picked card, visible() → is the picker on the screen }
  V.start = (box, o) => {
    if (V.on || V.dead || typeof IntersectionObserver === 'undefined') return; V.on = true; V.o = o;
    eye = new IntersectionObserver(L => { for (const e of L) { const c = V.cards.get(e.target.dataset.p); c.seen = e.isIntersecting; if (!c.seen && c.cv) { c.cv.remove(); c.cv = null; } } }, { root: box, rootMargin: '0px 120px' });
    for (const b of box.children) {
      const c = { id: b.dataset.p, b, cv: null, seen: false, y: -.86, p: 11 * DEG, dirty: true, air: undefined }; V.cards.set(c.id, c); eye.observe(b); let g = null, moved = false; for (const i of b.querySelectorAll('img')) i.draggable = false;
      b.addEventListener('pointerenter', () => { hover = c; }); b.addEventListener('pointerleave', () => { if (hover === c) hover = null; });
      b.addEventListener('pointerdown', e => { if (e.button) return; moved = false; if (c.cv && (e.pointerType === 'mouse' || b.getAttribute('aria-pressed') === 'true')) { g = [e.clientX, e.clientY, 0]; } });
      b.addEventListener('pointermove', e => { if (!g) return; const dx = e.clientX - g[0], dy = e.clientY - g[1]; g[2] += Math.abs(dx) + Math.abs(dy); g[0] = e.clientX; g[1] = e.clientY; if (g[2] < 5) return; if (!moved) { moved = true; try { b.setPointerCapture(e.pointerId); } catch (x) { } } V.turn(c.id, dx * .014, dy * .010); c.hold = performance.now() + 2500; });
      for (const k of ['pointerup', 'pointercancel']) b.addEventListener(k, () => { g = null; });
      b.addEventListener('click', e => { if (moved) { moved = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true); // letting go after a turn does not pick the plane
      b.addEventListener('keydown', e => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!s || !c.cv) return; e.preventDefault(); V.turn(c.id, s * .26, 0); c.hold = performance.now() + 2500; });
    }
    requestAnimationFrame(loop);
  };
  V.turn = (id, y, p) => { const c = V.cards.get(id); if (!c) return; c.y += y; c.p = clamp(c.p + p, -.35, 1.3); c.dirty = true; };
  function paint(c) {
    const t = performance.now(); if (!c.cv) { const v = c.cv = document.createElement('canvas'); v.width = room.c.width; v.height = room.c.height; v.setAttribute('aria-hidden', 'true'); c.b.prepend(v); }
    room.shot(c.id, c.y, c.p, c.air); const g = c.cv.getContext('2d'), w = c.cv.width, h = c.cv.height; g.clearRect(0, 0, w, h); const k = Math.max(0, Math.sin(c.p)); if (k > .02) { g.save(); g.translate(w / 2, h * .70); g.scale(1, .10 + k * .5); const s = g.createRadialGradient(0, 0, 0, 0, 0, w * .36); s.addColorStop(0, 'rgba(0,0,0,.34)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(-w / 2, -w / 2, w, w); g.restore(); } g.drawImage(room.c, 0, 0); c.dirty = false; return performance.now() - t;
  }
  function loop(now) {
    if (V.dead) return; if (!V.o.visible() || document.hidden) { last = 0; return setTimeout(() => requestAnimationFrame(loop), 300); } requestAnimationFrame(loop); const dt = last ? (now - last) / 1000 : 0; if (last && dt < .030) return; last = now;
    try {
      if (!room) { const k = Math.min(2, Math.max(1, devicePixelRatio || 1)); room = new Room(Math.round(264 * k), Math.round(148.5 * k)); return; } if (!room.ready()) return;
      let todo = null; for (const c of V.cards.values()) { if (!c.seen || c.b.hidden) continue; const mine = c.b.getAttribute('aria-pressed') === 'true', air = mine ? V.o.air() || '' : wear[c.id] || ''; if (air !== c.air) { c.air = air; c.dirty = true; } if ((mine || c === hover) && slow < 6 && !(still && still.matches) && !(c.hold > now)) { c.y += Math.min(dt, .1) * .45; c.dirty = true; } if (!c.dirty) continue; if (c.cv) { const ms = paint(c); slow = clamp(slow + (ms > 24 ? 1 : -.2), 0, 8); } else if (!todo || mine) todo = c; }
      if (todo) paint(todo); /* one new model a frame, so nothing is held up */
    } catch (e) { console.error(e); V.stop(); }
  }
})();
