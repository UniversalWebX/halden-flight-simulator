// Runs the shared sky (controllers and AI traffic) for each room, using the same code as the game. If it cannot load, the relay still works without it.
const live = require('./live'), metar = require('./metar'), fs = require('fs'), path = require('path'), DIR = path.join(__dirname, 'sim'); let ok = false, why = '', buf = null; const at = new Map();
try {
  for (const f of JSON.parse(fs.readFileSync(path.join(DIR, 'files.json'), 'utf8'))) { try { require('./sim/' + f + '.js'); } catch (e) { if (!['fleet', 'airlines', 'models', 'seaplanes', 'airframes', 'crash', 'airspace', 'physics', 'flightplan'].includes(f)) throw e; console.log('sky: skipped ' + f + ': ' + e.message); } }
  buf = fs.readFileSync(path.join(DIR, 'layouts.txt')); let i = 0; while (i < buf.length) { const t = buf.indexOf(9, i), e = buf.indexOf(10, i); if (t < 0 || e < 0) break; at.set(buf.toString('latin1', i, t), [t + 1, e]); i = e + 1; } ok = !!(globalThis.FS && FS.Sim && FS.Control); if (FS.Weather) FS.Weather.fetcher = (lat, lon) => metar.ask({ lat, lon });
  if (!ok) why = 'no controllers';
} catch (e) { why = e.message; console.log('sky: off, ' + e.message); }
const layout = id => { const p = at.get(id); return p ? JSON.parse(buf.toString('utf8', p[0], p[1])) : null; };
let errs = 0; const error = e => { if (errs++ < 20) console.log('sky: ' + (e && e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); };
// A layout is shared by every room that uses the airport, and forgotten when the last one leaves
const using = new Map(), sims = new Set(), busy = () => { let n = 0; for (const s of sims) for (const h of s.hosts.values()) if (h.tr) n++; return n; }; // airports with AI aircraft, all rooms together: a small server can only run so many
exports.make = o => { if (!ok) return null; const mine = new Set(), sim = new FS.Sim({ ...o, ai: () => busy() < 10, live: a => live.fresh(a.lat, a.lon), now: Date.now, error, maxAirports: 4, every: .5, layout: id => { mine.add(id); using.set(id, (using.get(id) || 0) + 1); return FS.Geo.byId.get(id).lay ? null : layout(id); }, unload: a => { if (!mine.delete(a.id)) return; const n = using.get(a.id) - 1; if (n > 0) return using.set(a.id, n); using.delete(a.id); a.lay = null; a.faces = []; FS.Geo.detail.delete(a.id); } }); sims.add(sim); return sim; };
exports.close = s => { for (const id of [...s.hosts.keys()]) s.drop(id); sims.delete(s); }; exports.fromState = (d, e) => FS.Sim.fromState(d, e); exports.ready = () => ok; exports.why = () => why;
