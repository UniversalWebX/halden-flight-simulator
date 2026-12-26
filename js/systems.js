// Navigation radio (ILS / direct-to) and a KAP140-style two-axis autopilot.
(function () {
  const { clamp, wrap180, wrap360, DEG, FT, NM } = FS;
  // A runway end: {apt, id, n, e, elev, hdg, len} where n/e is the landing threshold
  FS.navSolve = function (ac, rw) {
    if (!rw) return null;
    const h = rw.hdg * DEG; let dn = ac.pos[0] - rw.n, de = ac.pos[1] - rw.e;
    // real map: beyond 40 km follow the great circle, blended in so the needles never jump
    const G = FS.Geo; if (rw.apt && rw.apt.geo && G && G.frame) { const [la, lo] = G.ll(ac.pos[0], ac.pos[1]), a = rw.apt, c = Math.cos(a.lat * DEG) * 111320, s = rw.strip, hh = s.hdg * DEG, t = (rw.k ? 1 : -1) * rw.len / 2, q = G.path(la, lo, a.lat + (s.y + Math.cos(hh) * t) / 111320, a.lon + (s.x + Math.sin(hh) * t) / c), k = FS.smooth(40000, 60000, q.dist); if (k > 0) { const b = q.brg * DEG; dn = FS.lerp(dn, -Math.cos(b) * q.dist, k); de = FS.lerp(de, -Math.sin(b) * q.dist, k); } }
    const along = -(dn * Math.cos(h) + de * Math.sin(h)), xte = -dn * Math.sin(h) + de * Math.cos(h); // along: distance still to threshold; xte: right of centreline
    const locD = along + rw.len + 300, loc = Math.atan2(xte, Math.max(locD, 1)) / DEG, gsD = along + 300, hgt = ac.pos[2] - 1.2 - rw.elev, gs = Math.atan2(hgt, Math.max(gsD, 1)) / DEG;
    const dist = Math.hypot(dn, de), brg = wrap360(Math.atan2(-de, -dn) / DEG);
    return { along, xte, loc, gs: gs - 3, dist, brg, locValid: locD > 0 && dist < 25 * NM && Math.abs(loc) < 35, gsValid: gsD > 0 && dist < 12 * NM && Math.abs(loc) < 10, crs: rw.hdg };
  };
  FS.hasILS = rw => !!(rw && (rw.strip || rw.apt).ils);
  // Airports worth drawing on a cockpit map: inside `reach` metres, most important first
  FS.mapAirports = function (ac, reach, dest) {
    const c = FS.mapAirports, [n, e] = ac.pos; if (c.k && c.k.reach === reach && c.k.dest === dest && c.k.src === FS.World.AIRPORTS.length && Math.abs(n - c.k.n) + Math.abs(e - c.k.e) < reach * .02) return c.k.L;
    const L = []; for (const a of FS.World.AIRPORTS) if (Math.abs(a.n - n) < reach && Math.abs(a.e - e) < reach) L.push([a === dest ? 1e9 : (a.big ? 1e5 : a.kind === 'M' ? 5e4 : 0) + (a.sea ? -2e4 : 0) + a.len, a]);
    L.sort((p, q) => q[0] - p[0]); c.k = { n, e, reach, dest, src: FS.World.AIRPORTS.length, L: L.slice(0, 40).map(x => x[1]) }; return c.k.L;
  };
  // true when a label box is free; remembers it
  FS.labelRoom = (boxes, x, y, w, h) => { for (const b of boxes) if (Math.abs(b[0] - x) < (b[2] + w) / 2 && Math.abs(b[1] - y) < (b[3] + h) / 2) return false; boxes.push([x, y, w, h]); return true; };
  // Rudder assistance for flying without pedals. On the ground it holds the nose straight unless the pilot is steering; in the air it cancels propeller yaw.
  FS.rudderHelp = function (ac, rudder, roll, s) {
    const o = ac.out; if (!o.wow) { s.ref = null; return rudder + clamp(o.pYaw + o.beta * .8, -.6, .6); }
    const P = ac.P, tw = P.gear[0].p[0] < 0; const steer = rudder + roll * .85 * (1 - FS.smooth(18, 32, o.gs)), hdg = ac.euler[2] / DEG;
    if (s.ref == null) s.ref = o.gs > 15 ? Math.atan2(ac.vel[1], ac.vel[0]) / DEG : hdg; // after touchdown, straighten along the direction of travel
    if (Math.abs(steer) > .06 || o.gs < .5) { s.ref = hdg; return steer; }
    return steer + clamp(wrap180(s.ref - hdg) * (tw ? .10 : .12) - ac.w[2] * (tw ? 2.6 : 1.5), -.7, .7);
  };
  class Autopilot {
    constructor(ac) { this.ac = ac; this.on = false; this.hdgBug = 0; this.altSel = 3000; this.pi = undefined; this.vsSel = 0; this.lat = 'ROL'; this.vert = 'VS'; this.I = 0; this.nav = null; this.bankT = 0; this.gsCap = false; this.athr = false; this.spdSel = 0; this.pitchT = 0; this.ti = 0; }
    engage() { const a = this.ac; this.on = true; this.I = a.euler[1]; this.bankT = 0; this.vsSel = Math.round(a.out.vs / FT * 60 / 100) * 100; this.lat = 'ROL'; this.vert = 'VS'; this.gsCap = false; }
    disengage() { this.on = false; }
    toggle() { this.on ? this.disengage() : this.engage(); }
    setLat(m) { this.lat = this.lat === m ? 'ROL' : m; if (m !== 'APR') this.gsCap = false; }
    setVert(m) { if (m === 'ALT') this.altSel = Math.round(this.ac.pos[2] / FT); this.vert = m; }
    // autothrottle: holds the selected speed, with a floor just above the stall
    speed(on) { const a = this.ac; this.athr = on; if (on) { if (!this.spdSel) this.spdSel = Math.round(a.out.ias); this.ti = a.ctl.thr; } }
    throttle(dt) { if (!this.athr) return; const a = this.ac, P = a.P; if (a.crashed || a.out.wow && a.out.agl < 9 && a.out.gs < 40) { this.athr = false; return; } const e = Math.max(this.spdSel, P.v.app * (a.flap > 20 ? .95 : a.flap > 1 ? 1.03 : 1.3)) - a.out.ias, r = (a.out.ias - (this.pi ?? a.out.ias)) / Math.max(dt, .004); this.pi = a.out.ias; this.pr = (this.pr || 0) + (r - (this.pr || 0)) * Math.min(1, dt * 1.2); this.ti = clamp(this.ti + (e * .004 - this.pr * .030) * dt, 0, 1); const t = clamp(this.ti + e * .018 - this.pr * .10, 0, 1); a.ctl.thr += clamp(t - a.ctl.thr, -.22 * dt, .22 * dt); }
    update(dt) {
      this.throttle(dt);
      if (!this.on) return; const a = this.ac, [ph, th, ps] = a.euler, c = a.ctl;
      if (a.crashed || Math.abs(ph) > 1.1 || Math.abs(th) > .7) { this.disengage(); this.tripped = true; return; }
      const nav = this.nav && FS.navSolve(a, this.nav), track = Math.atan2(a.vel[1], a.vel[0]) / DEG, hdg = ps / DEG;
      let bt = 0;
      if (this.lat === 'HDG') bt = wrap180(this.hdgBug - hdg) * 1.1;
      else if (this.lat === 'NAV' && nav) bt = wrap180(nav.brg - track) * 1.1;
      else if (this.lat === 'APR' && nav) { if (nav.locValid) { const hv = a.P.liner, off = nav.xte, icpt = clamp(-off * (hv ? .034 : .055), hv ? -25 : -35, hv ? 25 : 35); bt = wrap180(nav.crs + icpt - track) * (hv ? 1.9 : 1.3); } else bt = wrap180(this.hdgBug - hdg) * 1.1; }
      const P = a.P, kq = clamp(P.apG / Math.max(a.out.qb, 1), .22, 1.3) || 1, G = P.id === 'c172' ? 1 : kq; bt = clamp(bt, -P.apBank, P.apBank) * DEG; this.bankT += clamp(bt - this.bankT, -.09 * dt, .09 * dt);
      c.ail = clamp((this.bankT - ph) * 1.9 - a.w[0] * (P.liner ? 1.4 : .55), P.liner ? -.9 : -.6, P.liner ? .9 : .6) * Math.max(G, P.liner ? 1 : .4);
      // vertical
      const vs = a.out.vs / FT * 60; let vT = this.vsSel; const err = this.altSel - a.pos[2] / FT;
      if (this.vert === 'ALTS' || this.vert === 'ALT') vT = clamp(err * 5, -P.apVS, P.apVS);
      else if (this.vert === 'VS' && this.armAlt && Math.abs(err) < 120) this.vert = 'ALT_';
      if (this.vert === 'ALT_') vT = clamp(err * 5, -P.apVS, P.apVS);
      if (this.lat === 'APR' && nav && nav.gsValid) { if (!this.gsCap && Math.abs(nav.loc) < 2.5 && Math.abs(nav.gs) < .2) this.gsCap = true; if (this.gsCap) { const base = -a.out.gs * FS.KT * Math.tan(3 * DEG), hErr = Math.tan(nav.gs * DEG) * Math.max(nav.along + 300, 200); vT = clamp((base - hErr * .12) / FT * 60, -1100 - P.apVS, 200); } }
      const eVS = clamp(vT - vs, -900, 900) * FT / 60; if (a.out.ias < P.v.app * .92 && eVS > 0) { this.I -= .01 * dt; } else this.I = clamp(this.I + eVS * .011 * dt * Math.min(1, 65 / Math.max(a.out.V, 30)) * (P.liner ? (Math.abs(eVS) > 2.5 ? .12 : .5) : 1), -.25, .28);
      const tT = clamp(this.I + eVS * (P.liner ? .022 : .012) * Math.min(1, 65 / Math.max(a.out.V, 30)), -.2, .24); this.pitchT = tT; c.ele = clamp((tT - th) * 3.6 - a.w[1] * (P.apD || 1.1), -.7, .7) * G; c.trim = clamp(c.trim + clamp(c.ele, -.3, .3) * .35 * dt, -1, 1);
      if (this.auto2) c.rud = clamp(a.out.beta * 3, -.5, .5);
    }
    get modes() { return this.on ? ['AP', this.lat === 'APR' ? (this.nav ? 'APR' : 'APR') : this.lat, this.gsCap ? 'GS' : this.vert === 'VS' ? 'VS' : 'ALT'] : ['', '', '']; }
  }
  FS.Autopilot = Autopilot;
})();
