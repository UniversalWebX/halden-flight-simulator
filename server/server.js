// Halden multiplayer relay. Holds no accounts and stores nothing: it checks each update and passes it to the other pilots in the same room.
const http = require('http'), ws = require('./ws');
const PORT = +process.env.PORT || 8173, TICK = 100, ROOM_MAX = 16, CONN_MAX = +process.env.CONN_MAX || 160, IP_MAX = 10, WX = ['clear', 'few', 'sct', 'bkn', 'ovc', 'ifr'], PLANES = ['c172', 'cub', 'sr22', 'extra', 'cj1', 'b738', 'b744', 'a320', 'a388'];
const rooms = new Map(), ips = new Map(); let nextId = 1, conns = 0;
const num = (v, lo, hi, d) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
const cleanName = s => (typeof s === 'string' ? s : '').normalize('NFKC').replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16).trim() || 'Pilot';
const cleanRoom = s => (typeof s === 'string' ? s : '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
const cleanEnv = e => { e = e && typeof e === 'object' ? e : {}; return { wx: WX.includes(e.wx) ? e.wx : 'few', hour: num(e.hour, 0, 24, 10), wd: num(e.wd, 0, 360, 110), wk: num(e.wk, 0, 35, 6), tb: num(e.tb, 0, 1, .2) }; };
// state: east, north, height, quaternion x4, velocity n/e/d, aileron, elevator, rudder, flap degrees, rpm, flags
const LIM = [[-9e4, 9e4], [-9e4, 9e4], [-500, 2e4], [-1, 1], [-1, 1], [-1, 1], [-1, 1], [-400, 400], [-400, 400], [-400, 400], [-1, 1], [-1, 1], [-1, 1], [0, 60], [0, 4000], [0, 255], [-4000, 4000], [-4000, 4000], [0, 360], [0, 9999]], DP = [2, 2, 2, 4, 4, 4, 4, 1, 1, 1, 2, 2, 2, 0, 0, 0, 2, 2, 0, 0].map(p => 10 ** p);
const cleanState = d => { if (!Array.isArray(d) || d.length !== LIM.length && d.length !== 16) return null; if (d.length === 16) d = [...d, 0, 0, 0, 0]; const o = new Array(d.length); for (let i = 0; i < d.length; i++) { if (typeof d[i] !== 'number' || !Number.isFinite(d[i])) return null; o[i] = Math.round(Math.min(LIM[i][1], Math.max(LIM[i][0], d[i])) * DP[i]) / DP[i]; } return o; };

function findRoom(code) { // private rooms by code; public pilots fill numbered rooms
  if (code) { const r = rooms.get('P:' + code); return r || make('P:' + code, code); }
  for (let i = 1; ; i++) { const k = 'O:' + i, r = rooms.get(k); if (!r) return make(k, i === 1 ? 'Public' : 'Public ' + i); if (r.p.size < ROOM_MAX) return r; }
}
const make = (key, label) => { const r = { key, label, talk: new Map(), p: new Map(), env: null, born: 0 }; rooms.set(key, r); return r; };
const tell = (r, o, not) => { const f = JSON.stringify(o); for (const q of r.p.values()) if (q !== not) q.w.send(f); };
const pub = q => ({ id: q.id, n: q.n, c: q.c, p: q.p, v: q.vo ? 1 : 0 });

// Voice: relayed live, never stored. Only pilots who switched voice on receive it, and at most four can talk at once.
const B64 = /^[A-Za-z0-9+/]{1,400}={0,2}$/, TALKERS = 4;
function voice(q, m, now) {
  if (m.t === 'y') { q.vo = !!m.on; return tell(q.room, { t: 'y', id: q.id, on: q.vo ? 1 : 0 }, q); }
  if (!q.vo || !Array.isArray(m.a) || m.a.length > 4 || !m.a.every(x => typeof x === 'string' && B64.test(x))) return;
  const T = q.room.talk; for (const [id, t] of T) if (now - t > 500) T.delete(id); if (!T.has(q.id) && T.size >= TALKERS) { if (now - (q.busyAt || 0) > 1500) { q.busyAt = now; q.w.send({ t: 'vb' }); } return; } m.e ? T.delete(q.id) : T.set(q.id, now);
  const priv = m.c && q.crew, f = JSON.stringify({ t: 'v', id: q.id, c: priv ? 1 : 0, a: m.a, e: m.e ? 1 : 0 }); if (priv) { const o = mate(q); if (o.vo) o.w.send(f); } else for (const o of q.room.p.values()) if (o !== q && o.vo) o.w.send(f);
}

// Shared cockpit: h = host (owns the aircraft), g = guest, f = whoever is flying. Only the flying pilot's cockpit data is relayed.
const OPS = ['flapsDown', 'flapsUp', 'parkBrake', 'landing', 'apToggle', 'apHdg', 'apNav', 'apApr', 'apAlt', 'navNext', 'gear', 'speedbrake', 'apSpd', 'spdUp', 'spdDn'], crewMsg = c => ({ t: 'b', h: c.h.id, g: c.g.id, f: c.f.id }), mate = q => q.crew.h === q ? q.crew.g : q.crew.h;
const unlink = q => { const c = q.crew; if (!c) return; c.h.crew = c.g.crew = null; tell(c.h.room, { t: 'e', h: c.h.id, g: c.g.id }); };
const cockpit = d => Array.isArray(d) && d.length >= 30 && d.length <= 60 && d.every(x => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) < 1e13);
function crewIn(q, m, now) {
  const r = q.room, other = Number.isInteger(m.to) ? r.p.get(m.to) : null;
  if (m.t === 'q') { if (!other || other === q || q.crew || now - (q.askAt || 0) < 2000) return; if (other.crew) return q.w.send({ t: 'n', id: other.id, busy: 1 }); q.ask = other.id; q.askAt = now; other.w.send({ t: 'q', id: q.id, n: q.n }); }
  else if (m.t === 'a') { if (!other || other.ask !== q.id || now - other.askAt > 60000) return; other.ask = 0; if (!m.ok || q.crew || other.crew) return other.w.send({ t: 'n', id: q.id }); q.crew = other.crew = { h: q, g: other, f: q }; tell(r, crewMsg(q.crew)); }
  else if (!q.crew) return;
  else if (m.t === 'k') { if (m.f === q.crew.h.id) q.crew.f = q.crew.h; else if (m.f === q.crew.g.id) q.crew.f = q.crew.g; else return; tell(r, crewMsg(q.crew)); }
  else if (m.t === 'c') { if (q.crew.f === q && cockpit(m.d)) mate(q).w.send({ t: 'c', d: m.d }); }
  else if (m.t === 'o') { if (q.crew.f !== q && OPS.includes(m.a)) mate(q).w.send({ t: 'o', a: m.a }); }
  else if (m.t === 'u') unlink(q);
}

