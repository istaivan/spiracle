/**
 * smoke_page.mjs — boot live/ in a real browser and read the console.
 *
 * Why this exists: every other lane in this tree is parse-level or numeric.
 * `node --check` silently passes broken files; twin checks prove arithmetic,
 * not that the page loads. A console error therefore shipped unseen at v5.52.
 * This lane opens the actual page in headless Chrome and fails on anything the
 * browser complains about.
 *
 * Zero dependencies. Node 22 has a built-in WebSocket, and Chrome speaks CDP
 * over one, so nothing is installed and nothing lands on C:.
 *
 *   node tools/smoke_page.mjs
 *   node tools/smoke_page.mjs --seconds 20 --click "#start-btn" --click "#slide-next-btn"
 *   node tools/smoke_page.mjs --offline      (prove the CDN fail-soft path)
 *
 * Exit 0 = clean. Exit 1 = the page logged an error, threw, or failed a fetch
 * for a same-origin asset. Third-party CDN noise is reported but not fatal
 * unless --strict-cdn.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const LIVE = path.join(ROOT, 'live');

const argv = process.argv.slice(2);
const flag = (name, dflt) => {
  const i = argv.indexOf('--' + name);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : dflt;
};
const has = (name) => argv.includes('--' + name);
// --click and --eval interleave in the order given, so a run can drive the
// game the way a player does: click the deck, then call into the session.
const steps = argv.reduce((acc, a, i) => (
  (a === '--click' || a === '--eval') && argv[i + 1]
    ? acc.concat({ kind: a.slice(2), arg: argv[i + 1] })
    : acc), []);
const SECONDS = Number(flag('seconds', 14));
const PAGE = flag('url', 'index.html');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.wasm': 'application/wasm', '.css': 'text/css', '.png': 'image/png',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.ttf': 'font/ttf', '.woff2': 'font/woff2',
};

/* A wasm served as text/plain fails instantiateStreaming, which would look
   like a game bug. Serve the real types. */
function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = decodeURIComponent((req.url || '/').split('?')[0]);
      let rel = url === '/' ? 'index.html' : url.replace(/^\/+/, '');
      const abs = path.join(LIVE, rel);
      if (!abs.startsWith(LIVE)) { res.writeHead(403).end(); return; }
      fs.readFile(abs, (err, buf) => {
        if (err) { res.writeHead(404, { 'content-type': 'text/plain' }).end('404 ' + rel); return; }
        res.writeHead(200, { 'content-type': MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream' });
        res.end(buf);
      });
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function findChrome() {
  const candidates = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  ];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  return null;
}

async function cdpConnect(port) {
  // Chrome needs a moment to open its debugging socket.
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await r.json();
      const page = targets.find((t) => t.type === 'page');
      if (page && page.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch (_) { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('Chrome never opened a debugging port');
}

function client(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  const handlers = [];
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    } else if (msg.method) {
      handlers.forEach((h) => h(msg.method, msg.params));
    }
  });
  const open = new Promise((res, rej) => {
    ws.addEventListener('open', res);
    ws.addEventListener('error', () => rej(new Error('CDP socket failed')));
  });
  return {
    open,
    on: (fn) => handlers.push(fn),
    send: (method, params = {}) => new Promise((resolve, reject) => {
      const myId = ++id;
      pending.set(myId, { resolve, reject });
      ws.send(JSON.stringify({ id: myId, method, params }));
    }),
    close: () => ws.close(),
  };
}

function describe(arg) {
  if (arg == null) return '';
  if (arg.value !== undefined) return typeof arg.value === 'string' ? arg.value : JSON.stringify(arg.value);
  if (arg.description) return arg.description;
  if (arg.unserializableValue) return String(arg.unserializableValue);
  return arg.type || '';
}

