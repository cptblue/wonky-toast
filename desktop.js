// Lets the same server run as a download for Windows, Mac, Linux and Raspberry Pi (see desktop/build.js).
// In an ordinary install, or in Docker, most of this does nothing.
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const dgram = require('dgram');
const { spawn } = require('child_process');

let sea = null;
try { sea = require('node:sea'); } catch (e) { /* older Node */ }
const packaged = !!sea && sea.isSea();

// The download has no folder of its own, so family words go where the computer keeps app data
function dataDir() {
  if (!packaged) return path.join(__dirname, 'data');
  const home = os.homedir();
  if (process.platform === 'win32') return path.join(process.env.APPDATA || home, 'Wonky Toast');
  if (process.platform === 'darwin') return path.join(home, 'Library', 'Application Support', 'Wonky Toast');
  return path.join(home, '.wonky-toast');
}

// Web pages come from the public folder, or from inside the download
const PUBLIC = path.join(__dirname, 'public');
async function page(file) {
  const clean = path.posix.normalize(decodeURIComponent(file)).replace(/^\/+/, '');
  if (packaged) return Buffer.from(sea.getAsset(clean));
  const full = path.join(PUBLIC, clean);
  if (!full.startsWith(PUBLIC + path.sep)) throw new Error('no');
  return fs.promises.readFile(full);
}

// Computers often have several addresses, some of them for virtual machines or VPNs.
// Ask which one would be used to reach the outside world. Nothing is actually sent.
function address() {
  const all = [];
  for (const [name, list] of Object.entries(os.networkInterfaces()))
    for (const n of list) if (n.family === 'IPv4' && !n.internal && !n.address.startsWith('169.254.')) all.push({ name, address: n.address });
  const real = all.find(n => !/vethernet|virtual|vmware|vbox|docker|wsl|^br-|^veth|tailscale|zerotier|^utun|^tun/i.test(n.name)) || all[0];
  const fallback = real ? real.address : 'localhost';
  return new Promise(done => {
    const s = dgram.createSocket('udp4');
    const end = a => { try { s.close(); } catch (e) { /* closed already */ } done(all.some(n => n.address === a) ? a : fallback); };
    s.once('error', () => end(''));
    s.connect(53, '192.0.2.1', () => { let a = ''; try { a = s.address().address; } catch (e) { /* offline */ } end(a); });
  });
}

function openBrowser(url) {
  if (process.env.NO_BROWSER) return;
  const [cmd, args] = process.platform === 'win32' ? ['explorer.exe', [url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  try { const p = spawn(cmd, args, { stdio: 'ignore', detached: true }); p.on('error', () => {}); p.unref(); } catch (e) { /* they can type it in */ }
}

// Is Wonky Toast already running on this port?
const alreadyHere = port => new Promise(done => {
  const q = http.get({ host: '127.0.0.1', port, path: '/join-url', timeout: 1500 }, r => { r.resume(); done(r.headers['x-wonky-toast'] === '1'); });
  q.on('error', () => done(false)); q.on('timeout', () => { q.destroy(); done(false); });
});

module.exports = { packaged, dataDir, page, address, openBrowser, alreadyHere };
