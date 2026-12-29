// Six-degree-of-freedom flight model driven by the aircraft data in planes.js. Stall handled with per-strip wing model so wing drop and spins emerge.
(function () {
  const { clamp, lerp, smooth, table, quat, m3, v3, KT } = FS;
  const G = 9.80665;
  const Jx = [0, .2, .4, .6, .75, .9, 1.0, 1.3], CTy = [.104, .102, .090, .0675, .0455, .018, -.002, -.06], CPy = [.0585, .0590, .0580, .0520, .0430, .0255, .0105, -.03];
  const STRIPS = [.10, .24, .36, .46].flatMap((y, i) => [-1, 1].map(s => ({ y: s * y, w: [.17, .14, .11, .08][i], tw: [.026, .009, -.014, -.035][i], ail: i > 1 ? 1 : 0, s })));

  FS.isa = h => { // ISA troposphere, then the constant-temperature layer above 11 km
    if (h > 11000) { const p = 22632 * Math.exp(-(h - 11000) / 6341.6); return { T: 216.65, p, rho: p / (287.053 * 216.65), pr: p / 101325 }; }
    const T = 288.15 - .0065 * h, p = 101325 * Math.pow(T / 288.15, 5.25588); return { T, p, rho: p / (287.053 * T), pr: p / 101325 };
  };

  // Height of the wind chop above the mean water level. Small, short waves that run downwind; the renderer may use it too.
  FS.waveAt = (w, n, e, t) => { const k = w.kt; if (k < 3) return 0; const d = w.dir * FS.DEG, u = -(n * Math.cos(d) + e * Math.sin(d)), v = n * Math.sin(d) - e * Math.cos(d), a = Math.min(.24, .0016 * Math.pow(k - 2, 1.45)), L = 4 + k * .42, q = 6.28318 / L, o = Math.sqrt(G * q); return a * (.62 * Math.sin(q * (u + v * .22) - o * t) + .38 * Math.sin(q * 1.73 * (u - v * .37) - o * 1.315 * t + 1.3)); };

  class Aircraft {
    constructor(env, id) {
      this.env = env; this.P = FS.PLANES[id] || FS.PLANES.c172;
      this.ctl = { ail: 0, ele: 0, rud: 0, thr: 0, mix: 1, brakeL: 0, brakeR: 0, park: false, flapSel: 0, trim: 0, prop: 1, gear: 1, speedbrake: 0, mags: 3, starter: false, battery: true, fuelOn: true };
      this.wind = { dir: 0, kt: 0, turb: 0 };
      this.payload = this.P.payload; this.fuel = [...this.P.fuel0]; // US gal
      this.gust = [0, 0, 0]; this.pg = 0;
      this.reset({ n: 0, e: 0, h: 100, hdg: 0, V: 50 });
    }
    setType(id) { this.P = FS.PLANES[id] || FS.PLANES.c172; this.payload = this.P.payload; this.fuel = [...this.P.fuel0]; }
    reset(o) {
      const P = this.P;
      this.pos = [o.n, o.e, o.h];
      const pitch = o.pitch ?? 0; this.beta = P.eng.beta * 1.1; this.gearPos = this.ctl.gear; this.sb = 0; this.rev = 0; this.dead = Array(P.eng.n || 1).fill(false); this.ad = 0; this.al0 = null; this.air = [0, 0]; this.wake = [0, 0]; this.airT = 0; this.brakeT = 0; this.tow = null; this.ctl.rev = 0; this.n1s = null; this.n1 = o.running === false ? 0 : o.V ? .3 + .7 * Math.pow(this.ctl.thr, .8) : .3;
      this.q = quat.fromEuler(0, pitch, o.hdg * FS.DEG);
      this.vel = m3.mul(quat.toMat(this.q), [(o.V || 0), 0, 0]); this.vel[2] = -(o.vs || 0);
      this.w = [0, 0, 0];
      this.rpm = o.running === false ? 0 : (o.V ? P.eng.rpm * .85 : 700); this.running = o.running !== false;
      this.flap = P.flaps[Math.min(this.ctl.flapSel, P.flaps.length - 1)]; this.steer = 0;
      this.gear = P.gear.map(() => ({ comp: 0, zx: 0, zy: 0, load: 0, spin: 0, slip: 0 }));
      this.rollT = 9; this.ditch = null; this.crashed = null; this.onGround = false; this.airTime = 0; this.touch = null;
      if (P.floats) { this.wet = [0, 0, 0]; this.lev = [o.h - 99, o.h - 99, o.h - 99]; this.wetT = 0; this.afloat = false; this.wrud = 1; this.moor = null; this.water = { load: 0, spray: 0, step: 0, u: 0 }; }
      this.oilT = o.running === false ? 15 : 80; this.t = 0; this.acc = [0, 0, -G]; this.gload = 1; this.stall = 0; this.surf = { ail: 0, ele: 0, rud: 0 };
      this.out = {}; this.step(1e-4);
    }
    get mass() { return this.P.m0 + this.payload + (this.fuel[0] + this.fuel[1]) * this.P.fuelKg; }
    get euler() { return quat.toEuler(this.q); }

    windAt(agl) {
      const w = this.wind, k = Math.pow(clamp(agl, 2, 600) / 10, .143) * w.kt * KT, d = w.dir * FS.DEG;
      return [-Math.cos(d) * k, -Math.sin(d) * k, 0];
    }
    turbulence(dt, V, agl) { // Dryden-style first-order shaping filters
      const s = this.wind.turb * (0.55 + this.wind.kt * .035) * smooth(0, 60, agl + 12), L = [lerp(120, 450, smooth(0, 600, agl)), lerp(120, 450, smooth(0, 600, agl)), clamp(agl, 25, 350)];
      const va = Math.max(V, 12);
      for (let i = 0; i < 3; i++) { const a = va / L[i] * dt; this.gust[i] += -this.gust[i] * a + (i == 2 ? .75 : 1) * s * Math.sqrt(2 * a) * gauss(); }
      const a = va / 40 * dt; this.pg += -this.pg * a + s * .035 * Math.min(1, 11 / this.P.B) * Math.sqrt(2 * a) * gauss();
    }

    update(dt) { // variable frame dt -> fixed 240 Hz steps
      this.accum = Math.min((this.accum || 0) + dt, .1);
      const h = 1 / 240; let n = 0;
      while (this.accum >= h) { this.step(h); this.accum -= h; n++; }
      return n;
    }

    step(dt) {
      if (this.crashed) { this.rpm *= 1 - 2 * dt; return; } if (this.ditch) return this.sink(dt);
      this.t += dt;
      const P = this.P, E = P.eng, jet = E.type === 'jet', S = P.S, B = P.B, C = P.C, PROP_D = E.D, PROP_I = E.J, GEAR = P.gear, [Ix, Iy, Iz] = P.I;
      const c = this.ctl, env = this.env, Vgs0 = Math.hypot(this.vel[0], this.vel[1]), R = quat.toMat(this.q), [pN, pE, h] = this.pos;
      const gh = env.height(pN, pE), agl = h - gh, atm = FS.isa(h), rho = atm.rho;
      // --- control surfaces with realistic actuation lag
      const sl = 1 - Math.exp(-dt * 22);
      this.surf.ail += (clamp(c.ail, -1, 1) - this.surf.ail) * sl; this.surf.ele += (clamp(c.ele, -1, 1) - this.surf.ele) * sl; this.surf.rud += (clamp(c.rud, -1, 1) - this.surf.rud) * sl;
      if (c.battery) { const ft = P.flaps[Math.min(c.flapSel, P.flaps.length - 1)]; this.flap += clamp(ft - this.flap, -P.flapRate * dt, P.flapRate * dt); this.gearPos += clamp((P.retract ? c.gear : 1) - this.gearPos, -dt / 6, dt / 6); const auto = jet && this.onGround && c.thr < .06 && this.wowT > .25 && Vgs0 > 12; this.sb += clamp((P.brakeCD ? auto ? 1 : c.speedbrake : 0) - this.sb, -dt * 1.5, dt * 1.5); this.rev += clamp((jet && c.rev && c.thr < .06 && this.wowT > .3 ? 1 : 0) - this.rev, -dt, dt * .8); }
      // --- air-relative velocity
      const wn = this.windAt(agl); if (env.lift && (this.airT -= dt) <= 0) { this.airT = 1 / 30; this.air = env.lift(pN, pE, h, agl) || [0, 0]; this.wake = env.wake && env.wake(pN, pE, h) || [0, 0]; } this.airS = (this.airS || 0) + (this.air[0] + this.wake[1] - (this.airS || 0)) * Math.min(1, dt * 2.5); wn[2] = -this.airS; const va0 = v3.sub(this.vel, wn), Vg0 = v3.len(va0);
      const tb = this.wind.turb; if (tb > 0 || this.air[1] > .05) { this.wind.turb = Math.min(2.2, tb + this.air[1]); this.turbulence(dt, Vg0, agl); this.wind.turb = tb; } else { this.gust = [0, 0, 0]; this.pg = 0; }
      const va = v3.sub(va0, this.gust), vb = m3.tmul(R, va), V = v3.len(vb), Vd = Math.max(V, 8);
      const al = V > .5 ? P.floats && vb[0] < 9 ? Math.atan2(vb[2], Math.max(Math.abs(vb[0]), Math.abs(vb[1]) * .7, 2)) : Math.atan2(vb[2], vb[0]) : 0, be = V > .5 ? Math.asin(clamp(vb[1] / V, -1, 1)) : 0;
      const qb = .5 * rho * V * V, [p, q, r] = this.w;
      const ph = (p + this.pg) * B / (2 * Vd), qh = q * C / (2 * Vd), rh = r * B / (2 * Vd);
      // --- engine & propeller
      const n = Math.max(this.rpm / 60, .01), J = clamp(vb[0] / (n * PROP_D), -.2, 1.6);
      let T = 0, Qp = 0, asym = 0;
      const bt = E.type === 'cs' ? this.beta : E.beta;
      if (E.type === 'cs' && this.rpm > 100) this.beta = clamp(this.beta + clamp((this.rpm - E.rpm * lerp(.65, 1, c.prop)) * .0035, -.6, .6) * dt, E.beta, E.betaMax);
      if (!jet && this.rpm > 5) { T = E.ctK * Math.sqrt(bt) * table(Jx, CTy, J / bt) * rho * n * n * PROP_D ** 4; Qp = Math.pow(bt, 1.5) * table(Jx, CPy, J / bt) * rho * n * n * PROP_D ** 5 / (2 * Math.PI); }
      const nP = jet ? 1 : E.n || 1, live = nP > 1 ? this.dead.reduce((s, x) => s - (x ? 1 : 0), nP) : 1, T1 = T; if (nP > 1) { T = 0; for (let i = 0; i < nP; i++) { const t = this.dead[i] ? -.28 * qb : T1; T += t; asym += E.y[i] * t; } } // several propellers sharing one governor; a dead one is feathered
      const fuel = c.fuelOn && (this.fuel[0] + this.fuel[1]) > .05;
      const mapf = (.195 + .805 * Math.pow(clamp(c.thr, 0, 1), .85)) ; this.map = mapf * atm.p / 3386.39;
      const mBest = .34 + .52 * atm.rho / 1.225, mErr = c.mix - mBest, mixF = c.mix < .12 ? 0 : E.turbine ? 1 : clamp(1 - (mErr < 0 ? 3.4 : .55) * mErr * mErr - (mErr < -.38 ? 1 : 0), 0, 1);
      const canRun = fuel && c.mags > 0 && mixF > .12 && (nP > 1 ? live > 0 : !this.dead[0]);
      if (!jet) {
      if (!this.running && canRun && this.rpm > 160 && (c.starter || this.rpm > 420)) this.running = true;
      if (this.running && (!canRun || this.rpm < 120 && !c.starter)) this.running = false;
      }
      if (jet) {
        const go = fuel && c.mix > .12; if (!this.running && go && this.n1 > .16 && (c.starter || this.n1 > .22)) this.running = true; if (this.running && !go) this.running = false;
        const nE = E.n || 1; if (!this.n1s || this.n1s.length !== nE) this.n1s = Array(nE).fill(this.n1); const spool = (v, on) => { const nt = on ? this.rev > .3 ? .82 : .3 + .7 * Math.pow(clamp(c.thr, 0, 1), .8) : c.starter && c.battery ? .2 : Math.min(.12, V / 900); return v + clamp((nt - v) * (on ? 1.6 : .5), -.16, (.04 + .16 * v) * (E.lag || 1)) * dt; }; for (let i = 0; i < nE; i++) this.n1s[i] = spool(this.n1s[i], this.running && !this.dead[i]); const oldN1 = this.n1; const nt = this.running ? .3 + .7 * Math.pow(clamp(c.thr, 0, 1), .8) : c.starter && c.battery ? .2 : Math.min(.12, V / 900); this.n1 += clamp((nt - this.n1) * (this.running ? 1.6 : .5), -.16, (.04 + .16 * this.n1) * (E.lag || 1)) * dt; this.n1 = this.running ? Math.max(...this.n1s) : this.n1; this.rpm = this.n1 * E.rpm;
        const M_ = V / Math.sqrt(401.9 * atm.T); const full = E.T / nE * Math.pow(rho / 1.225, .75) * (1 - .75 * M_ + .4 * M_ * M_), dir = 1 - 1.42 * smooth(.35, .9, this.rev); T = 0; asym = 0; if (this.running) for (let i = 0; i < nE; i++) { const t1 = this.dead[i] ? -.012 * qb * E.T / 1e5 : full * (.035 + .965 * Math.pow(clamp((this.n1s[i] - .3) / .7, 0, 1), 1.7)) * (this.rev > .3 ? dir * (this.n1s[i] > .5 ? 1 : .3) : 1); T += t1; if (E.y) asym += E.y[i] * t1; } this.mach = M_;
      }
      const T0 = E.T0, Qf = T0 * (.055 + .065 * this.rpm / E.rpm) * (this.rpm > 1 ? 1 : 0);
      let Qe = this.running ? T0 * ((E.turbine ? mapf * Math.min(1, atm.pr * 1.42) : mapf * atm.pr * Math.sqrt(288.15 / atm.T)) - .06) / .94 * mixF * (c.mags === 3 || E.turbine ? 1 : .955) * (this.rpm < 400 ? 1.6 : 1) * smooth(1.148, 1.0556, this.rpm / E.rpm) : 0;
      if (c.starter && c.battery && this.rpm < 330) Qe += E.start * (1 - this.rpm / 380);
      if (!jet) this.rpm = Math.max(0, this.rpm + (Qe - Qf - Qp) / PROP_I * dt * 9.5493);
      if (!jet && this.rpm < 25 && !c.starter && Qe === 0) this.rpm *= 1 - 3 * dt;
      const hp1 = jet ? 0 : Math.max(0, (Qe - Qf) * this.rpm / 9.5493 / 745.7), hp = nP > 1 ? hp1 * live : hp1; this.pw = jet ? clamp((this.n1 - .3) / .7, 0, 1) : clamp(hp1 / (E.T0 * E.rpm / 8100), 0, 1);
      this.ff = !this.running ? 0 : jet ? E.T * .0008 + T / 4.448 * (E.tsfc || .475) * 1.12 / 6.7 : E.turbine ? live * 9 + hp * (E.psfc || .6) / 6.7 : (.4 + hp / 300 + hp * .0735) * (.45 + .63 * c.mix); // US gal/h
      for (let i = 0; i < 2; i++) this.fuel[i] = Math.max(0, this.fuel[i] - this.ff / 7200 * dt);
      this.hp = hp; this.oilT += ((this.running ? 78 + this.pw * 20 : 15) - this.oilT) * dt / 90;
      this.egt = this.running ? jet ? 820 + 480 * this.pw : 1080 + 380 * clamp(1 - Math.abs(mErr + .1) * 1.5, 0, 1) * (.6 + .4 * mapf) : 60;
      const A = Math.PI * PROP_D * PROP_D / 4, u = Math.max(vb[0], 0), vi = T1 > 0 && !jet && live ? -u / 2 + Math.sqrt(u * u / 4 + T1 / (2 * rho * A)) : 0;
      const Vt = u + 1.55 * vi, qt = .5 * rho * (Vt * Vt + vb[1] * vb[1] + vb[2] * vb[2]) ; // dynamic pressure in slipstream at the tail
      const qe = lerp(qb, qt, .62), qr = lerp(qb, qt, .55);
      // --- lift/drag with strip-wise stall
      const fl = this.flap, dCLf = table(P.flaps, P.dCL, fl), dCDf = table(P.flaps, P.dCD, fl) + P.gearCD * this.gearPos + P.brakeCD * this.sb + (P.mach ? 22 * Math.max(0, this.mach - P.mach + .05) ** 2 : 0) + (P.wave ? P.wave * smooth(.9, 1.1, this.mach || 0) + 6 * Math.max(0, qb / P.qmax - .82) ** 2 + (P.mTop ? 8 * Math.max(0, this.mach - P.mTop) ** 2 : 0) : 0);
      const ge = 16 * Math.max(agl + P.hw, .3) / B, gphi = ge * ge / (1 + ge * ge);
      const CLlin = (P.CL0 + dCLf + P.CLa * al) * (1 + .07 * (1 - gphi) * (gphi < 1 ? 1 : 0)) + P.CLq * qh;
      const aSt = P.aSt - P.aStF * fl; // stall angle of the wing
      let CL = CLlin, dl = 0, dn = 0, stalled = 0, CDs = 0;
      const fE = Math.min(1, P.qE / Math.max(qb, 1)), fA = Math.min(1, Math.sqrt(P.qA / Math.max(qb, 1))), da = this.surf.ail * P.da * fA;
      for (const st of STRIPS) {
        const ai = clamp(al + st.tw + (p + this.pg) * st.y * B / Vd - st.ail * st.s * da * .22, -1.5, 1.5);
        const x = Math.abs(ai) , ast = ai > 0 ? aSt : P.aStN, sg = 1 / (1 + Math.exp(-(x - ast - .035) * 38));
        const lin = P.CL0 + dCLf + P.CLa * ai, sep = P.sepG * Math.sin(ai) * Math.cos(ai) * (1 + .3 * dCLf);
        const d = sg * (sep - lin), dd = sg * 1.9 * Math.sin(ai) ** 2;
        CL += st.w * d * 1.0; CDs += st.w * dd; dl -= st.w * d * st.y; dn += st.w * dd * st.y; stalled += st.w * sg;
      }
      this.stall = stalled; if (this.sb > .02) CL *= 1 - (this.onGround ? .72 : .16) * this.sb * (P.liner ? 1 : .7); // spoilers dump lift
      if (this.al0 === null) this.al0 = al; this.ad += (clamp((al - this.al0) / dt, -3, 3) - this.ad) * Math.min(1, dt * 14); this.al0 = al;
      const CLa = clamp(CLlin, -2.2, 2.2), CD = P.CD0 + P.K * CLa * CLa * lerp(.25, 1, gphi) * (1 - .6 * stalled) + dCDf + CDs + P.CDb * be * be + (this.running ? 0 : P.CDoff);
      const de = this.surf.ele * (this.surf.ele > 0 ? P.deU : P.deD) * fE, dt_ = c.trim * P.trimG, dr = this.surf.rud * P.dr;
      const CY = P.CYb * be + P.CYp * ph + P.CYr * rh;
      const Lq = qb * S, L = CL * Lq + P.CLde * de * qe * S * -1, D = CD * Lq; // up-elevator pushes the tail down
      const ca = Math.cos(al), sa = Math.sin(al), cb = Math.cos(be), sb = Math.sin(be);
      const Fd = P.floats && V > .5 ? [-D * vb[0] / V, -D * vb[1] / V, -D * vb[2] / V] : [-D * ca * cb, -D * sb, -D * sa * cb];
      const F = [Fd[0] + L * sa + T, Fd[1] + CY * Lq + P.CYdr * dr * qr * S, Fd[2] - L * ca];
      // --- moments
      const roll = P.Clb * be * (1 + .4 * CLa) + P.Clp * ph + (P.Clr + P.ClrL * CLa) * rh + P.Clda * da * (1 - .5 * stalled) + dl * P.sDl;
      const adh = V > 15 ? clamp(this.ad, -1.5, 1.5) * C / (2 * Vd) : 0, pitchM = P.Cm0 + P.CmF * dCLf - 4.5 * adh - .028 * (1 - gphi) * clamp(CLlin, 0, 2) + P.Cma * al * (1 - .15 * stalled) + P.Cmq * qh * (1 + .5 * stalled) - P.CmS * stalled * Math.sin(clamp(al, -1.2, 1.2));
      const yaw = P.Cnb * be * (1 - .25 * stalled) + P.CnpL * CLa * ph + P.Cnr * rh * (1 + 2.2 * stalled) + P.CndaL * CLa * da + dn * .5;
      const pf = jet || nP > 1 ? 0 : T * PROP_D * .10 * clamp(Math.sin(al) * clamp(u / 25, 0, 1), -.4, .4), sw = jet || nP > 1 ? 0 : .0036 * (Math.max(0, qt - qb) - E.slip * qb) * S * B * .62; // P-factor, spiral slipstream
      const M = [roll * Lq * B + P.Cldr * dr * qr * S * B - (Math.max(0, Qp) - E.Q0 * Math.min(1, qb / E.q0)) * .35,
        pitchM * Lq * C + P.Cmde * (de + dt_) * qe * S * C - T * E.tArm,
        yaw * Lq * B + P.Cndr * dr * qr * S * B - pf - sw - asym];
      if (this.wake[0]) M[0] += this.wake[0] * qb * S * B * .02;
      if (V < 12) { const k = (12 - V) / 12; M[0] -= p * .234 * Ix * k; M[1] -= q * .192 * Iy * k; M[2] -= r * .094 * Iz * k; }
      const hx = jet ? 0 : PROP_I * this.rpm / 9.5493; M[1] -= hx * r; M[2] += hx * q; // gyroscopic
      // --- gravity
      const m = this.mass, gb = m3.tmul(R, [0, 0, m * G]);
      const aeroF = [F[0], F[1], F[2]];
      F[0] += gb[0]; F[1] += gb[1]; F[2] += gb[2];
      // --- landing gear
      let ground = 0, crash = null; const FL = P.floats; this.onWater = false; if (FL) this.probe(dt, R, FL, agl);
      const near = P.near || 8, fk = Math.max(1, m / 1100); // tyre and hull stiffness grow with weight
      const nrm = agl < near ? env.normal(pN, pE) : [0, 0, -1]; // NED, pointing up
      const Vgs = Math.hypot(this.vel[0], this.vel[1]);
      const stT = this.surf.rud * lerp(P.steer[0], P.steer[1], smooth(2, 26, Vgs)); this.steer += (stT - this.steer) * Math.min(1, dt * 8);
      if (agl < near) for (let i = 0; i < 3; i++) {
        const g = GEAR[i], s = this.gear[i]; if (FL && this.wet[i ? 1 : 0]) { s.comp = 0; s.zx = s.zy = 0; s.load = 0; s.slip = 0; continue; } if (this.gearPos < .97) { s.comp = 0; s.load = 0; s.slip = 0; continue; } const rp = m3.mul(R, g.p), wN = pN + rp[0], wE = pE + rp[1], wh = h - rp[2], gz = env.height(wN, wE), pen = gz - wh;
        if (pen <= 0) { s.comp = 0; s.zx = s.zy = 0; s.load = 0; s.slip = 0; s.spin *= 1 - .4 * dt; continue; }
        ground++;
        const vw = v3.add(this.vel, m3.mul(R, v3.cross(this.w, g.p))), vn = v3.dot(vw, nrm);
        if (!this.onGround && i > 0 && !this.touchRec) this.touchRec = { vs: this.vel[2], V, pitch: this.euler[1], bank: this.euler[0], n: pN, e: pE, g: 1 };
        if (vn < -(P.sinkMax || 6.2)) crash = 'Landing gear collapsed on impact';
        const load = clamp(g.k * pen * (1 + pen * 3) - g.c * vn * Math.min(1, pen / .03), 0, m * 58);
        if (pen > (P.travel || .42)) crash = 'Landing gear collapsed on impact';
        s.comp = pen; s.load = load;
        // wheel axes on the ground plane
        let f = [Math.cos(this.steer * (g.steer || 0)), Math.sin(this.steer * (g.steer || 0)), 0]; f = m3.mul(R, f); f = v3.norm(v3.sub(f, v3.scale(nrm, v3.dot(f, nrm))));
        const rt = v3.cross(nrm, f).map(x => -x), vx = v3.dot(vw, f), vy = v3.dot(vw, rt);
        const su = env.surface(wN, wE), grass = su !== 'paved', brk = Math.max(c.park ? 1 : 0, g.brake === 'l' ? c.brakeL : g.brake === 'r' ? c.brakeR : 0) * (g.brake ? 1 : 0);
        const wet = env.wet ? env.wet() : 1, muY = (grass ? .5 : .8) * wet, muB = (grass ? .35 : .62) * brk * wet * (1 - .45 * clamp((this.brakeT - 60) / 60, 0, 1)), muR = FL ? (grass ? .42 : .34) : (grass ? .055 : .016); if (FL) { if (Math.abs(vx) > 1) this.scrape = 1; if (vn < -FL.sink * .75) crash = 'The floats broke on hard ground'; }
        // bristle friction: static grip with a breakaway limit
        s.zy = s.zy + vy * dt; let fy = -(s.zy * 90000 + vy * 2600) * fk, ly = muY * load * (Math.abs(vx) > 6 && this.rollT < 4 ? clamp(Math.abs(vy) / (Math.abs(vx) * (m < 3000 ? .025 : .07)), .12 + this.rollT * .22, 1) : 1); /* just after touchdown the tyres scrub sideways and bite gradually, instead of tripping the aircraft over */ if (Math.abs(fy) > ly) { fy = Math.sign(fy) * ly; s.zy = clamp(-(fy / fk + vy * 2600) / 90000, -.06, .06); } if (Math.abs(vy) > 1.5 || Math.abs(vx) > 3) s.zy *= 1 - 12 * dt;
        let fx = 0; if (brk > .02 || Math.abs(vx) < .15 && this.rpm < 900) { s.zx += vx * dt; const lx = (muB + muR) * load; fx = -(s.zx * 90000 + vx * 3200) * fk; if (Math.abs(fx) > lx) { fx = Math.sign(fx) * lx; s.zx = clamp(-(fx / fk + vx * 3200) / 90000, -.05, .05); } } else { s.zx = 0; fx = -clamp(vx * 900, -1, 1) * muR * load; }
        s.slip = Math.abs(vy) > .8 ? Math.min(1, Math.abs(vy) / 5) : 0; if (brk > .85 && Math.abs(vx) > 4) s.slip = Math.max(s.slip, .6);
        if (brk > .1) this.brakeT += brk * Math.abs(vx) * dt * .035; s.rough = grass ? 1 : .15; const tgt = vx / .22; if (Math.abs(tgt) > 60 && s.spin < tgt * .4) this.chirp = Math.min(1, load / (4000 * fk) + .3); s.spin = tgt;
        const Fw = [nrm[0] * load + f[0] * fx + rt[0] * fy, nrm[1] * load + f[1] * fx + rt[1] * fy, nrm[2] * load + f[2] * fx + rt[2] * fy], Fb = m3.tmul(R, Fw), arm = [g.p[0], g.p[1], g.p[2] - pen], Mw = v3.cross(arm, Fb);
        for (let k = 0; k < 3; k++) { F[k] += Fb[k]; M[k] += Mw[k]; }
        if (su === 'water' && !FL) { const x = this.meetWater(gh, R); if (!x) return; crash = x; }
      } else for (const s of this.gear) { s.comp = 0; s.load = 0; s.slip = 0; s.spin *= 1 - .4 * dt; }
      if (FL) { const w = this.floats(dt, R, FL, F, M, m, agl); ground += w.n; crash = crash || w.crash; if (w.n && !this.onGround && !this.touchRec) this.touchRec = { vs: this.vel[2], V, pitch: this.euler[1], bank: this.euler[0], n: pN, e: pE, g: 1, water: true }; }
      // --- hull contact
      if (!FL) this.scrape = 0; else if (!ground || this.onWater) this.scrape = 0;
      if (agl < near + 2) for (const H_ of P.hull) {
        const hp_ = { p: H_, n: H_[3], soft: H_[3] === 'tail' }, rp = m3.mul(R, hp_.p), gz = env.height(pN + rp[0], pE + rp[1]), pen = gz - (h - rp[2]);
        if (pen > 0) {
          const vw = v3.add(this.vel, m3.mul(R, v3.cross(this.w, hp_.p))), vn = vw[2], sp = v3.len(vw);
          if (FL && this.wet[1]) { // parts that must stay dry
            if (hp_.n === 'propeller') crash = 'Propeller hit the water'; else if (hp_.n === 'wingtip') { if (sp > 7 && (!this.easy || pen > 1.6)) crash = 'Wingtip caught the water'; } else if (hp_.n === 'tail') { if (sp > 14 && (!this.easy || pen > 1.2)) crash = 'Tail struck the water'; } else if (hp_.n === 'roof' || hp_.n === 'fin') crash = 'Capsized'; else if (sp > 5 || pen > .5) crash = 'The floats went under';
            const f = -(pen * 9000 + Math.max(0, vn) * 3000) * fk * .5, Fb = m3.tmul(R, [-vw[0] * 300 * fk, -vw[1] * 300 * fk, f]), Mw = v3.cross(hp_.p, Fb); for (let k = 0; k < 3; k++) { F[k] += Fb[k]; M[k] += Mw[k]; } continue; }
          if (env.surface(pN, pE) === 'water') { const x = this.meetWater(gh, R); if (!x) return; crash = x; }
          else if (!hp_.soft && (vn > 2.2 || sp > 9) || vn > 5) crash = { wingtip: 'Wing struck the ground', propeller: 'Propeller strike', nose: 'Nose-over', engine: 'Engine struck the ground', tail: 'Tail strike', belly: 'Impact with terrain', roof: 'Aircraft inverted', fin: 'Aircraft inverted' }[hp_.n];
          const fz = -(pen * 40000 + Math.max(0, vn) * 4000) * fk, fr = clamp(sp * 500, 0, 1) * Math.abs(fz) * .4 / Math.max(sp, .1);
          const Fb = m3.tmul(R, [-vw[0] * fr, -vw[1] * fr, fz]), Mw = v3.cross(hp_.p, Fb); for (let k = 0; k < 3; k++) { F[k] += Fb[k]; M[k] += Mw[k]; } this.scrape = 1;
        }
      }
      if (agl < -3) crash = 'Impact with terrain';
      // --- integrate
      const Fn = m3.mul(R, F); for (let i = 0; i < 3; i++) this.vel[i] += Fn[i] / m * dt;
      this.w[0] += (M[0] - (Iz - Iy) * q * r) / Ix * dt; this.w[1] += (M[1] - (Ix - Iz) * p * r) / Iy * dt; this.w[2] += (M[2] - (Iy - Ix) * p * q) / Iz * dt;
      for (let i = 0; i < 3; i++) this.w[i] = clamp(this.w[i], -9, 9);
      this.pos[0] += this.vel[0] * dt; this.pos[1] += this.vel[1] * dt; this.pos[2] -= this.vel[2] * dt;
      const [a, b, cc, d] = this.q, [wp, wq, wr] = this.w, hh = dt / 2;
      this.q = [a + hh * (-b * wp - cc * wq - d * wr), b + hh * (a * wp + cc * wr - d * wq), cc + hh * (a * wq - b * wr + d * wp), d + hh * (a * wr + b * wq - cc * wp)]; const ql = Math.hypot(...this.q); this.q = this.q.map(x => x / ql);
      this.brakeT = Math.max(0, this.brakeT - dt * .25); this.wowT = ground ? (this.wowT || 0) + dt : 0; if (this.tow && ground) { const f = m3.mul(R, [1, 0, 0]), l = Math.hypot(f[0], f[1]) || 1; this.vel[0] = f[0] / l * this.tow.v; this.vel[1] = f[1] / l * this.tow.v; this.w = [this.w[0] * .9, this.w[1] * .9, this.tow.r]; for (const s of this.gear) s.zx = s.zy = 0; }
      // --- structural limits & bookkeeping
      const sf = 1 - Math.exp(-dt * 12); // felt acceleration (non-gravitational), body axes
      for (let i = 0; i < 3; i++) this.acc[i] += ((F[i] - gb[i]) / m - this.acc[i]) * sf;
      this.gload = -this.acc[2] / G;
      const ias = Math.sqrt(2 * qb / 1.225) / KT;
      if (ias > P.vne * 1.178) crash = 'Structural failure: exceeded never-exceed speed'; if (this.gload > P.g[0] || this.gload < P.g[1]) if (!ground) crash = 'Structural failure: overstressed the airframe';
      if (ground) { this.rollT += dt; if (this.touchRec) this.touchRec.g = Math.max(this.touchRec.g, this.gload); if (this.airTime > 4 && this.touchRec) { this.touch = this.touchRec; } if (this.gear[1].load + this.gear[2].load > m * 2.4) this.airTime = 0; this.onGround = true; }
      else { if (this.airTime > 1) this.rollT = 0; this.airTime += dt; if (this.airTime > .8) { this.onGround = false; this.touchRec = null; } }
      if (FL) { this.out.onWater = this.onWater; this.out.water = this.water; }
      Object.assign(this.out, { pYaw: V > 15 ? (Math.max(pf, 0) + sw + asym) / (P.Cndr * P.dr * qr * S * B) : 0, qb, V, ias, tas: V / KT, gs: Vgs / KT, alpha: al, beta: be, agl, vs: -this.vel[2], rho, atm, T, CL, CD, L, D, qb, J, wow: ground > 0, ay: this.acc[1], stallWarn: V > 12 && al > aSt - .045 - .0008 * fl && !(ground > 1), wind: wn });
      if (crash) { this.crashed = crash; this.crashV = v3.len(this.vel); }
    }

    // A land aircraft meets the water. Slow, level and wings level it floats for a while; otherwise it breaks up. Returns why, or '' when it floats
    meetWater(gh) { const P = this.P, v = P.v, [ph, th] = this.euler, sp = Math.hypot(this.vel[0], this.vel[1]), dn = this.vel[2], big = P.liner || P.heavy; if (dn > (big ? 5 : 4.5)) return 'Hit the water too hard'; if (Math.abs(ph) > .21) return 'A wing dug into the water'; if (sp > v.app * KT * 1.45) return 'Hit the water too fast'; if (th < -.07) return 'The nose dug into the water'; if (P.retract && this.gearPos > .5 && sp > 24) return 'The wheels dug into the water and it flipped over';
      const b = (P.hull.find(x => x[3] === 'belly') || [0, 0, 1])[2]; this.ditch = { t: 0, v: Math.max(dn, 0), z: this.pos[2] - gh, keel: b, afloat: clamp(40 + P.m0 / 1500, 45, 110), dive: 0, hit: 1 }; this.running = false; this.touch = null; this.out.wow = true; return ''; }
    // floating, filling and going down nose first
    sink(dt) { const D = this.ditch, P = this.P; D.t += dt; const gh = this.env.height(this.pos[0], this.pos[1]), [ph, th, ps] = this.euler, sp = Math.hypot(this.vel[0], this.vel[1]), wet = this.env.surface(this.pos[0], this.pos[1]) === 'water', k = Math.min(1, dt * (.10 + sp * .012 + (wet ? 0 : 3))); this.vel[0] *= 1 - k; this.vel[1] *= 1 - k; const full = D.t / D.afloat, down = full > 1; if (down) D.dive = Math.min(2.2, D.dive + dt * .14); const want = down ? 0 : D.keel * (.55 - full * 1.1) + Math.sin(D.t * 1.3) * .10; if (down) { D.z -= D.dive * dt; D.v = D.dive; } else { D.v += ((D.z - want) * 7 - D.v * 2.4) * dt; D.z -= D.v * dt; }
      this.vel[2] = D.v; this.pos[0] += this.vel[0] * dt; this.pos[1] += this.vel[1] * dt; this.pos[2] = gh + D.z; const tp = down ? -.42 : .035 - full * .10 + Math.sin(D.t * .9) * .008, tb = Math.sin(D.t * .7) * .02 + full * .05, r = 1 - Math.exp(-dt * (down ? .22 : .8)); this.q = quat.fromEuler(ph + (tb - ph) * r, th + (tp - th) * r, ps + (sp > 2 ? this.w[2] * .2 * dt : 0)); this.w = [0, 0, this.w[2] * (1 - dt)]; this.rpm *= 1 - 1.6 * dt; if (this.n1) this.n1 *= 1 - 1.2 * dt; this.running = false; this.acc = [-(sp * k / Math.max(dt, 1e-4)), 0, -G]; this.gload = 1; this.rollT = 0; const gs = Math.hypot(this.vel[0], this.vel[1]) / KT;
      Object.assign(this.out, { V: gs * KT, ias: gs, tas: gs, gs, agl: D.z, vs: -D.v, wow: true, stallWarn: false, T: 0, alpha: 0, beta: 0 }); for (const g of this.gear) { g.load = 0; g.comp = 0; } if (D.z < -(Math.min(9, P.B * .25) + 3)) { this.crashed = 'The aircraft sank'; this.crashV = 0; } else if (!wet && sp < 1 && D.t < D.afloat) D.t = Math.min(D.t, D.afloat * .3); }
    // Is there water under the bows, the step and the sterns, and at what height? Looked up 40 times a second
    probe(dt, R, FL, agl) { if (agl > FL.z + 3) { this.wet[0] = this.wet[1] = this.wet[2] = 0; this.wetT = 0; return; } if ((this.wetT -= dt) > 0) return; this.wetT = 1 / 40; [FL.bow * .75, FL.step, FL.stern * .75].forEach((x, i) => { const n = this.pos[0] + R[0] * x, e = this.pos[1] + R[3] * x; this.wet[i] = this.env.surface(n, e) === 'water' ? 1 : 0; this.lev[i] = this.env.height(n, e); }); }

    // Water forces on a pair of floats, summed slice by slice: buoyancy, planing lift on the V-bottom, skin and wave drag, sideways grip, water rudders.
    // Adds to F and M (body axes). Returns how firmly the aircraft sits on the water (0 to 2) and any crash.
    floats(dt, R, FL, F, M, m, agl) {
      const W = this.water, tough = this.easy ? 1.7 : 1, z = FL.z, /* easy: stronger floats */ [pN, pE, h] = this.pos; W.load = W.spray = 0; if (!(this.wet[0] || this.wet[1] || this.wet[2])) { this.afloat = false; W.step = W.u = 0; return { n: 0, crash: null }; }
      const vb = m3.tmul(R, this.vel), [p, q, r] = this.w, u0 = vb[0], U = Math.abs(u0), rw = 1000, Cv = U / Math.sqrt(G * FL.beam), vent = 1 - .9 * smooth(1.2, 3.1, Cv), up = m3.tmul(R, [0, 0, -1]), still = 1 - smooth(3, 9, U), wv = this.wind, rough = wv.kt >= 3; let load = 0, dyn = 0, kd = .22 + .78 * smooth(2, 4, Cv), fx = 0, fy = 0, fz = 0, mx = 0, my = 0, mz = 0, wetL = 0, dig = 0, wash = 0;
      for (const s of FS.floatStations(this.P)) {
        const i = s.x > FL.bow * .35 ? 0 : s.x > FL.stern * .4 ? 1 : 2; if (!this.wet[i]) continue; const dz = R[6] * s.x + R[7] * s.y + R[8] * s.z; let d = this.lev[i] - (h - dz); if (d < -.3) continue; if (rough) d += FS.waveAt(wv, pN + R[0] * s.x + R[1] * s.y, pE + R[3] * s.x + R[4] * s.y, this.t); if (d <= 0) continue;
        if (s.bow && d > s.h * 1.25) dig = Math.max(dig, d / s.h); const dc = s.b / 2 * FL.dead, bw = Math.min(s.b, 3.1 * d / FL.dead), side = Math.max(0, Math.min(d, s.h) - dc);
        const vx = u0 + q * s.z - r * s.y, vy = vb[1] + r * s.x - p * s.z, vz = vb[2] + p * s.y - q * s.x; // station speed, body axes
        const B = rw * G * FS.floatSection(s, d, FL.dead) * s.dx * (s.fore ? 1 : vent);
        const vn = vz - vx * s.s, N = (vn > 0 ? .5 * rw * .80 * bw * s.dx * vn * Math.sqrt(vx * vx + vn * vn) * (s.fore ? 1 : .55 + .45 * vent) : 0) + rw * .24 * Math.sqrt(G * s.b) * bw * s.dx * vz * still;
        const fr = -.5 * rw * .0036 * (s.fore ? 1 : vent) * (bw * 1.25 + side * 2) * s.dx * vx * Math.abs(vx) - rw * .0035 * s.dx * bw * vx * still, Y = -.5 * rw * Math.min(d, s.h) * s.dx * (1.15 * Math.abs(vy) + .42 * Math.abs(vx)) * vy - rw * .05 * bw * s.dx * vy;
        const X_ = up[0] * B + N * s.s * kd + fr, Y_ = up[1] * B + Y, Z_ = up[2] * B - N, zc = s.z - Math.min(d, s.h) * .4; fx += X_; fy += Y_; fz += Z_; mx += s.y * Z_ - zc * Y_; my += zc * X_ - s.x * Z_; mz += s.x * Y_ - s.y * X_; load += B + N; dyn += N; if (s.fore) wetL += s.dx * .5; wash += Math.max(0, N);
      }
      // the bow wave the aircraft has to climb over: strongest just before it starts to plane
      const hump = clamp(load, 0, m * 20) * .090 * Math.exp(-(((Cv - 2.35) / .95) ** 2)) * Math.sign(u0) * Math.min(1, Cv * Cv); fx -= hump; my -= hump * (z - .15);
      // water rudders lift out by themselves once the aircraft is moving fast
      this.wrud += ((U < 9 ? 1 : 0) - this.wrud) * Math.min(1, dt * 1.5); if (load > 0 && this.wet[2]) { const y = -.5 * rw * FL.rud * 2.3 * u0 * U * this.surf.rud * .55 * this.wrud * clamp(load / (m * 5), 0, 1); fy += y; mz += (FL.stern - .25) * y; }
      if (this.moor && load > 0) { const dn = this.moor.n - pN, de = this.moor.e - pE, k = m * .9, f = m3.tmul(R, [clamp(dn, -3, 3) * k - this.vel[0] * m * 1.6, clamp(de, -3, 3) * k - this.vel[1] * m * 1.6, 0]); fx += f[0]; fy += f[1]; mz -= r * this.P.I[2] * 1.2; }
      F[0] += fx; F[1] += fy; F[2] += fz; M[0] += mx; M[1] += my; M[2] += mz; const share = load / (m * G); let crash = null, n = 0;
      if (share > .04) { n = share > .5 ? 2 : 1; this.onWater = true; if (!this.afloat) { if (this.vel[2] > FL.sink * tough) crash = 'The floats collapsed on impact'; if (this.airTime > .5 && this.vel[2] > .6) this.splash = Math.min(1, this.vel[2] / 2.5); } }
      if (share > .04) this.afloat = true; else if (share <= 0) this.afloat = false;
      if (dyn > m * G * 7.5 * tough) crash = 'The floats collapsed on impact'; if (dig && U > 6 && R[6] < (this.easy ? -.14 : -.02)) crash = 'The floats dug in and it flipped over';
      W.load = share; W.fx = fx; W.hump = hump; W.dyn = dyn / (m * G); W.u = u0; W.step = smooth(2.6, 4.2, Cv) * (n ? 1 : 0); W.spray = clamp(wash / (m * G), 0, 2) * smooth(3, 10, U); W.wet = wetL; W.level = this.lev[1]; return { n, crash };
    }
  }
  let spare = null;
  function gauss() { if (spare !== null) { const s = spare; spare = null; return s; } const u = Math.sqrt(-2 * Math.log(1 - Math.random())), v = Math.random() * 6.283185307; spare = u * Math.sin(v); return u * Math.cos(v); }
  Object.assign(FS, { Aircraft });
})();
