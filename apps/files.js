// Copies the game into an app. The game's page is game.html here and index.html in the apps; index.html here is the shop.   node apps/files.js windows|android <folder>
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..'), [kind, out] = process.argv.slice(2); if (!['windows', 'android'].includes(kind) || !out) throw new Error('usage: node apps/files.js windows|android <folder>');
if (fs.existsSync(out)) { if (!fs.existsSync(path.join(out, '.game'))) throw new Error(out + ' is not a copy of the game: not replacing it'); fs.rmSync(out, { recursive: true }); }
fs.mkdirSync(path.join(out, 'js'), { recursive: true }); fs.writeFileSync(path.join(out, '.game'), '');
for (const f of ['data', 'fonts', 'icons', 'img', 'js', 'style.css']) fs.cpSync(path.join(ROOT, f), path.join(out, f), { recursive: true });
let h = fs.readFileSync(path.join(ROOT, 'game.html'), 'utf8'); const n = h.length; h = h.replace('<link rel="manifest" href="manifest.webmanifest">', '').replace('<script src="js/math.js">', '<script src="js/app.js"></script><script src="js/math.js">'); if (!h.includes('js/app.js') || h.includes('rel="manifest"')) throw new Error('game.html has changed: update apps/files.js'); fs.writeFileSync(path.join(out, 'index.html'), h);
fs.copyFileSync(path.join(__dirname, kind, 'app.js'), path.join(out, 'js', 'app.js')); console.log('copied the game to ' + out);
