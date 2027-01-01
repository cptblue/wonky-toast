// Checks a running copy on port 4242. Used after a real Docker install:
//   node test/docker.js save, restart the container, node test/docker.js check
const assert = require('assert'), WebSocket = require('ws');
const step = process.argv[2], ws = new WebSocket('ws://localhost:4242', { origin: 'http://localhost:4242' });
const done = () => { console.log('docker ' + step + ': all good'); process.exit(0); };
setTimeout(() => { console.error('Timed out'); process.exit(1); }, 10000);
let joined = false;
ws.on('open', () => ws.send('{"t":"hello"}'));
ws.on('message', d => {
  const m = JSON.parse(d);
  if (m.t === 'state' && !joined) { joined = true; ws.send(JSON.stringify({ t: 'join', name: 'Tester', icon: 'egg', colour: '#FFC928' })); }
  if (m.t === 'state' && m.me && step === 'save') ws.send(JSON.stringify({ t: 'words', text: 'docker whale' }));
  if (m.t === 'saved') done();
  if (m.t === 'state' && m.me && step === 'check') { assert.deepStrictEqual(m.familyWords, ['docker whale']); done(); }
});
