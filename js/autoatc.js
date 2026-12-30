// Auto ATC: the copilot talks to the controllers. In the air only: it asks for the landing, gets the aircraft cleared through controlled airspace before it enters, warns of closed airspace ahead and reads clearances back. On the ground the radio is the pilot's.
(function () {
  const { wrap180, DEG } = FS, A = FS.AutoATC = { t: 0, last: -99, lastLand: -1e9, quiet: null, sink: 0, asked: new Map(), warned: -1e9, reset() { A.last = -99; A.lastLand = -1e9; A.quiet = null; A.sink = 0; A.asked = new Map(); A.warned = -1e9; } };
  // c: { wow, vs, agl (m/s, m), jet, phase, options: [ids], apt (tuned), to (planned destination), from, dist (m to the tuned airport) }. Returns 'land' or null
  A.next = (dt, c) => {
    A.t += dt; if (c.wow) { A.sink = 0; return null; } if (['inbound', 'approach', 'final', 'cleared'].includes(c.phase) || A.quiet && A.quiet === c.apt) return null; A.sink = c.vs < -1 && c.agl < 1100 ? A.sink + dt : 0;
    const want = c.to && c.to === c.apt && c.from !== c.to && c.dist < (c.jet ? 65000 : 30000) || A.sink > 10 && c.dist < 22000; if (!want || !c.options.includes('land') || A.t - A.last < 6 || A.t - A.lastLand < 120) return null; A.last = A.lastLand = A.t; return 'land';
  };
  // the airspace ahead: Z is the FS.Airspace, s: { lat, lon, alt (ft), trk (degrees), gs (m/s), vs (ft/s), airports }. Returns { call: airport }, { away: place, turn } or null
  A.ahead = (Z, s) => {
    for (let t = 0; t <= 100; t += 10) {
      const d = s.gs * t / 111320, q = { lat: s.lat + Math.cos(s.trk * DEG) * d, lon: s.lon + Math.sin(s.trk * DEG) * d / Math.cos(s.lat * DEG), alt: s.alt + s.vs * Math.min(t, 60), airports: s.airports }, { zone, nogo } = Z.look(q);
      if (nogo && A.t - A.warned > 60) { A.warned = A.t; const b = Math.atan2((nogo.lon - s.lon) * Math.cos(s.lat * DEG), nogo.lat - s.lat) / DEG; return { away: nogo.name, turn: wrap180(b - s.trk) > 0 ? 'left' : 'right' }; }
      if (t <= 80 && zone && !Z.called.has(zone.a.id) && A.t - A.last > 8 && A.t - (A.asked.get(zone.a.id) ?? -1e9) > 60) { A.last = A.t; A.asked.set(zone.a.id, A.t); return { call: zone.a, cls: zone.cls }; }
    }
    return null;
  };
  // what the copilot says back: the instruction without the callsign, the wind and the pleasantries
  const KEY = /(cleared|taxi|hold|line up|climb|descend|heading|contact|cross|push and start|go around|expect|exit|vacate|turn )/i, DROP = /(caution|traffic|radar contact|good day|welcome|marshaller|altimeter \S+$|say )/i;
  A.readback = (text, call) => {
    if (!call || !text.startsWith(call + ', ')) return null; let s = text.slice(call.length + 2).replace(/^[^,.]*\b(Ground|Tower|Terminal|Arrival|Approach|Departure|Radio|Centre), /, '');
    if (/unable|say again|negative|affirmative|^you |, you (are|appear|landed|were)|number|^traffic|Hold position and call/i.test(s)) return null; const L = s.split(/\. (?=[A-Za-z])|\.$/).map(x => x.trim()).filter(x => x && KEY.test(x) && !DROP.test(x)); if (!L.length) return null;
    const out = L.slice(0, 2).join('. ').split(', ').filter(x => !/^(\d+ miles? from|\w+( \w+)? miles? from|wind|altimeter|no delay|traffic|roger|continue$)/i.test(x)).join(', '); return out && KEY.test(out) ? out[0].toUpperCase() + out.slice(1) + ', ' + call + '.' : null;
  };
})();
