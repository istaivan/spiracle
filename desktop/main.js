// ============================================================================
// desktop/main.js — Electron wrap of live/. Spiracle: The Tracheal Exodus.
//
// Photograph of live/: no second art path, no second index.html, no game
// code here. The host adds a window that never paints black, a single
// instance, F11, file saves, and an ORIGIN.
//
// THE ORIGIN: win.loadFile() is file://, and Chromium fetch() refuses
// file:// — every fetch-based graft (wasm, polyglot modules) would silently
// fall to its twin. A privileged custom scheme with supportFetchAPI gives
// the page a real origin.
//
// THIS PRODUCT DOES SAVE. High scores and
// career honour land under %APPDATA%\Spiracle\saves so
// Steam Auto-Cloud can sync them. localStorage remains the web fallback.
// ============================================================================
const { app, BrowserWindow, Menu, ipcMain, shell, dialog, net, protocol, session } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const LIVE = path.join(__dirname, '..', 'live');
const SCHEME = 'spi';
const ORIGIN = `${SCHEME}://app`;
const PARTITION = 'persist:spi';
const PROBE = process.env.SPI_PROBE === '1';
const SAVE_DIR = path.join(app.getPath('userData'), 'saves');

protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } },
]);

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const wins = BrowserWindow.getAllWindows();
    if (wins[0]) {
      if (wins[0].isMinimized()) wins[0].restore();
      wins[0].focus();
    }
  });
}

function ensureSaves() {
  fs.mkdirSync(SAVE_DIR, { recursive: true });
}

function atomicWrite(filePath, json) {
  ensureSaves();
  const tmp = filePath + '.tmp';
  const bak = filePath + '.bak';
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeSync(fd, json, 'utf8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  if (fs.existsSync(filePath)) {
    try { fs.rmSync(bak, { force: true }); } catch { /* keep going */ }
    try { fs.renameSync(filePath, bak); } catch { /* keep going */ }
  }
  fs.renameSync(tmp, filePath);
}

function readWithBackup(filePath) {
  const tryRead = (p) => {
    try { return fs.readFileSync(p, 'utf8'); } catch { return null; }
  };
  const main = tryRead(filePath);
  if (main != null) {
    try { JSON.parse(main); return main; } catch { /* fall through to bak */ }
  }
  const bak = tryRead(filePath + '.bak');
  if (bak != null) {
    try { JSON.parse(bak); return bak; } catch { return null; }
  }
  return main;
}

function safeName(name) {
  return String(name).replace(/[^a-z0-9._-]/gi, '_');
}

ipcMain.handle('dps-save', (_e, name, json) => {
  const safe = safeName(name);
  const filePath = path.join(SAVE_DIR, safe);
  atomicWrite(filePath, json);
  return { ok: true, path: filePath, bytes: Buffer.byteLength(json), at: Date.now() };
});

ipcMain.handle('dps-load', (_e, name) => {
  const safe = safeName(name);
  return readWithBackup(path.join(SAVE_DIR, safe));
});

ipcMain.handle('dps-list', () => {
  ensureSaves();
  try {
    return fs.readdirSync(SAVE_DIR).filter((n) => n.endsWith('.json') && !n.endsWith('.bak.json'));
  } catch {
    return [];
  }
});

ipcMain.handle('dps-userdata', () => app.getPath('userData'));
ipcMain.handle('dps-packaged', () => app.isPackaged);

const LISTEN_HOST = new Set([
  'open.spotify.com', 'play.spotify.com', 'spotify.com', 'www.spotify.com',
  'soundcloud.com', 'www.soundcloud.com', 'm.soundcloud.com', 'on.soundcloud.com',
  'tidal.com', 'www.tidal.com', 'listen.tidal.com',
  'music.apple.com', 'itunes.apple.com',
  'music.amazon.com', 'www.amazon.com', 'amazon.com',
  'geo.music.apple.com',
]);

