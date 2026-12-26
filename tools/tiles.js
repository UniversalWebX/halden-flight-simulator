// Polite tile fetcher with a disk cache, for the build tools only.
const fs = require('fs'), path = require('path');
module.exports = function (dir) {
  fs.mkdirSync(dir, { recursive: true }); let base = null, got = 0, bytes = 0; const wait = ms => new Promise(r => setTimeout(r, ms));
  const tx = (lon, z) => (lon + 180) / 360 * 2 ** z, ty = (lat, z) => { const s = Math.sin(lat * Math.PI / 180); return (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** z; };
  async function tile(z, x, y) {
    const f = path.join(dir, `${z}-${x}-${y}.pbf`); if (fs.existsSync(f)) return new Uint8Array(fs.readFileSync(f));
    base = base || fetch('https://tiles.openfreemap.org/planet').then(r => r.json()).then(j => j.tiles[0]); const u = (await base).replace('{z}', z).replace('{x}', x).replace('{y}', y);
    for (let k = 0; ; k++) { try { const r = await fetch(u); if (r.status === 404 || r.status === 204) { fs.writeFileSync(f, ''); return new Uint8Array(0); } if (!r.ok) throw new Error('HTTP ' + r.status); const b = new Uint8Array(await r.arrayBuffer()); fs.writeFileSync(f, b); got++; bytes += b.length; return b; } catch (e) { if (k > 4) throw e; await wait(800 * 2 ** k); } }
  }
  const pool = async (L, n, fn) => { let i = 0; await Promise.all([...Array(n)].map(async () => { while (i < L.length) { const k = i++; await fn(L[k], k); } })); };
  return { tile, pool, tx, ty, stats: () => ({ got, mb: +(bytes / 1e6).toFixed(1) }) };
};
