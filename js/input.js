// Yoke / quadrant / pedals via the browser Gamepad API, plus keyboard and mouse.
(function () {
  const { clamp, lerp } = FS, KEY = 'flightsim.controls.v1';
  const AXES = { roll: ['Roll (yoke turn)', 'c'], pitch: ['Pitch (yoke push/pull)', 'c'], rudder: ['Rudder', 'c'], throttle: ['Throttle', 'l'], prop: ['Propeller lever', 'l'], mixture: ['Mixture', 'l'], brakeL: ['Left toe brake', 'l'], brakeR: ['Right toe brake', 'l'] };
  const ACTIONS = { flapsDown: 'Flaps down one notch', flapsUp: 'Flaps up one notch', trimUp: 'Trim nose up (hold)', trimDown: 'Trim nose down (hold)', brakes: 'Wheel brakes (hold)', parkBrake: 'Parking brake', gear: 'Landing gear up/down', speedbrake: 'Speed brakes', reverse: 'Reverse thrust (hold)', starter: 'Starter (hold)', apToggle: 'Autopilot on/off', apHdg: 'Autopilot heading mode', apNav: 'Autopilot nav mode', apApr: 'Autopilot approach mode', apAlt: 'Autopilot altitude hold', atc: 'Talk to ATC (hold)', talk: 'Push to talk (hold)', view: 'Next camera view', lookLeft: 'Look left (hold)', lookRight: 'Look right (hold)', landing: 'Landing light', pause: 'Pause', reset: 'Restart flight' };
  const AK = 'flightsim.auto.v1', FF = /firefox/i.test(navigator.userAgent); // Firefox lists axes without gaps and reports the hat as four extra buttons
  const isYoke = id => /yoke|0bac/i.test(id), isQuad = id => /quadrant|0c2d/i.test(id), isPed = id => /rudder|pedal|0763|0764/i.test(id);
  const I = {
    AXES, ACTIONS, keys: {}, pressed: [], v: { roll: 0, pitch: 0, rudder: 0, throttle: null, prop: null, mixture: null, brakeL: 0, brakeR: 0 }, src: {}, hat: null, opt: { sens: 1, expo: .25, dead: .02, autoRudder: null, invertHat: false }, binds: {}, btn: {}, calibrated: false, live: {}, prevBtn: {}, mouse: { on: false, x: 0, y: 0 },
    kb: { roll: 0, pitch: 0, rudder: 0 },
    pads() { let l = []; try { l = navigator.getGamepads ? [...navigator.getGamepads()] : []; } catch (e) { } return l.filter(p => p && p.connected !== false); },
    load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) { I.binds = s.binds || {}; I.btn = s.btn || {}; Object.assign(I.opt, s.opt); I.calibrated = !!s.calibrated; } } catch (e) { } },
    save() { try { localStorage.setItem(KEY, JSON.stringify({ binds: I.binds, btn: I.btn, opt: I.opt, calibrated: I.calibrated })); } catch (e) { } },
    // Every axis learns its own range, resting point and jitter from normal use, so no setup is needed
    auto: {}, track: {}, autoT: 0, idx(k) { return this.auto[k] || (this.auto[k] = { lo: 1, hi: -1, rest: null, noise: 0, dir: 0 }); },
    loadAuto() { try { I.auto = JSON.parse(localStorage.getItem(AK)) || {}; } catch (e) { I.auto = {}; } }, saveAuto() { try { localStorage.setItem(AK, JSON.stringify(I.auto)); } catch (e) { } },
    learn(dt) {
      let dirty = false; for (const p of I.pads()) { if (p.mapping === 'standard') continue; p.axes.forEach((v, i) => { if (i === 9 || !Number.isFinite(v) || Math.abs(v) > 1.001) return; const k = p.id + '|' + i, t = I.track[k] || (I.track[k] = { v0: v, moved: false, last: v, ema: v, still: 0, dev: 0 }); if (!t.moved) { if (Math.abs(v - t.v0) < .02) return; t.moved = true; }
        const a = I.idx(k); if (Math.abs(v - t.last) < .35) { if (v < a.lo) { a.lo = v; dirty = true; } if (v > a.hi) { a.hi = v; dirty = true; } } t.last = v; const d = Math.abs(v - t.ema); t.ema += (v - t.ema) * Math.min(1, dt * 6); t.dev += (d - t.dev) * Math.min(1, dt * 3); t.still = d < .012 ? t.still + dt : 0;
        if (t.still > 1 && a.hi - a.lo > .5 && Math.abs(t.ema) < .22) { a.rest = a.rest === null ? t.ema : a.rest + (t.ema - a.rest) * Math.min(1, dt * .8); a.noise = Math.max(a.noise * (1 - dt * .02), t.dev); dirty = true; } }); }
      if (dirty && (I.autoT += dt) > 3) { I.autoT = 0; I.saveAuto(); }
    },
    learned(b, kind) { const a = I.auto[b.id + '|' + b.axis]; if (!a || a.hi < a.lo) return b; if (kind === 'c') { const m = a.rest ?? 0, edge = .985; return { ...b, mid: m, hi: Math.max(m + .55, a.hi * edge), lo: Math.min(m - .55, a.lo * edge), dead: Math.min(.08, a.noise * 4) }; } const top = Math.max(.75, a.hi * .985), bot = Math.min(-.75, a.lo * .985), fwd = a.dir ? a.dir < 0 : b.hi < b.lo; return { ...b, hi: fwd ? bot : top, lo: fwd ? top : bot }; },
    // One-button version: sweep everything once, leave the levers back, done
    sweep: null, startSweep(done) { I.sweep = { stage: 'move', t: 0, quiet: 0, s: {}, done, msg: 'Turn the yoke fully both ways, push and pull it fully, and move every lever and pedal through its whole range.' }; },
    stepSweep(dt) {
      const w = I.sweep; if (!w) return; w.t += dt; let act = false; for (const p of I.pads()) p.axes.forEach((v, i) => { if (i === 9 && p.mapping !== 'standard' || !Number.isFinite(v)) return; const k = p.id + '|' + i, a = w.s[k] || (w.s[k] = { id: p.id, axis: i, lo: v, hi: v, last: v }); a.lo = Math.min(a.lo, v); a.hi = Math.max(a.hi, v); if (Math.abs(v - a.last) > .01) act = true; a.last = v; }); w.quiet = act ? 0 : w.quiet + dt;
      const swept = Object.values(w.s).filter(a => a.hi - a.lo > .9); w.count = swept.length; if (w.stage === 'move') { w.prog = Math.min(1, swept.length / 4); if (swept.length >= 2 && w.quiet > 2) { w.stage = 'rest'; w.quiet = 0; w.msg = 'Good. Pull every lever all the way back, take your feet off the pedals and let go of the yoke.'; } return; }
      w.prog = Math.min(1, w.quiet / 1.5); if (w.quiet < 1.5 || w.t < 1) return; const mid = [], lev = []; for (const a of swept) { const c = (a.last - a.lo) / (a.hi - a.lo); (c > .25 && c < .75 ? mid : lev).push(a); } if (!mid.length) { w.msg = 'I could not find the yoke. Let go of it so it centres itself.'; return; }
      const B = {}, C = (k, a) => { if (a && !B[k]) B[k] = { id: a.id, axis: a.axis, lo: a.lo, hi: a.hi, mid: a.last }; }, L = (k, a) => { if (a && !B[k]) { const up = a.last - a.lo < a.hi - a.last; B[k] = { id: a.id, axis: a.axis, lo: up ? a.lo : a.hi, hi: up ? a.hi : a.lo, mid: null }; } }, by = (x, y) => x.axis - y.axis, on = (l, f) => l.filter(a => f(a.id)).sort(by), ped = on(swept, isPed);
      const ym = on(mid, isYoke), om = on(mid, id => !isYoke(id) && !isPed(id) && !isQuad(id)), m2 = ym.length ? ym : om; C('roll', m2[0]); C('pitch', m2[1]); C('rudder', ped.find(a => mid.includes(a))); if (!ym.length) C('rudder', om[2]); const ql = on(lev, isQuad), yl = on(lev, isYoke), ol = on(lev, id => !isYoke(id) && !isPed(id) && !isQuad(id)), l = [...yl, ...ql, ...ol]; L('throttle', l[0]); if (l.length > 2) { L('prop', l[1]); L('mixture', l[2]); } else L('mixture', l[1]); const pb = ped.filter(a => lev.includes(a)); L('brakeL', pb[0]); L('brakeR', pb[1]);
      I.sweep = null; I.binds = {}; for (const k in AXES) I.binds[k] = B[k] || { off: true }; I.calibrated = true; I.live = {}; for (const k in B) I.live[k + B[k].id + B[k].axis] = { r0: 0, on: true }; I.save(); w.done(Object.keys(B));
    },
    // Best guess before calibration. HID usages X,Y,Z,Rx,Ry,Rz land on axes 0..5 in Chrome and Edge; levers read -1 when pushed forward.
    defaults() {
      const d = {}, set = (k, p, axis, lo, hi) => { if (!d[k] && p.axes.length > axis) d[k] = { id: p.id, axis, lo, hi, mid: AXES[k][1] === 'c' ? 0 : null, auto: true }; }, ps = I.pads();
      for (const p of ps) if (isYoke(p.id)) { set('roll', p, 0, -1, 1); set('pitch', p, 1, -1, 1); set('throttle', p, 2, 1, -1); set('prop', p, 3, 1, -1); set('mixture', p, 4, 1, -1); }
      for (const p of ps) if (isPed(p.id)) { set('rudder', p, p.axes.length > 5 ? 5 : 2, -1, 1); set('brakeL', p, 0, -1, 1); set('brakeR', p, 1, -1, 1); }
      for (const p of ps) if (isQuad(p.id)) { set('throttle', p, 0, 1, -1); set('mixture', p, 2, 1, -1); }
      for (const p of ps) if (!isYoke(p.id) && !isPed(p.id) && !isQuad(p.id)) { set('roll', p, 0, -1, 1); set('pitch', p, 1, -1, 1); if (p.mapping === 'standard') set('rudder', p, 2, -1, 1); }
      for (const k in d) d[k] = I.learned(d[k], AXES[k][1]); return d;
    },
    describe(p) { return isYoke(p.id) ? 'Flight yoke' : isPed(p.id) ? 'Rudder pedals' : isQuad(p.id) ? 'Throttle quadrant' : 'Game controller'; },
    raw(b) { const p = I.pads().find(q => q.id === b.id); return p && b.axis < p.axes.length ? p.axes[b.axis] : null; },
    value(k, b) { const r = I.raw(b); if (r === null) return null; if (AXES[k][1] === 'l') return clamp((r - b.lo) / ((b.hi - b.lo) || 1), 0, 1); const m = b.mid ?? 0; return clamp((b.hi > m) === (r > m) ? (r - m) / ((b.hi - m) || 1) : -(r - m) / ((b.lo - m) || 1), -1, 1); },
    shape(v, own = 0) { const d = Math.max(I.opt.dead, own); v = Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d); const e = I.opt.expo; return clamp((v * (1 - e) + v * v * v * e) * I.opt.sens, -1, 1); },
    active() { const auto = I.defaults(), out = {}; for (const k in AXES) { const b = I.binds[k]; if (b && b.off) continue; out[k] = b && I.raw(b) !== null ? b : auto[k]; } return out; },
    grab: null, poll(dt) {
      if (I.grab && I.grab.free) { const k = Math.exp(-dt * 11); I.grab.x *= k; I.grab.y *= k; if (Math.hypot(I.grab.x, I.grab.y) < .01) I.grab = null; }
      I.learn(dt);
      const K = I.keys, act = I.active(); I.act = act; I.src = {}; const seen = I.live;
      const key = (k, neg, pos, up, back) => { const t = (K[pos] ? 1 : 0) - (K[neg] ? 1 : 0); I.kb[k] += clamp(t - I.kb[k], -(t ? up : back) * dt, (t ? up : back) * dt); return I.kb[k]; };
      const kr = key('roll', 'ArrowLeft', 'ArrowRight', 1.7, 3.2), kp = key('pitch', 'ArrowUp', 'ArrowDown', 1.2, 2.6), ky = key('rudder', 'KeyA', 'KeyD', 1.8, 3);
      for (const k of ['roll', 'pitch', 'rudder']) { const b = act[k], v = b ? I.value(k, b) : null, kv = { roll: kr, pitch: kp, rudder: ky }[k]; if (v !== null) { I.v[k] = clamp(I.shape(v, b.dead) + kv, -1, 1); I.src[k] = 'hw'; } else if (I.grab && k !== 'rudder') { I.v[k] = clamp((k === 'roll' ? I.grab.x : I.grab.y) + kv, -1, 1); I.src[k] = 'mouse'; } else if (I.mouse.on && k !== 'rudder') { I.v[k] = clamp(k === 'roll' ? I.mouse.x : I.mouse.y, -1, 1); I.src[k] = 'mouse'; } else { I.v[k] = kv; I.src[k] = 'kb'; } }
      // Levers take over only once they physically move, so an unreported axis (0) never sets half throttle
      for (const k of ['throttle', 'prop', 'mixture', 'brakeL', 'brakeR']) { const b = act[k]; let v = b ? I.value(k, b) : null; if (v !== null) { const r = I.raw(b), key = k + b.id + b.axis; if (!(key in seen)) seen[key] = { r0: r, on: false }; if (!seen[key].on && Math.abs(r - seen[key].r0) > .015) seen[key].on = true; if (!seen[key].on) v = null; else { I.src[k] = 'hw'; if (v < .02) v = 0; if (v > .98) v = 1; } } I.v[k] = v; }
      // hat switch: axis 9 in Chrome (−1..1 in 45° steps, >1 when centred); d-pad buttons on standard pads
      I.hat = null; for (const p of I.pads()) { if (p.mapping === 'standard') { const b = i => p.buttons[i] && p.buttons[i].pressed ? 1 : 0, x = b(15) - b(14), y = b(12) - b(13); if (x || y) I.hat = Math.atan2(x, y); } else if (FF && isYoke(p.id) && p.buttons.length > 8) { const n = p.buttons.length - 4, b = i => p.buttons[n + i].pressed ? 1 : 0, x = b(3) - b(2), y = b(0) - b(1); if (x || y) I.hat = Math.atan2(x, y); } else if (p.axes.length > 9) { const s = (p.axes[9] + 1) * 3.5, q = Math.round(s); if (q >= 0 && q <= 7 && Math.abs(s - q) < .08) I.hat = q * Math.PI / 4; } }
      // buttons
      I.held = {}; I.lastBtn = null; for (const p of I.pads()) p.buttons.forEach((b, i) => { const k = p.id + '#' + i, was = I.prevBtn[k]; I.prevBtn[k] = b.pressed; if (b.pressed && was === false) I.lastBtn = { id: p.id, btn: i }; for (const a in I.btn) { const m = I.btn[a]; if (m && m.id === p.id && m.btn === i && b.pressed) { I.held[a] = true; if (was === false && !I.capture) I.pressed.push(a); } } });
      if (I.capture && I.lastBtn) { const c = I.capture; I.capture = null; for (const a in I.btn) if (I.btn[a] && I.btn[a].id === I.lastBtn.id && I.btn[a].btn === I.lastBtn.btn) delete I.btn[a]; I.btn[c.action] = I.lastBtn; I.save(); c.done(); }
      if (FS.Touch) FS.Touch.feed(dt); // the controls on a phone's screen
    },
    rearm() { I.live = {}; },
    take() { const p = I.pressed; I.pressed = []; return p; },

    // --- calibration wizard: hold each control at its stop; the axis that moved furthest is learned with direction and range
    wizard: null,
    startWizard(done) {
      const S = [['roll', 'Turn the yoke fully RIGHT and hold it', 'hi'], ['roll', 'Now fully LEFT and hold it', 'lo'], ['pitch', 'PULL the yoke all the way back and hold it', 'hi'], ['pitch', 'Now PUSH it all the way forward and hold it', 'lo'], ['throttle', 'Push the lever you want as THROTTLE fully forward', 'hi'], ['throttle', 'Now pull that throttle lever fully back', 'lo'], ['prop', 'Push the lever you want as PROPELLER fully forward', 'hi', 1], ['prop', 'Now pull that propeller lever fully back', 'lo', 1], ['mixture', 'Push the lever you want as MIXTURE fully forward', 'hi', 1], ['mixture', 'Now pull that mixture lever fully back', 'lo', 1], ['rudder', 'Push the RIGHT rudder pedal all the way and hold it', 'hi', 1], ['rudder', 'Now the LEFT pedal all the way and hold it', 'lo', 1], ['brakeL', 'Press the LEFT toe brake and hold it', 'hi', 1], ['brakeR', 'Press the RIGHT toe brake and hold it', 'hi', 1]];
      I.wizard = { steps: S, i: -1, t: 0, done, out: {}, base: null, msg: 'Let go of the yoke and leave every lever where it is' };
    },
    snapshot() { const o = {}; for (const p of I.pads()) p.axes.forEach((v, i) => { if (!(i === 9 && p.mapping !== 'standard')) o[p.id + '|' + i] = v; }); return o; },
    stepWizard(dt) {
      const w = I.wizard; if (!w) return; const s = I.snapshot(); w.t += dt;
      const begin = () => { w.base = w.i > 0 && w.steps[w.i][2] === 'lo' ? w.base : s; w.from = s; w.cand = null; w.hold = 0; w.prog = 0; };
      if (w.i < 0) { w.prog = clamp(w.t / 1.5, 0, 1); if (w.t > 1.5) { w.rest = s; w.i = 0; w.t = 0; begin(); } return; }
      const st = w.steps[w.i], [ctl, , end] = st, prev = w.out[ctl], used = Object.entries(w.out).filter(([k]) => k !== ctl).map(([, b]) => b.id + '|' + b.axis); let best = null, bd = .3;
      for (const k in s) { if (used.includes(k)) continue; if (end === 'lo' && k !== prev.id + '|' + prev.axis) continue; const d = Math.abs(s[k] - (w.from[k] ?? 0)); if (d > bd) { bd = d; best = k; } }
      if (best && best === w.cand && Math.abs(s[best] - w.last) < .02) w.hold += dt; else w.hold = 0; w.cand = best; w.last = best ? s[best] : 0; w.prog = clamp(w.hold / .6, 0, 1);
      if (w.hold > .6) { const [id, ax] = [best.slice(0, best.lastIndexOf('|')), +best.slice(best.lastIndexOf('|') + 1)], c = AXES[ctl][1] === 'c'; if (end === 'hi') w.out[ctl] = { id, axis: ax, hi: s[best], mid: c ? w.rest[best] : null, lo: c ? 2 * w.rest[best] - s[best] : w.rest[best] }; else w.out[ctl].lo = s[best]; I.next(s); }
    },
    next(s) { const w = I.wizard; s = s || I.snapshot(); w.i++; if (w.i >= w.steps.length) return I.finish(); w.from = s; w.cand = null; w.hold = 0; w.prog = 0; },
    skip() { const w = I.wizard; if (!w || w.i < 0) return; const c = w.steps[w.i][0]; delete w.out[c]; while (w.i < w.steps.length && w.steps[w.i][0] === c) w.i++; if (w.i >= w.steps.length) return I.finish(); const s = I.snapshot(); w.from = s; w.cand = null; w.hold = 0; },
    finish() { const w = I.wizard; I.wizard = null; I.binds = {}; for (const k in AXES) I.binds[k] = w.out[k] || { off: true }; I.calibrated = true; I.live = {}; for (const k in w.out) I.live[k + w.out[k].id + w.out[k].axis] = { r0: 0, on: true }; I.save(); w.done(true); },
    cancelWizard() { const w = I.wizard; I.wizard = null; w && w.done(false); },
    resetBinds() { I.auto = {}; I.track = {}; I.saveAuto(); I.binds = {}; I.btn = {}; I.calibrated = false; I.live = {}; I.save(); }
  };
  FS.Input = I;
})();
