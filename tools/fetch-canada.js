// Downloads the map tiles around every Canadian airport into a cache folder.  node tools/fetch-canada.js <csv dir> <cache dir>
const [, , CSV, CACHE] = process.argv, T = require('./tiles')(CACHE), { airports } = require('./csv')(CSV);
(async () => {
  const want = new Map(), box = (lat, lon, m, z) => { const dy = m / 111320, dx = dy / Math.cos(lat * Math.PI / 180); for (let x = Math.floor(T.tx(lon - dx, z)); x <= Math.floor(T.tx(lon + dx, z)); x++) for (let y = Math.floor(T.ty(lat + dy, z)); y <= Math.floor(T.ty(lat - dy, z)); y++) want.set(z + '/' + x + '/' + y, [z, x, y]); };
  for (const a of airports) box(+a.latitude_deg, +a.longitude_deg, a.type === 'small_airport' || a.type === 'seaplane_base' ? 700 : 2600, 12);
  const L = [...want.values()]; console.log('z12 tiles', L.length); let n = 0; const t0 = Date.now(); await T.pool(L, 10, async t => { await T.tile(...t); if (++n % 250 === 0) console.log(n, JSON.stringify(T.stats()), Math.round((Date.now() - t0) / 1000) + 's'); }); console.log('done', n, JSON.stringify(T.stats()));
})().catch(e => { console.error('FAILED', e.message); process.exit(1); });
