// Wonky Toast: one small server, a TV page and a phone page.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const QRCode = require('qrcode');
const WORDS = require('./words');
const awards = require('./awards');
const desktop = require('./desktop');
const swearing = require('./clean'), { clean, isRude } = swearing;
const { judge, blanks, norm, hintOrder } = require('./rules');

const PORT = Number(process.env.PORT || 4242);
let port = PORT; // the download moves along one if something else is using it
const SPEED = Number(process.env.SPEED || 1); // tests run the clock faster
const DATA = process.env.DATA_DIR || desktop.dataDir();
const WORD_FILE = path.join(DATA, 'family-words.txt');
const FILTER_FILE = path.join(DATA, 'swear-filter.json');
const USED_FILE = path.join(DATA, 'used-words.txt');
const ICONS = ['toaster', 'teabag', 'sock', 'bin', 'looroll', 'pigeon', 'jelly', 'cone', 'cheese', 'cactus', 'egg', 'glove', 'pancakes', 'waffle', 'goose'];
const COLOURS = ['#FF5C8A', '#FF7A3D', '#FFC928', '#A6DB3A', '#2FCB7A', '#2BD4C4', '#4FB8FF', '#8C9AFF', '#B98AFF', '#FF9BE3', '#E9A36B', '#D5D8E2'];
const THEMES = ['jam', 'custard', 'pea', 'beans', 'blueberry', 'grape'];
const BASE = { easy: 100, medium: 150, hard: 200, phrase: 250, family: 150 };
const BURNS = ['Losers', 'Shocking', 'You are all cooked', 'Crumbs', 'Burnt to a crisp', 'Not a clue between you', 'Absolutely toast', 'Did anyone even look?', 'Well, that went badly', 'Charcoal', 'Nul points', 'Somebody open a window'];
const MAX_CONNECTIONS = 60; // twelve players, a few tellies and plenty of reconnecting
const PICK_MS = 20000, REVEAL_MS = 15000, STEAL_MS = 20000;

