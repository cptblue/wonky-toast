// Wonky Toast: one small server, a TV page and a phone page.
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const QRCode = require('qrcode');
const WORDS = require('./words');
const awards = require('./awards');
const { judge, blanks, norm } = require('./rules');

const PORT = Number(process.env.PORT || 4242);
const SPEED = Number(process.env.SPEED || 1); // tests run the clock faster
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const WORD_FILE = path.join(DATA, 'family-words.txt');
const ICONS = ['toaster', 'teabag', 'sock', 'bin', 'looroll', 'pigeon', 'jelly', 'cone', 'cheese', 'cactus', 'egg', 'glove'];
const COLOURS = ['#FF5C8A', '#FF7A3D', '#FFC928', '#A6DB3A', '#2FCB7A', '#2BD4C4', '#4FB8FF', '#8C9AFF', '#B98AFF', '#FF9BE3', '#E9A36B', '#D5D8E2'];
const THEMES = ['jam', 'custard', 'pea', 'beans', 'blueberry', 'grape'];
const BASE = { easy: 100, medium: 150, hard: 200, phrase: 250, family: 150 };
const BURNS = ['Losers', 'Shocking', 'You are all cooked', 'Crumbs', 'Burnt to a crisp', 'Not a clue between you', 'Absolutely toast', 'Did anyone even look?', 'Well, that went badly', 'Charcoal', 'Nul points', 'Somebody open a window'];
const MAX_CONNECTIONS = 60; // twelve players, a few tellies and plenty of reconnecting
const PICK_MS = 20000, REVEAL_MS = 15000;

