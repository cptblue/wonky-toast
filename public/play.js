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
    const away = S.players.filter(p => !p.on && !p.via);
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
  const switches = [...document.querySelectorAll('[data-yes]')];
  switches.forEach(box => {
    box.innerHTML = '<button type="button" data-p="0">Off</button><button type="button" data-p="1">On</button>';
    box.onclick = e => { const b = e.target.closest('button'); if (b) send({ t: 'set', [box.dataset.yes]: b.dataset.p === '1' }); };
  });
  $('packs').onclick = e => { const b = e.target.closest('button'); if (b) send({ t: 'set', pack: b.dataset.k }); };
  $('claims').onclick = e => { const b = e.target.closest('button'); if (b) send({ t: 'claim', id: b.dataset.id }); };
  // Android and computers can go full screen. iPhones and iPads need the Home Screen instead:
  // iPhones don't allow it, and on iPads swiping down to draw would close it.
  const root = document.documentElement, goFull = root.requestFullscreen || root.webkitRequestFullscreen;
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const asApp = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  $('hometip').style.display = apple && !asApp ? '' : 'none';
  const paintFull = () => { $('full').style.display = goFull && !apple && !asApp && !(document.fullscreenElement || document.webkitFullscreenElement) ? '' : 'none'; };
  $('full').onclick = () => { const r = goFull.call(root); if (r && r.catch) r.catch(() => {}); };
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(n => document.addEventListener(n, paintFull)); paintFull();
  const pick = (box, fn) => { $(box).onclick = e => { const b = e.target.closest('button'); if (b) fn(b.dataset); }; };
  pick('devices', d => { $('hostmsg').textContent = ''; send({ t: 'set', devices: d.d }); });
  pick('solo', d => send({ t: 'set', teams: d.m === '1' }));
  pick('sides', d => send({ t: 'team', id: d.id }));
  $('shuffle').onclick = () => send({ t: 'shuffle' });
  // Adding people who share this device
  let addIcon = '', addColour = '';
  const freeOnes = (list, key) => list.filter(x => !S.players.some(p => p[key] === x));
  function paintAdd() {
    const fi = freeOnes(T.icons, 'icon'), fc = freeOnes(T.colours, 'colour');
    if (!fi.includes(addIcon)) addIcon = fi[Math.floor(Math.random() * fi.length)];
    if (!fc.includes(addColour)) addColour = fc[Math.floor(Math.random() * fc.length)];
    $('addform').style.display = fi.length ? '' : 'none';
    if (fi.length) $('addface').innerHTML = T.character(addIcon, addColour, 'happy');
  }
  $('addface').onclick = () => { const fi = freeOnes(T.icons, 'icon'), fc = freeOnes(T.colours, 'colour'); addIcon = fi[(fi.indexOf(addIcon) + 1) % fi.length]; addColour = fc[(fc.indexOf(addColour) + 1) % fc.length]; paintAdd(); };
  $('addform').onsubmit = e => { e.preventDefault(); $('hostmsg').textContent = ''; send({ t: 'add', name: $('addname').value, icon: addIcon, colour: addColour }); };
  pick('sharers', d => { const p = S.players.find(q => q.id === d.id); if (p && confirm('Remove ' + p.name + '?')) send({ t: 'drop', id: d.id }); });
  const folk = (ids, mood) => ids.map(id => S.players.find(p => p.id === id)).filter(Boolean).map(p => `<button type="button" data-id="${p.id}" style="background:${p.colour}">${T.character(p.icon, '#FFF6E0', mood || 'joy')}<span>${esc(p.name)}</span></button>`).join('');
  $('start').onclick = () => send({ t: 'start' });
  $('leave').onclick = () => { if (confirm('Leave the game?')) send({ t: 'leave' }); };
  let wordsTouched = false;
  $('words').oninput = () => { wordsTouched = true; $('savewords').textContent = 'Save words'; };
  $('savewords').onclick = () => send({ t: 'words', text: $('words').value });
  let filterTouched = false;
  [$('fadd'), $('fallow')].forEach(b => { b.oninput = () => { filterTouched = true; $('savefilter').textContent = 'Save list'; }; });
  $('savefilter').onclick = () => send({ t: 'filter', add: $('fadd').value, allow: $('fallow').value });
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
  $('ready').onclick = () => send({ t: 'ready' });
  const sheet = on => document.body.classList.toggle('sheet', on);
  $('gotit').onclick = () => { if (pen !== null) return; flush(); $('sfolk').innerHTML = folk(S.judge || []); sheet(true); };
  $('notyet').onclick = () => sheet(false);
  pick('sfolk', d => { sheet(false); send({ t: 'gotit', id: d.id }); });
  pick('jfolk', d => send({ t: 'gotit', id: d.id }));
  pick('ffolk', d => send({ t: 'fix', id: d.id }));
  $('nobody').onclick = () => send({ t: 'nobody' });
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
    const P = S.phase, a = S.players.find(p => p.id === S.artist), mine = !!(me && a && (a.id === me.id || a.via === me.id)); // the artist is using this device
    const teams = S.settings.teams, sharers = me ? S.players.filter(p => p.via === me.id) : [], judge = S.judge || [];
    const myGo = me && a && !mine && !me.got && (P === 'steal' ? me.team !== a.team : (P === 'draw' || P === 'last') && (!teams || me.team === a.team));
    let next = 'idle';
    if (!me) next = 'join';
    else if (P === 'lobby') next = 'lobby';
    else if (P === 'pass' && mine) next = 'pass';
    else if ((P === 'last' || P === 'steal') && mine && judge.length) next = 'judge';
    else if (P === 'pick' && mine) next = 'pick';
    else if (P === 'draw' && mine) next = 'draw';
    else if (myGo) next = 'guess';
    if (next !== screen) {
      screen = next; scrollTo(0, 0);
      if (next === 'guess') { $('verdict').textContent = ''; $('g').value = ''; } else $('g').blur();
      if (next === 'draw') { pen = null; buffer = []; rub = false; ink = INKS[0]; nib = NIBS[1]; paintTools(); resetZoom(); tipTimer(); }
    }
    const wasSheet = document.body.classList.contains('sheet') && screen === 'draw';
    document.body.className = screen + (wasSheet ? ' sheet' : '') + (judge.length ? ' spoken' : '') + (me && me.host ? ' ishost' : '') + (me && !['lobby', 'final'].includes(P) ? ' playing' : '');
    if (!me) return paintJoin();
    document.documentElement.style.setProperty('--me', mine ? a.colour : me.colour);
    paintMe();
    if (screen === 'lobby') {
      const n = S.players.filter(p => p.on).length, h = S.players.find(p => p.host);
      $('lobbyline').textContent = me.host ? `You’re in, ${me.name}!` : `You’re in, ${me.name}! Waiting for ${h ? h.name : 'the host'} to start.`;
      const dev = S.settings.devices, count = t => S.players.filter(p => p.on && p.team === t).length, short = teams ? Math.min(count(0), count(1)) < 2 : n < 2;
      $('start').disabled = short; $('start').textContent = !short ? 'Start the game' : teams ? 'Teams need two players each' : dev === 'one' ? 'Add another player' : 'Waiting for another player';
      document.querySelectorAll('#devices button').forEach(b => b.classList.toggle('on', b.dataset.d === dev));
      document.querySelectorAll('#solo button').forEach(b => b.classList.toggle('on', (b.dataset.m === '1') === teams));
      $('devline').textContent = { own: 'Everyone draws and guesses on their own.', one: 'Pass it to whoever is drawing. Everyone else shouts.', mix: 'People with phones type. People sharing one shout.' }[dev];
      $('sharing').style.display = dev === 'mix' || (dev === 'one' && me.host) ? '' : 'none';
      $('sharers').innerHTML = folk(sharers.map(p => p.id), 'happy'); paintAdd();
      $('sidesbox').style.display = teams ? '' : 'none';
      $('sides').innerHTML = teams ? [0, 1].map(t => `<div><strong>${T.teams[t].n}</strong>${S.players.filter(p => p.team === t).map(p => `<button type="button" data-id="${p.id}" style="background:${T.teams[t].bg}">${esc(p.name)}</button>`).join('')}</div>`).join('') : '';
      Object.keys(OPTS).forEach(k => document.querySelectorAll(`[data-set="${k}"] button`).forEach(b => b.classList.toggle('on', Number(b.dataset.v) === S.settings[k])));
      const r = S.settings.rounds, other = custom || ![1, 3, 5].includes(r);
      document.querySelectorAll('#rounds button').forEach(b => b.classList.toggle('on', other ? b.dataset.v === 'custom' : Number(b.dataset.v) === r));
      $('stepper').style.display = other ? '' : 'none'; $('count').textContent = r; $('less').disabled = r <= 1; $('more').disabled = r >= 20;
      const each = teams ? 2 * Math.max(count(0), count(1)) : n; $('turns').textContent = n > 1 ? `(${r * each} drawings in all)` : '';
      switches.forEach(box => box.querySelectorAll('button').forEach(b => b.classList.toggle('on', (b.dataset.p === '1') === S.settings[box.dataset.yes])));
      if (S.packs) {
        const on = S.settings.packs; $('packn').textContent = on.length === S.packs.length ? '(a mix of everything)' : '';
        $('packs').innerHTML = S.packs.map(k => `<button type="button" data-k="${k.id}" class="${on.includes(k.id) ? 'on' : ''}" aria-pressed="${on.includes(k.id)}">${esc(k.name)}</button>`).join('');
      }
      document.querySelectorAll('#themes button').forEach(b => b.classList.toggle('on', b.dataset.k === S.settings.theme));
      if (S.familyWords && !wordsTouched) $('words').value = S.familyWords.join('\n');
      if (S.filter && !filterTouched) { $('fadd').value = S.filter.add; $('fallow').value = S.filter.allow; }
      $('filterbox').style.display = S.settings.clean ? '' : 'none';
      $('kick').innerHTML = S.players.filter(p => p.id !== me.id).map(p => `<button type="button" data-id="${p.id}">${esc(p.name)}</button>`).join('') || '<p>Nobody else is here yet.</p>';
    }
    if (screen === 'pass') { $('passface').innerHTML = T.character(a.icon, T.mix(a.colour, '#FFFFFF', .45), 'think'); $('passline').textContent = a.id === me.id && !sharers.length ? 'Your turn' : `Pass it to ${a.name}`; $('ready').textContent = `I’m ${a.name}, I’m ready`; }
    if (screen === 'judge') {
      $('jword').textContent = S.word; $('jfolk').innerHTML = folk(judge);
      $('jline').textContent = P === 'steal' ? `Did ${T.teams[1 - a.team].n} steal it? One guess only.` : 'Tap the first person to get it';
      $('nobody').textContent = P === 'steal' ? 'They got it wrong' : 'Nobody got it';
    }
    if (screen === 'pick') $('choices').innerHTML = S.choices.map((c, i) => `<button data-i="${i}">${esc(c.word)}<small>${{ easy: 'Short', medium: 'Longer', hard: 'Double', phrase: 'Silly', family: 'Family' }[c.level]}<br>${c.worth} points</small></button>`).join('');
    if (screen === 'draw') $('word').textContent = S.word;
    if (screen === 'guess') $('hint').textContent = S.blanks;
    if (screen === 'idle') {
      const win = S.right && S.right[0], winner = win && S.players.find(p => p.id === win.id);
      let big = '', sub = '', btn = '';
      const rank = S.players.filter(p => p.score > me.score).length;
      if (P === 'pick') { big = `${a ? a.name : 'Someone'} is choosing what to draw`; sub = 'Tap your character to pull a face on the telly.'; }
      if (P === 'pass') { big = `${a ? a.name : 'Someone'} is up next`; sub = 'Tap your character to pull a face on the telly.'; }
      if (teams && !mine && a && ['draw', 'last', 'steal'].includes(P)) { const ours = me.team === a.team; big = P === 'steal' ? 'They’re trying to steal it' : ours ? 'Help your team' : `${T.teams[a.team].n} is guessing`; sub = P === 'steal' ? 'Keep a straight face.' : 'Get ready to steal it if they can’t.'; }
      else if (P === 'draw' || P === 'last' || P === 'steal') { big = mine ? 'Pen down. Look innocent.' : `You got it! ${S.word}`; sub = mine ? 'Watch the telly and try not to help.' : `That’s ${me.gain} points. No telling.`; }
      if (P === 'reveal') { big = me.gain ? `+${me.gain} points` : S.burnt || 'Nothing that time'; sub = S.word ? `It was ${S.word}.` : S.note; if (S.settings.devices !== 'own' && winner) big = `${winner.name} ${win.steal ? 'stole' : 'got'} it! +${win.pts}`; if (me.host || mine) btn = 'Next turn'; }
      if (P === 'final') { big = rank ? `You came ${['', '2nd', '3rd'][rank] || rank + 1 + 'th'}` : 'You won! You absolute crumpet.'; sub = `${me.score} points`;
        if (teams) { const d = S.teams[me.team] - S.teams[1 - me.team]; big = !d ? 'It’s a draw!' : sharers.length ? `${T.teams[d > 0 ? me.team : 1 - me.team].n} wins!` : d > 0 ? 'Your team won!' : 'Your team lost. Blame the others.'; sub = T.teams.map((t, i) => `${t.n} ${S.teams[i]}`).join(', '); }
        else if (sharers.length) { const t = S.players.slice().sort((x, y) => y.score - x.score); big = t[0].score === t[1].score ? 'It’s a draw!' : `${t[0].name} wins!`; sub = `${t[0].score} points`; }
        if (me.host) btn = 'Play again'; }
      const prizes = P === 'final' && S.awards ? [me, ...sharers].filter(p => S.awards[p.id]) : [];
      $('award').innerHTML = prizes.map(p => `<div><span>${sharers.length ? esc(p.name) : 'Your award'}</span><strong>${esc(S.awards[p.id].title)}</strong><p>${esc(S.awards[p.id].detail)}</p></div>`).join('');
      const others = P === 'reveal' && mine && win ? judge.filter(id => id !== win.id) : [];
      $('fix').style.display = others.length ? '' : 'none'; $('ffolk').innerHTML = folk(others, 'happy');
      $('idleline').textContent = big; $('idlesub').textContent = sub; $('next').style.display = btn ? '' : 'none'; $('next').textContent = btn;
    }
    tick();
  }
  let lastSec = 0;
  function tick() {
    const s = Math.ceil(Math.max(0, endsAt - Date.now()) / 1000), hurry = S && ((S.phase === 'draw' && screen === 'draw') || ((S.phase === 'last' || S.phase === 'steal') && (screen === 'guess' || screen === 'judge'))) && s <= 10 && s > 0;
    document.body.classList.toggle('hurry', !!hurry);
    // The artist is looking down, so their own phone does the ticking too.
    if (s !== lastSec && (screen === 'draw' || screen === 'judge')) { if (hurry) { window.Sfx.play('tick', s); if (navigator.vibrate) navigator.vibrate(30); } else if (s === 30) window.Sfx.play('chime'); }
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
      if (m.t === 'added') { $('addname').value = ''; addIcon = addColour = ''; $('hostmsg').textContent = ''; }
      if (m.t === 'nope' && screen === 'lobby') { $('hostmsg').textContent = m.why; $('hostmsg').scrollIntoView({ block: 'center' }); }
      else if (m.t === 'nope') { $('joinerr').textContent = m.why; $('joinerr').scrollIntoView({ block: 'center' }); }
      if (m.t === 'canvas') { peek.load(m.strokes); pad.load(JSON.parse(JSON.stringify(m.strokes))); }
      if (m.t === 'pts') peek.add(m);
      if (m.t === 'undo') peek.undo();
      if (m.t === 'saved') { wordsTouched = false; $('savewords').textContent = `Saved ${m.n} word${m.n === 1 ? '' : 's'}`; }
      if (m.t === 'filtered') { filterTouched = false; $('savefilter').textContent = 'Saved'; }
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
