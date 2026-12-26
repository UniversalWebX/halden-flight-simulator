// Headless check of the flight model against the Cessna 172S handbook.  Run: node test/physics.test.js
require('../js/math.js'); require('../js/planes.js'); require('../js/physics.js'); require('../js/systems.js');
const { KT, FT, DEG, clamp } = FS;
const flat = { height: () => 0, normal: () => [0, 0, -1], surface: () => 'paved' };
let bad = 0;
const chk = (name, v, lo, hi, u, ref) => { const ok = v >= lo && v <= hi; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(38)} ${v.toFixed(1).padStart(8)} ${u.padEnd(8)} [${lo}..${hi}] ${ref || ''}`); };
const mk = o => { const a = new FS.Aircraft(flat); if (o.gross) a.payload = 1156 - 767 - 42 * 2.72; Object.assign(a.ctl, o.ctl || {}); a.reset(o); return a; };
// simple test pilot: hold pitch attitude chosen to hold speed or altitude, wings level, ball centred
function fly(a, secs, mode, target) {
  let I = 0, sum = { vs: 0, ias: 0, rpm: 0, tas: 0, n: 0 };
  for (let i = 0; i < secs * 240; i++) {
    const [ph, th, ps] = a.euler; let tp;
    if (mode === 'ias') { const e = a.out.ias - target; I = clamp(I + e * .00001, -.3, .3); tp = .05 + e * .012 + I * 3; }
    else { const e = target - a.pos[2]; const vsT = clamp(e * .1, -3, 3); I = clamp(I + (vsT - a.out.vs) * .00003, -.2, .3); tp = (vsT - a.out.vs) * .01 + I; }
    a.ctl.ele = clamp((tp - th) * 5 - a.w[1] * 1.2 , -1, 1); a.ctl.trim = clamp(a.ctl.trim + a.ctl.ele * .002, -1, 1);
    a.ctl.ail = clamp(-ph * 2 - a.w[0] * .4, -1, 1); a.ctl.rud = clamp(a.out.beta * 4 - a.w[2] * 1, -1, 1);
    a.step(1 / 240); if (i > secs * 160) { sum.vs += a.out.vs; sum.ias += a.out.ias; sum.tas += a.out.tas; sum.rpm += a.rpm; sum.n++; }
  }
  for (const k in sum) if (k !== 'n') sum[k] /= sum.n; return sum;
}
const parts = {};

parts.ground = () => {
  let a, s;
  // static rpm
  a = mk({ n: 0, e: 0, h: 1.18, hdg: 0, V: 0, gross: 1, ctl: { thr: 1, park: true } }); a.ctl.brakeL = a.ctl.brakeR = 1; for (let i = 0; i < 240 * 8; i++) a.step(1 / 240);
  chk('Static RPM', a.rpm, 2250, 2450, 'rpm', 'POH 2300-2400'); chk('Static thrust', a.out.T / 4.448, 480, 640, 'lbf');
  chk('Brakes hold at full power', Math.abs(a.pos[0]), 0, 3, 'm');
  a = mk({ n: 0, e: 0, h: 1.18, hdg: 0, V: 0, ctl: { thr: 0 } }); for (let i = 0; i < 240 * 20; i++) a.step(1 / 240); chk('Idle RPM', a.rpm, 550, 800, 'rpm', '600-700');
  a = mk({ n: 0, e: 0, h: 1.18, hdg: 0, V: 0, running: false, ctl: { thr: 0, park: true } }); for (let i = 0; i < 240 * 30; i++) a.step(1 / 240); chk('Parked drift over 30 s', Math.hypot(a.pos[0], a.pos[1]) * 1000, 0, 20, 'mm'); console.log('     static gear', a.gear.map(g => (g.load / 9.81).toFixed(0) + 'kg').join(' '), 'pitch', (a.euler[1] / DEG).toFixed(2), 'h', a.pos[2].toFixed(3));
  a.ctl.starter = true; let ts = 0; while (!a.running && ts < 10) { a.step(1 / 240); ts += 1 / 240; } a.ctl.starter = false; for (let i = 0; i < 240 * 5; i++) a.step(1 / 240); chk('Starts from cold (RPM after 5 s)', a.rpm, 500, 900, 'rpm');
};
parts.takeoff = () => {
  let a, s;
  // takeoff roll
  a = mk({ n: 0, e: 0, h: 1.18, hdg: 0, V: 0, gross: 1, ctl: { thr: 1, flapSel: 1, trim: .15 } }); let gr = 0, d50 = 0, maxE = 0;
  for (let i = 0; i < 240 * 60 && !d50; i++) { a.ctl.ele = a.out.ias > 53 ? clamp((.13 - a.euler[1]) * 4 - a.w[1], -.2, 1) : .1; a.ctl.rud = clamp(-a.euler[2] * 5 - a.w[2] * 2 - a.pos[1] * .05, -1, 1); a.ctl.ail = clamp(-a.euler[0] * 2 - a.w[0] * .4, -1, 1); a.step(1 / 240); maxE = Math.max(maxE, Math.abs(a.pos[1])); if (!gr && a.airTime > .5) gr = a.pos[0]; if (a.pos[2] > 15.2 + 1.2) d50 = a.pos[0]; }
  chk('Takeoff ground roll', gr / FT, 750, 1300, 'ft', 'POH 960'); chk('Takeoff over 50 ft', d50 / FT, 1400, 2300, 'ft', 'POH 1630'); chk('Runway tracking error', maxE, 0, 8, 'm');
};
parts.climb = () => {
  let a, s;
  a = mk({ n: 0, e: 0, h: 500 * FT, hdg: 0, V: 74 * KT, gross: 1, ctl: { thr: 1, trim: .2 } }); s = fly(a, 50, 'ias', 74); chk('Climb rate at 74 kt', s.vs / FT * 60, 620, 830, 'fpm', 'POH 730'); console.log('     climb rpm', s.rpm.toFixed(0), 'ias', s.ias.toFixed(1), 'trim', a.ctl.trim.toFixed(2), 'rud', a.ctl.rud.toFixed(2), 'alpha', (a.out.alpha / DEG).toFixed(1));
};
parts.vmax = () => {
  let a, s;
  a = mk({ n: 0, e: 0, h: 100, hdg: 0, V: 120 * KT, gross: 1, ctl: { thr: 1 } }); s = fly(a, 120, 'alt', 100); chk('Max level speed, sea level', s.tas, 120, 131, 'KTAS', 'POH 126'); console.log('     rpm', s.rpm.toFixed(0), 'trim', a.ctl.trim.toFixed(2), 'pitch', (a.euler[1] / DEG).toFixed(1));
};
parts.cruise = () => {
  let a, s;
  a = mk({ n: 0, e: 0, h: 8000 * FT, hdg: 0, V: 120 * KT, gross: 1, ctl: { thr: 1, mix: .75 } }); s = fly(a, 120, 'alt', 8000 * FT); chk('Cruise 8000 ft full throttle', s.tas, 115, 129, 'KTAS', 'POH ~122-124'); console.log('     rpm', s.rpm.toFixed(0), 'hp', a.hp.toFixed(0), 'ff', a.ff.toFixed(1));
};
parts.glide = () => {
  let a, s;
  a = mk({ n: 0, e: 0, h: 3000 * FT, hdg: 0, V: 68 * KT, gross: 1, running: false, ctl: { thr: 0, mags: 0 } }); a.rpm = 600; s = fly(a, 50, 'ias', 68); chk('Glide ratio at 68 kt', s.tas * KT / -s.vs, 8, 10.2, ':1', 'POH ~9');
};
parts.stall = () => {
  let a, s;
  for (const [f, lo, hi, ref] of [[0, 46, 56, 'POH 48 KIAS/53 KCAS'], [3, 38, 50, 'POH 40 KIAS/48 KCAS']]) {
    a = mk({ n: 0, e: 0, h: 4000 * FT, hdg: 0, V: 62 * KT, gross: 1, ctl: { thr: 0, flapSel: f } }); let min = 99, warn = 0, I = 0, mb = 0, drop = 0, hold = a.pos[2];
    for (let i = 0; i < 240 * 45; i++) { I = clamp(I + (hold - a.pos[2]) * 1e-5 - a.out.vs * 2e-5, 0, 1); a.ctl.ele = clamp(I - a.w[1] * .5 + .1, -1, 1); a.ctl.ail = clamp(-a.euler[0] - a.w[0] * .3, -.5, .5); a.ctl.rud = clamp(a.out.beta * 3, -1, 1); a.step(1 / 240); if (a.out.stallWarn && !warn) warn = a.out.ias; if (a.gload > .9) min = Math.min(min, a.out.ias); mb = Math.max(mb, Math.abs(a.euler[0])); }
    chk(`Stall speed, flaps ${f * 10}`, min, lo, hi, 'KCAS', ref); console.log('     horn at', warn.toFixed(1), 'max bank', (mb / DEG).toFixed(0), 'alpha', (a.out.alpha / DEG).toFixed(1), 'vs', (a.out.vs / FT * 60).toFixed(0), 'pitch', (a.euler[1] / DEG).toFixed(0));
  }
};
parts.stability = () => {
  let a, s;
  // hands-off dynamic stability
  a = mk({ n: 0, e: 0, h: 1000, hdg: 0, V: 105 * KT, ctl: { thr: .68 } }); fly(a, 90, 'alt', 1000); a.ctl.ele = 0; a.ctl.ail = 0; const v0 = a.out.ias; let mn = 999, mx = 0; a.w[1] += .06; for (let i = 0; i < 240 * 90; i++) { a.ctl.ail = clamp(-a.euler[0] * .5, -.2, .2); a.step(1 / 240); mn = Math.min(mn, a.out.ias); mx = Math.max(mx, a.out.ias); } chk('Hands-off speed excursion', mx - mn, 0, 45, 'kt', 'stable phugoid'); console.log('     trimmed', v0.toFixed(0), 'end', a.out.ias.toFixed(0), 'throttle .68 rpm', a.rpm.toFixed(0));
};
parts.roll = () => {
  let a, s;
  // roll rate
  a = mk({ n: 0, e: 0, h: 1000, hdg: 0, V: 100 * KT, ctl: { thr: .7 } }); a.ctl.ail = 1; let pr = 0; for (let i = 0; i < 240 * 1.5; i++) { a.step(1 / 240); pr = Math.max(pr, a.w[0]); } chk('Max roll rate at 100 kt', pr / DEG, 38, 75, 'deg/s');
};
parts.spin = () => {
  let a, s;
  // spin entry: stall, full rudder, hold; then standard recovery
  a = mk({ n: 0, e: 0, h: 3000, hdg: 0, V: 60 * KT, ctl: { thr: 0 } }); for (let i = 0; i < 240 * 20; i++) { a.ctl.ele = clamp(i / 1400, 0, 1); a.ctl.rud = i > 1300 ? 1 : 0; a.step(1 / 240); } chk('Spin yaw rate (pro-spin held)', Math.hypot(...a.w) / DEG, 60, 260, 'deg/s'); console.log('     alpha', (a.out.alpha / DEG).toFixed(0), 'ias', a.out.ias.toFixed(0), 'vs', (a.out.vs / FT * 60).toFixed(0), a.crashed || '');
  a.ctl.rud = -1; a.ctl.ele = -.4; for (let i = 0; i < 240 * 3; i++) a.step(1 / 240); a.ctl.rud = 0; a.ctl.ele = 0; for (let i = 0; i < 240 * 2; i++) a.step(1 / 240); chk('Rotation after recovery', Math.hypot(...a.w) / DEG, 0, 40, 'deg/s'); console.log('     ', a.crashed || 'recovered', 'alpha', (a.out.alpha / DEG).toFixed(0));
};
parts.autopilot = () => {
  let a, s;
  // autopilot
  if (FS.Autopilot) {
    a = mk({ n: 0, e: 0, h: 1000, hdg: 0, V: 105 * KT, ctl: { thr: .75 } }); a.wind = { dir: 270, kt: 15, turb: .5 }; const ap = new FS.Autopilot(a); ap.hdgBug = 120; ap.altSel = 4000; ap.engage(); ap.setLat('HDG'); ap.setVert('ALTS');
    for (let i = 0; i < 240 * 240; i++) { if (i % 4 === 0) ap.update(4 / 240); a.step(1 / 240); }
    chk('AP heading error', Math.abs(FS.wrap180(a.euler[2] / DEG - 120)), 0, 3, 'deg'); chk('AP altitude error', Math.abs(a.pos[2] / FT - 4000), 0, 60, 'ft');
  }
};

parts.steering = () => { // rudder help on the ground, no pilot input unless stated
  const go = (wd, wk, secs, thr, input = () => [0, 0], o = {}) => { const a = mk({ n: 0, e: 0, h: 1.17, hdg: 0, V: 0, ctl: { thr: 0, trim: .1 }, ...o }); a.wind = { dir: wd, kt: wk, turb: 0 }; const s = {}; for (let t = 0; t < secs && !(thr === 1 && a.out.ias > 57); t += 1 / 240) { a.ctl.thr = Math.min(thr, t / 2); const [r, y] = input(t); a.ctl.rud = clamp(FS.rudderHelp(a, r, y, s), -1, 1); a.ctl.ail = y; a.step(1 / 240); } return a; };
  for (const [wd, wk] of [[0, 0], [90, 10], [270, 10], [270, 15]]) { const a = go(wd, wk, 40, 1); chk(`Takeoff drift, wind ${wd}/${wk}`, Math.abs(a.pos[1]), 0, 4, 'm'); chk('  speed reached', a.out.ias, 57, 60, 'kt'); }
  const H = a => FS.wrap180(a.euler[2] / DEG);
  chk('Taxi: right pedal turns right', H(go(0, 0, 9, .3, t => [t > 7 ? .5 : 0, 0])), 15, 170, 'deg'); chk('Taxi: yoke left turns left', -H(go(0, 0, 9, .3, t => [0, t > 7 ? -.5 : 0])), 12, 170, 'deg');
  { const a = go(0, 0, 9, .3, t => [t > 7 && t < 8 ? .4 : 0, 0]), b = go(0, 0, 12, .3, t => [t > 7 && t < 8 ? .4 : 0, 0]); chk('Holds new heading after a turn', Math.abs(FS.wrap180(H(a) - H(b))), 0, 4, 'deg'); }
  { const a = mk({ n: 0, e: 0, h: 1.3, hdg: 6, V: 0, ctl: {} }); a.vel = [28, 0, .3]; const s = {}; for (let i = 0; i < 240 * 6; i++) { a.ctl.rud = clamp(FS.rudderHelp(a, 0, 0, s), -1, 1); a.step(1 / 240); } chk('Crabbed touchdown straightens', Math.abs(H(a)), 0, 4, 'deg'); chk('  stays upright', a.crashed ? 1 : 0, 0, 0, ''); chk('  sideways drift', Math.abs(a.pos[1]), 0, 12, 'm'); }
};

// Parts are independent: with no argument each runs in its own process, a few at a time.
const want = process.argv[2];
if (want) { parts[want](); process.exitCode = bad ? 1 : 0; }
else {
  const { execFile } = require('child_process'), jobs = Object.keys(parts), lanes = Math.max(1, Math.min(6, require('os').cpus().length >> 1)); let fails = 0, live = 0;
  const next = () => { while (live < lanes && jobs.length) { const j = jobs.shift(), t = Date.now(); live++; execFile(process.execPath, [__filename, j], { timeout: 60000 }, (err, so, se) => { console.log('== ' + j + ' (' + ((Date.now() - t) / 1000).toFixed(1) + ' s)\n' + so.trimEnd() + (se ? '\n' + se : '')); if (err) fails++; live--; next(); }); } if (!live && !jobs.length) { console.log(fails ? '\n' + fails + ' part(s) failed' : '\nAll checks passed'); process.exitCode = fails ? 1 : 0; } }; next();
}
