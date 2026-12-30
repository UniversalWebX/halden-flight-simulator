// The simulator's clock. Runs in step with the real world and shows Pacific time, or starts from a chosen hour and runs on from there. Shared with the multiplayer server.
(function () {
  const FMT = new Map(), OFF = new Map(), PT = 'America/Vancouver', DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], two = n => String(n).padStart(2, '0');
  // Minutes ahead of UTC in a time zone. Asked of the browser once per zone and quarter hour, so daylight saving is right and frames stay cheap
  function offset(zone, ms) {
    const q = Math.floor(ms / 9e5), c = OFF.get(zone); if (c && c.q === q) return c.v; let v = -480;
    try { let f = FMT.get(zone); if (!f) FMT.set(zone, f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })); const t = q * 9e5, p = {}; for (const x of f.formatToParts(t)) p[x.type] = +x.value; v = Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute) - t) / 6e4); } catch (e) { if (c) v = c.v; }
    OFF.set(zone, { q, v }); return v;
  }
  const shift = (zone, ms) => ms + offset(zone, ms) * 6e4, hourOf = t => (t % 864e5 + 864e5) % 864e5 / 36e5;
  // Which Canadian time zone a place is in. Borders are simplified; good enough to show a local time
  function zone(lat, lon) {
    if (lat < 24 && lon < -150) return 'Pacific/Honolulu'; if (lat < (lon < -95 ? 48.99 : lon < -83 ? 46 : lon < -79 ? 41.7 : 42.9) && lon > -141) { // United States and Mexico
      if (lat < 22 && lon > -89.3) return 'America/Cancun'; if (lat < 32.7 - Math.max(0, lon + 114.8) * .25 && lon < -108.5) return lon < -112.8 && lat > 28 ? 'America/Tijuana' : 'America/Hermosillo'; if (lat < 29.5 - Math.max(0, lon + 103) * .55 && lon > -108.5 && lon < -97) return 'America/Mexico_City'; if (lat < 22.5 && lon < -88) return 'America/Mexico_City';
      if (lon < (lat > 42 ? -117 : -114.4)) return 'America/Los_Angeles'; if (lat < 37 && lon < -109.05) return 'America/Phoenix'; return lon < -102.5 ? 'America/Denver' : lon < -86.3 ? 'America/Chicago' : 'America/New_York'; }
    if (lon < -141) return 'America/Anchorage'; if (lat >= 60) { if (lon < -136.5 + (69 - Math.min(lat, 69)) * 1.4 && lon < -124) return 'America/Whitehorse'; if (lon < -102) return 'America/Edmonton'; return lon < -85 ? 'America/Winnipeg' : 'America/Toronto'; }
    const divide = lat > 53.8 ? -120 : -114.1 - (lat - 49) * 1.23; if (lon < divide) return lat > 55 && lon > -124 ? 'America/Dawson_Creek' : lat < 51.8 && lon > -116.9 ? 'America/Edmonton' : PT;
    if (lon < -110) return 'America/Edmonton'; if (lon < -101.6) return 'America/Regina'; if (lon < -90) return 'America/Winnipeg';
    if (lat > 46.5 && lat < 51.8 && lon > -59.5) return 'America/St_Johns'; if (lon > -57.3 && lat < 53) return 'America/St_Johns'; if (lat > 51.8 && lon > -67 && lon > -64.8 - (lat - 55) * .1) return 'America/Halifax'; if (lat < 48.1 && lon > -69 && (lat < 47.5 || lon > -66.5)) return 'America/Halifax'; return 'America/Toronto';
  }
  // everywhere else: the airport files know each country's zones, so take the nearest zone of the country of the nearest airport
  const HOME = new Set(['CA', 'US', 'MX', 'PR', 'VI']), CELL = new Map(); let seen = null; function anywhere(lat, lon) { const Z = FS.ZONES, G = FS.Geo; if (!Z || !G || !G.all.length) return zone(lat, lon); if (seen !== G.all) { seen = G.all; CELL.clear(); } const k = Math.round(lat * 2) * 1000 + Math.round(lon * 2), c = CELL.get(k); if (c) return c; const w = Math.cos(lat * Math.PI / 180), dist = (a, o) => (a - lat) ** 2 + (((o - lon + 540) % 360 - 180) * w) ** 2; let b = null, bd = 1e9; for (const a of G.all) { const d = dist(a.lat, a.lon); if (d < bd) { bd = d; b = a; } } let r = ''; if (b && bd < 25) { if (HOME.has(b.country)) r = zone(lat, lon); else { let zd = 1e9; for (const [n, la, lo] of Z[b.country] || []) { const d = dist(la, lo); if (d < zd) { zd = d; r = n; } } } } if (!r) { const h = Math.round(lon / 15); r = h ? 'Etc/GMT' + (h > 0 ? '-' : '+') + Math.abs(h) : 'Etc/GMT'; } if (CELL.size > 500) CELL.clear(); CELL.set(k, r); return r; }
  let live = true, base = 0, from = 0;
  const now = () => C.now ? C.now() : Date.now();
  const C = FS.Clock = {
    now: null, // tests, or a client that follows the server's clock, can supply the current UTC milliseconds here
    get live() { return live; },
    // live: follow the real time. Otherwise start today at `hour` Pacific and let it run
    set(o = {}) { const n = now(); live = o.live !== undefined ? !!o.live : o.hour === undefined ? live : false; if (live) return C; const h = Number.isFinite(o.hour) ? (o.hour % 24 + 24) % 24 : C.hour(), day = Math.floor(shift(PT, n) / 864e5) * 864e5, want = day + h * 36e5; let t = want - offset(PT, n) * 6e4; t = want - offset(PT, t) * 6e4; from = n; base = t; return C; },
    ms() { return live ? now() : base + now() - from; },
    hour() { return hourOf(shift(PT, C.ms())); },
    // day of the year in Pacific time, 1 = 1 January
    day() { const t = shift(PT, C.ms()); return Math.floor((t - Date.UTC(new Date(t).getUTCFullYear(), 0, 1)) / 864e5) + 1; },
    label() { const t = new Date(shift(PT, C.ms())); return `${two(t.getUTCHours())}:${two(t.getUTCMinutes())} PT`; },
    zone: anywhere, offset,
    local(lat, lon) { const z = anywhere(lat, lon), m = C.ms(), t = new Date(shift(z, m)); return { zone: z, hour: hourOf(+t), label: `${two(t.getUTCHours())}:${two(t.getUTCMinutes())}`, weekday: DAYS[t.getUTCDay()], offset: offset(z, m) / 60 }; }
  };
})();
