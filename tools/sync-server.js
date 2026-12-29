// The multiplayer server is deployed from server/ alone, so it carries copies of the scripts it shares with the game.
//   node tools/sync-server.js          refresh server/sim/
//   node tools/sync-server.js --check  only report differences (exit code 1 if there are any)
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'server', 'sim');
const FILES = ['math', 'planes', 'trims', 'shapes', 'types', 'physics', 'world', 'canada', 'usmx', 'earth', 'weather', 'layout', 'geo', 'airlines', 'fleet', 'traffic', 'atc', 'control', 'sim', 'models', 'airframes', 'seaplanes', 'crash', 'airspace', 'flightplan']; // load order
const want = () => {
  const m = new Map(), here = FILES.filter(f => fs.existsSync(path.join(ROOT, 'js', f + '.js'))); for (const f of here) m.set(f + '.js', fs.readFileSync(path.join(ROOT, 'js', f + '.js'), 'utf8').replace(/\r\n/g, '\n'));
  const dir = path.join(ROOT, 'data', 'apt'), L = []; for (const f of fs.readdirSync(dir).sort()) { const s = fs.readFileSync(path.join(dir, f), 'utf8').trim(), id = f.slice(0, -3), a = `FS.apt(${JSON.stringify(id)},`; if (!s.startsWith(a) || !s.endsWith(')')) throw new Error('unexpected layout file ' + f); const j = s.slice(a.length, -1); JSON.parse(j); L.push(id + '\t' + j); } m.set('layouts.txt', L.join('\n') + '\n'); m.set('files.json', JSON.stringify(here) + '\n'); return m;
};
const diff = () => { const m = want(), D = []; for (const [f, s] of m) { let o = null; try { o = fs.readFileSync(path.join(OUT, f), 'utf8').replace(/\r\n/g, '\n'); } catch (e) { } if (o !== s) D.push(f); } for (const f of fs.existsSync(OUT) ? fs.readdirSync(OUT) : []) if (!m.has(f)) D.push(f + ' (not needed)'); return D; };
const sync = () => { const m = want(), D = diff(); fs.mkdirSync(OUT, { recursive: true }); for (const f of fs.readdirSync(OUT)) if (!m.has(f)) fs.unlinkSync(path.join(OUT, f)); for (const [f, s] of m) fs.writeFileSync(path.join(OUT, f), s); return D; };
module.exports = { diff, sync, FILES };
if (require.main === module) { if (process.argv.includes('--check')) { const D = diff(); console.log(D.length ? 'server/sim is out of date: ' + D.join(', ') + '\nRun: node tools/sync-server.js' : 'server/sim matches the game'); process.exit(D.length ? 1 : 0); } const D = sync(); console.log(D.length ? 'updated ' + D.join(', ') : 'nothing to update'); }
