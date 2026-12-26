// Development aid: pretends to be a Logitech/Saitek Pro Flight Yoke as Chrome reports it (raw axes, hat on axis 9, 23 buttons).
(function () {
  const Y = window.fakeYoke = { ax: [0, 0, 1, 1, -1, 0, 0, 0, 0, 1.2857], btn: Array(23).fill(false) };
  const pad = { id: 'Saitek Pro Flight Yoke (Vendor: 06a3 Product: 0bac)', index: 0, connected: true, mapping: '', get axes() { return Y.ax; }, get buttons() { return Y.btn.map(p => ({ pressed: p, value: p ? 1 : 0 })); } };
  navigator.getGamepads = () => [pad, null, null, null];
})();
// Test helpers: step the sim without waiting for animation frames.
window.T = {
  run(s, dt = 1 / 60, each) { FS.manual = true; for (let t = 0; t < s; t += dt) { each && each(t); FS.sim.tick(dt, false); } },
  shot() { FS.manual = true; FS.sim.tick(1 / 60); },
  perf(n = 20) { const g = FS.sim.R.gl, px = new Uint8Array(4), t = performance.now(); for (let i = 0; i < n; i++) { FS.sim.tick(1 / 60); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); } return +((performance.now() - t) / n).toFixed(1); },
  st() { const a = FS.sim.ac, o = a.out, d = 57.29578; return { ias: +o.ias.toFixed(0), alt: +(a.pos[2] / .3048).toFixed(0), agl: +(o.agl / .3048).toFixed(0), vs: +(o.vs * 196.85).toFixed(0), pitch: +(a.euler[1] * d).toFixed(1), bank: +(a.euler[0] * d).toFixed(1), hdg: +(((a.euler[2] * d) + 360) % 360).toFixed(1), rpm: +a.rpm.toFixed(0), thr: +a.ctl.thr.toFixed(2), wow: o.wow, crash: a.crashed }; }
};
T.go = (o) => { Object.assign(FS.sim.cfg, o); FS.sim.newFlight(); FS.sim.ac.flown = true; FS.sim.setState('fly'); document.getElementById('toast').classList.remove('on'); };
T.flare = () => { const S = FS.sim, c = x => Math.max(-1, Math.min(1, x)); let I = .1; T.run(60, 1 / 60, () => { const a = S.ac, e = a.euler, g = a.out.agl - 1.2, n = S.navRw, nv = FS.navSolve(a, n); if (S.ap.on) { if (g < 16) { S.ap.disengage(); I = a.ctl.ele; } return; }
  fakeYoke.ax[2] = g < 6 || a.out.wow ? 1 : 0; const vsT = g > 5 ? -2.6 : -.35 - g * .35, th = .02 + (vsT - a.out.vs) * .05; I = c(I + (th - e[1]) * .02); fakeYoke.ax[1] = a.out.wow ? .1 : c(I + (th - e[1]) * 2 - a.w[1] * .8); const hd = FS.wrap180(n.hdg - nv.xte * .8 - e[2] * 57.3) / 57.3; fakeYoke.ax[0] = a.out.wow ? c(hd * 3) : c((hd * 1.2 - e[0]) * 2); fakeYoke.btn[3] = a.out.wow; }); };