async function main() {
  const chrome = findChrome();
  if (!chrome) { console.error('FATAL: no Chrome or Edge found'); process.exit(1); }

  const { server, port } = await serve();
  const origin = `http://127.0.0.1:${port}`;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'spiracle-smoke-'));
  const dbgPort = 9333 + (process.pid % 500);

  const args = [
    '--headless=new', `--remote-debugging-port=${dbgPort}`, `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-gpu',
    '--disable-features=Translate,MediaRouter', '--mute-audio',
    // The game legitimately starts audio behind a click; without this the
    // autoplay warning would be reported as a defect it is not.
    '--autoplay-policy=no-user-gesture-required',
    '--window-size=1280,800', 'about:blank',
  ];
  if (has('offline')) args.push('--disable-features=NetworkService');
  const proc = spawn(chrome, args, { stdio: 'ignore' });

  const errors = [];
  const warnings = [];
  const cdnNoise = [];
  const failedRequests = [];

  let cdp;
  try {
    cdp = client(await cdpConnect(dbgPort));
    await cdp.open;
    cdp.on((method, params) => {
      if (method === 'Runtime.consoleAPICalled') {
        const text = (params.args || []).map(describe).join(' ');
        if (params.type === 'error') errors.push('console.error: ' + text);
        else if (params.type === 'warning') warnings.push('console.warn: ' + text);
      } else if (method === 'Runtime.exceptionThrown') {
        const d = params.exceptionDetails || {};
        const where = d.url ? ` (${d.url.replace(origin, '')}:${(d.lineNumber || 0) + 1})` : '';
        errors.push('EXCEPTION: ' + (d.exception?.description || d.text || 'unknown') + where);
      } else if (method === 'Log.entryAdded') {
        const e = params.entry || {};
        const line = `${e.source}: ${e.text}${e.url ? ' <' + e.url.replace(origin, '') + '>' : ''}`;
        if (e.level === 'error') errors.push(line);
        else if (e.level === 'warning') warnings.push(line);
      } else if (method === 'Network.loadingFailed') {
        failedRequests.push(params);
      } else if (method === 'Network.requestWillBeSent') {
        failedRequests.urls = failedRequests.urls || new Map();
        failedRequests.urls.set(params.requestId, params.request.url);
      }
    });

    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await cdp.send('Page.enable');
    if (has('offline')) {
      await cdp.send('Network.emulateNetworkConditions',
        { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    }

    await cdp.send('Page.navigate', { url: `${origin}/${PAGE}` });
    await new Promise((r) => setTimeout(r, 4000));

    for (const step of steps) {
      const expression = step.kind === 'click'
        // A real dispatched click, so gesture-gated code paths actually run.
        ? `(() => { const el = document.querySelector(${JSON.stringify(step.arg)});
             if (!el) return 'MISSING'; el.click(); return 'OK'; })()`
        : `(() => { try { const v = eval(${JSON.stringify(step.arg)});
             return v === undefined ? 'OK' : String(v).slice(0, 200); }
             catch (e) { return 'THREW: ' + e.message; } })()`;
      const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, userGesture: true });
      const val = res.result.value;
      console.log(`  ${step.kind} ${step.arg.slice(0, 70)}: ${val}`);
      if (val === 'MISSING') warnings.push(`click target not found: ${step.arg}`);
      if (typeof val === 'string' && val.startsWith('THREW:')) errors.push(`--eval ${step.arg}: ${val}`);
      await new Promise((r) => setTimeout(r, 2500));
    }

    await new Promise((r) => setTimeout(r, SECONDS * 1000));

    // Ask the page what actually wired up. An orphan is a module that loaded
    // and answered nothing.
    const probe = await cdp.send('Runtime.evaluate', {
      expression: `JSON.stringify({
        polyglot: !!window.SPIRACLE_POLYGLOT,
        modules: (window.polyitch && window.polyitch.modules) ? Object.keys(window.polyitch.modules) : [],
        proof: (window.SPIRACLE_POLYGLOT && window.SPIRACLE_POLYGLOT.proofLine) ? window.SPIRACLE_POLYGLOT.proofLine() : null,
        proveFails: (window.SPIRACLE_POLYGLOT && window.SPIRACLE_POLYGLOT.proveModules)
          ? window.SPIRACLE_POLYGLOT.proveModules().filter(j => !j.ok).map(j => j.what) : null,
        polyasset: !!window.polyasset,
        houseVerbs: window.polyasset ? Object.keys(window.polyasset).length : 0,
        canvas: !!document.querySelector('canvas'),
        voiceFrom: (window.SPIRACLE_GAME && window.SPIRACLE_GAME.radio) ? (window.SPIRACLE_GAME.radio._voiceBankFrom || 'none') : 'no radio',
        voiceLines: (window.SPIRACLE_GAME && window.SPIRACLE_GAME.radio && window.SPIRACLE_GAME.radio._voiceBank)
          ? window.SPIRACLE_GAME.radio._voiceBank.lines.length : 0,
        muteEvents: (window.SPIRACLE_GAME && window.SPIRACLE_GAME.radio && window.SPIRACLE_GAME.radio._voiceBank)
          ? window.SPIRACLE_GAME.radio._voiceBank.events.filter(e => !window.SPIRACLE_GAME.radio._voiceBank.byEvent[e]) : [],
        voicesDropped: (window.SPIRACLE_AUDIO && window.SPIRACLE_AUDIO.voicesDropped)
          ? window.SPIRACLE_AUDIO.voicesDropped() : null,
      })`,
      returnByValue: true,
    });
    console.log('\n  page state: ' + probe.result.value);
  } finally {
    try { cdp && cdp.close(); } catch (_) {}
    proc.kill();
    server.close();
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (_) {}
  }

  const sameOrigin = [];
  for (const f of failedRequests) {
    const url = failedRequests.urls?.get(f.requestId) || '(unknown)';
    if (f.canceled) continue;
    const line = `${f.errorText} ${url.replace(origin, '')}`;
    (url.startsWith(origin) ? sameOrigin : cdnNoise).push(line);
  }

  const fatal = errors.concat(sameOrigin);
  const show = (label, list, cap = 25) => {
    if (!list.length) return;
    console.log(`\n${label} (${list.length}):`);
    list.slice(0, cap).forEach((l) => console.log('  - ' + l.slice(0, 260)));
    if (list.length > cap) console.log(`  ... and ${list.length - cap} more`);
  };
  show('ERRORS', fatal);
  show('WARNINGS', warnings);
  show('third-party fetch failures (not fatal)', cdnNoise, 8);

  console.log(`\nsmoke_page: ${fatal.length} error(s), ${warnings.length} warning(s), ` +
              `${cdnNoise.length} third-party fetch failure(s)`);
  if (fatal.length || (has('strict-cdn') && cdnNoise.length)) process.exit(1);
  console.log('CLEAN');
}

main().catch((e) => { console.error('smoke_page failed:', e.message); process.exit(1); });
