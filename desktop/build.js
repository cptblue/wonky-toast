// Packs the game and Node.js into one file that runs without installing anything.
// Needs Node 26 or newer:  npm ci, then  npm run desktop
// It builds for whatever computer it runs on. GitHub does Windows, Mac, Linux and Raspberry Pi: see .github/workflows/desktop.yml
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..'), work = path.join(root, 'build'), win = process.platform === 'win32', mac = process.platform === 'darwin';
const out = path.join(work, win ? 'Wonky Toast.exe' : mac ? 'Wonky Toast' : 'wonky-toast');

fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });
require('esbuild').buildSync({ entryPoints: [path.join(root, 'server.js')], bundle: true, platform: 'node', target: 'node26', outfile: path.join(work, 'game.js'), legalComments: 'inline', external: ['bufferutil', 'utf-8-validate'] });

const assets = {}, pub = path.join(root, 'public');
(function add(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, f.name);
    if (f.isDirectory()) add(full); else assets[path.relative(pub, full).split(path.sep).join('/')] = full;
  }
})(pub);

// Give the Windows version its own icon, before the game goes in
let node = process.execPath;
if (win && process.env.RCEDIT) {
  node = path.join(work, 'node.exe');
  fs.copyFileSync(process.execPath, node);
  execFileSync(process.env.RCEDIT, [node, '--set-icon', path.join(__dirname, 'icon.ico'), '--set-version-string', 'FileDescription', 'Wonky Toast', '--set-version-string', 'ProductName', 'Wonky Toast'], { stdio: 'inherit' });
}
const config = path.join(work, 'config.json');
fs.writeFileSync(config, JSON.stringify({ main: path.join(work, 'game.js'), output: out, executable: node, disableExperimentalSEAWarning: true, assets }));
execFileSync(process.execPath, ['--build-sea', config], { stdio: 'inherit' });
if (mac) execFileSync('codesign', ['--force', '--sign', '-', out], { stdio: 'inherit' });
if (!win) fs.chmodSync(out, 0o755);

// What goes in the zip beside it
const licences = [['Wonky Toast', path.join(root, 'LICENSE')]];
for (const p of fs.readdirSync(path.join(root, 'public', 'fonts')).filter(f => f.startsWith('OFL'))) licences.push(['Font: ' + p.slice(4, -4).replace(/-/g, ' '), path.join(root, 'public', 'fonts', p)]);
for (const p of ['ws', 'qrcode', 'dijkstrajs', 'pngjs']) for (const f of ['LICENSE', 'license', 'LICENSE.md']) { const l = path.join(root, 'node_modules', p, f); if (fs.existsSync(l)) { licences.push([p, l]); break; } }
const nodeLicence = ['LICENSE', '../LICENSE'].map(f => path.resolve(path.dirname(process.execPath), f)).find(f => fs.existsSync(f));
if (nodeLicence) licences.push(['Node.js', nodeLicence]); else if (process.env.CI) throw new Error('Node.js licence not found');
fs.writeFileSync(path.join(work, 'Licences.txt'), licences.map(([n, f]) => '===== ' + n + ' =====\n\n' + fs.readFileSync(f, 'utf8').trim() + '\n').join('\n\n'));
fs.copyFileSync(path.join(__dirname, win ? 'read-me-windows.txt' : mac ? 'read-me-mac.txt' : 'read-me-linux.txt'), path.join(work, 'Read me first.txt'));
console.log('Built ' + out + ', ' + Math.round(fs.statSync(out).size / 1048576) + ' MB');