function join(q, m) {
  if (q.room) return; q.n = cleanName(m.n); q.c = Math.round(num(m.c, 0, 7, 0)); q.p = PLANES.includes(m.p) ? m.p : 'c172'; const r = findRoom(cleanRoom(m.r)); if (r.p.size >= ROOM_MAX) { q.w.send({ t: 'x', m: 'full' }); return q.w.close(1000, 'full'); }
  if (!r.env) { r.env = cleanEnv(m.e); r.born = Date.now(); } q.room = r; q.w.send({ t: 'i', id: q.id, room: r.label, env: r.env, age: (Date.now() - r.born) / 1000, now: Date.now(), p: [...r.p.values()].map(pub), b: [...new Set([...r.p.values()].map(x => x.crew).filter(Boolean))].map(crewMsg) }); tell(r, { t: 'j', ...pub(q) }); r.p.set(q.id, q);
}
function leave(q) { conns--; const c = (ips.get(q.ip) || 1) - 1; c ? ips.set(q.ip, c) : ips.delete(q.ip); const r = q.room; if (!r) return; unlink(q); r.p.delete(q.id); if (r.p.size) tell(r, { t: 'l', id: q.id }); else rooms.delete(r.key); }

const srv = http.createServer((q, s) => { const ok = q.method === 'GET' && ['/', '/status'].includes(q.url.split('?')[0]); let n = 0; for (const r of rooms.values()) n += r.p.size; let open = 0; for (const [k, r] of rooms) if (k[0] === 'O') open += r.p.size; s.writeHead(ok ? 200 : 404, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' }); s.end(ok ? JSON.stringify({ ok: true, pilots: n, public: open }) : '{}'); });
srv.on('upgrade', (req, sock) => {
  sock.on('error', () => { }); const ip = String(req.headers['x-forwarded-for'] || sock.remoteAddress).split(',')[0].trim().slice(0, 64); if (req.url.split('?')[0] !== '/ws' || conns >= CONN_MAX || (ips.get(ip) || 0) >= IP_MAX) return sock.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
  const w = ws.accept(req, sock); if (!w) return; conns++; ips.set(ip, (ips.get(ip) || 0) + 1); const q = { id: nextId++, w, ip, room: null, s: null, at: 0, sent: 0, tok: 90, tt: Date.now() }; const greet = setTimeout(() => { if (!q.room) w.close(1008, 'no hello'); }, 10000);
  w.onclose = () => { clearTimeout(greet); all.delete(q); leave(q); }; all.add(q);
  w.onmessage = txt => { const now = Date.now(); q.tok = Math.min(90, q.tok + (now - q.tt) * .075); q.tt = now; if (--q.tok < 0) return w.close(1008, 'too fast'); let m; try { m = JSON.parse(txt); } catch { return w.close(1007, 'bad json'); } if (!m || typeof m !== 'object') return; if (m.t === 'z') return w.close(1000, 'bye'); if (m.t === 'h') join(q, m); else if (m.t === 's' && q.room) { const d = cleanState(m.d); if (d) { q.s = d; q.at = now; } } else if (m.t === 'p' && q.room && PLANES.includes(m.p) && m.p !== q.p) { q.p = m.p; tell(q.room, { t: 'j', ...pub(q) }, q); } else if (q.room && (m.t === 'v' || m.t === 'y')) voice(q, m, now); else if (q.room && 'qakcou'.includes(m.t)) crewIn(q, m, now); };
});
const all = new Set(); // every open connection
setInterval(() => { for (const r of rooms.values()) { if (r.p.size < 2) continue; const L = []; for (const q of r.p.values()) if (q.s && q.at > q.sent) L.push(q); if (!L.length) continue; const str = new Map(L.map(q => [q.id, JSON.stringify([q.id, q.at, ...q.s])])); for (const q of L) q.sent = q.at; for (const to of r.p.values()) { const parts = []; for (const [id, s] of str) if (id !== to.id) parts.push(s); if (parts.length) to.w.send('{"t":"w","p":[' + parts.join() + ']}'); } } }, TICK);
setInterval(() => { for (const q of all) { if (!q.w.alive) { q.w.end(); continue; } q.w.alive = false; q.w.ping(); } }, 12000);
const stop = () => { for (const q of all) q.w.close(1001, 'restart'); srv.close(); setTimeout(() => process.exit(0), 800); }; process.on('SIGTERM', stop); process.on('SIGINT', stop);
srv.listen(PORT, () => console.log('listening on ' + PORT));
