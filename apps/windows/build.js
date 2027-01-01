// Builds the installer.   node build.js      On Linux it reads the uninstaller out of the installer, as electron-builder does on a Mac, so no Wine is needed
require('child_process').execFileSync(process.execPath, [require('path').join(__dirname, '../files.js'), 'windows', require('path').join(__dirname, 'game')], { stdio: 'inherit' }); // always the latest game
if (process.platform === 'linux') require('app-builder-lib/out/util/macosVersion').isMacOsCatalina = () => true;
const { build, Platform, Arch } = require('electron-builder'); build({ targets: Platform.WINDOWS.createTarget(null, Arch.x64), publish: 'never' }).catch(e => { console.error(e); process.exit(1); });
