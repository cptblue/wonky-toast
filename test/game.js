// Plays a whole game over the network with the clock running fast.
const { spawn } = require('child_process'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const WebSocket = require('ws');
const PORT = 4399, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'toast-'));
const boot = () => spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT, SPEED: '40', DATA_DIR: dir }, stdio: ['ignore', 'pipe', 'inherit'] });
let srv = boot();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, what) => { for (let i = 0; i < 400; i++) { if (f()) return; await sleep(10); } throw new Error('Timed out: ' + what); };
function client(first) {
  const c = { s: null, strokes: null, msgs: [] };
  c.ws = new WebSocket('ws://localhost:' + PORT);
  c.send = m => c.ws.send(JSON.stringify(m));
  c.ws.on('open', () => c.send(first));
  c.ws.on('message', d => { const m = JSON.parse(d); c.msgs.push(m); if (m.t === 'state') c.s = m; if (m.t === 'you') c.token = m.token; if (m.t === 'canvas') c.strokes = m.strokes; });
  return c;
}
const ICONS = ['toaster', 'teabag', 'sock'], COL = ['#FF5C8A', '#FF7A3D', '#FFC928'];
(async () => {
  await new Promise(r => srv.stdout.once('data', r));
  const tv = client({ t: 'tv' }), ps = [];
  for (let i = 0; i < 3; i++) { const c = client({ t: 'hello' }); await until(() => c.s, 'hello'); c.send({ t: 'join', name: 'P' + i, icon: ICONS[i], colour: COL[i] }); await until(() => c.s.me, 'join'); ps.push(c); }
  const dup = client({ t: 'hello' }); await until(() => dup.s, 'dup'); dup.send({ t: 'join', name: 'P1', icon: 'egg', colour: '#2FCB7A' });
  await until(() => dup.msgs.some(m => m.t === 'nope'), 'duplicate name refused'); dup.ws.close();
  ps[1].send({ t: 'start' }); await sleep(50); assert.strictEqual(tv.s.phase, 'lobby', 'only the host can start');
  ps[0].send({ t: 'set', rounds: 1, last: 30 }); ps[0].send({ t: 'start' });
  const art = () => ps.find(p => p.s.me === p.s.artist);
  // closing the page and coming back from a blank phone
  const lostId = ps[0].s.me; ps[0].ws.close(); await until(() => !tv.s.players.find(p => p.id === lostId).on, 'shown as away');
  const cheek = client({ t: 'hello' }); await until(() => cheek.s, 'cheek'); cheek.send({ t: 'claim', id: ps[1].s.me }); await until(() => cheek.msgs.some(m => m.t === 'nope'), 'cannot claim someone who is playing'); cheek.ws.close();
  ps[0] = client({ t: 'hello' }); await until(() => ps[0].s, 'blank phone'); ps[0].send({ t: 'claim', id: lostId }); await until(() => ps[0].s.me === lostId, 'claimed');
  assert(tv.s.players.find(p => p.id === lostId).host, 'host gets the job back');
  // two phones race to pick up the same player: only one may win
  const raced = ps[2].s.me; ps[2].ws.close(); await until(() => !tv.s.players.find(p => p.id === raced).on, 'racer away');
  const r1 = client({ t: 'hello' }), r2 = client({ t: 'hello' }); await until(() => r1.s && r2.s, 'racers ready');
  r1.send({ t: 'claim', id: raced }); r2.send({ t: 'claim', id: raced }); await until(() => [r1, r2].some(r => r.s.me) && [r1, r2].some(r => r.msgs.some(m => m.t === 'nope')), 'one wins, one is told no');
  ps[2] = r1.s.me ? r1 : r2; (r1.s.me ? r2 : r1).ws.close();
  // other websites are turned away, our own pages are not
  const knock = headers => new Promise(r => { const w = new WebSocket('ws://localhost:' + PORT, { headers }); w.on('open', () => { w.close(); r(true); }); w.on('error', () => r(false)); });
  assert.strictEqual(await knock({ origin: 'http://evil.example' }), false, 'other website refused');
  assert.strictEqual(await knock({ origin: 'null' }), false, 'page with no address refused');
  assert.strictEqual(await knock({ origin: 'http://localhost:' + PORT }), true, 'own page allowed');
  assert.strictEqual(await knock({ origin: 'https://toast.example', 'x-forwarded-host': 'toast.example' }), true, 'reverse proxy allowed');
  // swearing never reaches the telly, and a rude name is turned away
  const rude = Buffer.from('ZnVjaw==', 'base64').toString(), lout = client({ t: 'hello' }); await until(() => lout.s, 'lout'); lout.send({ t: 'join', name: rude, icon: 'goose', colour: '#2FCB7A' });
  await until(() => lout.msgs.some(m => m.t === 'nope'), 'rude name refused'); lout.ws.close();
  ps[0].send({ t: 'words', text: 'wobbly uncle\nbig shed' }); await until(() => ps[0].msgs.some(m => m.t === 'saved' && m.n === 2), 'family words saved');
  // turn 1: normal, with the artist dropping out and coming back
  await until(() => tv.s.phase === 'pick', 'pick'); let a = art();
  assert(!tv.s.choices && ps.filter(p => p !== a).every(p => !p.s.choices), 'choices stay private');
  a.send({ t: 'choose', i: 0 }); await until(() => a.s.phase === 'draw' && tv.s.phase === 'draw', 'draw');
  const word = a.s.word; assert(word && !tv.s.word && ps.filter(p => p !== a).every(p => !p.s.word), 'word stays secret');
  a.send({ t: 'pts', start: true, c: '#FF3344', w: 20, p: [] }); await sleep(40); assert(!tv.msgs.some(m => m.t === 'pts'), 'empty strokes ignored');
  a.send({ t: 'pts', start: true, c: '#FF3344', w: 20, p: [1, 2, 3000, -4] }); await until(() => tv.msgs.some(m => m.t === 'pts'), 'strokes reach the telly');
  assert.deepStrictEqual(tv.msgs.find(m => m.t === 'pts').p, [1, 2, 1000, 0]);
  a.ws.close(); const back = client({ t: 'hello', token: a.token }); ps[ps.indexOf(a)] = back;
  await until(() => back.s && back.s.word === word && back.strokes.length === 1, 'artist gets word and drawing back');
  back.send({ t: 'guess', text: word }); await sleep(40); assert.strictEqual(tv.s.players.find(p => p.id === back.s.me).score, 0, 'artist cannot guess');
  ps[0].send({ t: 'filter', add: 'wazzock', allow: '' }); await until(() => ps[0].msgs.some(m => m.t === 'filtered'), 'swear list saved');
  const potty = ps.find(p => p !== back); potty.send({ t: 'guess', text: 'what the ' + rude + ' wazzock' }); await until(() => tv.s.feed.length, 'guess shown');
  assert(tv.s.feed[0].text.startsWith('what the ') && !/wazzock/.test(JSON.stringify(tv.msgs)) && !JSON.stringify(tv.msgs).includes(rude), 'swearing swapped'); await sleep(30);
  for (const p of ps) if (p !== back) p.send({ t: 'guess', text: word });
  await until(() => tv.s.phase === 'reveal', 'everyone got it'); assert.strictEqual(tv.s.word, word);
  assert(tv.s.players.every(p => p.gain > 0), 'everyone scored');
  // turn 2: nobody does anything, clocks run the show
  const first = tv.s.artist; await until(() => tv.s.phase === 'pick' && tv.s.artist !== first, 'auto next');
  await until(() => tv.s.phase === 'draw', 'auto pick'); await until(() => tv.s.phase === 'last', 'auto last call');
  assert(/[a-z]/.test(tv.s.blanks), 'hint letter shown'); await until(() => tv.s.phase === 'reveal', 'time up');
  assert(tv.s.burnt && tv.s.players.every(p => !p.gain), 'burnt when nobody gets it');
  // turn 3: artist leaves for good
  const second = tv.s.artist; await until(() => tv.s.phase === 'pick' && tv.s.artist !== second, 'third turn');
  a = art(); a.ws.close(); await until(() => tv.s.phase === 'final', 'finishes without them');
  await until(() => tv.msgs.some(m => m.t === 'gallery' && m.items.length === 1), 'gallery');
  const given = tv.s.players.map(p => tv.s.awards[p.id].title);
  assert.strictEqual(new Set(given).size, tv.s.players.length, 'everyone gets their own award');
  tv.ws.send('rubbish'); tv.ws.send('null'); tv.ws.send('{"t":"set"}'); await sleep(50); assert.strictEqual(srv.exitCode, null, 'still running');
  // family words survive a restart
  await new Promise(r => { srv.once('exit', r); srv.kill(); });
  srv = boot(); await new Promise(r => srv.stdout.once('data', r));
  const host = client({ t: 'hello' }); await until(() => host.s, 'after restart'); host.send({ t: 'join', name: 'Again', icon: 'egg', colour: '#2FCB7A' });
  await until(() => host.s.me, 'rejoin'); assert.deepStrictEqual(host.s.familyWords, ['wobbly uncle', 'big shed'], 'family words kept'); assert.strictEqual(host.s.filter.add, 'wazzock', 'swear list kept');
  // packs can be switched off, except the last one, and words never repeat until a pack runs out, even after a restart
  const { packs } = require('../words'), { norm } = require('../rules'), before = fs.readFileSync(path.join(dir, 'used-words.txt'), 'utf8').trim().split('\n');
  assert(before.length >= 9, 'offered words remembered');
  for (const k of Object.keys(packs)) host.send({ t: 'set', pack: k }); await until(() => host.s.settings.packs.length === 1, 'one pack always stays on');
  const only = host.s.settings.packs[0], mate = client({ t: 'hello' }); await until(() => mate.s, 'mate'); mate.send({ t: 'join', name: 'Mate', icon: 'waffle', colour: '#FFC928' }); await until(() => mate.s.me, 'mate in');
  host.send({ t: 'set', rounds: 8 }); host.send({ t: 'start' }); const offered = [];
  for (let n = 0; n < 16; n++) {
    await until(() => [host, mate].some(c => c.s.choices && c.s.phase === 'pick'), 'offer ' + n); const c = [host, mate].find(x => x.s.choices);
    for (const x of c.s.choices.filter(x => x.level !== 'family')) { assert(packs[only][x.level].includes(x.word), x.word + ' came from another pack'); offered.push(norm(x.word)); }
    host.send({ t: 'skip' }); c.send({ t: 'choose', i: 0 }); await until(() => host.s.phase === 'reveal', 'skipped'); host.s.choices = mate.s.choices = null; host.send({ t: 'next' }); await sleep(15);
  }
  assert.strictEqual(new Set(offered).size, 48, 'no repeats'); assert(!offered.some(w => before.includes(w)), 'no repeats after a restart');
  console.log('game: all good'); srv.kill(); process.exit(0);
})().catch(e => { console.error(e); srv.kill(); process.exit(1); });