function listenSafe(raw) {
  let u;
  try { u = new URL(String(raw || '')); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.toLowerCase();
  if (!LISTEN_HOST.has(host)) return null;
  u.hash = '';
  return u.toString();
}

function spotifyAppUri(httpsUrl) {
  try {
    const u = new URL(httpsUrl);
    if (!u.hostname.endsWith('spotify.com')) return null;
    const m = u.pathname.match(/^\/(track|album|artist|playlist)\/([A-Za-z0-9]+)/);
    if (!m) return null;
    return 'spotify:' + m[1] + ':' + m[2];
  } catch { return null; }
}

let lastListenAt = 0;
ipcMain.handle('dps-open-listen', async (e, raw, label) => {
  const url = listenSafe(raw);
  if (!url) return { ok: false, reason: 'not-a-listen-page' };
  const now = Date.now();
  if (now - lastListenAt < 1200) return { ok: false, reason: 'slow-down' };
  const win = BrowserWindow.fromWebContents(e.sender) || BrowserWindow.getAllWindows()[0];
  const name = String(label || 'that service').replace(/[^\w ./-]/g, '').slice(0, 40) || 'that service';
  const pick = await dialog.showMessageBox(win || undefined, {
    type: 'question',
    buttons: ['Open in browser', 'Stay here'],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
    title: 'Listen on ' + name,
    message: 'Open this page in your browser?',
    detail: 'Spiracle keeps playing its own copy of the track. This is a normal visit in your browser (or the service app if you have it) — not a stream inside the game.',
  });
  if (pick.response !== 0) return { ok: false, reason: 'cancelled' };
  lastListenAt = now;
  const native = spotifyAppUri(url);
  if (native) {
    try {
      await shell.openExternal(native);
      return { ok: true, via: 'app' };
    } catch { /* fall through to https */ }
  }
  await shell.openExternal(url);
  return { ok: true, via: 'browser' };
});

ipcMain.on('dps-progress', (_e, pct) => {
  const win = BrowserWindow.getAllWindows()[0];
  if (!win || win.isDestroyed()) return;
  const n = Number(pct);
  if (!Number.isFinite(n) || n < 0) win.setProgressBar(-1);
  else win.setProgressBar(Math.max(0, Math.min(1, n)));
});

let flushed = false;
ipcMain.handle('dps-flushed', () => {
  setImmediate(() => app.quit());
  return true;
});
app.on('before-quit', (e) => {
  if (flushed) return;
  const win = BrowserWindow.getAllWindows()[0];
  if (!win || win.isDestroyed()) return;
  e.preventDefault();
  flushed = true;
  win.webContents.send('dps-music-stop');
  win.webContents.send('dps-flush');
  setTimeout(() => app.quit(), 1500);
});

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
  '.webmanifest': 'application/manifest+json',
  '.bin': 'application/octet-stream',
  '.map': 'application/json',
  '.cs': 'text/plain; charset=utf-8',
};

function resolveLive(pathname) {
  const requested = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const filePath = path.join(LIVE, requested);
  const rel = path.relative(LIVE, filePath);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return filePath;
}

async function handleScheme(request) {
  const url = new URL(request.url);
  if (url.host !== 'app') return new Response('', { status: 403 });
  const filePath = resolveLive(decodeURIComponent(url.pathname || '/'));
  if (!filePath) return new Response('', { status: 403 });
  try {
    const stat = fs.statSync(filePath);
    const resolved = stat.isDirectory() ? path.join(filePath, 'index.html') : filePath;
    const res = await net.fetch(pathToFileURL(resolved).toString());
    const type = MIME[path.extname(resolved).toLowerCase()];
    if (!type) return res;
    const headers = new Headers(res.headers);
    headers.set('Content-Type', type);
    return new Response(res.body, { status: res.status, headers });
  } catch (_e) {
    return new Response('', { status: 404 });
  }
}

function iconPath() {
  const desk = path.join(__dirname, 'icon.png');
  if (fs.existsSync(desk)) return desk;
  return undefined;
}

function createWindow() {
  const ses = session.fromPartition(PARTITION);
  ses.protocol.handle(SCHEME, handleScheme);
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 540,
    backgroundColor: '#000010',
    autoHideMenuBar: true,
    show: false,
    icon: iconPath(),
    title: 'Spiracle',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      session: ses,
      backgroundThrottling: false,
    },
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => { if (!PROBE) win.show(); });
  win.webContents.setWindowOpenHandler(({ url }) => {
    const safe = listenSafe(url);
    if (safe) shell.openExternal(safe);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (ev, url) => {
    if (!String(url).startsWith(ORIGIN)) ev.preventDefault();
  });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') win.setFullScreen(!win.isFullScreen());
    if (input.key === 'F12' && !app.isPackaged) win.webContents.toggleDevTools();
  });

  if (PROBE) {
    win.webContents.on('did-finish-load', async () => {
      const report = await win.webContents.executeJavaScript(`
        new Promise((ok) => {
          const t0 = Date.now();
          (function wait() {
            const g = window.phaserGame;
            if (g) {
              const p = window.polyitch || { loaded: [], failed: [] };
              ok(JSON.stringify({
                version: ${JSON.stringify(app.getVersion())},
                origin: location.origin,
                desk: !!(window.spiDesktop),
                loaded: p.loaded || [],
                failed: p.failed || [],
              }));
            } else if (Date.now() - t0 > 12000) ok(JSON.stringify({ error: 'boot timeout' }));
            else setTimeout(wait, 50);
          })();
        })`, true).catch((e) => JSON.stringify({ error: String(e) }));
      process.stdout.write('PROBE ' + report + '\n');
      app.exit(0);
    });
  }

  win.loadURL(`${ORIGIN}/`);
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
