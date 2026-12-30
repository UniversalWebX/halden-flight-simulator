// Auto ATC: the copilot talks to the controllers. It asks for what the flight needs next and reads clearances back; flying the aircraft stays with the pilot.
(function () {
  const A = FS.AutoATC = { on: false, t: 0, at: {}, last: -99, home: true, quiet: null, sink: 0, reset() { A.at = {}; A.last = -99; A.home = true; A.quiet = null; A.sink = 0; A.still = 0; } };
  // c: { wow, gs, vs, agl (m, m/s), running, liner, jet, phase, options: [ids], strip (on a runway), cross (only crossing it: it is not the one it was given), hold (m to the holding point, or to the runway), apt (tuned), to (planned destination), from, dist (m to the tuned airport) }
  A.next = (dt, c) => {
    A.t += dt; const p = c.phase || 'idle', can = i => c.options.includes(i), ask = (i, gap = 60) => { if (!can(i) || A.t - A.last < 6 || A.t - (A.at[i] ?? -1e9) < gap) return null; A.last = A.at[i] = A.t; return i; };
    A.still = c.gs < 1.5 ? (A.still || 0) + dt : 0;
    if (c.wow) {
      A.sink = 0; if (p === 'landed') { A.home = false; return c.strip ? null : ask('park', 90); } if (['rollout', 'parking', 'wantpush', 'cleared', 'hold', 'lineup'].includes(p)) return null;
      if (!A.home) { if (p !== 'parked' && !c.strip && c.gs > 3 && c.running) A.home = true; else if (!c.strip) return null; } // just arrived: it does not ask to leave again until the aircraft moves off
      if (!c.running) return null; if (c.strip) return !c.cross && (p === 'taxi' ? A.still > 2 : c.gs < 15) ? ask('takeoff') : null;
      if (p === 'push') return A.still > 12 && A.t - (A.at.push ?? -1e9) > 25 || c.gs > 3 ? ask('taxi') : null;
      if (p === 'taxi') return c.hold < 90 && c.gs < 6 ? ask('ready', 45) : null;
      return can('push') ? ask('push') : ask('taxi');
    }
    if (['inbound', 'approach', 'final', 'cleared'].includes(p) || A.quiet && A.quiet === c.apt) return null; A.home = false; A.sink = c.vs < -1 && c.agl < 1100 ? A.sink + dt : 0;
    const there = c.to && c.to === c.apt; if (c.dist > 9000) A.away = c.apt; const local = c.from === c.to;
    return there && !local && c.dist < (c.jet ? 65000 : 30000) || A.sink > 10 && c.dist < 22000 ? ask('land', 120) : null;
  };
  // what the copilot says back: the instruction without the callsign, the wind and the pleasantries
  const KEY = /(cleared|taxi|hold|line up|climb|descend|heading|contact|cross|push and start|go around|expect|exit|vacate|turn )/i, DROP = /(caution|traffic|radar contact|good day|welcome|marshaller|altimeter \S+$|say )/i;
  A.readback = (text, call) => {
    if (!call || !text.startsWith(call + ', ')) return null; let s = text.slice(call.length + 2).replace(/^[^,.]*\b(Ground|Tower|Terminal|Arrival|Approach|Departure|Radio|Centre), /, '');
    if (/unable|say again|negative|affirmative|^you |, you (are|appear|landed|were)|number|^traffic|Hold position and call/i.test(s)) return null; const L = s.split(/\. (?=[A-Za-z])|\.$/).map(x => x.trim()).filter(x => x && KEY.test(x) && !DROP.test(x)); if (!L.length) return null;
    const out = L.slice(0, 2).join('. ').split(', ').filter(x => !/^(\d+ miles? from|\w+( \w+)? miles? from|wind|altimeter|no delay|traffic|roger|continue$)/i.test(x)).join(', '); return out && KEY.test(out) ? out[0].toUpperCase() + out.slice(1) + ', ' + call + '.' : null;
  };
})();