/* ---------- web pages ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' };
const PUBLIC = path.join(__dirname, 'public');

function lanAddress() {
  for (const list of Object.values(os.networkInterfaces()))
    for (const n of list) if (n.family === 'IPv4' && !n.internal) return n.address;
  return 'localhost';
}
// Inside Docker the only address we can see is the container's own, which is no use to a phone.
const IN_DOCKER = fs.existsSync('/.dockerenv');
function joinUrl(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, '') + '/';
  const host = String(req.headers.host || '');
  const ok = /^[a-z0-9.\-]+(:\d+)?$/i.test(host) && !/^(localhost|127\.)/i.test(host);
  if (ok) return 'http://' + host + '/';
  return IN_DOCKER ? '' : 'http://' + lanAddress() + ':' + PORT + '/';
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
      res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
      return res.end(joinUrl(req));
    }
    let file = url;
    // A telly opening the plain address gets the TV page; everything else gets the phone page.
    if (url === '/') file = /SMART-TV|SmartTV|Tizen.*TV|Web0S|BRAVIA|AFT[A-Z]/i.test(req.headers['user-agent'] || '') ? '/tv.html' : '/play.html';
    if (url === '/tv') file = '/tv.html';
    if (url === '/play') file = '/play.html';
    const full = path.join(PUBLIC, path.normalize(decodeURIComponent(file)));
    if (!full.startsWith(PUBLIC + path.sep) || !TYPES[path.extname(full)]) throw new Error('no');
    const body = await fs.promises.readFile(full);
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(full)], 'Cache-Control': full.endsWith('woff2') ? 'max-age=604800' : 'no-cache' });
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
const settings = { last: 60, draw: 90, rounds: 3, theme: 'jam', phrases: false, sound: 2 };
let familyWords = [];
try { familyWords = cleanWords(fs.readFileSync(WORD_FILE, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') console.error('Could not load family words:', e.message); }

const fresh = () => ({
  phase: 'lobby', round: 0, queue: [], artist: null, word: null, level: null, choices: [],
  strokes: [], points: 0, shown: new Set(), feed: [], wrong: [], deadline: 0, total: 0, gallery: [], note: '', burnt: '', awards: {}
});
let g = fresh();
let used = new Set();
let lastBurn = '', timer = null, hintTimer = null, seq = 0;

// Messages can contain anything. This is a function, not a const, because the family words load before this line runs.
function str(v) { return typeof v === 'string' ? v : ''; }
function cleanWords(text) {
  const seen = new Set();
  return str(text).split(/\r?\n/).map(w => w.trim().replace(/\s+/g, ' ').slice(0, 50))
    .filter(w => norm(w) && !seen.has(norm(w)) && seen.add(norm(w))).slice(0, 300);
}
const live = () => [...players.values()].filter(p => p.ws);
const guessers = () => live().filter(p => p.id !== g.artist);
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
    players: [...players.values()].map(q => ({ id: q.id, name: q.name, icon: q.icon, colour: q.colour, score: q.score, gain: q.gain, got: q.got, on: !!q.ws, host: q.host })),
    blanks: g.word ? blanks(g.word, g.shown) : '', level: g.level
  };
  if (g.phase === 'final') s.awards = g.awards;
  if (open) { s.word = g.word; s.wrong = g.wrong.slice(-5); s.burnt = g.burnt; }
  if (p) {
    s.me = p.id;
    if (p.id === g.artist && g.phase === 'pick') s.choices = g.choices;
    if (g.word && (p.id === g.artist || p.got)) s.word = g.word;
    if (p.host && g.phase === 'lobby') s.familyWords = familyWords;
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
    if (!pool.length) { list.forEach(w => used.delete(norm(w))); pool = list; }
    return pool[crypto.randomInt(pool.length)];
  };
  const out = ['easy', 'medium', 'hard'].map(level => ({ level, word: pick(WORDS.packs.classic[level]), worth: BASE[level] }));
  if (settings.phrases) out.push({ level: 'phrase', word: pick(WORDS.phrases), worth: BASE.phrase });
  if (familyWords.length) out.push({ level: 'family', word: pick(familyWords), worth: BASE.family });
  return out;
}

function start() {
  if (live().length < 2) return;
  for (const p of players.values()) { p.score = 0; p.gain = 0; p.got = false; p.stats = awards.blank(); }
  g = fresh();
  g.round = 1;
  g.order = shuffle([...players.keys()]);
  g.queue = g.order.slice();
  nextTurn();
}
function nextTurn() {
  clearTimeout(hintTimer);
  if (live().length < 2) return finish();
  let id = null;
  while (!id) {
    if (!g.queue.length) {
      if (g.round >= settings.rounds) return finish();
      g.round++;
      g.queue = g.order.filter(x => players.has(x));
    }
    const c = players.get(g.queue.shift());
    if (c && c.ws) id = c.id;
  }
  Object.assign(g, { phase: 'pick', artist: id, word: null, level: null, strokes: [], points: 0, shown: new Set(), feed: [], wrong: [], note: '', burnt: '' });
  for (const p of players.values()) { p.got = false; p.gain = 0; }
  g.choices = choicesFor();
  clock(PICK_MS, () => choose(crypto.randomInt(g.choices.length)));
  toAll({ t: 'canvas', strokes: [] });
  push();
}
function choose(i) {
  const c = g.choices[i];
  if (g.phase !== 'pick' || !c) return;
  g.word = c.word; g.level = c.level; g.choices = [];
  used.add(norm(c.word));
  g.phase = 'draw';
  clock(settings.draw * 1000, lastCall);
  push();
}
function showLetter() {
  const left = [...g.word].map((ch, i) => i).filter(i => /[a-z0-9]/i.test(g.word[i]) && !g.shown.has(i));
  if (left.length > 2) g.shown.add(g.shown.size ? left[crypto.randomInt(left.length)] : left[0]);
}
function lastCall() {
  if (g.phase !== 'draw') return;
  g.phase = 'last';
  showLetter();
  clock(settings.last * 1000, () => reveal(''));
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => { if (g.phase === 'last') { showLetter(); push(); } }, settings.last * 500 / SPEED);
  push();
}
function reveal(note) {
  if (!['pick', 'draw', 'last'].includes(g.phase)) return;
  clearTimeout(hintTimer);
  g.phase = 'reveal'; g.note = note || '';
  // Nobody got it, so everybody gets told.
  if (!note && g.word && ![...players.values()].some(p => p.got)) {
    const pool = BURNS.filter(b => b !== lastBurn);
    g.burnt = lastBurn = pool[crypto.randomInt(pool.length)];
    if (players.has(g.artist)) players.get(g.artist).stats.burnt++;
  }
  if (g.word && g.strokes.length) g.gallery.push({ word: g.word, artist: (players.get(g.artist) || {}).name || '', strokes: g.strokes });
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
  for (const p of [...players.values()]) { p.score = 0; p.gain = 0; p.got = false; if (!p.ws) players.delete(p.id); }
  fixHost();
  toAll({ t: 'canvas', strokes: [] });
  push();
}
const checkAllGot = () => { const gs = guessers(); if (gs.length && gs.every(p => p.got) && ['draw', 'last'].includes(g.phase)) reveal(''); };

function guess(p, text) {
  text = str(text).replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!text || p.id === g.artist || p.got || !['draw', 'last'].includes(g.phase)) return;
  const now = Date.now();
  if (now - (p.lastGuess || 0) < 400 / SPEED) return;
  p.lastGuess = now;
  const verdict = judge(text, g.word);
  if (verdict === 'got') {
    const frac = Math.max(0, Math.min(1, (g.deadline - now) / (g.total / SPEED)));
    const base = BASE[g.level];
    const pts = Math.round((g.phase === 'draw' ? base + 100 * frac : base / 2 + 50 * frac) / 5) * 5;
    p.got = true; p.gain += pts; p.score += pts;
    const a = players.get(g.artist);
    if (a) { a.gain += base / 2; a.score += base / 2; a.stats.understood++; }
    if (g.phase === 'last') p.stats.late++;
    else { const took = Math.max(1, Math.round((1 - frac) * g.total / 1000)); if (!p.stats.fastest || took < p.stats.fastest) p.stats.fastest = took; }
  } else if (verdict === 'wrong') {
    g.wrong.push({ id: p.id, text });
    p.stats.wrong++;
    if (text.length > p.stats.quote.length) p.stats.quote = text;
  } else p.stats.close++;
  g.feed.push({ n: ++seq, id: p.id, kind: verdict, text: verdict === 'wrong' ? text : '' });
  g.feed = g.feed.slice(-6);
  send(p.ws, { t: 'verdict', kind: verdict, text });
  push();
  checkAllGot();
}

function fixHost() {
  const cur = [...players.values()].find(p => p.host);
  if (cur && cur.ws) return;
  const next = live()[0];
  if (!next) return;
  if (cur) cur.host = false;
  next.host = true;
}
function removePlayer(id) {
  const p = players.get(id);
  if (!p) return;
  const ws = p.ws;
  p.ws = null;
  players.delete(id);
  if (ws) { ws.player = null; lurkers.add(ws); send(ws, { t: 'removed' }); }
  fixHost();
  if (g.artist === id && ['pick', 'draw', 'last'].includes(g.phase)) reveal(p.name + ' has left the kitchen');
  push();
  checkAllGot();
}
function gone(p) {
  // Phones nap. Give people a while to come back before anything happens.
  setTimeout(() => {
    if (p.ws || !players.has(p.id)) return;
    fixHost();
    // If they never got to draw, they get another go at the end of the round.
    const away = () => { g.queue.push(p.id); reveal(p.name + ' has wandered off'); };
    if (g.artist === p.id && g.phase === 'pick') return away();
    if (g.artist === p.id && g.phase === 'draw') return g.strokes.length ? lastCall() : away();
    push(); checkAllGot();
  }, 20000 / SPEED);
  setTimeout(() => { if (!p.ws && g.phase === 'lobby') { players.delete(p.id); push(); } }, 300000);
}

/* ---------- drawing ---------- */
const num = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));
function points(p, m) {
  if (p.id !== g.artist || g.phase !== 'draw' || !Array.isArray(m.p) || m.p.length < 2 || m.p.length > 2000 || g.points > 150000) return;
  const pts = m.p.slice(0, m.p.length - (m.p.length % 2)).map(v => num(v, 0, 1000));
  let s = g.strokes[g.strokes.length - 1];
  if (m.start || !s) {
    if (g.strokes.length >= 3000) return;
    s = { c: /^#[0-9a-f]{6}$/i.test(m.c) ? m.c : '#2A1238', w: num(m.w, 2, 90), e: !!m.e, p: [] };
    g.strokes.push(s);
  }
  s.p.push(...pts); g.points += pts.length; p.stats.ink += pts.length;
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
    const name = str(m.name).replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);
    const all = [...players.values()];
    const no = why => send(ws, { t: 'nope', why });
    if (!name) return no('Type a name first.');
    if (all.length >= 12) return no('The game is full. Twelve is the limit.');
    if (all.some(q => q.name.toLowerCase() === name.toLowerCase())) return no('Someone is already called ' + name + '. Try another name.');
    if (!ICONS.includes(m.icon) || all.some(q => q.icon === m.icon)) return no('That character was just taken. Pick another.');
    if (!COLOURS.includes(m.colour) || all.some(q => q.colour === m.colour)) return no('That colour was just taken. Pick another.');
    const p = { id: crypto.randomBytes(4).toString('hex'), token: crypto.randomBytes(16).toString('hex'), name, icon: m.icon, colour: m.colour, score: 0, gain: 0, got: false, host: false, owner: !players.size, ws: null, stats: awards.blank() };
    players.set(p.id, p);
    if (g.order) { g.order.push(p.id); g.queue.push(p.id); }
    return attach(ws, p);
  }
  // Closed the page by accident? Anyone who has dropped out can be picked up again from any phone.
  if (m.t === 'claim' && !ws.player) {
    const p = players.get(m.id);
    if (!p || p.ws) return send(ws, { t: 'nope', why: 'That player is already back in.' });
    p.token = crypto.randomBytes(16).toString('hex');
    return attach(ws, p);
  }
  const p = ws.player;
  if (!p) return;
  const drawing = p.id === g.artist && g.phase === 'draw';
  switch (m.t) {
    case 'pts': return points(p, m);
    case 'undo': if (drawing) { const s = g.strokes.pop(); if (s) g.points -= s.p.length; toAll({ t: 'undo' }, p); } return;
    case 'clear': if (drawing) { g.strokes = []; g.points = 0; toAll({ t: 'canvas', strokes: [] }, p); } return;
    case 'choose': if (p.id === g.artist) choose(m.i); return;
    case 'done': if (drawing && g.strokes.length) lastCall(); return;
    case 'guess': return guess(p, m.text);
    case 'next': if (g.phase === 'reveal' && (p.host || p.id === g.artist)) nextTurn(); return;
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
      if (g.phase === 'lobby') {
        if ([30, 60, 90].includes(m.last)) settings.last = m.last;
        if ([60, 90, 120].includes(m.draw)) settings.draw = m.draw;
        if (Number.isInteger(m.rounds) && m.rounds >= 1 && m.rounds <= 20) settings.rounds = m.rounds;
        if (typeof m.phrases === 'boolean') settings.phrases = m.phrases;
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
    case 'remove': if (m.id !== p.id) removePlayer(m.id); return;
    case 'skip': return reveal('Turn skipped');
    case 'end': if (!['lobby', 'final'].includes(g.phase)) finish(); return;
    case 'again': if (g.phase === 'final') toLobby(); return;
  }
}

server.listen(PORT, () => {
  console.log('Wonky Toast is hot.');
  console.log('  On the telly:  http://' + (IN_DOCKER ? '<address of this machine>' : lanAddress()) + ':' + PORT + '/tv');
  console.log('  On phones:     scan the toast');
});

// Stop promptly when Docker asks
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => process.exit(0));
