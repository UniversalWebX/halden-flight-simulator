// Six-degree-of-freedom Cessna 172S flight model.
// Stability derivatives: published C172 set (Roskam). Stall handled with per-strip wing model so wing drop and spins emerge.
(function () {
  const { clamp, lerp, smooth, table, quat, m3, v3, KT } = FS;
  const G = 9.80665, S = 16.17, B = 11.0, C = 1.49, AR = B * B / S;
  const Ix = 1285, Iy = 1825, Iz = 2667;
  const PROP_D = 1.93, PROP_I = 1.9;
  const Jx = [0, .2, .4, .6, .75, .9, 1.0, 1.3], CTy = [.104, .102, .090, .0675, .0455, .018, -.002, -.06], CPy = [.0585, .0590, .0580, .0520, .0430, .0255, .0105, -.03];
  const GEAR = [ // body x fwd, y right, z down (m); k N/m, c N s/m
    { p: [1.33, 0, 1.22], k: 42000, c: 3600, steer: true, brake: null },
    { p: [-.36, -1.27, 1.22], k: 62000, c: 5600, brake: 'l' },
    { p: [-.36, 1.27, 1.22], k: 62000, c: 5600, brake: 'r' }];
  const HULL = [ // structural contact points
    { p: [.1, -5.5, -.92], n: 'wingtip' }, { p: [.1, 5.5, -.92], n: 'wingtip' }, { p: [-4.7, 0, .28], n: 'tail', soft: true },
    { p: [2.15, 0, .82], n: 'propeller' }, { p: [2.0, 0, .3], n: 'nose' }, { p: [0, 0, .62], n: 'belly' }, { p: [-.2, 0, -.95], n: 'roof' }, { p: [-5.2, 0, -1.4], n: 'fin' }];
  const STRIPS = [.10, .24, .36, .46].flatMap((y, i) => [-1, 1].map(s => ({ y: s * y, w: [.17, .14, .11, .08][i], tw: [.026, .009, -.014, -.035][i], ail: i > 1 ? 1 : 0, s })));

  FS.isa = h => { // ISA troposphere
    const T = 288.15 - .0065 * h, p = 101325 * Math.pow(T / 288.15, 5.25588); return { T, p, rho: p / (287.053 * T), pr: p / 101325 };
  };

  class Aircraft {
    constructor(env) {
      this.env = env;
      this.ctl = { ail: 0, ele: 0, rud: 0, thr: 0, mix: 1, brakeL: 0, brakeR: 0, park: false, flapSel: 0, trim: 0, mags: 3, starter: false, battery: true, fuelOn: true };
      this.wind = { dir: 0, kt: 0, turb: 0 };
      this.payload = 165; this.fuel = [21, 21]; // US gal
      this.gust = [0, 0, 0]; this.pg = 0;
      this.reset({ n: 0, e: 0, h: 100, hdg: 0, V: 50 });
    }
    reset(o) {
      this.pos = [o.n, o.e, o.h];
      const pitch = o.pitch ?? 0;
      this.q = quat.fromEuler(0, pitch, o.hdg * FS.DEG);
      this.vel = m3.mul(quat.toMat(this.q), [(o.V || 0), 0, 0]); this.vel[2] = -(o.vs || 0);
      this.w = [0, 0, 0];
      this.rpm = o.running === false ? 0 : (o.V ? 2300 : 700); this.running = o.running !== false;
      this.flap = this.ctl.flapSel * 10; this.steer = 0;
      this.gear = GEAR.map(() => ({ comp: 0, zx: 0, zy: 0, load: 0, spin: 0, slip: 0 }));
      this.crashed = null; this.onGround = false; this.airTime = 0; this.touch = null;
      this.oilT = o.running === false ? 15 : 80; this.t = 0; this.acc = [0, 0, -G]; this.gload = 1; this.stall = 0; this.surf = { ail: 0, ele: 0, rud: 0 };
      this.out = {}; this.step(1e-4);
    }
    get mass() { return 767 + this.payload + (this.fuel[0] + this.fuel[1]) * 2.72; }
    get euler() { return quat.toEuler(this.q); }

    windAt(agl) {
      const w = this.wind, k = Math.pow(clamp(agl, 2, 600) / 10, .143) * w.kt * KT, d = w.dir * FS.DEG;
      return [-Math.cos(d) * k, -Math.sin(d) * k, 0];
    }
    turbulence(dt, V, agl) { // Dryden-style first-order shaping filters
      const s = this.wind.turb * (0.55 + this.wind.kt * .035) * smooth(0, 60, agl + 12), L = [lerp(120, 450, smooth(0, 600, agl)), lerp(120, 450, smooth(0, 600, agl)), clamp(agl, 25, 350)];
      const va = Math.max(V, 12);
      for (let i = 0; i < 3; i++) { const a = va / L[i] * dt; this.gust[i] += -this.gust[i] * a + (i == 2 ? .75 : 1) * s * Math.sqrt(2 * a) * gauss(); }
      const a = va / 40 * dt; this.pg += -this.pg * a + s * .035 * Math.sqrt(2 * a) * gauss();
    }

    update(dt) { // variable frame dt -> fixed 240 Hz steps
      this.accum = Math.min((this.accum || 0) + dt, .1);
      const h = 1 / 240; let n = 0;
      while (this.accum >= h) { this.step(h); this.accum -= h; n++; }
      return n;
    }

    step(dt) {
      if (this.crashed) { this.rpm *= 1 - 2 * dt; return; }
      this.t += dt;
      const c = this.ctl, env = this.env, R = quat.toMat(this.q), [pN, pE, h] = this.pos;
      const gh = env.height(pN, pE), agl = h - gh, atm = FS.isa(h), rho = atm.rho;
      // --- control surfaces with realistic actuation lag
      const sl = 1 - Math.exp(-dt * 22);
      this.surf.ail += (clamp(c.ail, -1, 1) - this.surf.ail) * sl; this.surf.ele += (clamp(c.ele, -1, 1) - this.surf.ele) * sl; this.surf.rud += (clamp(c.rud, -1, 1) - this.surf.rud) * sl;
      if (c.battery) { const ft = c.flapSel * 10; this.flap += clamp(ft - this.flap, -3.6 * dt, 3.6 * dt); }
      // --- air-relative velocity
      const wn = this.windAt(agl), va0 = v3.sub(this.vel, wn), Vg0 = v3.len(va0);
      if (this.wind.turb > 0) this.turbulence(dt, Vg0, agl); else { this.gust = [0, 0, 0]; this.pg = 0; }
      const va = v3.sub(va0, this.gust), vb = m3.tmul(R, va), V = v3.len(vb), Vd = Math.max(V, 8);
      const al = V > .5 ? Math.atan2(vb[2], vb[0]) : 0, be = V > .5 ? Math.asin(clamp(vb[1] / V, -1, 1)) : 0;
      const qb = .5 * rho * V * V, [p, q, r] = this.w;
      const ph = (p + this.pg) * B / (2 * Vd), qh = q * C / (2 * Vd), rh = r * B / (2 * Vd);
      // --- engine & propeller
      const n = Math.max(this.rpm / 60, .01), J = clamp(vb[0] / (n * PROP_D), -.2, 1.6);
      let T = 0, Qp = 0;
      if (this.rpm > 5) { T = table(Jx, CTy, J) * rho * n * n * PROP_D ** 4; Qp = table(Jx, CPy, J) * rho * n * n * PROP_D ** 5 / (2 * Math.PI); }
      const fuel = c.fuelOn && (this.fuel[0] + this.fuel[1]) > .05;
      const mapf = (.195 + .805 * Math.pow(clamp(c.thr, 0, 1), .85)) ; this.map = mapf * atm.p / 3386.39;
      const mBest = .34 + .52 * atm.rho / 1.225, mErr = c.mix - mBest, mixF = c.mix < .12 ? 0 : clamp(1 - (mErr < 0 ? 3.4 : .55) * mErr * mErr - (mErr < -.38 ? 1 : 0), 0, 1);
      const canRun = fuel && c.mags > 0 && mixF > .12;
      if (!this.running && canRun && this.rpm > 160 && (c.starter || this.rpm > 420)) this.running = true;
      if (this.running && (!canRun || this.rpm < 120 && !c.starter)) this.running = false;
      const T0 = 540, Qf = T0 * (.055 + .065 * this.rpm / 2700) * (this.rpm > 1 ? 1 : 0);
      let Qe = this.running ? T0 * (mapf * atm.pr * Math.sqrt(288.15 / atm.T) - .06) / .94 * mixF * (c.mags === 3 ? 1 : .955) * (this.rpm < 400 ? 1.6 : 1) * smooth(3100, 2850, this.rpm) : 0;
      if (c.starter && c.battery && this.rpm < 330) Qe += 95 * (1 - this.rpm / 380);
      this.rpm = Math.max(0, this.rpm + (Qe - Qf - Qp) / PROP_I * dt * 9.5493);
      if (this.rpm < 25 && !c.starter && Qe === 0) this.rpm *= 1 - 3 * dt;
      const hp = Math.max(0, (Qe - Qf) * this.rpm / 9.5493 / 745.7);
      this.ff = this.running ? (1.0 + hp * .0735) * (.45 + .63 * c.mix) : 0; // US gal/h
      for (let i = 0; i < 2; i++) this.fuel[i] = Math.max(0, this.fuel[i] - this.ff / 7200 * dt);
      this.hp = hp; this.oilT += ((this.running ? 78 + hp * .11 : 15) - this.oilT) * dt / 90;
      this.egt = this.running ? 1080 + 380 * clamp(1 - Math.abs(mErr + .1) * 1.5, 0, 1) * (.6 + .4 * mapf) : 60;
      const A = Math.PI * PROP_D * PROP_D / 4, u = Math.max(vb[0], 0), vi = T > 0 ? -u / 2 + Math.sqrt(u * u / 4 + T / (2 * rho * A)) : 0;
      const Vt = u + 1.55 * vi, qt = .5 * rho * (Vt * Vt + vb[1] * vb[1] + vb[2] * vb[2]) ; // dynamic pressure in slipstream at the tail
      const qe = lerp(qb, qt, .62), qr = lerp(qb, qt, .55);
      // --- lift/drag with strip-wise stall
      const fl = this.flap, dCLf = table([0, 10, 20, 30], [0, .21, .36, .47], fl), dCDf = table([0, 10, 20, 30], [0, .0085, .026, .055], fl);
      const ge = 16 * Math.max(agl + .92, .3) / B, gphi = ge * ge / (1 + ge * ge);
      const CLlin = (.31 + dCLf + 5.143 * al) * (1 + .07 * (1 - gphi) * (gphi < 1 ? 1 : 0)) + 3.9 * qh;
      const aSt = .292 - .0011 * fl; // stall angle of the wing
      let CL = CLlin, dl = 0, dn = 0, stalled = 0, CDs = 0;
      const da = this.surf.ail * .28;
      for (const st of STRIPS) {
        const ai = clamp(al + st.tw + (p + this.pg) * st.y * B / Vd - st.ail * st.s * da * .22, -1.5, 1.5);
        const x = Math.abs(ai) , ast = ai > 0 ? aSt : .24, sg = 1 / (1 + Math.exp(-(x - ast - .035) * 38));
        const lin = .31 + dCLf + 5.143 * ai, sep = 1.95 * Math.sin(ai) * Math.cos(ai) * (1 + .3 * dCLf);
        const d = sg * (sep - lin), dd = sg * 1.9 * Math.sin(ai) ** 2;
        CL += st.w * d * 1.0; CDs += st.w * dd; dl -= st.w * d * st.y; dn += st.w * dd * st.y; stalled += st.w * sg;
      }
      this.stall = stalled;
      const CLa = clamp(CLlin, -2.2, 2.2), CD = .0338 + .0585 * CLa * CLa * lerp(.25, 1, gphi) * (1 - .6 * stalled) + dCDf + CDs + .17 * be * be * 1.6 + (this.running ? 0 : .010);
      const de = this.surf.ele > 0 ? this.surf.ele * .36 : this.surf.ele * .30, dt_ = c.trim * .20, dr = this.surf.rud * .31;
      const CY = -.31 * be - .037 * ph + .21 * rh;
      const Lq = qb * S, L = CL * Lq + .43 * de * qe * S * -1 * .55, D = CD * Lq; // up-elevator pushes the tail down
      const ca = Math.cos(al), sa = Math.sin(al), cb = Math.cos(be), sb = Math.sin(be);
      const Fd = [-D * ca * cb, -D * sb, -D * sa * cb];
      const F = [Fd[0] + L * sa + T, Fd[1] + CY * Lq - .187 * dr * qr * S, Fd[2] - L * ca];
      // --- moments
      const roll = -.089 * be * (1 + .4 * CLa) - .47 * ph + (.055 + .13 * CLa * .55) * rh + .17 * da * (1 - .5 * stalled) + dl * .5;
      const pitchM = .0295 + .035 * dCLf - .89 * al * (1 - .15 * stalled) - 17.5 * qh * (1 + .5 * stalled) - .54 * stalled * Math.sin(clamp(al, -1.2, 1.2));
      const yaw = .065 * be * (1 - .25 * stalled) - .028 * CLa * ph - .099 * rh * (1 + 2.2 * stalled) - .03 * CLa * da * 1.3 + dn * .5;
      const M = [roll * Lq * B - .0147 * dr * qr * S * B - (Math.max(0, Qp) - 300 * Math.min(1, qb / 1700)) * .35,
        pitchM * Lq * C + 1.12 * (de + dt_) * qe * S * C - T * .02,
        yaw * Lq * B + .0657 * dr * qr * S * B
          - T * PROP_D * .5 * .20 * clamp(Math.sin(al) * clamp(u / 25, 0, 1), -.4, .4)      // P-factor
          - .0036 * (Math.max(0, qt - qb) - .16 * qb) * S * B * .62];                                       // spiral slipstream on fin
      if (V < 12) { const k = (12 - V) / 12; M[0] -= p * 300 * k; M[1] -= q * 350 * k; M[2] -= r * 250 * k; }
      const hx = PROP_I * this.rpm / 9.5493; M[1] -= hx * r; M[2] += hx * q; // gyroscopic
      // --- gravity
      const m = this.mass, gb = m3.tmul(R, [0, 0, m * G]);
      const aeroF = [F[0], F[1], F[2]];
      F[0] += gb[0]; F[1] += gb[1]; F[2] += gb[2];
      // --- landing gear
      let ground = 0, crash = null;
      const nrm = agl < 8 ? env.normal(pN, pE) : [0, 0, -1]; // NED, pointing up
      const Vgs = Math.hypot(this.vel[0], this.vel[1]);
      const stT = this.surf.rud * lerp(.30, .05, smooth(2, 26, Vgs)); this.steer += (stT - this.steer) * Math.min(1, dt * 8);
      if (agl < 8) for (let i = 0; i < 3; i++) {
        const g = GEAR[i], s = this.gear[i], rp = m3.mul(R, g.p), wN = pN + rp[0], wE = pE + rp[1], wh = h - rp[2], gz = env.height(wN, wE), pen = gz - wh;
        if (pen <= 0) { s.comp = 0; s.zx = s.zy = 0; s.load = 0; s.slip = 0; s.spin *= 1 - .4 * dt; continue; }
        ground++;
        const vw = v3.add(this.vel, m3.mul(R, v3.cross(this.w, g.p))), vn = v3.dot(vw, nrm);
        if (!this.onGround && i > 0 && !this.touchRec) this.touchRec = { vs: this.vel[2], V, pitch: this.euler[1], bank: this.euler[0], n: pN, e: pE, g: 1 };
        if (vn < -6.2) crash = 'Landing gear collapsed on impact';
        const load = clamp(g.k * pen * (1 + pen * 3) - g.c * vn * Math.min(1, pen / .03), 0, 60000);
        if (pen > .42) crash = 'Landing gear collapsed on impact';
        s.comp = pen; s.load = load;
        // wheel axes on the ground plane
        let f = [Math.cos(g.steer ? this.steer : 0), Math.sin(g.steer ? this.steer : 0), 0]; f = m3.mul(R, f); f = v3.norm(v3.sub(f, v3.scale(nrm, v3.dot(f, nrm))));
        const rt = v3.cross(nrm, f).map(x => -x), vx = v3.dot(vw, f), vy = v3.dot(vw, rt);
        const su = env.surface(wN, wE), grass = su !== 'paved', brk = Math.max(c.park ? 1 : 0, g.brake === 'l' ? c.brakeL : g.brake === 'r' ? c.brakeR : 0) * (g.brake ? 1 : 0);
        const muY = grass ? .5 : .8, muB = (grass ? .35 : .62) * brk, muR = (grass ? .055 : .016);
        // bristle friction: static grip with a breakaway limit
        s.zy = s.zy + vy * dt; let fy = -(s.zy * 90000 + vy * 2600), ly = muY * load; if (Math.abs(fy) > ly) { fy = Math.sign(fy) * ly; s.zy = clamp(-(fy + vy * 2600) / 90000, -.06, .06); } if (Math.abs(vy) > 1.5 || Math.abs(vx) > 3) s.zy *= 1 - 12 * dt;
        let fx = 0; if (brk > .02 || Math.abs(vx) < .15 && this.rpm < 900) { s.zx += vx * dt; const lx = (muB + muR) * load; fx = -(s.zx * 90000 + vx * 3200); if (Math.abs(fx) > lx) { fx = Math.sign(fx) * lx; s.zx = clamp(-(fx + vx * 3200) / 90000, -.05, .05); } } else { s.zx = 0; fx = -clamp(vx * 900, -1, 1) * muR * load; }
        s.slip = Math.abs(vy) > .8 ? Math.min(1, Math.abs(vy) / 5) : 0; if (brk > .85 && Math.abs(vx) > 4) s.slip = Math.max(s.slip, .6);
        s.rough = grass ? 1 : .15; const tgt = vx / .22; if (Math.abs(tgt) > 60 && s.spin < tgt * .4) this.chirp = Math.min(1, load / 4000 + .3); s.spin = tgt;
        const Fw = [nrm[0] * load + f[0] * fx + rt[0] * fy, nrm[1] * load + f[1] * fx + rt[1] * fy, nrm[2] * load + f[2] * fx + rt[2] * fy], Fb = m3.tmul(R, Fw), arm = [g.p[0], g.p[1], g.p[2] - pen], Mw = v3.cross(arm, Fb);
        for (let k = 0; k < 3; k++) { F[k] += Fb[k]; M[k] += Mw[k]; }
        if (su === 'water') crash = 'Ditched in the water';
      } else for (const s of this.gear) { s.comp = 0; s.load = 0; s.slip = 0; s.spin *= 1 - .4 * dt; }
      // --- hull contact
      this.scrape = 0;
      if (agl < 9) for (const hp_ of HULL) {
        const rp = m3.mul(R, hp_.p), gz = env.height(pN + rp[0], pE + rp[1]), pen = gz - (h - rp[2]);
        if (pen > 0) {
          const vw = v3.add(this.vel, m3.mul(R, v3.cross(this.w, hp_.p))), vn = vw[2], sp = v3.len(vw);
          if (env.surface(pN, pE) === 'water') crash = 'Ditched in the water';
          else if (!hp_.soft && (vn > 2.2 || sp > 9) || vn > 5) crash = { wingtip: 'Wing struck the ground', propeller: 'Propeller strike', nose: 'Nose-over', tail: 'Tail strike', belly: 'Impact with terrain', roof: 'Aircraft inverted', fin: 'Aircraft inverted' }[hp_.n];
          const fz = -(pen * 40000 + Math.max(0, vn) * 4000), fr = clamp(sp * 500, 0, 1) * Math.abs(fz) * .4 / Math.max(sp, .1);
          const Fb = m3.tmul(R, [-vw[0] * fr, -vw[1] * fr, fz]), Mw = v3.cross(hp_.p, Fb); for (let k = 0; k < 3; k++) { F[k] += Fb[k]; M[k] += Mw[k]; } this.scrape = 1;
        }
      }
      if (agl < -3) crash = 'Impact with terrain';
      // --- integrate
      const Fn = m3.mul(R, F); for (let i = 0; i < 3; i++) this.vel[i] += Fn[i] / m * dt;
      this.w[0] += (M[0] - (Iz - Iy) * q * r) / Ix * dt; this.w[1] += (M[1] - (Ix - Iz) * p * r) / Iy * dt; this.w[2] += (M[2] - (Iy - Ix) * p * q) / Iz * dt;
      for (let i = 0; i < 3; i++) this.w[i] = clamp(this.w[i], -6, 6);
      this.pos[0] += this.vel[0] * dt; this.pos[1] += this.vel[1] * dt; this.pos[2] -= this.vel[2] * dt;
      const [a, b, cc, d] = this.q, [P, Q, Rr] = this.w, hh = dt / 2;
      this.q = [a + hh * (-b * P - cc * Q - d * Rr), b + hh * (a * P + cc * Rr - d * Q), cc + hh * (a * Q - b * Rr + d * P), d + hh * (a * Rr + b * Q - cc * P)]; const ql = Math.hypot(...this.q); this.q = this.q.map(x => x / ql);
      // --- structural limits & bookkeeping
      const sf = 1 - Math.exp(-dt * 12); // felt acceleration (non-gravitational), body axes
      for (let i = 0; i < 3; i++) this.acc[i] += ((F[i] - gb[i]) / m - this.acc[i]) * sf;
      this.gload = -this.acc[2] / G;
      const ias = Math.sqrt(2 * qb / 1.225) / KT;
      if (ias > 192) crash = 'Structural failure: exceeded never-exceed speed'; if (this.gload > 6.6 || this.gload < -3.6) if (!ground) crash = 'Structural failure: overstressed the airframe';
      if (ground) { if (this.touchRec) this.touchRec.g = Math.max(this.touchRec.g, this.gload); if (this.airTime > 4 && this.touchRec) { this.touch = this.touchRec; } if (this.gear[1].load + this.gear[2].load > 2500) this.airTime = 0; this.onGround = true; }
      else { this.airTime += dt; if (this.airTime > .8) { this.onGround = false; this.touchRec = null; } }
      Object.assign(this.out, { pYaw: V > 15 ? (T * PROP_D * .10 * clamp(Math.sin(al), 0, .4) + .0036 * (Math.max(0, qt - qb) - .16 * qb) * S * B * .62) / (.0657 * .31 * qr * S * B) : 0, V, ias, tas: V / KT, gs: Vgs / KT, alpha: al, beta: be, agl, vs: -this.vel[2], rho, atm, T, CL, CD, L, D, qb, J, wow: ground > 0, ay: this.acc[1], stallWarn: V > 12 && al > aSt - .045 - .0008 * fl && !(ground > 1), wind: wn });
      if (crash) { this.crashed = crash; this.crashV = v3.len(this.vel); }
    }
  }
  let spare = null;
  function gauss() { if (spare !== null) { const s = spare; spare = null; return s; } const u = Math.sqrt(-2 * Math.log(1 - Math.random())), v = Math.random() * 6.283185307; spare = u * Math.sin(v); return u * Math.cos(v); }
  Object.assign(FS, { Aircraft, GEAR, PROP_D });
})();
