// Weather: presets, and the real thing from Open-Meteo.com for wherever the aircraft is. Shared with the multiplayer server, so controllers and pilots agree.
(function () {
  const { clamp, lerp } = FS, D = (o, q = {}) => ({ cirrus: .6, cover: .4, base: 1250, top: 2350, haze: 2.4e-5, qnh: 30.02, dens: 1, rain: 0, snow: 0, storm: 0, fog: 0, fogTop: 120, wet: 0, white: 0, temp: 15, sky: '', ...o, ...q });
  const WX = {
    clear: D({ cirrus: .45, cover: 0, base: 1500, top: 2300, haze: 1.6e-5, qnh: 30.12, sky: 'sky clear' }), few: D({ cirrus: .75, haze: 2.2e-5, sky: 'few clouds' }), sct: D({ cover: .52, base: 1150, top: 2500, haze: 3e-5, qnh: 29.95, sky: 'scattered clouds' }),
    bkn: D({ cover: .68, base: 1050, top: 2300, haze: 4.5e-5, qnh: 29.84, sky: 'broken clouds' }), ovc: D({ cirrus: 0, cover: .97, base: 750, top: 1500, haze: 9e-5, qnh: 29.71, wet: .2, sky: 'overcast' }), ifr: D({ cirrus: 0, cover: 1, base: 190, top: 800, haze: 4.5e-4, qnh: 29.60, wet: .5, sky: 'low cloud and mist' }),
    rain: D({ cirrus: 0, cover: .98, base: 600, top: 2300, haze: 2.4e-4, qnh: 29.58, rain: .55, wet: 1, temp: 9, sky: 'overcast with rain' }), storm: D({ cirrus: .2, cover: .90, base: 700, top: 6500, haze: 2.0e-4, qnh: 29.42, rain: 1, storm: 1, wet: 1, temp: 19, sky: 'thunderstorms with heavy rain' }),
    snow: D({ cirrus: 0, cover: .98, base: 520, top: 1900, haze: 5.5e-4, qnh: 29.66, snow: .65, white: .95, temp: -4, sky: 'overcast with snow' }), fog: D({ cirrus: .4, cover: .15, base: 900, top: 1300, haze: 5e-5, qnh: 30.05, fog: .0085, fogTop: 90, wet: .3, temp: 6, sky: 'fog' })
  };
  const num = (v, d) => typeof v === 'number' && isFinite(v) ? v : d, KEYS = ['cirrus', 'cover', 'base', 'top', 'haze', 'qnh', 'dens', 'rain', 'snow', 'storm', 'fog', 'fogTop', 'wet', 'white', 'temp', 'wk', 'tb', 'gust'];
  // How much of the renderer's cloud cover a measured fraction of sky needs
  const COV = [[0, 0], [.08, .28], [.25, .42], [.5, .55], [.75, .69], [.9, .85], [1, .98]], cov = f => { for (let i = 1; i < COV.length; i++) if (f <= COV[i][0]) return lerp(COV[i - 1][1], COV[i][1], (f - COV[i - 1][0]) / (COV[i][0] - COV[i - 1][0])); return .98; };
  // Open-Meteo's "current" block to the numbers the game draws and flies with
  function decode(c) {
    const code = num(c.weather_code, 0), T = num(c.temperature_2m, 15), Td = num(c.dew_point_2m, T - 8), low = clamp(num(c.cloud_cover_low, num(c.cloud_cover, 30)) / 100, 0, 1), mid = clamp(num(c.cloud_cover_mid, 0) / 100, 0, 1), high = clamp(num(c.cloud_cover_high, 40) / 100, 0, 1), wet = num(c.precipitation, 0), vis = clamp(num(c.visibility, 24000), 60, 60000);
    const fogs = code === 45 || code === 48, storm = code >= 95 ? code > 95 ? 1 : .8 : 0, snows = code >= 71 && code <= 77 || code === 85 || code === 86, rains = code >= 51 && code <= 67 || code >= 80 && code <= 82 || storm > 0, falling = snows || rains, step = [0, .25, 0, .5, 0, 1][code % 10] ?? .4;
    let sky = low, hiLayer = false; if (low < .2 && mid > low + .15) { sky = mid; hiLayer = true; } if (falling) sky = Math.max(sky, code >= 80 && !storm ? .7 : .88); if (storm) sky = Math.max(sky, .88);
    const spread = Math.max(0, T - Td), base = storm ? clamp(125 * spread, 450, 1500) : hiLayer && !falling ? 2700 : clamp(125 * spread, falling ? 260 : 180, 2100), deep = storm ? 5200 : falling ? 1500 : hiLayer ? 600 : lerp(1200, 650, sky);
    const rate = snows ? clamp(num(c.snowfall, 0) / .7, 0, 1) : clamp(Math.sqrt(wet / 6), 0, 1), amount = falling ? Math.max(rate, .18 + step * .35) : 0, wk = clamp(num(c.wind_speed_10m, 5), 0, 90), gust = Math.max(wk, num(c.wind_gusts_10m, wk));
    const f = sky, sk = fogs ? 'fog' : (f < .06 ? 'sky clear' : f < .3 ? 'few clouds' : f < .56 ? 'scattered clouds' : f < .88 ? 'broken clouds' : 'overcast') + (storm ? ' with thunderstorms' : snows ? step > .6 ? ' with heavy snow' : ' with snow' : rains ? code < 58 ? ' with drizzle' : step > .6 ? ' with heavy rain' : ' with rain' : vis < 5000 ? ' with mist' : '');
    return D({ cirrus: clamp(high * 1.1, 0, 1) * (sky > .92 ? 0 : 1), cover: cov(sky), base, top: base + deep, haze: clamp(2.2 / Math.max(vis, 1800), 1.6e-5, 1.2e-3) * (vis > 19000 ? .35 : 1), qnh: clamp(num(c.pressure_msl, 1013.25), 930, 1070) * .0295300, rain: snows ? 0 : amount, snow: snows ? amount : 0, storm, fog: fogs || vis < 1500 && !falling ? 3 / Math.min(vis, 1500) : 0, fogTop: 90, wet: snows ? .1 : rains ? .5 + amount * .5 : wet > 0 || fogs ? .3 : 0, white: clamp(num(c.snow_depth, 0) / .06, 0, 1), temp: T, sky: sk }, { wd: ((num(c.wind_direction_10m, 0) % 360) + 360) % 360, wk, gust, tb: clamp((gust - wk) / 26 + storm * .35, 0, 1), vis, real: true });
  }
  const VARS = 'temperature_2m,dew_point_2m,precipitation,snowfall,weather_code,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility,snow_depth';
  // One reading per tenth of a degree, kept for ten minutes. The service updates every fifteen
  const store = new Map(), KEEP = 6e5, key = (a, o) => a.toFixed(1) + ',' + o.toFixed(1);
  const W = FS.Weather = {
    WX, decode, fetcher: null, now: () => Date.now(), error: '', cov,
    ask(lat, lon) {
      const k = key(lat, lon), t = W.now(); let e = store.get(k); if (e && (e.busy || t < e.next)) return e; if (!e) { store.set(k, e = { v: null, next: 0, at: 0, busy: null }); while (store.size > 300) store.delete(store.keys().next().value); }
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(1)}&longitude=${lon.toFixed(1)}&current=${VARS}&wind_speed_unit=kn`, get = W.fetcher || (u => { const c = new AbortController(), q = setTimeout(() => c.abort(), 12000); return fetch(u, { signal: c.signal }).then(r => { if (!r.ok) throw new Error('weather service answered ' + r.status); return r.json(); }).finally(() => clearTimeout(q)); });
      e.busy = Promise.resolve().then(() => get(url)).then(j => { if (!j || !j.current) throw new Error('no reading'); e.v = decode(j.current); e.at = W.now(); e.next = e.at + KEEP; W.error = ''; return e.v; }).catch(x => { W.error = String(x && x.message || x); e.next = W.now() + 6e4; if (e.v && W.now() - e.at > 72e5) e.v = null; return e.v; }).finally(() => { e.busy = null; }); return e;
    },
    // what is known right now, asking for more in the background
    peek(lat, lon) { return W.ask(lat, lon).v; },
    // conditions for a controller: the room's choice, or real weather at the field
    field(env, a) { const p = WX[env.wx] || WX.few; if (env.wx === 'live' && a && isFinite(a.lat)) { const v = W.peek(a.lat, a.lon); if (v) return v; } return { ...p, wd: env.wd || 0, wk: env.wk || 0 }; },
    clear() { store.clear(); }
  };
  // Weather around one aircraft: changes come in gradually as it flies from place to place
  W.Local = class {
    constructor() { this.cur = null; this.t = 0; this.real = false; this.want = null; }
    reset() { this.cur = null; this.t = 0; this.real = false; }
    update(dt, lat, lon, fallback) {
      if ((this.t -= dt) <= 0) { this.t = 3; const v = W.peek(lat, lon); if (v) this.want = v; else if (!this.real) this.want = null; } const T = this.want || fallback; this.fresh = false; if (!T) return this.cur;
      if (!this.cur || !!this.want !== this.real) { this.cur = { ...T }; this.real = !!this.want; this.fresh = this.real; return this.cur; } const c = this.cur, k = 1 - Math.exp(-dt / 22); for (const q of KEYS) if (T[q] !== undefined) c[q] = lerp(num(c[q], T[q]), T[q], k); c.wd = (c.wd + FS.wrap180(T.wd - c.wd) * k + 360) % 360; c.sky = T.sky; c.vis = T.vis; return c;
    }
  };
})();
