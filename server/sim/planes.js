// Aircraft data. Every plane starts from the Cessna 172S numbers and overrides what differs.
// Geometry: body frame x forward, y right, z down, metres from the centre of gravity. SI units unless noted.
(function () {
  const C172 = {
    id: 'c172', name: 'Cessna 172S Skyhawk', short: 'C172', kind: 'Trainer', blurb: 'Forgiving and easy to land. Start here.', stats: '124 kt cruise, 180 hp',
    S: 16.17, B: 11.0, C: 1.49, hw: .92,
    CL0: .31, CLa: 5.143, CLq: 3.9, CD0: .0338, K: .0585, CDoff: .010, CDb: .272, aSt: .292, aStF: .0011, aStN: .24, sepG: 1.95, sDl: .5,
    flaps: [0, 10, 20, 30], dCL: [0, .21, .36, .47], dCD: [0, .0085, .026, .055], flapRate: 3.6, brakeCD: 0,
    Cm0: .0295, CmF: .035, Cma: -.89, Cmq: -17.5, CmS: .54, Cmde: 1.12, deU: .36, deD: .30, trimG: .20, CLde: .2365,
    Clb: -.089, Clp: -.47, Clr: .055, ClrL: .0715, Clda: .17, da: .28, Cldr: -.0147,
    Cnb: .065, CnpL: -.028, Cnr: -.099, CndaL: -.039, Cndr: .0657, dr: .31, CYb: -.31, CYp: -.037, CYr: .21, CYdr: -.187,
    qE: 1e9, qA: 1e9,
    m0: 767, payload: 165, fuel0: [21, 21], cap: [28, 28], fuelKg: 2.72, I: [1285, 1825, 2667],
    eng: { type: 'fixed', D: 1.93, blades: 2, J: 1.9, T0: 540, rpm: 2700, beta: 1, ctK: 1, start: 95, Q0: 300, q0: 1700, slip: .16, tArm: .02, x: 2.17 },
    gear: [{ p: [1.33, 0, 1.22], k: 42000, c: 3600, steer: 1 }, { p: [-.36, -1.27, 1.22], k: 62000, c: 5600, brake: 'l' }, { p: [-.36, 1.27, 1.22], k: 62000, c: 5600, brake: 'r' }], steer: [.30, .05],
    hull: [[.1, -5.5, -.92, 'wingtip'], [.1, 5.5, -.92, 'wingtip'], [-4.7, 0, .28, 'tail'], [2.15, 0, .82, 'propeller'], [2.0, 0, .3, 'nose'], [0, 0, .62, 'belly'], [-.2, 0, -.95, 'roof'], [-5.2, 0, -1.4, 'fin']],
    vne: 163, vno: 129, g: [6.6, -3.6], retract: false, gearCD: 0, ap: true, apG: 1, apVS: 600, apBank: 20,
    v: { r: 55, climb: 74, app: 65, final: 78, cruise: 105, thrFinal: 0.291, thrCruise: 0.785, flapFinal: 1, flapLand: 3, flapTO: 0, trimTO: .1, trimFinal: -0.063, trimCruise: -0.086 , pitchCruise: 0.009, pitchFinal: -0.029 },
    asi: [40, 200], arcs: { white: [40, 85], green: [48, 129] }, placard: 'VNE 163  VNO 129  VA 105  VY 74  VX 62  VFE 85/110', reg: 'N172FS',
    eye: [-.28, .60, -.10], cockpit: 'side', panel: 'round', wing: 'high'
  };
  const mk = o => ({ ...C172, ...o, eng: { ...C172.eng, ...(o.eng || {}) }, v: { ...C172.v, ...(o.v || {}) } });
  const CUB = mk({
    id: 'cub', name: 'Piper J-3 Cub', short: 'J3', kind: 'Bush plane', blurb: 'Slow, light and tailwheel. Lands almost anywhere.', stats: '65 kt cruise, 65 hp',
    S: 16.58, B: 10.74, C: 1.6, hw: .95, CL0: .36, CLa: 4.85, CD0: .0540, K: .060, aSt: .285, aStF: 0, flaps: [0], dCL: [0], dCD: [0],
    Cma: -.75, Cmq: -16, Cmde: 1.0, Clb: -.07, Clda: .20, Cnb: .058, Cndr: .072, dr: .40,
    m0: 345, payload: 85, fuel0: [5, 5], cap: [6, 6], I: [820, 1050, 1750],
    eng: { type: 'fixed', D: 1.83, J: 1.1, T0: 224, rpm: 2350, beta: .74, ctK: .86, start: 45, Q0: 120, q0: 680, slip: .23, x: 1.72 },
    gear: [{ p: [-4.3, 0, .38], k: 15000, c: 900, steer: -1 }, { p: [.42, -.92, 1.28], k: 27000, c: 2400, brake: 'l' }, { p: [.42, .92, 1.28], k: 27000, c: 2400, brake: 'r' }], steer: [.42, .10],
    hull: [[.1, -5.3, -.98, 'wingtip'], [.1, 5.3, -.98, 'wingtip'], [1.72, 0, .88, 'propeller'], [1.6, 0, .4, 'nose'], [0, 0, .62, 'belly'], [0, 0, -.98, 'roof'], [-4.7, 0, -1.1, 'fin']],
    vne: 106, vno: 78, g: [6, -3], ap: false,
    v: { r: 38, climb: 48, app: 45, final: 50, cruise: 62, thrFinal: 0.324, thrCruise: 0.784, flapFinal: 0, flapLand: 0, trimTO: .12, trimFinal: 0.079, trimCruise: -0.073 , pitchCruise: 0.015, pitchFinal: 0.01 },
    asi: [20, 120], arcs: { white: null, green: [34, 78] }, placard: 'VNE 106  VNO 78  VY 48  STALL 33', reg: 'NC26J',
    eye: [0, .62, -.02], cockpit: 'tandem', panel: 'round'
  });
  const SR22 = mk({
    id: 'sr22', name: 'Cirrus SR22', short: 'SR22', kind: 'Fast tourer', blurb: 'Quick and slippery, with a glass cockpit.', stats: '180 kt cruise, 310 hp',
    S: 13.46, B: 11.68, C: 1.21, hw: .1, CL0: .25, CLa: 5.3, CD0: .0258, K: .050, aSt: .272, aStF: .0009, CDoff: .008, flaps: [0, 16, 32], dCL: [0, .30, .64], dCD: [0, .013, .056], flapRate: 5,
    Cm0: .022, CmF: .02, Cma: -1.0, Cmq: -19, Cmde: 1.25, trimG: .22, Clb: -.080, Clda: .150, Cnb: .075, Cnr: -.115, Cndr: .070, qE: 5200, qA: 9000,
    m0: 1030, payload: 170, fuel0: [35, 35], cap: [46, 46], I: [1900, 3000, 4500],
    eng: { type: 'cs', D: 1.98, blades: 3, J: 2.6, T0: 930, rpm: 2700, beta: 1.0, betaMax: 2.6, ctK: 1.06, start: 150, Q0: 560, q0: 3900, slip: .12, x: 2.28 },
    gear: [{ p: [1.62, 0, 1.16], k: 60000, c: 5200, steer: 1 }, { p: [-.40, -1.62, 1.16], k: 92000, c: 8200, brake: 'l' }, { p: [-.40, 1.62, 1.16], k: 92000, c: 8200, brake: 'r' }], steer: [.28, .04],
    hull: [[.1, -5.8, .05, 'wingtip'], [.1, 5.8, .05, 'wingtip'], [-4.6, 0, .22, 'tail'], [2.28, 0, .85, 'propeller'], [2.1, 0, .35, 'nose'], [0, 0, .60, 'belly'], [-.3, 0, -.85, 'roof'], [-5.0, 0, -1.6, 'fin']],
    vne: 201, vno: 177, g: [6.2, -3.2], apG: 1786, apVS: 900, apBank: 24,
    v: { r: 73, climb: 105, app: 80, final: 100, cruise: 160, thrFinal: 0.187, thrCruise: 0.813, flapFinal: 1, flapLand: 2, flapTO: 1, trimTO: .05, trimFinal: -0.047, trimCruise: -0.078 , pitchCruise: -0.001, pitchFinal: -0.038 },
    asi: [40, 220], arcs: { white: [61, 119], green: [73, 177] }, placard: 'VNE 201  VNO 177  VA 140  VY 108  VFE 150/119', reg: 'N22SR',
    eye: [-.28, .60, -.05], panel: 'glass', wing: 'low'
  });
  const EXTRA = mk({
    id: 'extra', name: 'Extra 300', short: 'E300', kind: 'Aerobatic', blurb: 'Rolls in under a second. Twitchy, so be gentle.', stats: '400°/s roll, 300 hp',
    S: 10.7, B: 8.0, C: 1.38, hw: .05, CL0: 0, CLa: 4.7, CD0: .0330, K: .064, aSt: .325, aStF: 0, aStN: .325, CDoff: .010, flaps: [0], dCL: [0], dCD: [0],
    Cm0: 0, CmF: 0, Cma: -.52, Cmq: -15, CmS: .40, Cmde: 1.15, deU: .32, deD: .32, trimG: .14, Clb: -.022, Clp: -.40, Clda: .33, da: .42, Clr: .03, Cnb: .070, Cnr: -.12, CndaL: -.02, Cndr: .095, dr: .48, qE: 5200,
    m0: 680, payload: 90, fuel0: [14, 14], cap: [22, 22], I: [640, 1350, 1800],
    eng: { type: 'cs', D: 2.0, blades: 3, J: 2.2, T0: 900, rpm: 2700, beta: 1.0, betaMax: 2.6, ctK: 1.04, start: 150, Q0: 520, q0: 4300, slip: .13, x: 2.05 },
    gear: [{ p: [-3.9, 0, .30], k: 26000, c: 1600, steer: -1 }, { p: [.42, -.90, 1.22], k: 50000, c: 4200, brake: 'l' }, { p: [.42, .90, 1.22], k: 50000, c: 4200, brake: 'r' }], steer: [.36, .07],
    hull: [[.1, -4.0, -.05, 'wingtip'], [.1, 4.0, -.05, 'wingtip'], [2.05, 0, .97, 'propeller'], [1.9, 0, .4, 'nose'], [0, 0, .60, 'belly'], [-.4, 0, -.85, 'roof'], [-4.3, 0, -1.3, 'fin']],
    vne: 220, vno: 158, g: [12, -12], ap: false,
    v: { r: 65, climb: 95, app: 80, final: 90, cruise: 150, thrFinal: 0.112, thrCruise: 0.69, flapFinal: 0, flapLand: 0, trimTO: .25, trimFinal: 0.39, trimCruise: 0.14 , pitchCruise: 0.045, pitchFinal: 0.072 },
    asi: [40, 240], arcs: { white: null, green: [55, 158] }, placard: 'VNE 220  VA 158  LIMIT +10 -10 G  VY 95', reg: 'N300EX',
    eye: [0, .66, .38], cockpit: 'tandem', panel: 'round', wing: 'low'
  });
  const CJ = mk({
    id: 'cj1', name: 'Cessna Citation CJ1', short: 'CJ1', kind: 'Business jet', blurb: 'Twin jet with retractable gear. Plan ahead: it takes time to slow down.', stats: '330 kt cruise, 2 turbofans',
    S: 22.3, B: 14.26, C: 1.75, hw: .55, CL0: .22, CLa: 5.2, CD0: .0215, K: .052, aSt: .262, aStF: .0006, CDoff: 0, flaps: [0, 15, 35], dCL: [0, .34, .72], dCD: [0, .015, .062], flapRate: 4, brakeCD: .045,
    Cm0: .030, CmF: 0, Cma: -1.15, Cmq: -26, Cmde: 1.55, deU: .34, deD: .28, trimG: .24, Clb: -.085, Clp: -.45, Clda: .14, Cnb: .10, Cnr: -.16, Cndr: .085, qE: 4200, qA: 6500,
    m0: 2950, payload: 260, fuel0: [150, 150], cap: [240, 240], fuelKg: 3.04, I: [9500, 22000, 29500],
    eng: { type: 'jet', T: 16900, n: 2, y: [-1.28, 1.28], D: 1, blades: 0, J: 1, T0: 1, rpm: 2700, beta: 1, Q0: 0, q0: 1, slip: 0, tArm: .22, x: 0 },
    gear: [{ p: [4.1, 0, 1.38], k: 105000, c: 9000, steer: 1 }, { p: [-.50, -1.95, 1.38], k: 230000, c: 21000, brake: 'l' }, { p: [-.50, 1.95, 1.38], k: 230000, c: 21000, brake: 'r' }], steer: [.40, .03],
    hull: [[-.3, -7.1, -.05, 'wingtip'], [-.3, 7.1, -.05, 'wingtip'], [-5.4, 0, -.15, 'tail'], [5.9, 0, .2, 'nose'], [0, 0, .82, 'belly'], [0, 0, -.98, 'roof'], [-6.4, 0, -3.3, 'fin']],
    vne: 263, vno: 263, g: [5.7, -2.6], retract: true, gearCD: .020, mach: .71, apG: 1786, apVS: 1800, apBank: 27,
    v: { r: 105, climb: 200, app: 108, final: 125, cruise: 220, thrFinal: 0.259, thrCruise: 0.433, flapFinal: 1, flapLand: 2, flapTO: 1, trimTO: .12, trimFinal: 0.025, trimCruise: -0.066 , pitchCruise: 0.002, pitchFinal: -0.023 },
    asi: [40, 340], arcs: { white: [82, 161], green: [98, 263] }, placard: 'VMO 263  MMO .71  VFE 200/161  VLO 186', reg: 'N525CJ',
    eye: [-.28, .62, -3.55], panel: 'glass', wing: 'low', kitZ: -3.45
  });
  // Airliners share one shape of data; sizes, weights and thrust are each type's own. x: forward of the centre of gravity
  const liner = o => mk({ kind: 'Airliner', CL0: .22, CLa: 5.5, CD0: .0180, K: .046, aSt: .242, aStF: 0, CDoff: 0, flaps: [0, 5, 15, 30, 40], dCL: [0, .42, .72, .98, 1.10], dCD: [0, .012, .030, .062, .088], flapRate: 2.6, brakeCD: .040,
    Cm0: .035, CmF: -.01, Cma: -1.25, Cmq: -27, Cmde: 1.45, deU: .34, deD: .28, trimG: .30, Clb: -.10, Clp: -.43, Clda: .105, Cnb: .13, Cnr: -.20, Cndr: .095, qE: 7000, qA: 9000, fuelKg: 3.04, steer: [.55, .02], sinkMax: 5.2,
    g: [4.2, -1.8], retract: true, gearCD: .017, mach: .82, apG: 3200, apVS: 2000, apBank: 25, apD: 2.6, asi: [40, 400], panel: 'deck', cockpit: 'deck', wing: 'low', liner: true, ...o,
    eng: { type: 'jet', D: 1, blades: 0, J: 1, T0: 1, rpm: 2700, beta: 1, Q0: 0, q0: 1, slip: 0, tArm: 1.1, x: 0, tsfc: .40, lag: .62, ...o.eng } });
  const gearSet = (nx, mx, tr, z, kn, km) => [{ p: [nx, 0, z], k: kn, c: kn * .085, steer: 1 }, { p: [mx, -tr, z], k: km, c: km * .085, brake: 'l' }, { p: [mx, tr, z], k: km, c: km * .085, brake: 'r' }];
  const B738 = liner({ id: 'b738', maker: 'boeing', name: 'Boeing 737-800', short: '737', blurb: 'The everyday airliner. Needs a long runway and an early descent.', stats: '450 kt cruise, 59 tonnes', need: 6000,
    S: 124.6, B: 35.8, C: 3.96, hw: 2.0, m0: 41400, payload: 12000, fuel0: [990, 990], cap: [3430, 3430], I: [1.05e6, 2.9e6, 3.8e6], eng: { T: 242000, n: 2, y: [-4.85, 4.85] }, ffMax: 3200,
    gear: gearSet(14.2, -1.4, 2.86, 3.25, 5.2e5, 1.9e6), travel: .9, near: 14, hull: [[-3, -17.6, -.7, 'wingtip'], [-3, 17.6, -.7, 'wingtip'], [-15.5, 0, .9, 'tail'], [4.4, 4.9, 2.75, 'engine'], [4.4, -4.9, 2.75, 'engine'], [17, 0, .6, 'nose'], [0, 0, 2.05, 'belly'], [0, 0, -2.0, 'roof'], [-19, 0, -9, 'fin']],
    vne: 340, vno: 340, v: { r: 138, climb: 250, app: 136, final: 155, cruise: 250, thrFinal: 0.241, thrCruise: 0.278, flapFinal: 2, flapLand: 4, flapTO: 1, trimTO: .16, trimFinal: 0.112, trimCruise: 0.063 , pitchCruise: 0.044, pitchFinal: -0.006 }, arcs: { white: [108, 200], green: [138, 340] }, placard: 'VMO 340  MMO .82  VLE 270  FLAPS 5/15/30/40: 250/200/175/162', reg: 'N738HF', eye: [-.53, 1.05, -15.0] });
  const B744 = liner({ id: 'b744', maker: 'boeing', name: 'Boeing 747-400', short: '747', blurb: 'Four engines and 250 tonnes. Everything happens slowly, so think well ahead.', stats: '490 kt cruise, 251 tonnes', need: 8500,
    S: 525, B: 64.4, C: 8.3, hw: 3, K: .050, aSt: .216, dCL: [0, .46, .78, 1.04, 1.14], m0: 181000, payload: 30000, fuel0: [6580, 6580], cap: [28600, 28600], I: [1.9e7, 3.5e7, 5.3e7], eng: { T: 1104000, n: 4, y: [-20.8, -11.7, 11.7, 20.8], tArm: 1.6, tsfc: .36, lag: .5 }, ffMax: 13500, mach: .90,
    gear: gearSet(23.8, -1.8, 5.5, 5.3, 1.7e6, 7.6e6), travel: 1.1, near: 24, hull: [[-9, -31.8, -.6, 'wingtip'], [-9, 31.8, -.6, 'wingtip'], [-25, 0, 1.0, 'tail'], [6, 11.7, 4.35, 'engine'], [6, -11.7, 4.35, 'engine'], [31, 0, .8, 'nose'], [0, 0, 3.4, 'belly'], [0, 0, -4, 'roof'], [-33, 0, -14, 'fin']],
    vne: 365, vno: 365, v: { r: 148, climb: 260, app: 142, final: 165, cruise: 270, thrFinal: 0.246, thrCruise: 0.283, flapFinal: 2, flapLand: 4, flapTO: 2, trimTO: .20, trimFinal: -0.003, trimCruise: 0.023 , pitchCruise: 0.032, pitchFinal: -0.042 }, arcs: { white: [115, 230], green: [150, 365] }, placard: 'VMO 365  MMO .90  VLE 320  FLAPS 5/15/30/40: 260/230/200/180', reg: 'N744HF', eye: [-.53, 4.55, -26.2] });
  const A320 = liner({ id: 'a320', maker: 'airbus', name: 'Airbus A320neo', short: 'A320', blurb: 'Quiet, efficient and well mannered. A good first airliner.', stats: '450 kt cruise, 62 tonnes', need: 6000,
    S: 122.6, B: 35.8, C: 4.19, hw: 2.0, CD0: .0175, K: .044, flaps: [0, 10, 15, 20, 35], dCL: [0, .50, .76, .98, 1.18], m0: 44300, payload: 12000, fuel0: [990, 990], cap: [3520, 3520], I: [1.1e6, 2.8e6, 3.7e6], eng: { T: 241000, n: 2, y: [-5.75, 5.75], tsfc: .33 }, ffMax: 2800,
    gear: gearSet(11.3, -1.35, 3.8, 3.45, 5.6e5, 2.0e6), travel: .9, near: 14, hull: [[-3, -17.6, -.8, 'wingtip'], [-3, 17.6, -.8, 'wingtip'], [-14.5, 0, .7, 'tail'], [4.2, 5.75, 2.85, 'engine'], [4.2, -5.75, 2.85, 'engine'], [15.5, 0, .6, 'nose'], [0, 0, 2.1, 'belly'], [0, 0, -2.1, 'roof'], [-18.5, 0, -8.6, 'fin']],
    vne: 350, vno: 350, v: { r: 138, climb: 250, app: 134, final: 155, cruise: 250, thrFinal: 0.242, thrCruise: 0.278, flapFinal: 2, flapLand: 4, flapTO: 1, trimTO: .16, trimFinal: 0.142, trimCruise: 0.078 , pitchCruise: 0.049, pitchFinal: 0.005 }, arcs: { white: [108, 200], green: [138, 350] }, placard: 'VMO 350  MMO .82  VLE 280  CONF 1/2/3/FULL: 230/200/185/177', reg: 'F-HFSA', eye: [-.53, 1.10, -13.4] });
  const A388 = liner({ id: 'a388', maker: 'airbus', name: 'Airbus A380-800', short: 'A380', blurb: 'The largest airliner ever built. Use Port Halden, and all of its runway.', stats: '490 kt cruise, 367 tonnes', need: 9000,
    S: 845, B: 79.75, C: 12.3, hw: 3.6, K: .050, flaps: [0, 8, 17, 26, 33], aSt: .218, dCL: [0, .46, .76, 1.0, 1.12], m0: 277000, payload: 40000, fuel0: [8220, 8220], cap: [42700, 42700], I: [4.6e7, 6.4e7, 1.05e8], eng: { T: 1244000, n: 4, y: [-25.7, -14.9, 14.9, 25.7], tArm: 1.8, tsfc: .34, lag: .45 }, ffMax: 15000, mach: .89,
    gear: gearSet(28.5, -2.6, 5.6, 5.9, 2.7e6, 1.12e7), travel: 1.2, near: 28, hull: [[-9, -39.4, -1.0, 'wingtip'], [-9, 39.4, -1.0, 'wingtip'], [-27, 0, .6, 'tail'], [7, 14.7, 4.7, 'engine'], [7, -14.7, 4.7, 'engine'], [33, 0, .8, 'nose'], [0, 0, 3.7, 'belly'], [0, 0, -5, 'roof'], [-37, 0, -18, 'fin']],
    vne: 340, vno: 340, v: { r: 144, climb: 250, app: 138, final: 160, cruise: 260, thrFinal: 0.31, thrCruise: 0.354, flapFinal: 2, flapLand: 4, flapTO: 2, trimTO: .20, trimFinal: -0.019, trimCruise: 0.016 , pitchCruise: 0.03, pitchFinal: -0.045 }, arcs: { white: [112, 220], green: [148, 340] }, placard: 'VMO 340  MMO .89  VLE 250  CONF 1/2/3/FULL: 263/220/196/182', reg: 'F-HFXL', eye: [-.53, 2.10, -28.6] });
  // --- floatplanes. floats: one pair of twin floats; metres from the centre of gravity, x forward, z down.
  //   y half spacing, bow/step/stern x positions, z keel depth at the step, beam, depth keel to deck, dead tan of the V-bottom angle, rise afterbody slope, rud water rudder area (both), sink hardest survivable touchdown m/s
  // The three 'gear' points are the keels: they only touch hard ground.
  const keels = (f, k) => [{ p: [f.step + (f.bow - f.step) * .55, 0, f.z - .02], k: k * .7, c: k * .085 }, { p: [f.step - .15, -f.y, f.z], k, c: k * .09 }, { p: [f.step - .15, f.y, f.z], k, c: k * .09 }];
  const F172 = { y: 1.08, bow: 2.95, step: -.30, stern: -3.0, z: 1.62, beam: .80, depth: .56, dead: .42, rise: .115, rud: .10, sink: 3.4 };
  const C172F = mk({
    id: 'c172f', name: 'Cessna 172 on floats', short: 'C172F', kind: 'Seaplane', blurb: 'The easy seaplane. Lakes and harbours are your runways.', stats: '95 kt cruise, 180 hp',
    CD0: .0600, CDb: .33, Cnb: .058, Cnr: -.115, Clb: -.080, Cm0: .036, m0: 875, payload: 150, fuel0: [18, 18], I: [1620, 2350, 3250], eng: { D: 2.03, beta: .84, ctK: 1.05 }, // fine-pitch seaplane propeller
    floats: F172, gear: keels(F172, 90000), steer: [0, 0],
    hull: [[.1, -5.5, -.92, 'wingtip'], [.1, 5.5, -.92, 'wingtip'], [-4.7, 0, .28, 'tail'], [2.15, 0, .82, 'propeller'], [2.0, 0, .3, 'nose'], [0, 0, .62, 'belly'], [-.2, 0, -.95, 'roof'], [-5.2, 0, -1.4, 'fin']],
    v: { r: 54, climb: 70, app: 62, final: 70, cruise: 90, thrFinal: 0.4, thrCruise: 0.857, flapFinal: 1, flapLand: 3, flapTO: 1, trimTO: .12, trimFinal: 0.058, trimCruise: 0.002, pitchCruise: 0.04, pitchFinal: 0.012 },
    placard: 'VNE 158  VNO 126  VA 97  VY 70  VFE 110/85  STEP TURNS WITH CARE', reg: 'C-FWTR'
  });
  const F2 = { y: 1.45, bow: 3.95, step: -.42, stern: -3.95, z: 2.22, beam: .98, depth: .76, dead: .42, rise: .115, rud: .17, sink: 3.6 };
  const DHC2 = mk({
    id: 'dhc2', name: 'de Havilland Canada Beaver', short: 'DHC-2', kind: 'Seaplane', blurb: 'The bush legend on floats. Pull the nose up to get over the hump, then ease it onto the step.', stats: '105 kt cruise, 450 hp radial',
    S: 23.2, B: 14.63, C: 1.59, hw: 1.0, CL0: .40, CLa: 5.0, CD0: .0760, K: .056, CDb: .34, aSt: .325, aStF: .0009, flaps: [0, 15, 35, 50], dCL: [0, .36, .78, 1.0], dCD: [0, .014, .055, .105], flapRate: 4,
    Cm0: .034, CmF: .015, Cma: -.95, Cmq: -19, Cmde: 1.18, Clb: -.080, Clda: .150, Cnb: .058, Cnr: -.115, Cndr: .070, dr: .36, qE: 5200,
    m0: 1545, payload: 400, fuel0: [32, 32], cap: [47, 47], I: [4700, 6300, 9700],
    eng: { type: 'cs', D: 2.59, blades: 3, J: 6.5, T0: 1610, rpm: 2300, beta: .72, betaMax: 2.2, ctK: 1.04, start: 330, Q0: 900, q0: 1900, slip: .15, tArm: .10, x: 2.95 },
    floats: F2, gear: keels(F2, 190000), steer: [0, 0],
    hull: [[.3, -7.25, -1.05, 'wingtip'], [.3, 7.25, -1.05, 'wingtip'], [-5.6, 0, .30, 'tail'], [2.95, 0, 1.16, 'propeller'], [2.75, 0, .55, 'nose'], [0, 0, .85, 'belly'], [-.2, 0, -1.10, 'roof'], [-6.2, 0, -1.85, 'fin']],
    vne: 156, vno: 126, g: [5.7, -2.9], ap: false,
    v: { r: 57, climb: 78, app: 65, final: 74, cruise: 100, thrFinal: 0.329, thrCruise: 0.738, flapFinal: 1, flapLand: 2, flapTO: 1, trimTO: .12, trimFinal: 0.045, trimCruise: 0.001, pitchCruise: 0.03, pitchFinal: -0.004 },
    asi: [30, 180], arcs: { white: [39, 91], green: [52, 126] }, placard: 'VNE 156  VNO 126  VA 110  VY 78  FLAPS 15/35/50: 104/91/80', reg: 'C-FBVR',
    eye: [-.28, .60, -.45], cockpit: 'side', panel: 'round', wing: 'high'
  });
  const F6 = { y: 1.95, bow: 4.95, step: -.50, stern: -4.75, z: 2.70, beam: 1.24, depth: .98, dead: .42, rise: .110, rud: .28, sink: 3.6 };
  const DHC6 = mk({
    id: 'dhc6', name: 'DHC-6 Twin Otter', short: 'DHC-6', kind: 'Seaplane', blurb: 'Twin turboprop floatplane that carries 19 people into any harbour on the coast.', stats: '145 kt cruise, 2 x 620 shp',
    S: 39.0, B: 19.81, C: 1.98, hw: 1.3, CL0: .30, CLa: 5.35, CD0: .0710, K: .046, CDb: .34, aSt: .285, aStF: .0012, CDoff: 0, flaps: [0, 10, 20, 37], dCL: [0, .36, .68, 1.08], dCD: [0, .012, .035, .095], flapRate: 5,
    Cm0: .040, CmF: 0, Cma: -1.15, Cmq: -24, Cmde: 1.45, trimG: .24, Clb: -.085, Clda: .135, Cnb: .085, Cnr: -.16, Cndr: .100, dr: .40, qE: 4200, qA: 6500,
    m0: 3750, payload: 800, fuel0: [90, 90], cap: [189, 189], fuelKg: 3.04, I: [27000, 33000, 54000],
    eng: { type: 'cs', turbine: true, n: 2, y: [-2.75, 2.75], D: 2.59, blades: 3, J: 7.5, T0: 2420, rpm: 2100, beta: .80, betaMax: 2.8, ctK: 1.10, start: 520, Q0: 0, q0: 3000, slip: .10, tArm: .50, x: 2.2, psfc: .62 },
    floats: F6, gear: keels(F6, 440000), steer: [0, 0],
    hull: [[0, -9.85, -1.35, 'wingtip'], [0, 9.85, -1.35, 'wingtip'], [-7.4, 0, .1, 'tail'], [2.2, 2.75, .20, 'propeller'], [2.2, -2.75, .20, 'propeller'], [6.4, 0, .55, 'nose'], [0, 0, 1.05, 'belly'], [0, 0, -1.40, 'roof'], [-8.6, 0, -3.6, 'fin']],
    vne: 170, vno: 160, g: [4.8, -2.2], apG: 1786, apVS: 1000, apBank: 24, ap: true,
    v: { r: 72, climb: 95, app: 78, final: 90, cruise: 140, thrFinal: 0.18, thrCruise: 0.879, flapFinal: 1, flapLand: 3, flapTO: 1, trimTO: .12, trimFinal: 0.116, trimCruise: 0.004, pitchCruise: 0.019, pitchFinal: 0.005 },
    asi: [40, 220], arcs: { white: [56, 95], green: [74, 170] }, placard: 'VMO 170  VMC 64  VY 95  FLAPS 10/20/37: 103/95/85', reg: 'C-FOTR',
    eye: [-.28, .60, -2.95], cockpit: 'side', panel: 'glass', wing: 'high', near: 9
  });
  FS.PLANES = { c172: C172, cub: CUB, sr22: SR22, extra: EXTRA, cj1: CJ, b738: B738, b744: B744, a320: A320, a388: A388, c172f: C172F, dhc2: DHC2, dhc6: DHC6 };
  // Shape of a float at distance x from the centre of gravity: keel depth, beam, and how fast the keel drops going forward
  const shape = (f, x) => { if (x >= f.step) { const u = (x - f.step) / (f.bow - f.step); return { z: f.z - f.depth * .80 * u ** 3, b: f.beam * (1 - .72 * u ** 4), s: -f.depth * 2.4 * u * u / (f.bow - f.step) }; } const d = f.step - x; return { z: f.z - .075 * f.beam - d * f.rise, b: f.beam * (1 - .55 * d / (f.step - f.stern)), s: f.rise }; };
  // Slices the water forces are summed over (built once per type)
  FS.floatStations = P => P.floats.st || (P.floats.st = (() => { const f = P.floats, L = []; for (const [a, b, n, fore] of [[f.step, f.bow, 6, 1], [f.stern, f.step, 5, 0]]) for (let i = 0; i < n; i++) { const dx = (b - a) / n, x = a + (i + .5) * dx, q = shape(f, x); for (const s of [-1, 1]) L.push({ x, y: s * f.y, z: q.z, b: q.b, s: q.s, dx, fore, bow: fore && i === n - 1, h: Math.max(.05, q.z - (f.z - f.depth)) }); } return L; })());
  // immersed cross-section (m2) at keel depth d: V-bottom, then straight sides up to the deck
  FS.floatSection = (q, d, dead) => { d = Math.min(d, q.h); const c = q.b / 2 * dead; return d < c ? d * d / dead : c * c / dead + (d - c) * q.b; };
  // Resting attitude and CG height above calm water
  FS.waterPose = P => { if (!P.floats) return FS.groundPose(P); if (P.floats.pose) return P.floats.pose; const m = P.m0 + P.payload + (P.fuel0[0] + P.fuel0[1]) * P.fuelKg, S = FS.floatStations(P); let h = P.floats.z - P.floats.depth * .5, th = 0; for (let k = 0; k < 400; k++) { let F = 0, M = 0; for (const q of S) { const d = q.z * Math.cos(th) - q.x * Math.sin(th) - h; if (d > 0) { const b = FS.floatSection(q, d, P.floats.dead) * q.dx * 1000; F += b; M += b * (q.x * Math.cos(th) + q.z * Math.sin(th)); } } h += (F - m) / m * .05; th += M / m * .02; } return P.floats.pose = { pitch: th, h }; };
  // Resting attitude and CG height on level ground
  FS.seats = P => P.liner ? { b738: 162, a320: 156, b744: 416, a388: 525 }[P.id] || P.seats || Math.round(P.B * 4.6) : Math.max(1, P.seats || (P.id === 'dhc6' ? 18 : P.id === 'cj1' ? 6 : P.id === 'dhc2' ? 6 : /cub|extra/.test(P.id) ? 1 : 3));
  FS.groundPose = P => { const [a, m] = P.gear, th = Math.atan2(m.p[2] - a.p[2], m.p[0] - a.p[0]) * (a.p[0] < 0 ? 1 : 1), W = (P.m0 + P.payload + (P.fuel0[0] + P.fuel0[1]) * P.fuelKg) * 9.80665, f = Math.abs(a.p[0]) / Math.abs(a.p[0] - m.p[0]), pitch = a.p[0] < 0 ? Math.atan2(m.p[2] - a.p[2], m.p[0] - a.p[0]) : 0; return { pitch, h: m.p[2] * Math.cos(pitch) - m.p[0] * Math.sin(pitch) - W * f / 2 / m.k * .87, th }; };
})();
