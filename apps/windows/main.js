// Halden Flight Simulator for Windows: a window of its own around the game's files
const { app, BrowserWindow, protocol, net, session, shell, Menu } = require('electron'), path = require('path'), { pathToFileURL } = require('url');
const GAME = path.join(__dirname, 'game'), HOME = 'app://halden/index.html'; let win = null;
app.commandLine.appendSwitch('force_high_performance_gpu'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); app.commandLine.appendSwitch('ignore-gpu-blocklist');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);
if (!app.requestSingleInstanceLock()) app.quit(); else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle('app', r => { const u = new URL(r.url), f = path.normalize(path.join(GAME, decodeURIComponent(u.pathname))); if (u.host !== 'halden' || !f.startsWith(GAME + path.sep)) return new Response('', { status: 404 }); return net.fetch(pathToFileURL(f).toString()).catch(() => new Response('', { status: 404 })); });
    const ses = session.defaultSession, ok = new Set(['media', 'fullscreen', 'pointerLock', 'screen-wake-lock']); ses.setPermissionRequestHandler((w, p, done) => done(ok.has(p))); ses.setPermissionCheckHandler((w, p) => ok.has(p));
    win = new BrowserWindow({ width: 1440, height: 860, minWidth: 800, minHeight: 500, show: false, backgroundColor: '#0b0d11', title: 'Halden Flight Simulator', icon: path.join(GAME, 'icons', '512.png'), webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false } });
    win.once('ready-to-show', () => { win.maximize(); win.show(); }); win.on('closed', () => { win = null; });
    const out = url => { if (/^https:\/\//.test(url)) shell.openExternal(url); }; win.webContents.setWindowOpenHandler(({ url }) => { out(url); return { action: 'deny' }; }); win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://halden/')) { e.preventDefault(); out(url); } });
    win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && !k.isAutoRepeat && (k.key === 'F11' || k.key === 'Enter' && k.alt)) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
    win.loadURL(HOME); module.exports.win = win;
  });
  app.on('window-all-closed', () => app.quit());
}
