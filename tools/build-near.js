// Cuts js/usmx.js and js/earth.js into 5-degree squares, so the game can start with the airports around the player and fetch the rest afterwards.
//   node tools/build-near.js     run again whenever js/usmx.js or js/earth.js changes
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'data', 'near');
globalThis.FS = {}; for (const f of ['usmx', 'earth']) require('../js/' + f + '.js');
const M = new Map(); for (const r of FS.USMX) { const k = Math.floor(r[3] / 5) + '_' + Math.floor(r[4] / 5); if (!M.has(k)) M.set(k, []); M.get(k).push(r); }
fs.mkdirSync(OUT, { recursive: true }); for (const f of fs.readdirSync(OUT)) if (/^-?\d+_-?\d+\.js$/.test(f) && !M.has(f.slice(0, -3))) fs.unlinkSync(path.join(OUT, f));
for (const [k, L] of M) fs.writeFileSync(path.join(OUT, k + '.js'), 'FS.NEAR.push(\n' + L.map(r => JSON.stringify(r)).join(',\n') + ');\n');
fs.writeFileSync(path.join(ROOT, 'js', 'near.js'), `// Which 5-degree squares have airports outside Canada (data/near), and the countries and time zones of js/earth.js. Built by tools/build-near.js\nFS.NEAR = []; FS.CELLS = ${JSON.stringify([...M.keys()].sort().join(' '))};\nFS.LANDS = ${JSON.stringify(FS.LANDS)};\nFS.ZONES = ${JSON.stringify(FS.ZONES)};\n`);
console.log(M.size + ' squares, largest ' + Math.max(...[...M.values()].map(L => JSON.stringify(L).length)) + ' bytes');
