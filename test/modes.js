// Shared devices, teams, stealing and letter hints, over the network with the clock running fast.
const { spawn } = require('child_process'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const WebSocket = require('ws');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, what) => { for (let i = 0; i < 600; i++) { if (f()) return; await sleep(5); } throw new Error('Timed out: ' + what); };
const ICONS = ['toaster', 'teabag', 'sock', 'bin', 'looroll'], COL = ['#FF5C8A', '#FF7A3D', '#FFC928', '#A6DB3A', '#2FCB7A'];
let port = 4400, srv;
async function kitchen(speed) {
  const PORT = ++port, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'toast-'));
  srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT, SPEED: String(speed), DATA_DIR: dir }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => srv.stdout.once('data', r));
  const client = async first => {
    const c = { s: null, msgs: [] };
    c.ws = new WebSocket('ws://localhost:' + PORT);
    c.send = m => c.ws.send(JSON.stringify(m));
    c.ws.on('message', d => { const m = JSON.parse(d); c.msgs.push(m); if (m.t === 'state') c.s = m; if (m.t === 'you') c.token = m.token; });
    c.ws.on('open', () => c.send(first)); await until(() => c.s, 'connect'); return c;
  };
  const join = async i => { const c = await client({ t: 'hello' }); c.send({ t: 'join', name: 'P' + i, icon: ICONS[i], colour: COL[i] }); await until(() => c.s.me, 'join'); return c; };
  return { tv: await client({ t: 'tv' }), client, join };
}
const add = async (c, i) => { c.send({ t: 'add', name: 'P' + i, icon: ICONS[i], colour: COL[i] }); await until(() => c.s.players.some(p => p.name === 'P' + i), 'added'); };
const who = (s, id) => s.players.find(p => p.id === id);

