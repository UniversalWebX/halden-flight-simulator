// Real weather: the latest report from every airport in the world that sends one (METAR), from the US National Weather Service, public domain.
// One file holds them all. It is fetched at most every five minutes, only while somebody is flying in real weather, and shared by everyone. METAR_SRC takes another address.
const zlib = require('zlib'), breakup = require('./breakup'), SRC = process.env.METAR_SRC || 'https://aviationweather.gov/data/cache/metars.cache.csv.gz', EVERY = 3e5, OLD = 3 * 36e5, KEEP = 72e5, MI = 1609.344, FT = .3048;
let now = () => Date.now(), get = async () => { const r = await fetch(SRC, { headers: { 'user-agent': 'flight-game/1.0' }, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('HTTP ' + r.status); const b = Buffer.from(await r.arrayBuffer()); return (b[0] === 31 && b[1] === 139 ? zlib.gunzipSync(b, { maxOutputLength: 3e7 }) : b).toString('utf8'); };
const split = l => { if (!l.includes('"')) return l.split(','); const o = []; let s = '', q = false; for (let i = 0; i < l.length; i++) { const c = l[i]; if (c === '"') { if (q && l[i + 1] === '"') { s += c; i++; } else q = !q; } else if (c === ',' && !q) { o.push(s); s = ''; } else s += c; } o.push(s); return o; };
const val = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : undefined; }, SKY = { CLR: 0, SKC: 0, NSC: 0, NCD: 0, CAVOK: 0, FEW: 19, SCT: 44, BKN: 75, OVC: 100, OVX: 100, VV: 100 };
// What is falling or in the air, as the weather codes the game reads, with a likely rate in mm (rain) or cm (snow) an hour
function happening(s) {
  let code = 0, rain = 0, snow = 0; const put = c => { if (c > code) code = c; };
  for (const t of String(s || '').toUpperCase().split(/\s+/)) { if (!t || /^VC|^RE/.test(t)) continue; const k = t[0] === '+' ? 2 : t[0] === '-' ? 0 : 1, sh = t.includes('SH');
    if (t.includes('TS')) { put(k === 2 || /GR|SQ|FC/.test(t) ? 96 : 95); if (/RA|GR|GS|UP/.test(t)) rain = Math.max(rain, [2, 5, 12][k]); }
    else if (/SN|SG|PL|GS|IC/.test(t)) { put(sh ? k ? 86 : 85 : [71, 73, 75][k]); snow = Math.max(snow, [.15, .45, .9][k]); } else if (/RA|GR|UP/.test(t)) { put(sh ? 80 + k : [61, 63, 65][k]); rain = Math.max(rain, [.8, 3, 9][k]); } else if (t.includes('DZ')) { put([51, 53, 55][k]); rain = Math.max(rain, [.2, .5, 1][k]); }
    else if (/FG/.test(t) && !/BC|MI|PR/.test(t)) put(45); }
  return { code, rain, snow };
}
// One report to the block that js/weather.js decodes. Anything the airport did not report is left out
function report(r) {
  const lat = val(r.latitude), lon = val(r.longitude), at = Date.parse(r.observation_time); if (!(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180) || !at) return null; const w = happening(r.wx_string), layers = r.layers.map(([c, b]) => [SKY[c], c === 'VV' || c === 'OVX' ? val(b) ?? val(r.vert_vis_ft) ?? 200 : val(b)]).filter(x => x[0] !== undefined);
  const low = layers.filter(x => x[0] > 0 && x[1] < 8000), mid = layers.filter(x => x[0] > 0 && x[1] >= 8000 && x[1] < 18000), high = layers.filter(x => x[0] > 0 && x[1] >= 18000), most = L => Math.max(0, ...L.map(x => x[0])), base = (low.find(x => x[0] === most(low)) || [])[1], mi = val(r.visibility_statute_mi), T = val(r.temp_c), spd = val(r.wind_speed_kt), dir = val(r.wind_dir_degrees);
  const c = { temperature_2m: T, dew_point_2m: val(r.dewpoint_c), weather_code: w.code, precipitation: w.rain, snowfall: w.snow, pressure_msl: (val(r.altim_in_hg) || 0) > 25 ? val(r.altim_in_hg) / .0295300 : undefined, wind_speed_10m: spd, wind_direction_10m: dir, wind_gusts_10m: val(r.wind_gust_kt), visibility: mi === undefined ? undefined : mi >= 6 ? 24000 : mi * MI, cloud_base: base === undefined ? undefined : base * FT, snow_depth: w.snow && T <= 0 ? .03 + w.snow * .05 : 0 };
  if (layers.length || /CAVOK|CLR|SKC|NSC|NCD/.test(r.raw_text)) { c.cloud_cover_low = most(low); c.cloud_cover_mid = most(mid); c.cloud_cover_high = most(high); } for (const k in c) if (c[k] === undefined) delete c[k]; return { id: r.station_id, lat, lon, at, c };
}
function parse(txt) {
  const L = txt.split(/\r?\n/), h = L.findIndex(l => l.startsWith('raw_text,')); if (h < 0) throw new Error('not the reports file'); const H = split(L[h]), covers = [], bases = []; H.forEach((n, i) => { if (n === 'sky_cover') covers.push(i); if (n === 'cloud_base_ft_agl') bases.push(i); }); const best = new Map();
  for (const l of L.slice(h + 1)) { if (!l) continue; const f = split(l), r = { layers: covers.map((c, i) => [f[c], f[bases[i]]]) }; H.forEach((n, i) => { if (n !== 'sky_cover' && n !== 'cloud_base_ft_agl') r[n] = f[i]; }); const x = report(r), o = x && best.get(x.id); if (x && (!o || x.at > o.at)) best.set(x.id, x); } return [...best.values()];
}
let all = [], grid = new Map(), at = 0, tried = -1e15, busy = null, bad = 0; const cell = (a, o) => Math.floor((a + 90) / 5) * 72 + (Math.floor((o + 180) / 5) + 72) % 72;
function load() {
  const t = now(); if (busy || t - tried < (bad ? Math.min(EVERY, 3e4 * bad) : EVERY)) return busy; tried = t;
  return busy = (async () => { try { const L = parse(await get()); if (!L.length) throw new Error('empty'); all = L; grid = new Map(); for (const s of L) { const k = cell(s.lat, s.lon); let g = grid.get(k); if (!g) grid.set(k, g = []); g.push(s); } at = now(); bad = 0; } catch (e) { bad++; if (bad < 3) console.log('weather: ' + e.message); } finally { busy = null; } })();
}
const km = (s, la, lo) => { const r = Math.PI / 180, x = ((s.lon - lo + 540) % 360 - 180) * Math.cos((s.lat + la) / 2 * r), y = s.lat - la; return Math.hypot(x, y) * 111.2; };
// The sky comes from the nearest airport; wind, pressure and temperature are blended from the closest few, so nothing jumps half way between two towns
function near(la, lo) {
  const t = now(), pick = L => L.filter(s => t - s.at < OLD).map(s => [km(s, la, lo), s]).sort((a, b) => a[0] - b[0]); let L = []; if (Math.abs(la) < 75) for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) L.push(...grid.get(cell(Math.max(-90, Math.min(89.9, la + y * 5)), (lo + x * 5 + 540) % 360 - 180)) || []); L = pick(L); if (!L.length || L[0][0] > 250) L = pick(all); if (!L.length || L[0][0] > 1500) return null;
  const d0 = L[0][0], far = d0 > 400, c = { ...L[0][1].c }, some = L.slice(0, 8).filter(x => x[0] < d0 * 2 + 40).slice(0, 4); if (far) { for (const k of ['precipitation', 'snowfall', 'snow_depth', 'visibility', 'cloud_base', 'weather_code']) delete c[k]; c.cloud_cover_low = Math.min(40, c.cloud_cover_low ?? 30); }
  const blend = f => { let n = 0, q = 0; for (const [d, s] of some) { const v = f(s.c); if (v === undefined) continue; const w = 1 / (d + 8) ** 2; n += w; q += v * w; } return n ? q / n : undefined; }, set = (k, v) => { if (v !== undefined) c[k] = Math.round(v * 10) / 10; };
  for (const k of ['temperature_2m', 'dew_point_2m', 'pressure_msl']) set(k, blend(s => s[k])); const ang = f => blend(s => s.wind_speed_10m === undefined || s.wind_direction_10m === undefined ? undefined : f(s.wind_direction_10m * Math.PI / 180) * s.wind_speed_10m), e = ang(Math.sin), n = ang(Math.cos), v = blend(s => s.wind_speed_10m);
  const g = (c.wind_gusts_10m || 0) - (c.wind_speed_10m || 0); set('wind_speed_10m', v); if (e !== undefined) c.wind_direction_10m = Math.round((Math.atan2(e, n) * 180 / Math.PI + 360) % 360); if (c.wind_gusts_10m !== undefined) c.wind_gusts_10m = Math.round((c.wind_speed_10m || 0) + Math.max(0, g)); return { current: c, from: L[0][1].id, km: Math.round(d0), at: L[0][1].at };
}
// d: { lat, lon }
exports.ask = async d => { if (!d || ![d.lat, d.lon].every(Number.isFinite) || Math.abs(d.lat) > 90 || Math.abs(d.lon) > 180) return null; const w = load(); if (w && !at) await w; return at && now() - at < KEEP && near(d.lat, d.lon) || { off: 1 }; };
exports.handle = (q, s, ip) => breakup.post('/weather', q, s, ip, 200, d => exports.ask(d));
exports.parse = parse; exports.happening = happening; exports.use = (f, clock) => { get = f; if (clock) now = clock; all = []; grid = new Map(); at = 0; tried = -1e15; bad = 0; }; exports.count = () => all.length;