/* ---------- web pages ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let lan = 'localhost'; // worked out when the server starts
// Inside Docker the only address we can see is the container's own, which is no use to a phone.
const IN_DOCKER = fs.existsSync('/.dockerenv');
function joinUrl(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, '') + '/';
  const host = String(req.headers.host || '');
  const ok = /^[a-z0-9.\-]+(:\d+)?$/i.test(host) && !/^(localhost|127\.)/i.test(host);
  if (ok) return 'http://' + host + '/';
  return IN_DOCKER ? '' : 'http://' + lan + ':' + port + '/';
}

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const url = req.url.split('?')[0];
  try {
    if (url === '/qr.svg') {
      const svg = await QRCode.toString(joinUrl(req) || 'http://localhost/', { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#2A1238', light: '#0000' } });
      res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' });
      return res.end(svg);
    }
    if (url === '/join-url') {
      res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store', 'X-Wonky-Toast': '1' });
      return res.end(joinUrl(req));
    }
    let file = url;
    // A telly opening the plain address gets the TV page; everything else gets the phone page.
    if (url === '/') file = /SMART-TV|SmartTV|Tizen.*TV|Web0S|BRAVIA|AFT[A-Z]/i.test(req.headers['user-agent'] || '') ? '/tv.html' : '/play.html';
    if (url === '/tv') file = '/tv.html';
    if (url === '/play') file = '/play.html';
    const type = TYPES[path.extname(file)];
    if (!type) throw new Error('no');
    const body = await desktop.page(file);
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': /woff2|png/.test(path.extname(file)) ? 'max-age=604800' : 'no-cache' });
    res.end(body);
  } catch (e) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Nothing here but crumbs.');
  }
});

/* ---------- game ---------- */
const players = new Map(); // id -> player
const tvs = new Set();     // TV sockets
const lurkers = new Set(); // phones that haven't joined yet
const settings = { last: 60, draw: 90, rounds: 3, theme: 'jam', phrases: false, sound: 2, devices: 'own', teams: false, packs: Object.keys(WORDS.packs), clean: true, music: true };
let familyWords = [];
try { familyWords = cleanWords(fs.readFileSync(WORD_FILE, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') console.error('Could not load family words:', e.message); }
let filter = { add: '', allow: '' }; // the host's own additions, and words to let through
try { const f = JSON.parse(fs.readFileSync(FILTER_FILE, 'utf8')); filter = { add: str(f.add), allow: str(f.allow) }; swearing.choose(filter); } catch (e) { if (e.code !== 'ENOENT') console.error('Could not load the swear filter:', e.message); }

const fresh = () => ({
  phase: 'lobby', round: 0, queue: [], artist: null, word: null, level: null, choices: [],
  strokes: [], points: 0, shown: new Set(), feed: [], wrong: [], right: [], judged: [], teams: [0, 0], penAt: 0, deadline: 0, total: 0, gallery: [], note: '', burnt: '', awards: {}
});
let g = fresh();
// Words people have already been offered, oldest first. Kept between games and restarts so they don't come round again.
let used = new Set();
try { used = new Set(fs.readFileSync(USED_FILE, 'utf8').split('\n').filter(Boolean)); } catch (e) { /* first time */ }
let lastBurn = '', timer = null, hintTimer = null, seq = 0;

// Messages can contain anything. This is a function, not a const, because the family words load before this line runs.
function str(v) { return typeof v === 'string' ? v : ''; }
function cleanWords(text) {
  const seen = new Set();
  return str(text).split(/\r?\n/).map(w => w.trim().replace(/\s+/g, ' ').slice(0, 50))
    .filter(w => norm(w) && !seen.has(norm(w)) && seen.add(norm(w))).slice(0, 300);
}
// Players without a device of their own share somebody else's: p.via is the id of whoever holds it.
const holder = p => players.get(p.via) || p;
const online = p => !!holder(p).ws;
const live = () => [...players.values()].filter(online);
const artist = () => players.get(g.artist);
const atPen = p => !!artist() && holder(artist()) === p; // is the artist using this player's device?
// With shared devices or teams, the first correct answer ends the turn.
const firstOnly = () => settings.teams || settings.devices !== 'own';
const PLAYING = ['pass', 'pick', 'draw', 'last', 'steal'];
function mayGuess(q) {
  const a = artist();
  if (!a || q === a || q.got || !online(q)) return false;
  if (g.phase === 'steal') return q.team !== a.team;
  return ['draw', 'last'].includes(g.phase) && (!settings.teams || q.team === a.team);
}
// People who have to shout because they have nothing to type on. The artist taps whoever got it.
const shouters = () => [...players.values()].filter(q => mayGuess(q) && (q.via || atPen(q)));
const PACKS = Object.entries(WORDS.packs).map(([id, k]) => ({ id, name: k.name }));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const send = (ws, m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
const clock = (ms, fn) => {
  clearTimeout(timer);
  g.total = ms; g.deadline = ms ? Date.now() + ms / SPEED : 0;
  if (ms) timer = setTimeout(fn, ms / SPEED);
};

function view(p) {
  const open = g.phase === 'reveal' || g.phase === 'final';
  const s = {
    t: 'state', phase: g.phase, settings, round: g.round, artist: g.artist, feed: g.feed, note: g.note,
    left: g.deadline ? Math.max(0, g.deadline - Date.now()) : 0, total: g.total / SPEED,
    players: [...players.values()].map(q => ({ id: q.id, name: q.name, icon: q.icon, colour: q.colour, score: q.score, gain: q.gain, got: q.got, on: online(q), host: q.host, via: q.via, team: q.team })),
    blanks: g.word ? blanks(g.word, g.shown) : '', level: g.level, teams: settings.teams ? g.teams : null
  };
  if (g.phase === 'final') s.awards = g.awards;
  if (open) { s.word = g.word; s.wrong = g.wrong.slice(-5); s.right = g.right.map(r => ({ id: r.id, secs: r.secs, pts: r.pts, steal: r.steal })); s.burnt = g.burnt; }
  if (p) {
    s.me = p.id;
    if (atPen(p)) {
      if (g.phase === 'pick') s.choices = g.choices;
      s.judge = g.phase === 'reveal' ? g.judged : shouters().map(q => q.id);
    }
    if (g.word && (atPen(p) || p.got)) s.word = g.word;
    if (p.host && g.phase === 'lobby') { s.familyWords = familyWords; s.packs = PACKS; s.filter = filter; }
  }
  return s;
}
function push() {
  for (const p of players.values()) send(p.ws, view(p));
  for (const ws of tvs) send(ws, view(null));
  for (const ws of lurkers) send(ws, view(null));
}
function toAll(m, except) {
  for (const p of players.values()) if (p !== except) send(p.ws, m);
  for (const ws of tvs) send(ws, m);
}

function choicesFor() {
  const pick = (list) => {
    let pool = list.filter(w => !used.has(norm(w)));
    if (!pool.length) { // been through the lot, so bring back the half that was longest ago
      const order = [...used], old = list.slice().sort((a, b) => order.indexOf(norm(a)) - order.indexOf(norm(b)));
      pool = old.slice(0, Math.ceil(old.length / 2)); pool.forEach(w => used.delete(norm(w)));
    }
    const word = pool[crypto.randomInt(pool.length)];
    used.add(norm(word)); // turning a word down uses it up too
    return word;
  };
  const from = level => [].concat(...settings.packs.map(k => WORDS.packs[k][level]));
  const out = ['easy', 'medium', 'hard'].map(level => ({ level, word: pick(from(level)), worth: BASE[level] }));
  if (settings.phrases) out.push({ level: 'phrase', word: pick(WORDS.phrases), worth: BASE.phrase });
  if (familyWords.length) out.push({ level: 'family', word: pick(familyWords), worth: BASE.family });
  fs.mkdir(DATA, { recursive: true }, () => fs.writeFile(USED_FILE, [...used].join('\n') + '\n', () => {})); // no harm done if it can't be saved
  return out;
}

const side = n => live().filter(p => p.team === n);
const canStart = () => (settings.teams ? side(0).length > 1 && side(1).length > 1 : live().length > 1);
// Everyone draws once a round. In teams the sides take turns, and a smaller side goes round again to keep it fair.
function roundOrder() {
  const all = g.order.filter(id => players.has(id));
  if (!settings.teams) return all;
  const sides = [0, 1].map(n => all.filter(id => players.get(id).team === n));
  if (!sides[0].length || !sides[1].length) return all;
  const out = [], first = g.round % 2;
  for (let i = 0; i < Math.max(sides[0].length, sides[1].length); i++) for (const s of [sides[first], sides[1 - first]]) out.push(s[i % s.length]);
  return out;
}
function start() {
  if (!canStart()) return;
  for (const p of players.values()) { p.score = 0; p.gain = 0; p.got = false; p.stats = awards.blank(); }
  g = fresh();
  g.round = 1;
  g.order = shuffle([...players.keys()]);
  g.queue = roundOrder();
  nextTurn();
}
function nextTurn() {
  clearTimeout(hintTimer);
  if (!live().length) { // every screen has gone to sleep, so wait for one to come back
    g.emptySince = g.emptySince || Date.now();
    return Date.now() - g.emptySince > 600000 ? toLobby() : clock(2000, nextTurn);
  }
  g.emptySince = 0;
  if (live().length < 2) return finish();
  let id = null;
  while (!id) {
    if (!g.queue.length) {
      if (g.round >= settings.rounds) return finish();
      g.round++;
      g.queue = roundOrder();
    }
    const c = players.get(g.queue.shift());
    if (c && online(c)) id = c.id;
  }
  Object.assign(g, { artist: id, word: null, level: null, choices: [], strokes: [], points: 0, shown: new Set(), feed: [], wrong: [], right: [], judged: [], note: '', burnt: '' });
  for (const p of players.values()) { p.got = false; p.gain = 0; }
  toAll({ t: 'canvas', strokes: [] });
  // A shared device has to reach the artist before any words are shown
  const a = artist();
  if (a.via || [...players.values()].some(q => q.via === a.id)) { g.phase = 'pass'; clock(0); return push(); }
  startPick();
}
function startPick() {
  g.phase = 'pick';
  g.choices = choicesFor();
  clock(PICK_MS, () => choose(crypto.randomInt(g.choices.length)));
  push();
}
function choose(i) {
  const c = g.choices[i];
  if (g.phase !== 'pick' || !c) return;
  g.word = c.word; g.level = c.level; g.choices = [];
  g.phase = 'draw'; g.penAt = Date.now();
  clock(settings.draw * 1000, lastCall);
  push();
}
function lastCall() {
  if (g.phase !== 'draw') return;
  g.phase = 'last';
  clock(settings.last * 1000, endLast);
  clearTimeout(hintTimer);
  const hints = hintOrder(g.word), gap = settings.last * 1000 / hints.length / SPEED;
  const drip = () => {
    if (g.phase !== 'last' || !hints.length) return;
    g.shown.add(hints.shift());
    hintTimer = setTimeout(drip, gap);
    push();
  };
  drip();
}
// Time is up. In teams, the other side gets one go at stealing it.
function endLast() {
  if (g.phase !== 'last') return;
  clearTimeout(hintTimer);
  const a = artist();
  if (!settings.teams || !a || !side(1 - a.team).length) return reveal('');
  g.phase = 'steal';
  clock(STEAL_MS, () => reveal(''));
  push();
}
function reveal(note) {
  if (!PLAYING.includes(g.phase)) return;
  clearTimeout(hintTimer);
  g.phase = 'reveal'; g.note = note || '';
  // Nobody got it, so everybody gets told.
  if (!note && g.word && !g.right.length) {
    const pool = BURNS.filter(b => b !== lastBurn);
    g.burnt = lastBurn = pool[crypto.randomInt(pool.length)];
    if (artist()) artist().stats.burnt++;
  }
  if (g.word && g.strokes.length) g.gallery.push({ word: g.word, artist: (artist() || {}).name || '', strokes: g.strokes });
  clock(REVEAL_MS, nextTurn);
  push();
}
function finish() {
  clearTimeout(hintTimer);
  g.phase = 'final'; g.artist = null; g.word = null;
  g.awards = awards.hand([...players.values()]);
  clock(0);
  for (const ws of tvs) send(ws, { t: 'gallery', items: g.gallery });
  push();
}
function toLobby() {
  clearTimeout(hintTimer); clock(0);
  g = fresh(); clock(0);
  const here = live();
  for (const p of [...players.values()]) { p.score = 0; p.gain = 0; p.got = false; if (!here.includes(p)) players.delete(p.id); }
  fixHost();
  toAll({ t: 'canvas', strokes: [] });
  push();
}
const checkAllGot = () => {
  if (firstOnly() || !['draw', 'last'].includes(g.phase)) return;
  const gs = live().filter(p => p.id !== g.artist);
  if (gs.length && gs.every(p => p.got)) reveal('');
};

/* ---------- scoring ---------- */
function give(p, n) { p.gain += n; p.score += n; if (settings.teams) g.teams[p.team] += n; }
function credit(q, r) {
  r.id = q.id; r.before = Object.assign({}, q.stats);
  q.got = true; give(q, r.pts);
  if (r.steal) q.stats.steals++;
  else if (r.late) q.stats.late++;
  else if (!q.stats.fastest || r.secs < q.stats.fastest) q.stats.fastest = r.secs;
}
function correct(q, spoken) {
  const now = Date.now(), base = BASE[g.level], steal = g.phase === 'steal', late = g.phase === 'last', a = artist();
  const frac = Math.max(0, Math.min(1, (g.deadline - now) / (g.total / SPEED)));
  const pts = steal ? base / 2 : Math.round((late ? base / 2 + 50 * frac : base + 100 * frac) / 5) * 5;
  const r = { secs: Math.max(1, Math.round((now - g.penAt) * SPEED / 1000)), pts, steal, late, spoken };
  if (spoken) g.judged = shouters().map(p => p.id);
  credit(q, r);
  g.right.push(r);
  if (a && !steal) { give(a, base / 2); a.stats.understood++; }
  g.feed.push({ n: ++seq, id: q.id, kind: 'got', text: '', secs: r.secs, pts });
  g.feed = g.feed.slice(-6);
  if (firstOnly()) return reveal('');
  push();
  checkAllGot();
}
// The artist tapped the wrong face, so move the points across
function fix(id) {
  const r = g.right[0], from = r && players.get(r.id), to = players.get(id);
  if (g.phase !== 'reveal' || !r || !r.spoken || !from || !to || from === to || !g.judged.includes(id)) return;
  from.got = false; give(from, -r.pts); from.stats = r.before;
  credit(to, r);
  push();
}
function guess(p, text) {
  text = str(text).replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!text || atPen(p) || !mayGuess(p)) return;
  const now = Date.now();
  if (now - (p.lastGuess || 0) < 400 / SPEED) return;
  p.lastGuess = now;
  const verdict = judge(text, g.word);
  if (settings.clean) text = clean(text); // after marking it, so a right answer is always right
  send(p.ws, { t: 'verdict', kind: verdict, text });
  if (verdict === 'got') return correct(p, false);
  if (verdict === 'wrong') {
    g.wrong.push({ id: p.id, text });
    p.stats.wrong++;
    if (text.length > p.stats.quote.length) p.stats.quote = text;
  } else p.stats.close++;
  if (g.phase === 'steal') return reveal(''); // one guess means one guess
  g.feed.push({ n: ++seq, id: p.id, kind: verdict, text: verdict === 'wrong' ? text : '' });
  g.feed = g.feed.slice(-6);
  push();
}

/* ---------- comings and goings ---------- */
// Makes a player, or returns a sentence saying why not
function newPlayer(m, via) {
  const name = str(m.name).replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);
  const all = [...players.values()];
  if (!name) return 'Type a name first.';
  if (settings.clean && isRude(name)) return 'That name won’t do for the telly. Try another.';
  if (all.length >= 12) return 'The game is full. Twelve is the limit.';
  if (all.some(q => q.name.toLowerCase() === name.toLowerCase())) return 'Someone is already called ' + name + '. Try another name.';
  if (!ICONS.includes(m.icon) || all.some(q => q.icon === m.icon)) return 'That character was just taken. Pick another.';
  if (!COLOURS.includes(m.colour) || all.some(q => q.colour === m.colour)) return 'That colour was just taken. Pick another.';
  const team = all.filter(q => q.team === 0).length > all.filter(q => q.team === 1).length ? 1 : 0;
  const p = { id: crypto.randomBytes(4).toString('hex'), token: via ? null : crypto.randomBytes(16).toString('hex'), name, icon: m.icon, colour: m.colour, team, via: via || null, score: 0, gain: 0, got: false, host: false, owner: !players.size, ws: null, stats: awards.blank() };
  players.set(p.id, p);
  if (g.order) { g.order.push(p.id); g.queue.push(p.id); }
  return p;
}
function fixHost() {
  const cur = [...players.values()].find(p => p.host);
  if (cur && cur.ws) return;
  const next = [...players.values()].find(p => p.ws);
  if (!next) return;
  if (cur) cur.host = false;
  next.host = true;
}
function removePlayer(id) {
  const p = players.get(id);
  if (!p) return;
  const ws = p.ws, going = [p, ...[...players.values()].filter(q => q.via === id)]; // anyone sharing their device goes too
  p.ws = null;
  for (const q of going) players.delete(q.id);
  if (ws) { ws.player = null; lurkers.add(ws); send(ws, { t: 'removed' }); }
  fixHost();
  const a = going.find(q => q.id === g.artist);
  if (a) reveal(a.name + ' has left the kitchen');
  push();
  checkAllGot();
}
function gone(p) {
  // Phones nap. Give people a while to come back before anything happens.
  setTimeout(() => {
    if (p.ws || !players.has(p.id)) return;
    fixHost();
    if (!live().length) return; // the only device is asleep, so nobody is waiting
    // If they never got to draw, they get another go at the end of the round.
    const away = () => { g.queue.push(g.artist); reveal(artist().name + ' has wandered off'); };
    if (atPen(p) && ['pass', 'pick'].includes(g.phase)) return away();
    if (atPen(p) && g.phase === 'draw') return g.strokes.length ? lastCall() : away();
    push(); checkAllGot();
  }, 20000 / SPEED);
  setTimeout(() => { if (!p.ws && g.phase === 'lobby') removePlayer(p.id); }, 300000);
}

/* ---------- drawing ---------- */
const num = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));
function points(p, m) {
  if (!atPen(p) || g.phase !== 'draw' || !Array.isArray(m.p) || m.p.length < 2 || m.p.length > 2000 || g.points > 150000) return;
  const pts = m.p.slice(0, m.p.length - (m.p.length % 2)).map(v => num(v, 0, 1000));
  let s = g.strokes[g.strokes.length - 1];
  if (m.start || !s) {
    if (g.strokes.length >= 3000) return;
    s = { c: /^#[0-9a-f]{6}$/i.test(m.c) ? m.c : '#2A1238', w: num(m.w, 2, 90), e: !!m.e, p: [] };
    g.strokes.push(s);
  }
  s.p.push(...pts); g.points += pts.length; artist().stats.ink += pts.length;
  toAll({ t: 'pts', start: !!m.start, c: s.c, w: s.w, e: s.e, p: pts }, p);
}

/* ---------- connections ---------- */
// Browsers say which site a connection comes from. Only accept our own pages, so that some other
// website open on a phone at home can't join in. Anything without an Origin isn't a browser.
function ours(req) {
  const from = req.headers.origin;
  if (!from) return true;
  let host;
  try { host = new URL(from).host; } catch (e) { return false; }
  const allowed = [req.headers.host, req.headers['x-forwarded-host']];
  try { allowed.push(new URL(process.env.PUBLIC_URL).host); } catch (e) { /* not set */ }
  if (allowed.some(h => h && h.toLowerCase() === host.toLowerCase())) return true;
  console.error('Refused a connection from ' + host.slice(0, 80) + '. If that is your own address, set PUBLIC_URL.');
  return false;
}
const wss = new WebSocketServer({ server, maxPayload: 64 * 1024, verifyClient: info => ours(info.req) });
wss.on('error', () => {}); // the web server deals with start-up problems, see the end of this file
wss.on('connection', ws => {
  if (wss.clients.size > MAX_CONNECTIONS) return ws.close(1013, 'Too many connections');
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    try { handle(ws, m); } catch (e) { console.error('Message failed:', e.message); }
  });
  ws.on('close', () => {
    tvs.delete(ws); lurkers.delete(ws);
    const p = ws.player;
    if (p && p.ws === ws) { p.ws = null; push(); gone(p); }
  });
});
setInterval(() => wss.clients.forEach(ws => {
  if (!ws.alive) return ws.terminate();
  ws.alive = false; ws.ping();
}), 10000).unref();