(async () => {
  { // one device between everyone
    const { tv, client, join } = await kitchen(20), tab = await join(0);
    tab.send({ t: 'add', name: 'P1', icon: ICONS[1], colour: COL[1] }); await sleep(30); assert.strictEqual(tab.s.players.length, 1, 'no sharing until it is switched on');
    tab.send({ t: 'set', devices: 'one', rounds: 1, last: 30 }); await until(() => tab.s.settings.devices === 'one', 'one device');
    await add(tab, 1); await add(tab, 2);
    const late = await client({ t: 'hello' }); late.send({ t: 'join', name: 'X', icon: 'egg', colour: '#4FB8FF' }); await until(() => late.msgs.some(m => m.t === 'nope'), 'other phones turned away');
    late.send({ t: 'claim', id: tab.s.players[1].id }); await sleep(30); assert(!late.s.me, 'sharers cannot be claimed'); late.ws.close();
    tab.send({ t: 'start' }); await until(() => tab.s.phase === 'pass', 'pass it round'); assert(!tab.s.choices, 'no words until the artist is ready');
    await sleep(1200); assert.strictEqual(tab.s.phase, 'pass', 'waits as long as it takes');
    tab.send({ t: 'ready' }); await until(() => tab.s.phase === 'pick' && tab.s.choices, 'choices'); tab.send({ t: 'choose', i: 0 }); await until(() => tab.s.phase === 'draw', 'draw');
    assert(!tv.s.word && tv.s.judge === undefined, 'telly is told nothing');
    const first = tab.s.artist; assert.strictEqual(tab.s.judge.length, 2); assert(!tab.s.judge.includes(first), 'artist cannot win their own drawing');
    tab.send({ t: 'gotit', id: first }); await sleep(30); assert.strictEqual(tab.s.phase, 'draw');
    const [a, b] = tab.s.judge; tab.send({ t: 'gotit', id: a }); await until(() => tv.s.phase === 'reveal', 'first answer ends the turn');
    const pts = tv.s.right[0].pts; assert(pts > 150 && tv.s.right[0].secs >= 1, 'quick answers score more'); assert.strictEqual(who(tv.s, a).score, pts);
    tab.send({ t: 'fix', id: b }); await until(() => who(tv.s, b).score === pts, 'wrong face put right'); assert.strictEqual(who(tv.s, a).score, 0); assert.strictEqual(who(tv.s, first).score, 50);
    tab.send({ t: 'next' }); await until(() => tab.s.phase === 'pass' && tab.s.artist !== first, 'next person');
    // the only device goes to sleep for ages, then wakes up
    tab.ws.close(); await sleep(1500); const back = await client({ t: 'hello', token: tab.token }); assert.strictEqual(back.s.phase, 'pass', 'nothing lost while asleep');
    back.send({ t: 'ready' }); await until(() => back.s.phase === 'pick', 'pick'); back.send({ t: 'choose', i: 0 }); await until(() => back.s.phase === 'draw', 'draw 2');
    back.send({ t: 'pts', start: true, c: '#FF3344', w: 9, p: [1, 2] }); back.send({ t: 'done' }); await until(() => back.s.phase === 'last', 'last'); back.send({ t: 'nobody' });
    await until(() => tv.s.phase === 'reveal' && tv.s.burnt, 'nobody got it'); back.send({ t: 'end' }); await until(() => tv.s.phase === 'final', 'final');
    assert.strictEqual(Object.keys(tv.s.awards).length, 3, 'awards for everyone sharing'); back.send({ t: 'again' }); await until(() => tv.s.phase === 'lobby', 'again'); assert.strictEqual(tv.s.players.length, 3, 'sharers kept for the next game');
    srv.kill();
  }
  { // a mix: two phones, one of them shared
    const { tv, join } = await kitchen(20), a = await join(0), b = await join(1);
    a.send({ t: 'set', devices: 'one' }); await until(() => a.msgs.some(m => m.t === 'nope'), 'one device refused when others have joined');
    a.send({ t: 'set', devices: 'mix', rounds: 1 }); await until(() => b.s.settings.devices === 'mix', 'mix'); await add(b, 2);
    const kid = b.s.players.find(p => p.name === 'P2'); assert.strictEqual(kid.via, b.s.me);
    a.send({ t: 'start' });
    for (let turn = 0; turn < 3; turn++) {
      await until(() => ['pass', 'pick'].includes(tv.s.phase), 'turn'); await sleep(30);
      const art = tv.s.artist, pen = art === a.s.me ? a : b; assert.strictEqual(tv.s.phase, pen === a ? 'pick' : 'pass', 'only a shared device gets passed');
      if (pen === b) pen.send({ t: 'ready' }); await until(() => pen.s.phase === 'pick', 'pick'); pen.send({ t: 'choose', i: 0 }); await until(() => pen.s.phase === 'draw' && a.s.phase === 'draw' && b.s.phase === 'draw', 'draw');
      const shout = pen.s.judge; if (pen === a) assert.deepStrictEqual(shout, [kid.id], 'only the one without a phone is shouting'); else assert.strictEqual(shout.length, 1);
      const typer = pen === a ? b : a; typer.send({ t: 'guess', text: pen.s.word }); await until(() => tv.s.phase === 'reveal', 'typed answer ends it'); assert.strictEqual(tv.s.right[0].id, typer.s.me);
      a.send({ t: 'next' }); await sleep(30);
    }
    await until(() => tv.s.phase === 'final', 'final'); srv.kill();
  }
  { // teams, three against two
    const { tv, join } = await kitchen(20), ps = []; for (let i = 0; i < 3; i++) ps.push(await join(i));
    ps[0].send({ t: 'set', teams: true, rounds: 1, last: 30 }); await until(() => tv.s.settings.teams, 'teams'); ps[0].send({ t: 'start' }); await sleep(40); assert.strictEqual(tv.s.phase, 'lobby', 'teams need two each');
    for (let i = 3; i < 5; i++) ps.push(await join(i)); assert.deepStrictEqual([0, 1].map(n => tv.s.players.filter(p => p.team === n).length), [3, 2], 'sides filled evenly');
    const id = ps[0].s.me; ps[0].send({ t: 'team', id }); await until(() => who(tv.s, id).team === 1, 'swapped'); ps[0].send({ t: 'team', id }); await until(() => who(tv.s, id).team === 0, 'and back');
    ps[0].send({ t: 'start' }); const seen = [];
    for (let turn = 0; turn < 6; turn++) {
      await until(() => tv.s.phase === 'pick', 'pick ' + turn); await sleep(20); const art = ps.find(p => p.s.me === tv.s.artist), team = who(tv.s, tv.s.artist).team; seen.push(team);
      const mates = ps.filter(p => p !== art && who(tv.s, p.s.me).team === team), rivals = ps.filter(p => who(tv.s, p.s.me).team !== team), before = tv.s.teams.slice();
      art.send({ t: 'choose', i: 0 }); await until(() => art.s.phase === 'draw' && mates[0].s.phase === 'draw' && rivals[0].s.phase === 'draw', 'draw'); const word = art.s.word;
      rivals[0].send({ t: 'guess', text: word }); await sleep(30); assert.strictEqual(tv.s.phase, 'draw', 'rivals have to wait');
      if (turn % 3 === 0) { mates[0].send({ t: 'guess', text: word }); await until(() => tv.s.phase === 'reveal', 'team got it'); assert.strictEqual(tv.s.teams[team] - before[team], tv.s.right[0].pts + 50); assert.strictEqual(tv.s.teams[1 - team], before[1 - team]); }
      else {
        art.send({ t: 'pts', start: true, c: '#FF3344', w: 9, p: [1, 2] }); art.send({ t: 'done' }); await until(() => tv.s.phase === 'last', 'last'); assert.strictEqual(tv.s.blanks[0], word[0], 'first letter first');
        await until(() => tv.s.phase === 'steal', 'steal'); mates[0].send({ t: 'guess', text: word }); await sleep(30); assert.strictEqual(tv.s.phase, 'steal', 'too late for the artist’s team');
        rivals[0].send({ t: 'guess', text: turn % 3 === 1 ? word : 'zzz' }); await until(() => tv.s.phase === 'reveal', 'one guess');
        if (turn % 3 === 1) { assert.strictEqual(tv.s.teams[1 - team] - before[1 - team], 50); assert.strictEqual(tv.s.teams[team], before[team]); } else assert(tv.s.burnt, 'a wrong steal burns it');
      }
      ps[0].send({ t: 'next' }); await sleep(20);
    }
    assert(seen.every((t, i) => !i || t !== seen[i - 1]), 'sides take turns'); await until(() => tv.s.phase === 'final', 'final');
    for (const n of [0, 1]) assert.strictEqual(tv.s.players.filter(p => p.team === n).reduce((a, p) => a + p.score, 0), tv.s.teams[n], 'team totals add up');
    srv.kill();
  }
  console.log('modes: all good'); process.exit(0);
})().catch(e => { console.error(e); srv.kill(); process.exit(1); });
