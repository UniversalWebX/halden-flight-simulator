// Five Canadian airlines: fleets, radio callsigns, route networks and flight numbers. Shared with the server: no page or graphics code.
(function () {
  const ROUTES = {
    // every airport an airline serves. Capitals first in `hubs`: other stations mostly fly there
    ACA: { hubs: 'CYYZ CYUL CYVR CYYC', main: 'CYYZ CYUL CYVR CYYC CYEG CYOW CYWG CYHZ CYYT CYQB CYLW CYXE CYQR CYYJ CYQM CYYG CYFC CYZF', prop: 'CYYJ CYCD CYXX CYYF CYCG CYKA CYXS CYXT CYYD CYPR CYXJ CYXC CYQL CYMM CYQU CYLW CYXY CYXU CYQG CYSB CYTS CYQT CYAM CYYB CYGK CYQB CYZV CYBG CYUY CYVO CYBC CYFC CYQM CYSJ CYYG CYDF CYQY CYQX CYYR CYWK CYTZ CYOW CYUL CYYZ CYVR CYYC CYHZ', far: 'EGLL LFPG EDDF RJAA VHHH KLAX KSFO KJFK' },
    WJA: { hubs: 'CYYC CYYZ CYEG CYVR', main: 'CYYC CYYZ CYEG CYVR CYWG CYOW CYUL CYHZ CYYT CYXE CYQR CYLW CYYJ CYXX CYMM CYQQ CYXS CYQU CYKF CYHM CYXU CYQM CYYG CYDF CYXY', prop: 'CYYC CYEG CYVR CYLW CYXC CYQL CYXH CYKA CYYF CYCD CYQQ CYXJ CYQU CYMM CYLL CYBR CYXT CYXS CYPA CYWG CYQR CYXE CYQT', far: 'KLAS KPHX KLAX PHNL' },
    POE: { hubs: 'CYYZ CYTZ CYOW CYUL', main: 'CYYZ CYOW CYUL CYVR CYYC CYEG CYHZ CYYT CYWG CYYJ CYXE CYQB CYYG CYQM', prop: 'CYTZ CYOW CYUL CYQB CYHZ CYQM CYSB CYTS CYQT CYAM CYQG CYFC CYYT CYYB', far: 'KMCO KFLL KBOS' },
    TSC: { hubs: 'CYUL CYYZ', main: 'CYUL CYYZ CYQB CYVR CYYC CYHZ CYOW', prop: '', far: 'LFPG LEBL LPPT MMUN MUVR' },
    FLE: { hubs: 'CYEG CYYZ CYVR CYYC', main: 'CYEG CYYZ CYVR CYYC CYWG CYXX CYLW CYYJ CYKF CYHZ CYUL CYOW CYXE CYQR CYSJ CYYT', prop: '', far: 'KLAS KFLL MMUN' }
  };
  // Colours are simple schemes of our own, in linear light: body, belly, tail, tail accent, engines, lettering. pattern picks the tail design
  const A = (id, icao, name, call, fleet, colours, pattern, font) => ({ id, icao, name, call, fleet, colours, pattern, font, net: Object.fromEntries(Object.entries(ROUTES[id]).map(([k, v]) => [k, v ? v.split(' ') : []])) });
  FS.AIRLINES = [
    A('ACA', 'ACA', 'Air Canada', 'Air Canada', ['a320', 'b738', 'dh8d', 'b744'], [[.78, .78, .77], [.10, .10, .11], [.020, .020, .022], [.46, .022, .025], [.020, .020, .022], [.020, .020, .022]], 0, '800 100px "Arial Narrow", Arial, sans-serif'),
    A('WJA', 'WJA', 'WestJet', 'WestJet', ['b738', 'dh8d'], [[.78, .79, .79], [.62, .64, .66], [.012, .035, .095], [.010, .32, .33], [.012, .035, .095], [.012, .040, .105]], 1, '700 100px Verdana, Arial, sans-serif'),
    A('POE', 'POE', 'Porter', 'Porter', ['e295', 'dh8d'], [[.80, .80, .78], [.72, .72, .71], [.010, .022, .070], [.56, .57, .58], [.010, .022, .070], [.010, .022, .070]], 2, '700 104px Georgia, serif'),
    A('TSC', 'TSC', 'Air Transat', 'Air Transat', ['a320'], [[.78, .79, .80], [.22, .42, .62], [.008, .11, .36], [.16, .50, .74], [.70, .71, .72], [.008, .09, .32]], 3, 'italic 700 96px Arial, sans-serif'),
    A('FLE', 'FLE', 'Flair', 'Flair', ['b738'], [[.78, .78, .77], [.018, .018, .020], [.30, .58, .015], [.018, .018, .020], [.30, .58, .015], [.018, .018, .020]], 1, '900 108px Arial, sans-serif')
  ];
  FS.airline = id => FS.AIRLINES.find(a => a.id === id) || null;
  // places outside the map that long flights go to: name, lat, lon
  const FAR = FS.FARPORTS = { EGLL: ['London Heathrow', 51.47, -.45], LFPG: ['Paris', 49.01, 2.55], EDDF: ['Frankfurt', 50.03, 8.57], RJAA: ['Tokyo', 35.76, 140.39], VHHH: ['Hong Kong', 22.31, 113.91], KLAX: ['Los Angeles', 33.94, -118.41], KSFO: ['San Francisco', 37.62, -122.38], KJFK: ['New York', 40.64, -73.78], KLAS: ['Las Vegas', 36.08, -115.15], KPHX: ['Phoenix', 33.43, -112.01], PHNL: ['Honolulu', 21.32, -157.92], KMCO: ['Orlando', 28.43, -81.31], KFLL: ['Fort Lauderdale', 26.07, -80.15], KBOS: ['Boston', 42.36, -71.01], LEBL: ['Barcelona', 41.3, 2.08], LPPT: ['Lisbon', 38.77, -9.13], MMUN: ['Cancun', 21.04, -86.87], MUVR: ['Varadero', 23.03, -81.44] };
  // Works from the airport list alone, so it needs neither the map nor a loaded airport
  let idx = null; const info = id => { if (!idx) { idx = new Map(); for (const r of FS.CANADA || []) idx.set(r[0], { id: r[0], name: r[1], town: r[2], lat: r[3], lon: r[4], kind: r[6], len: Math.max(0, ...r[8].filter(s => s[6] === 0).map(s => s[4])) }); } const f = FAR[id]; return idx.get(id) || (f ? { id, name: f[0], town: f[0], lat: f[1], lon: f[2], kind: 'L', len: 4000, far: true } : null); };
  FS.portInfo = info;
  const km = (a, b) => { const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  // runway metres needed, and sensible ranges in km
  const NEED = FS.FLEETNEED = { dh8d: [1200, 120, 1500], e295: [1700, 300, 4800], a320: [1800, 350, 5200], b738: [1850, 350, 5200], b744: [2900, 3200, 14000] };
  const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'niner'], pick = (r, L) => L[Math.min(L.length - 1, Math.floor(r() * L.length))];
  function option(al, home) { // every sensible [type, other airport, weight] for this airline here
    const O = [], hub = al.net.hubs; for (const t of al.fleet) { const [need, lo, hi] = NEED[t], prop = t === 'dh8d'; if (home.len < need) continue; let L = prop ? al.net.prop : al.net.main; const listed = L.includes(home.id); if (!listed && !(prop && home.len < 1800)) continue; if (!listed) L = hub;
      if (!prop && !home.far && hub.includes(home.id)) L = [...L, ...al.net.far]; for (const id of L) { if (id === home.id) continue; const o = info(id); if (!o || o.len < need) continue; const d = km(home, o); if (d < lo || d > hi || t === 'b744' && !o.far) continue; if (o.far && d > 6500 && t !== 'b744') continue; const h = hub.includes(id), H = hub.includes(home.id); if (!h && !H && !o.far && listed) continue; O.push([t, id, (h ? 3 : 1) * (o.far ? t === 'b744' ? .25 : .5 : 1) * (prop ? 1.1 : 1.6)]); } }
    return O;
  }
  // rng: () => 0..1. airport: an airport object or id. kind: 'dep' or 'arr'. airline: optional id to insist on. Returns null where no airliner can operate
  FS.newFlight = function (rng, airport, kind = 'dep', airline) {
    const home = info(typeof airport === 'string' ? airport : airport.id); if (!home) return null; const all = []; for (const al of FS.AIRLINES) if (!airline || al.id === airline) { const O = option(al, home), w = Math.min(6, O.length) * (al.id === 'ACA' ? 2.4 : al.id === 'WJA' ? 1.5 : 1) * (al.net.hubs.includes(home.id) ? 2 : 1); if (O.length) all.push([al, O, w]); } if (!all.length) return null;
    const draw = (L, w) => { let s = 0; for (const x of L) s += w(x); let q = rng() * s; for (const x of L) if ((q -= w(x)) <= 0) return x; return L[L.length - 1]; }, [al, O] = draw(all, x => x[2]), [type, other] = draw(O, x => x[2]);
    let call = al.call, base = 100, top = 1000; if (type === 'dh8d' && al.id === 'ACA') { call = 'Jazz'; base = 8000; top = 9000; } else if (type === 'dh8d' && al.id === 'WJA') { call = 'Encore'; base = 3000; top = 3700; } else if (al.id === 'POE') { base = type === 'e295' ? 200 : 2100; top = type === 'e295' ? 900 : 2900; } else if (al.id === 'FLE') { base = 500; top = 999; } const num = base + Math.floor(rng() * (top - base)), hv = type === 'b744' ? ' heavy' : '';
    return { airline: al.id, type, num, reg: 'C-' + pick(rng, ['F', 'G']) + [0, 0, 0].map(() => String.fromCharCode(65 + Math.floor(rng() * 25.99))).join(''), call: { show: `${call} ${num}${hv}`, say: `${call} ${String(num).split('').map(d => words[+d]).join(' ')}${hv}` }, from: kind === 'arr' ? other : home.id, to: kind === 'arr' ? home.id : other };
  };
})();