function attach(ws, p) {
  if (p.ws && p.ws !== ws) { const old = p.ws; old.player = null; send(old, { t: 'elsewhere' }); old.close(); }
  lurkers.delete(ws);
  p.ws = ws; ws.player = p;
  if (p.owner) for (const q of players.values()) q.host = q === p; // whoever set the game up gets it back
  fixHost();
  send(ws, { t: 'you', token: p.token });
  send(ws, { t: 'canvas', strokes: g.strokes });
  push();
}

function handle(ws, m) {
  if (m.t === 'ping') return send(ws, { t: 'pong' });
  if (m.t === 'tv') {
    tvs.add(ws);
    send(ws, view(null)); send(ws, { t: 'canvas', strokes: g.strokes });
    if (g.phase === 'final') send(ws, { t: 'gallery', items: g.gallery });
    return;
  }
  if (m.t === 'hello') {
    const p = m.token && [...players.values()].find(q => q.token === m.token);
    if (p) return attach(ws, p);
    lurkers.add(ws);
    return send(ws, view(null));
  }
  if (m.t === 'join' && !ws.player) {
    if (settings.devices === 'one' && players.size) return send(ws, { t: 'nope', why: 'This game is being played on one device. Ask whoever has it to switch to Mix.' });
    const p = newPlayer(m);
    return typeof p === 'string' ? send(ws, { t: 'nope', why: p }) : attach(ws, p);
  }
  // Closed the page by accident? Anyone who has dropped out can be picked up again from any phone.
  if (m.t === 'claim' && !ws.player) {
    const p = players.get(m.id);
    if (!p || p.ws || p.via) return send(ws, { t: 'nope', why: 'That player is already back in.' });
    p.token = crypto.randomBytes(16).toString('hex');
    return attach(ws, p);
  }
  const p = ws.player;
  if (!p) return;
  const pen = atPen(p), drawing = pen && g.phase === 'draw';
  switch (m.t) {
    case 'pts': return points(p, m);
    case 'undo': if (drawing) { const s = g.strokes.pop(); if (s) g.points -= s.p.length; toAll({ t: 'undo' }, p); } return;
    case 'clear': if (drawing) { g.strokes = []; g.points = 0; toAll({ t: 'canvas', strokes: [] }, p); } return;
    case 'choose': if (pen) choose(m.i); return;
    case 'ready': if (pen && g.phase === 'pass') startPick(); return;
    case 'gotit': { const q = pen && shouters().find(x => x.id === m.id); if (q) correct(q, true); return; }
    case 'nobody': if (pen && g.phase === 'last') endLast(); else if (pen && g.phase === 'steal') reveal(''); return;
    case 'fix': if (pen) fix(m.id); return;
    case 'add': {
      if (g.phase !== 'lobby' || !(settings.devices === 'mix' || (settings.devices === 'one' && p.host))) return;
      const q = newPlayer(m, p.id);
      send(ws, typeof q === 'string' ? { t: 'nope', why: q } : { t: 'added' });
      return push();
    }
    case 'drop': { const q = players.get(m.id); if (q && q.via === p.id) removePlayer(q.id); return; }
    case 'done': if (drawing && g.strokes.length) lastCall(); return;
    case 'guess': return guess(p, m.text);
    case 'next': if (g.phase === 'reveal' && (p.host || pen)) nextTurn(); return;
    case 'leave': return removePlayer(p.id);
    case 'face': {
      const now = Date.now();
      if (now - (p.lastFace || 0) < 250) return;
      p.lastFace = now;
      if (g.phase !== 'lobby') p.stats.faces++;
      for (const tv of tvs) send(tv, { t: 'face', id: p.id });
      return;
    }
  }
  if (!p.host) return;
  switch (m.t) {
    case 'start': if (g.phase === 'lobby') start(); return;
    case 'set': {
      if (m.theme && THEMES.includes(m.theme)) settings.theme = m.theme;
      if ([0, 1, 2].includes(m.sound)) settings.sound = m.sound;
      if (typeof m.music === 'boolean') settings.music = m.music;
      if (typeof m.clean === 'boolean') settings.clean = m.clean;
      if (g.phase === 'lobby') {
        if ([30, 60, 90].includes(m.last)) settings.last = m.last;
        if ([60, 90, 120].includes(m.draw)) settings.draw = m.draw;
        if (Number.isInteger(m.rounds) && m.rounds >= 1 && m.rounds <= 20) settings.rounds = m.rounds;
        if (typeof m.phrases === 'boolean') settings.phrases = m.phrases;
        if (PACKS.some(k => k.id === m.pack)) { // a tap switches a pack on or off, but never the last one
          const on = PACKS.map(k => k.id).filter(id => settings.packs.includes(id) !== (id === m.pack));
          if (on.length) settings.packs = on;
        }
        if (typeof m.teams === 'boolean') settings.teams = m.teams;
        if (['own', 'one', 'mix'].includes(m.devices)) {
          const all = [...players.values()];
          if (m.devices === 'own' && all.some(q => q.via)) send(ws, { t: 'nope', why: 'Some people are sharing a device. Remove them first, or use Mix.' });
          else if (m.devices === 'one' && all.some(q => q !== p && q.via !== p.id)) send(ws, { t: 'nope', why: 'Other phones have already joined. Use Mix, or remove them first.' });
          else settings.devices = m.devices;
        }
      }
      return push();
    }
    case 'words': {
      familyWords = cleanWords(m.text);
      fs.mkdirSync(DATA, { recursive: true });
      fs.writeFileSync(WORD_FILE, familyWords.join('\n') + '\n');
      send(ws, { t: 'saved', n: familyWords.length });
      return push();
    }
    case 'filter': {
      filter = { add: swearing.list(str(m.add)).join('\n'), allow: swearing.list(str(m.allow)).join('\n') };
      swearing.choose(filter);
      fs.mkdirSync(DATA, { recursive: true });
      fs.writeFileSync(FILTER_FILE, JSON.stringify(filter, null, 2) + '\n');
      send(ws, { t: 'filtered' });
      return push();
    }
    case 'team': { const q = players.get(m.id); if (q && g.phase === 'lobby') { q.team = 1 - q.team; push(); } return; }
    case 'shuffle': if (g.phase === 'lobby') { shuffle([...players.values()]).forEach((q, i) => { q.team = i % 2; }); push(); } return;
    case 'remove': if (m.id !== p.id) removePlayer(m.id); return;
    case 'skip': return reveal('Turn skipped');
    case 'end': if (!['lobby', 'final'].includes(g.phase)) finish(); return;
    case 'again': if (g.phase === 'final') toLobby(); return;
  }
}

