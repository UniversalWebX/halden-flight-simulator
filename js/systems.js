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
  // Time to go. The speed is averaged so gusts and turns do not make it jump, the slower last miles are allowed for, and the figure then counts down on its own and is only nudged
  FS.Eta = class { constructor() { this.t = null; this.gs = 0; this.key = ''; this.shown = ''; }
    // left: metres still to fly along the filed course, when there is one
    update(dt, ac, nav, rw, left) { if (nav && left > nav.dist) nav = { ...nav, dist: left }; const o = ac.out, V = ac.P.v, key = rw && rw.apt ? rw.apt.id : ''; if (!nav || !key) { this.t = null; this.shown = '--'; return; } const app = V.app * .5144, cr = V.cruise * .5144 * Math.sqrt(1.225 / FS.isa(Math.max(0, ac.pos[2])).rho), fresh = key !== this.key || this.t === null, fly = !o.wow && o.gs > V.app * .55; this.key = key; const now = fly ? o.gs * .5144 : cr; this.gs += (now - this.gs) * (fresh || !this.gs ? 1 : 1 - Math.exp(-dt / (fly ? 12 : 2)));
      const slow = Math.min(nav.dist, 14000 + app * 60), far = nav.dist - slow, v = Math.max(this.gs, app * .7), raw = far / v + slow / Math.max((Math.min(v, cr) + app) / 2, 12) + (fly ? 0 : 60); if (fresh) this.t = raw; else { this.t = Math.max(0, this.t - (fly ? dt : 0)); const e = raw - this.t; this.t += e * (Math.abs(e) > Math.max(240, raw * .35) ? 1 - Math.exp(-dt / 1.5) : 1 - Math.exp(-dt / 10)); } this.plan = !fly;
      const s = this.t; let m = Math.round(s / 60); if (this.m !== undefined && Math.abs(s / 60 - this.m) < .75) m = this.m; this.m = m; this.shown = s < 300 && fly ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); }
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
  // Easy seaplanes. The stick asks for an attitude instead of moving the elevator directly: let go and it holds what it has, wings level.
  // On the water it finds the right nose height for each part of the takeoff run, softens fast turns, and rounds out the landing by itself.
  // ac: aircraft, v: { pitch, roll, rudder } from the player (-1..1). Call each frame after the controls are set. s: memory between frames
  // Holds the pilot back from pulling into a stall, or scraping the tail on the runway. Takes the stick input, gives back what the elevator gets
  FS.guard = function (ac, ele) {
    const P = ac.P, V = ac.out.ias || 0, al = ac.out.alpha || 0, q = ac.w[1], G = P.guard = P.guard || { tail: FS.tailAngle(P), wing: P.aSt * .86 }; if (V < 12 || Math.abs(ac.euler[0]) > 1.35) return ele;
    const low = ac.out.agl - (P.near || 3) < 9 && ac.euler[0] < .5, top = low ? Math.min(G.tail, V < P.v.r * .93 ? .015 + FS.groundPose(P).pitch * (P.gear[0].p[0] < 0 ? 0 : 1) : G.tail) : 9, a = G.wing - (P.aStF || 0) * (ac.flap || 0); let lim = (a - al) * 7 - q * 1.6; if (low && V < P.v.r * 1.5) lim = Math.min(lim, (top - ac.euler[1]) * 5 - q * 2.2);
    return Math.min(ele, Math.max(lim, -.35)); };
  // the nose-up angle at which the tail meets the runway, a little under
  FS.tailAngle = P => { const m = P.gear[1].p, t = (P.hull || []).filter(h => h[3] === 'tail').map(h => Math.atan2(m[2] - h[2], m[0] - h[0])); return clamp(Math.min(...t, .30) * .8, .10, .24); };
  FS.seaHelp = function (ac, v, dt, s) {
    const P = ac.P, c = ac.ctl, o = ac.out; if (!P.floats || ac.crashed) return; const [bank, th] = ac.euler, V = P.v, q = ac.w[1], hh = o.agl - P.floats.z, onW = ac.onWater, step = ac.water ? ac.water.step : 0; dt = Math.min(dt, .1);
    if (s.ac !== ac || s.t === undefined || ac.t < s.t || ac.t - s.t > .5) { s.ac = ac; s.tp = th; s.I = 0; } s.t = ac.t;
    const roll = clamp(v.roll, -1, 1), pull = clamp(v.pitch, -1, 1), fast = FS.smooth(9, 24, o.gs);
    if (onW) {
      c.ail = clamp(-bank * 3 - ac.w[0] * .8 + roll * .25 * (1 - fast), -1, 1); c.rud = clamp(c.rud, -1 + .82 * fast, 1 - .82 * fast); s.I = 0;
      if (o.gs < 9 && c.thr < .25) { c.ele = Math.max(pull, .6); s.tp = th; return; } // idling along: hold the nose up out of the spray
      const go = c.thr > .3, base = !go ? .10 : step < .4 ? .20 : o.ias > V.r ? .14 : .10; s.tp = clamp(base + (pull > 0 ? .03 : .05) * pull, .05, .22); c.ele = clamp((s.tp - th) * 5 - q * 1.3, -1, 1); return;
    }
    // in the air. slow: getting near the stall for this bank. over: the wing is close to its limit, so ease off whatever the player asks
    const Vs = V.r / Math.sqrt(Math.max(.4, Math.cos(bank))), slow = 1 - FS.smooth(Vs * .96, Vs * 1.12, o.ias), over = clamp((o.alpha - (P.aSt - (P.aStF || 0) * ac.flap - .11)) / .05, 0, 1), lowW = hh < 14 && ac.env.surface(ac.pos[0], ac.pos[1]) === 'water', lim = lowW ? .16 + .5 * clamp(hh / 14, 0, 1) : .66;
    c.rud = clamp(c.rud - v.rudder * .8, -1, 1); // the pedals ask for a gentle turn, so holding one cannot spin the aircraft
    const want = clamp(roll + v.rudder * .3, -1, 1) * Math.min(.62, lim) * (1 - .6 * slow) * (1 - .8 * over), k = clamp(1800 / Math.max(o.qb || 1, 500), .35, 1.6); c.ail = clamp(((want - bank) * 2.2 - ac.w[0] * .55) * k, -1, 1);
    s.tp = clamp(s.tp + pull * .16 * dt, -.20, .26); const top = .24 - .19 * slow; if (s.tp > top) s.tp += (top - s.tp) * Math.min(1, dt * 2.5);
    let tp = s.tp; if (lowW && o.vs < .3) { const vt = -Math.max(.45, hh * .30); if (o.vs < vt || hh < 2.5) { s.fl = clamp((s.fl || 0) + (vt - o.vs) * .05 * dt, 0, .12); tp = clamp(Math.max(tp, th + (vt - o.vs) * .06) + s.fl, .03, .17); s.tp = tp; } } else s.fl = 0;
    if (!lowW || o.vs > .3) tp -= over * .16; const e = tp - th; if (over > .5) s.I = Math.min(s.I, s.I * (1 - dt * 2)); s.I = clamp(s.I + e * 1.6 * dt, -.7, .7); c.ele = clamp((e * 3.4 - q * 1.1 + Math.abs(bank) * .12) * k + s.I, -1, 1);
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
    throttle(dt) { if (!this.athr) return; const a = this.ac, P = a.P; if (a.crashed || a.out.wow && a.out.agl < 9 && a.out.gs < 40) { this.athr = false; return; } const e = Math.max(this.spdSel, P.v.app * (a.flap > 20 || P.flaps.length < 2 ? .95 : a.flap > 1 ? 1.03 : 1.3)) - a.out.ias, r = (a.out.ias - (this.pi ?? a.out.ias)) / Math.max(dt, .004); this.pi = a.out.ias; this.pr = (this.pr || 0) + (r - (this.pr || 0)) * Math.min(1, dt * 1.2); this.ti = clamp(this.ti + (e * .004 - this.pr * .030) * dt, 0, 1); const t = clamp(this.ti + e * .018 - this.pr * .10, 0, 1); a.ctl.thr += clamp(t - a.ctl.thr, -.22 * dt, .22 * dt); }
    update(dt) {
      this.throttle(dt);
      if (!this.on) return; const a = this.ac, [ph, th, ps] = a.euler, c = a.ctl;
      if (a.crashed || Math.abs(ph) > 1.1 || Math.abs(th) > .7) { this.disengage(); this.tripped = true; return; }
      const nav = this.nav && FS.navSolve(a, this.nav), track = Math.atan2(a.vel[1], a.vel[0]) / DEG, hdg = ps / DEG;
      let bt = 0;
      if (this.lat === 'HDG') bt = wrap180(this.hdgBug - hdg) * 1.1;
      else if (this.lat === 'FMS') bt = wrap180(this.trk - track) * 1.1;
      else if (this.lat === 'NAV' && nav) bt = wrap180(nav.brg - track) * 1.1;
      else if (this.lat === 'APR' && nav) { if (nav.locValid) { const hv = (a.P.liner || a.P.heavy), off = nav.xte, icpt = clamp(-off * (hv ? .034 : .055), hv ? -25 : -35, hv ? 25 : 35); bt = wrap180(nav.crs + icpt - track) * (hv ? 1.9 : 1.3); } else bt = wrap180(this.hdgBug - hdg) * 1.1; }
      const P = a.P, kq = clamp(P.apG / Math.max(a.out.qb, 1), .22, 1.3) || 1, G = P.id === 'c172' ? 1 : kq; bt = clamp(bt, -P.apBank, P.apBank) * DEG; this.bankT += clamp(bt - this.bankT, -.09 * dt, .09 * dt);
      c.ail = clamp((this.bankT - ph) * 1.9 - a.w[0] * ((P.liner || P.heavy) ? 1.4 : .55), (P.liner || P.heavy) ? -.9 : -.6, (P.liner || P.heavy) ? .9 : .6) * Math.max(G, (P.liner || P.heavy) ? 1 : .4);
      // vertical
      const vs = a.out.vs / FT * 60; let vT = this.vsSel; const err = this.altSel - a.pos[2] / FT;
      if (this.vert === 'ALTS' || this.vert === 'ALT') vT = clamp(err * 5 * (P.apV || 1), -P.apVS, P.apVS);
      else if (this.vert === 'VS' && this.armAlt && Math.abs(err) < 120) this.vert = 'ALT_';
      if (this.vert === 'ALT_') vT = clamp(err * 5 * (P.apV || 1), -P.apVS, P.apVS);
      if (this.lat === 'APR' && nav && nav.gsValid) { if (!this.gsCap && Math.abs(nav.loc) < 2.5 && Math.abs(nav.gs) < .2) this.gsCap = true; if (this.gsCap) { const base = -a.out.gs * FS.KT * Math.tan(3 * DEG), hErr = Math.tan(nav.gs * DEG) * Math.max(nav.along + 300, 200); vT = clamp((base - hErr * .12) / FT * 60, Math.max(-1100 - P.apVS, base / FT * 60 - 750), 200); } }
      const eVS = clamp(vT - vs, -900, 900) * FT / 60; if (a.out.ias < P.v.app * .92 && eVS > 0) { this.I -= .01 * dt; } else this.I = clamp(this.I + eVS * .011 * (P.apI || 1) * dt * Math.min(1, 65 / Math.max(a.out.V, 30)) * ((P.liner || P.heavy) ? (Math.abs(eVS) > 2.5 ? .12 : .5) : 1), -.25, .28);
      const tT = clamp(this.I + eVS * ((P.liner || P.heavy) ? .022 : .012) * (P.apV || 1) * Math.min(1, 65 / Math.max(a.out.V, 30)), -.2, .24); this.pitchT = tT; c.ele = clamp((tT - th) * 3.6 - a.w[1] * (P.apD || 1.1), -.7, .7) * G; c.trim = clamp(c.trim + clamp(c.ele, -.3, .3) * .35 * dt, -1, 1);
      if (this.auto2) c.rud = clamp(a.out.beta * 3, -.5, .5);
    }
    get modes() { return this.on ? ['AP', this.lat === 'APR' ? (this.nav ? 'APR' : 'APR') : this.lat, this.gsCap ? 'GS' : this.vert === 'VS' ? 'VS' : 'ALT'] : ['', '', '']; }
  }
  FS.Autopilot = Autopilot;
})();
