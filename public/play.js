(() => {
  const T = window.Toast, esc = T.esc, $ = id => document.getElementById(id);
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } } };
  let S = null, me = null, ws, endsAt = 0, screen = '', token = store.get('toast-token'), stopped = false;
  const pad = new window.Pad($('pad')), peek = new window.Pad($('view'));
  const send = m => { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; } return false; };

  /* ---------- joining ---------- */
  let icon = store.get('toast-icon') || '', colour = store.get('toast-colour') || '', joinMood = 'happy';
  $('name').value = store.get('toast-name') || '';
  function paintJoin() {
    const takenI = S.players.map(p => p.icon), takenC = S.players.map(p => p.colour);
    const free = (list, taken) => { const f = list.filter(x => !taken.includes(x)); return f[Math.floor(Math.random() * f.length)] || list[0]; };
    if (!T.icons.includes(icon) || takenI.includes(icon)) icon = free(T.icons, takenI);
    if (!T.colours.includes(colour) || takenC.includes(colour)) colour = free(T.colours, takenC);
    $('preview').innerHTML = T.character(icon, colour, joinMood);
    $('icons').innerHTML = T.icons.map(i => `<button type="button" data-i="${i}" class="${i === icon ? 'on' : ''}" aria-label="${T.iconName(i)}" ${takenI.includes(i) ? 'disabled' : ''}>${T.character(i, i === icon ? colour : '#fff6e0', 'happy')}</button>`).join('');
    $('colours').innerHTML = T.colours.map((c, n) => `<button type="button" data-c="${c}" class="${c === colour ? 'on' : ''}" aria-label="Colour ${n + 1}" style="background:${c}" ${takenC.includes(c) ? 'disabled' : ''}></button>`).join('');
    const away = S.players.filter(p => !p.on);
    $('lostfolk').style.display = away.length ? '' : 'none';
    $('claims').innerHTML = away.map(p => `<button type="button" data-id="${p.id}">${T.character(p.icon, p.colour, 'sleep')}<span>${esc(p.name)}</span></button>`).join('');
    document.documentElement.style.setProperty('--me', colour === '#FFC928' ? '#FFF0B8' : T.mix(colour, '#FFFFFF', .45));
  }
  const flash = () => { joinMood = ['wink', 'joy', 'love', 'shock', 'smug'][Math.floor(Math.random() * 5)]; clearTimeout(flash.t); flash.t = setTimeout(() => { joinMood = 'happy'; if (screen === 'join') paintJoin(); }, 900); paintJoin(); };
  $('icons').onclick = e => { const b = e.target.closest('button'); if (b) { icon = b.dataset.i; flash(); } };
  $('colours').onclick = e => { const b = e.target.closest('button'); if (b) { colour = b.dataset.c; flash(); } };
  $('joinform').onsubmit = e => {
    e.preventDefault(); $('joinerr').textContent = '';
    store.set('toast-name', $('name').value); store.set('toast-icon', icon); store.set('toast-colour', colour);
    $('name').blur();
    send({ t: 'join', name: $('name').value, icon, colour });
  };

  /* ---------- lobby ---------- */
  const OPTS = { last: [30, 60, 90], draw: [60, 90, 120], sound: [0, 1, 2] };
  Object.keys(OPTS).forEach(k => {
    const box = document.querySelector(`[data-set="${k}"]`);
    box.innerHTML = OPTS[k].map(v => `<button type="button" data-v="${v}">${k === 'sound' ? ['Off', 'Quiet', 'Loud'][v] : v + 's'}</button>`).join('');
    box.onclick = e => { const b = e.target.closest('button'); if (b) send({ t: 'set', [k]: Number(b.dataset.v) }); };
  });
  $('themes').innerHTML = Object.keys(T.themes).map(k => `<button type="button" data-k="${k}" aria-label="${T.themes[k].n}" style="background:${T.themes[k].bg}"></button>`).join('');
  $('themes').onclick = e => { const b = e.target.closest('button'); if (b) send({ t: 'set', theme: b.dataset.k }); };
  let custom = false;
  const rounds = n => send({ t: 'set', rounds: Math.max(1, Math.min(20, n)) });
  $('rounds').innerHTML = [1, 3, 5].map(v => `<button type="button" data-v="${v}">${v}</button>`).join('') + '<button type="button" data-v="custom">Custom</button>';
  $('rounds').onclick = e => { const b = e.target.closest('button'); if (!b) return; custom = b.dataset.v === 'custom'; if (custom) paint(); else rounds(Number(b.dataset.v)); };
  $('less').onclick = () => rounds(S.settings.rounds - 1);
  $('more').onclick = () => rounds(S.settings.rounds + 1);
  $('phrases').onclick = e => { const b = e.target.closest('button'); if (b) send({ t: 'set', phrases: b.dataset.p === '1' }); };
  $('claims').onclick = e => { const b = e.target.closest('button'); if (b) send({ t: 'claim', id: b.dataset.id }); };
  $('start').onclick = () => send({ t: 'start' });
  $('leave').onclick = () => { if (confirm('Leave the game?')) send({ t: 'leave' }); };
  let wordsTouched = false;
  $('words').oninput = () => { wordsTouched = true; $('savewords').textContent = 'Save words'; };
  $('savewords').onclick = () => send({ t: 'words', text: $('words').value });
  $('kick').onclick = e => { const b = e.target.closest('button'); if (b && confirm('Remove ' + b.textContent + '?')) send({ t: 'remove', id: b.dataset.id }); };
  let poked = '';
  [$('poke'), $('poke2')].forEach(b => { b.onclick = () => {
    send({ t: 'face' }); poked = ['wink', 'joy', 'shock', 'smug', 'love', 'dead'][Math.floor(Math.random() * 6)];
    paintMe(); b.classList.remove('boing'); void b.offsetWidth; b.classList.add('boing');
    clearTimeout(b.t); b.t = setTimeout(() => { poked = ''; paintMe(); }, 1400);
  }; });
  const myMood = () => poked || (S.phase === 'reveal' ? (me.gain ? 'joy' : 'dead') : S.phase === 'final' ? 'love' : me.got ? 'smug' : 'happy');
  function paintMe() { if (me) $('poke').innerHTML = $('poke2').innerHTML = T.character(me.icon, me.colour, myMood()); }

  /* ---------- drawing ---------- */
  const INKS = ['#2A1238', '#FFFFFF', '#8A5A3C', '#FF3344', '#FF8A2B', '#FFD21F', '#35B84B', '#2B7BFF', '#8D4BE0', '#FF7FBF', '#9AA0AE'];
  const NIBS = [5, 11, 24, 52];
  let ink = INKS[0], nib = NIBS[1], rub = false, pen = null, buffer = [], starting = false, binArmed = 0;
  function paintTools() {
    $('inks').innerHTML = INKS.map(c => `<button data-c="${c}" aria-label="Ink" class="${!rub && c === ink ? 'on' : ''}" style="background:${c}"></button>`).join('') + `<button data-rub class="${rub ? 'on' : ''}">Rub</button>`;
    $('nibs').innerHTML = NIBS.map((n, i) => `<button data-n="${n}" aria-label="Pen size ${i + 1}" class="${n === nib ? 'on' : ''}"><i style="width:${5 + i * 7}px;height:${5 + i * 7}px"></i></button>`).join('');
  }
  paintTools();
  $('inks').onclick = e => { const b = e.target.closest('button'); if (!b) return; rub = 'rub' in b.dataset; if (!rub) ink = b.dataset.c; paintTools(); };
  $('nibs').onclick = e => { const b = e.target.closest('button'); if (b) { nib = Number(b.dataset.n); paintTools(); } };
  const style = () => ({ c: ink, w: rub ? Math.max(40, nib * 1.6) : nib, e: rub });
  function flush() {
    if (!buffer.length) return;
    if (send(Object.assign({ t: 'pts', start: starting, p: buffer }, style()))) { buffer = []; starting = false; }
  }
  setInterval(flush, 40);
  function add(e) {
    const r = $('pad').getBoundingClientRect(), list = (e.getCoalescedEvents && e.getCoalescedEvents()) || [], p = [];
    (list.length ? list : [e]).forEach(q => { p.push(Math.round((q.clientX - r.left) / r.width * 1000), Math.round((q.clientY - r.top) / r.height * 1000)); });
    const pts = p.map(v => Math.max(0, Math.min(1000, v)));
    pad.add(Object.assign({ start: e.type === 'pointerdown', p: pts }, style()));
    buffer.push(...pts);
  }
  const cv = $('pad');
  // One finger draws. Two fingers zoom and move the paper, so small screens get more room.
  let zoom = { k: 1, x: 0, y: 0 }, fingers = new Map(), pinch = null, strokeLen = 0;
  function applyZoom() {
    const w = $('paper').clientWidth;
    zoom.k = Math.max(1, Math.min(5, zoom.k));
    zoom.x = Math.min(0, Math.max(w - w * zoom.k, zoom.x)); zoom.y = Math.min(0, Math.max(w - w * zoom.k, zoom.y));
    cv.style.transform = `translate(${zoom.x}px,${zoom.y}px) scale(${zoom.k})`;
    $('unzoom').style.display = zoom.k > 1.02 ? 'block' : 'none';
  }
  function resetZoom() { zoom = { k: 1, x: 0, y: 0 }; fingers.clear(); pinch = null; applyZoom(); }
  function tipTimer() { $('tip').style.display = 'ontouchstart' in window ? 'block' : 'none'; clearTimeout(tipTimer.t); tipTimer.t = setTimeout(() => { $('tip').style.display = 'none'; }, 4000); }
  $('unzoom').onclick = resetZoom;
  const spread = () => { const [a, b] = [...fingers.values()], r = $('paper').getBoundingClientRect(); return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2 - r.left - $('paper').clientLeft, y: (a.y + b.y) / 2 - r.top - $('paper').clientTop }; };
  function dropStroke() { // the first finger of a pinch isn't a drawing
    if (pen === null) return;
    pen = null; flush(); pad.undo(); send({ t: 'undo' });
  }
  cv.addEventListener('pointerdown', e => {
    if (screen !== 'draw') return;
    e.preventDefault(); $('tip').style.display = 'none';
    try { cv.setPointerCapture(e.pointerId); } catch (x) { /* fine */ }
    // The first finger down means no others are, so forget any the phone never told us had lifted
    if (e.isPrimary) { for (const [id, f] of fingers) if (f.type === e.pointerType) { fingers.delete(id); if (id === pen) { pen = null; flush(); } } if (!fingers.size) pinch = null; }
    fingers.set(e.pointerId, { type: e.pointerType, x: e.clientX, y: e.clientY });
    if (fingers.size === 2) { if (strokeLen < 60) dropStroke(); else { pen = null; flush(); } pinch = Object.assign(spread(), { k: zoom.k, zx: zoom.x, zy: zoom.y }); return; }
    if (fingers.size > 2 || pinch || pen !== null) return;
    flush(); pen = e.pointerId; strokeLen = 0; buffer = []; starting = true; add(e);
  });
  cv.addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId);
    if (f) { strokeLen += Math.hypot(e.clientX - f.x, e.clientY - f.y); f.x = e.clientX; f.y = e.clientY; }
    if (pinch && fingers.size >= 2) {
      const n = spread(), k = Math.max(1, Math.min(5, pinch.k * n.d / pinch.d));
      zoom = { k, x: n.x - (pinch.x - pinch.zx) * k / pinch.k, y: n.y - (pinch.y - pinch.zy) * k / pinch.k };
      return applyZoom();
    }
    if (e.pointerId === pen) add(e);
  });
  ['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, e => {
    fingers.delete(e.pointerId);
    if (!fingers.size) pinch = null; // lift both fingers before drawing again
    if (e.pointerId === pen) { pen = null; flush(); }
  }));
  // Stops Safari scrolling or zooming mid-drawing
  $('draw').addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  $('undo').onclick = () => { if (pen !== null) return; flush(); pad.undo(); send({ t: 'undo' }); };
  $('bin').onclick = () => {
    if (Date.now() - binArmed > 2500) { binArmed = Date.now(); $('bin').textContent = 'Sure?'; setTimeout(() => { $('bin').textContent = 'Clear'; }, 2500); return; }
    binArmed = 0; $('bin').textContent = 'Clear'; buffer = []; pad.load([]); send({ t: 'clear' });
  };
  $('done').onclick = () => { flush(); send({ t: 'done' }); };
  $('choices').onclick = e => { const b = e.target.closest('button'); if (b) send({ t: 'choose', i: Number(b.dataset.i) }); };

  /* ---------- guessing ---------- */
  $('guessform').onsubmit = e => {
    e.preventDefault(); const v = $('g').value.trim(); if (!v) return;
    if (send({ t: 'guess', text: v })) $('g').value = '';
    $('g').focus();
  };
  $('next').onclick = () => send({ t: S.phase === 'final' ? 'again' : 'next' });
  $('skip').onclick = () => { send({ t: 'skip' }); $('hostmenu').open = false; };
  $('end').onclick = () => { if (confirm('End the game now?')) send({ t: 'end' }); $('hostmenu').open = false; };

  /* ---------- putting the right thing on screen ---------- */
  function paint() {
    me = S.players.find(p => p.id === S.me) || null;
    const P = S.phase, mine = me && S.artist === me.id, a = S.players.find(p => p.id === S.artist);
    let next = 'idle';
    if (!me) next = 'join';
    else if (P === 'lobby') next = 'lobby';
    else if (P === 'pick' && mine) next = 'pick';
    else if (P === 'draw' && mine) next = 'draw';
    else if ((P === 'draw' || P === 'last') && !mine && !me.got) next = 'guess';
    if (next !== screen) {
      screen = next; scrollTo(0, 0);
      if (next === 'guess') { $('verdict').textContent = ''; $('g').value = ''; } else $('g').blur();
      if (next === 'draw') { pen = null; buffer = []; rub = false; ink = INKS[0]; nib = NIBS[1]; paintTools(); resetZoom(); tipTimer(); }
    }
    document.body.className = screen + (me && me.host ? ' ishost' : '') + (me && !['lobby', 'final'].includes(P) ? ' playing' : '');
    if (!me) return paintJoin();
    document.documentElement.style.setProperty('--me', me.colour);
    paintMe();
    if (screen === 'lobby') {
      const n = S.players.filter(p => p.on).length, h = S.players.find(p => p.host);
      $('lobbyline').textContent = me.host ? `You’re in, ${me.name}!` : `You’re in, ${me.name}! Waiting for ${h ? h.name : 'the host'} to start.`;
      $('start').disabled = n < 2; $('start').textContent = n < 2 ? 'Waiting for another player' : 'Start the game';
      Object.keys(OPTS).forEach(k => document.querySelectorAll(`[data-set="${k}"] button`).forEach(b => b.classList.toggle('on', Number(b.dataset.v) === S.settings[k])));
      const r = S.settings.rounds, other = custom || ![1, 3, 5].includes(r);
      document.querySelectorAll('#rounds button').forEach(b => b.classList.toggle('on', other ? b.dataset.v === 'custom' : Number(b.dataset.v) === r));
      $('stepper').style.display = other ? '' : 'none'; $('count').textContent = r; $('less').disabled = r <= 1; $('more').disabled = r >= 20;
      $('turns').textContent = n > 1 ? `(${r * n} drawings in all)` : '';
      document.querySelectorAll('#phrases button').forEach(b => b.classList.toggle('on', (b.dataset.p === '1') === S.settings.phrases));
      document.querySelectorAll('#themes button').forEach(b => b.classList.toggle('on', b.dataset.k === S.settings.theme));
      if (S.familyWords && !wordsTouched) $('words').value = S.familyWords.join('\n');
      $('kick').innerHTML = S.players.filter(p => p.id !== me.id).map(p => `<button type="button" data-id="${p.id}">${esc(p.name)}</button>`).join('') || '<p>Nobody else is here yet.</p>';
    }
    if (screen === 'pick') $('choices').innerHTML = S.choices.map((c, i) => `<button data-i="${i}">${esc(c.word)}<small>${{ easy: 'Short', medium: 'Longer', hard: 'Double', phrase: 'Silly', family: 'Family' }[c.level]}<br>${c.worth} points</small></button>`).join('');
    if (screen === 'draw') $('word').textContent = S.word;
    if (screen === 'guess') $('hint').textContent = S.blanks;
    if (screen === 'idle') {
      let big = '', sub = '', btn = '';
      const rank = S.players.filter(p => p.score > me.score).length;
      if (P === 'pick') { big = `${a ? a.name : 'Someone'} is choosing what to draw`; sub = 'Tap your character to pull a face on the telly.'; }
      if (P === 'draw' || P === 'last') { big = mine ? 'Pen down. Look innocent.' : `You got it! ${S.word}`; sub = mine ? 'Watch the telly and try not to help.' : `That’s ${me.gain} points. No telling.`; }
      if (P === 'reveal') { big = me.gain ? `+${me.gain} points` : S.burnt || 'Nothing that time'; sub = S.word ? `It was ${S.word}.` : S.note; if (me.host || mine) btn = 'Next turn'; }
      if (P === 'final') { big = rank ? `You came ${['', '2nd', '3rd'][rank] || rank + 1 + 'th'}` : 'You won! You absolute crumpet.'; sub = `${me.score} points`; if (me.host) btn = 'Play again'; }
      const won = P === 'final' && S.awards && S.awards[me.id];
      $('award').style.display = won ? '' : 'none';
      if (won) { $('award').querySelector('strong').textContent = won.title; $('award').querySelector('p').textContent = won.detail; }
      $('idleline').textContent = big; $('idlesub').textContent = sub; $('next').style.display = btn ? '' : 'none'; $('next').textContent = btn;
    }
    tick();
  }
  let lastSec = 0;
  function tick() {
    const s = Math.ceil(Math.max(0, endsAt - Date.now()) / 1000), hurry = S && ((S.phase === 'draw' && screen === 'draw') || (S.phase === 'last' && screen === 'guess')) && s <= 10 && s > 0;
    document.body.classList.toggle('hurry', !!hurry);
    // The artist is looking down, so their own phone does the ticking too.
    if (s !== lastSec && screen === 'draw') { if (hurry) { window.Sfx.play('tick', s); if (navigator.vibrate) navigator.vibrate(30); } else if (s === 30) window.Sfx.play('chime'); }
    lastSec = s; document.querySelectorAll('.secs').forEach(n => { n.textContent = s; }); }
  setInterval(tick, 250);
  ['touchend', 'click'].forEach(n => document.addEventListener(n, () => window.Sfx.unlock(), { passive: true }));

  // Wi-Fi can die, or a phone can sleep, without the line closing. Keep asking if the server is still there.
  let heard = 0;
  function check() {
    if (stopped || !ws || ws.readyState !== 1) return;
    if (Date.now() - heard < 12000) return send({ t: 'ping' });
    ws.onmessage = ws.onclose = null; ws.close(); ws = null;
    document.body.classList.add('lost'); connect();
  }
  setInterval(check, 4000);
  function connect() {
    if (stopped || (ws && ws.readyState < 2)) return;
    const sock = ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
    sock.onopen = () => { heard = Date.now(); document.body.classList.remove('lost'); send({ t: 'hello', token }); };
    sock.onclose = () => { if (sock !== ws || stopped) return; document.body.classList.add('lost'); setTimeout(connect, 1000); };
    sock.onmessage = e => {
      heard = Date.now();
      const m = JSON.parse(e.data);
      if (m.t === 'state') { S = m; endsAt = Date.now() + m.left; paint(); }
      if (m.t === 'you') { token = m.token; store.set('toast-token', token); }
      if (m.t === 'nope') { $('joinerr').textContent = m.why; $('joinerr').scrollIntoView({ block: 'center' }); }
      if (m.t === 'canvas') { peek.load(m.strokes); pad.load(JSON.parse(JSON.stringify(m.strokes))); }
      if (m.t === 'pts') peek.add(m);
      if (m.t === 'undo') peek.undo();
      if (m.t === 'saved') { wordsTouched = false; $('savewords').textContent = `Saved ${m.n} word${m.n === 1 ? '' : 's'}`; }
      if (m.t === 'verdict' && m.kind !== 'got') $('verdict').textContent = m.kind === 'close' ? `So close! “${m.text}” is nearly it.` : `Not “${m.text}”.`;
      if (m.t === 'removed') { token = null; store.set('toast-token', ''); }
      if (m.t === 'elsewhere') { stopped = true; document.body.className = 'wait'; document.querySelector('#wait .big').textContent = 'You’re playing in another tab. Close this one.'; }
    };
  }
  // Phones drop the line when they lock, so come straight back when they wake.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { check(); connect(); } });
  addEventListener('pageshow', connect);
  connect();
})();