/* ---------- start ---------- */
function ready() {
  const tv = 'http://' + (IN_DOCKER ? '<address of this machine>' : lan) + ':' + port + '/tv';
  console.log('Wonky Toast is hot.');
  console.log('  On the telly:  ' + tv);
  console.log('  On phones:     scan the toast');
  if (!desktop.packaged) return;
  console.log('\nThe game should open in your web browser. Plug this computer into your TV, or type that address into the TV\'s own browser.');
  console.log('If your computer asks whether to let Wonky Toast use your network, say yes, or phones can\'t join.');
  console.log('\nKeep this window open while you play. Close it to stop.');
  desktop.openBrowser(tv);
}
server.on('error', async e => {
  if (e.code !== 'EADDRINUSE') { console.error('Could not start:', e.message); return process.exit(1); }
  if (!desktop.packaged) { console.error('Something else is using port ' + port + '. Try another, for example PORT=5000.'); return process.exit(1); }
  // Opened twice? Show the game that's already running.
  if (await desktop.alreadyHere(port)) { console.log('Wonky Toast is already running, so here it is.'); desktop.openBrowser('http://' + lan + ':' + port + '/tv'); return setTimeout(() => process.exit(0), 3000); }
  if (port >= PORT + 10) { console.error('Could not find a free port.'); return setTimeout(() => process.exit(1), 10000); }
  port++; server.listen(port);
});
server.on('listening', ready);
desktop.address().then(a => { lan = a; server.listen(port); });

// Stop promptly when Docker asks
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => process.exit(0));
