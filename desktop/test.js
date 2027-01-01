// Runs the built download the way a person would, then plays with it: pages, joining, saved words, opening it twice.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { spawn } = require('child_process'), WebSocket = require('ws');
const exe = path.join(__dirname, '..', 'build', { win32: 'Wonky Toast.exe', darwin: 'Wonky Toast' }[process.platform] || 'wonky-toast');
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'toast-')), env = { ...process.env, NO_BROWSER: '1', DATA_DIR: home };
const opened = []; process.on('exit', () => opened.forEach(p => p.kill())); // never leave one running
const sleep = ms => new Promise(r => setTimeout(r, ms));
function open() {
  const p = spawn(exe, [], { env, cwd: home }); p.text = ''; opened.push(p);
  p.stdout.on('data', d => { p.text += d; }); p.stderr.on('data', d => { p.text += d; }); return p;
}
const until = async (f, what) => { for (let i = 0; i < 300; i++) { if (f()) return; await sleep(100); } throw new Error('Timed out: ' + what); };
const get = (port, url) => new Promise((r, e) => http.get({ host: '127.0.0.1', port, path: url }, x => { const b = []; x.on('data', d => b.push(d)); x.on('end', () => r({ code: x.statusCode, type: x.headers['content-type'], body: Buffer.concat(b) })); }).on('error', e));
async function join(port) {
  const c = { s: null, saved: false }; c.ws = new WebSocket('ws://127.0.0.1:' + port);
  c.ws.on('message', d => { const m = JSON.parse(d); if (m.t === 'state') c.s = m; if (m.t === 'saved') c.saved = true; });
  c.ws.on('open', () => c.ws.send('{"t":"hello"}')); await until(() => c.s, 'hello');
  c.ws.send(JSON.stringify({ t: 'join', name: 'Tester', icon: 'egg', colour: '#FFC928' })); await until(() => c.s.me, 'join'); return c;
}
(async () => {
  let a = open(); await until(() => /is hot/.test(a.text), 'start'); await sleep(300); console.log(a.text);
  const port = Number(a.text.match(/:(\d+)\/tv/)[1]);
  for (const [u, t] of [['/tv', 'html'], ['/', 'html'], ['/tv.js', 'javascript'], ['/characters.js', 'javascript'], ['/fonts/mochiy.woff2', 'font'], ['/icon-180.png', 'png'], ['/app.webmanifest', 'manifest'], ['/qr.svg', 'svg']]) {
    const r = await get(port, u); assert.strictEqual(r.code, 200, u); assert(r.type.includes(t), u + ' ' + r.type); assert(r.body.length > 100, u + ' is empty');
  }
  for (const u of ['/server.js', '/../server.js', '/..%2fserver.js', '/nope.png']) assert.strictEqual((await get(port, u)).code, 404, u);
  const c = await join(port); c.ws.send(JSON.stringify({ t: 'words', text: 'big shed' })); await until(() => c.saved, 'words saved');
  const twin = open(); await until(() => twin.exitCode !== null, 'second copy bows out'); assert(/already running/.test(twin.text), twin.text);
  a.kill(); await until(() => a.exitCode !== null || a.signalCode, 'stop'); await sleep(500);
  // something else has the port
  const squatter = http.createServer((q, r) => r.end('hi')).listen(4242); await sleep(300);
  a = open(); await until(() => /is hot/.test(a.text), 'start again'); assert(a.text.includes(':4243/tv'), a.text);
  const d = await join(4243); assert.deepStrictEqual(d.s.familyWords, ['big shed'], 'words kept');
  a.kill(); squatter.close(); console.log('download: all good'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
