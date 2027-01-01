(function () {
  var T = window.Toast, esc = T.esc, S = null, endsAt = 0, faces = {}, seen = {}, lastFeed = 0, lastPhase = '', was = {}, items = [], shownItem = 0, galleryTimer = null;
  function $(id) { return document.getElementById(id); }
  var pad = new window.Pad($('ink')), art = new window.Pad($('art'));
  Array.prototype.forEach.call(document.querySelectorAll('.bread'), function (b) { b.innerHTML = T.slice(); });
  var crust = document.querySelector('#board .crust');
  function fit() { var k = Math.min(innerWidth / 1920, innerHeight / 1080); $('stage').style.transform = 'scale(' + k + ')'; }
  addEventListener('resize', fit); fit();

  var X = window.Sfx;
  function wake() {
    X.unlock();
    var d = document.documentElement, f = d.requestFullscreen || d.webkitRequestFullscreen;
    if (f && !document.fullscreenElement) { try { var r = f.call(d); if (r && r.catch) r.catch(function () {}); } catch (e) { /* not allowed */ } }
    document.body.classList.add('sound'); X.play('join', 3);
  }
  addEventListener('click', wake); addEventListener('keydown', function (e) { if (e.keyCode === 13) wake(); });

  function by(id) { return S.players.filter(function (p) { return p.id === id; })[0] || { id: '', name: 'Someone', icon: 'toaster', colour: '#D5D8E2', score: 0 }; }
  function mood(p) {
    if (!p.on) return 'sleep';
    if (faces[p.id]) return faces[p.id];
    if (S.phase === 'pick' && p.id === S.artist) return 'think';
    if (S.phase === 'reveal') return p.gain ? 'joy' : 'dead';
    if (S.phase === 'last' && !p.got && p.id !== S.artist) return 'shock';
    return p.got ? 'smug' : 'happy';
  }
  function setFace(id, m, ms) { faces[id] = m; clearTimeout(setFace[id]); paintPeople(); setFace[id] = setTimeout(function () { delete faces[id]; paintPeople(); }, ms || 1600); }
  function boing(id) { Array.prototype.forEach.call(document.querySelectorAll('[data-id="' + id + '"]'), function (n) { n.classList.remove('boing'); void n.offsetWidth; n.classList.add('boing'); }); }
  // Somebody is always winking
  setInterval(function () {
    if (!S) return;
    var on = S.players.filter(function (p) { return p.on && !faces[p.id]; });
    if (on.length && Math.random() < .7) setFace(on[Math.floor(Math.random() * on.length)].id, Math.random() < .7 ? 'wink' : 'smug', 800);
    if (S.phase === 'lobby') { mascot(['wink', 'joy', 'shock', 'love', 'think'][Math.floor(Math.random() * 5)]); setTimeout(function () { mascot('happy'); }, 1100); }
  }, 2600);
  function mascot(m) { $('mascot').innerHTML = T.character('toaster', T.themes[S ? S.settings.theme : 'jam'].pop, m); }

  function paintPeople() {
    if (!S) return;
    if (S.phase === 'lobby') {
      var h = S.players.map(function (p) {
        var fresh = !seen[p.id]; if (fresh) { seen[p.id] = 1; X.play('join', T.icons.indexOf(p.icon)); }
        return '<div class="guest' + (fresh ? ' new' : '') + '" data-id="' + p.id + '">' + T.character(p.icon, p.colour, mood(p)) + '<span class="tag">' + esc(p.name) + '</span></div>';
      }).join('');
      $('crowd').className = S.players.length < 5 ? 'few' : S.players.length < 6 ? 'five' : S.players.length < 11 ? 'some' : '';
      $('crowd').innerHTML = h || '<p class="empty">The kitchen is empty. First one in is in charge.</p>';
    } else if (S.phase !== 'final') {
      var top = S.players.slice().sort(function (a, b) { return b.score - a.score; });
      $('scores').className = top.length < 5 ? 'four' : top.length < 6 ? 'five' : top.length < 9 ? 'eight' : '';
      $('scores').innerHTML = top.map(function (p) {
        var badge = p.id === S.artist ? mark('M4 26L7 17 18 4 24 9 13 22Z') : p.got ? mark('M4 16L11 23 24 7') : '';
        if (S.phase === 'reveal') badge = p.gain ? '+' + p.gain : '';
        return '<div class="pl face' + (p.on ? '' : ' off') + '" data-id="' + p.id + '">' + T.character(p.icon, p.colour, mood(p)) + (badge ? '<em>' + badge + '</em>' : '') + '<span>' + esc(p.name) + '</span><strong>' + p.score + '</strong></div>';
      }).join('');
    }
  }
  function mark(d) { return '<svg class="mark" viewBox="0 0 28 30"><path d="' + d + '" fill="none" stroke="#2A1238" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>'; }
  function slots(b) {
    return b.split(' ').map(function (w) {
      return '<b>' + w.split('').map(function (c) { return c === '_' ? '<i></i>' : '<i' + (/[a-z0-9]/i.test(c) ? '' : ' class="p"') + '>' + esc(c) + '</i>'; }).join('') + '</b>';
    }).join(' ');
  }
  function paint() {
    var th = T.themes[S.settings.theme], r = document.documentElement.style, a = by(S.artist), P = S.phase;
    r.setProperty('--bg', th.bg); r.setProperty('--alt', th.alt); r.setProperty('--pop', th.pop); r.setProperty('--on', th.on || '#fff');
    var lost = document.body.classList.contains('lost'), snd = document.body.classList.contains('sound');
    document.body.className = (P === 'lobby' || P === 'final' ? P : 'game ' + P) + (P === 'reveal' && S.burnt ? ' burnt' : '') + (lost ? ' lost' : '') + (snd ? ' sound' : '');
    X.volume([0, .4, 1][S.settings.sound]);
    S.players.forEach(function (p) { if (was[p.id] === true && !p.on) X.play('leave'); was[p.id] = p.on; });
    if (P !== lastPhase) {
      if (lastPhase === 'lobby') X.play('start');
      else if (P === 'pick') X.play('think');
      if (P === 'draw') X.play('pen');
      if (P === 'last') X.play('down');
      if (P === 'reveal' && S.word) X.play(S.burnt ? 'burnt' : 'reveal');
      if (P === 'final') X.play('win');
      if (P === 'lobby') { seen = {}; mascot('happy'); }
      lastPhase = P;
    }
    if (P === 'lobby') mascot('happy');
    if (P === 'final') podium();
    if (P !== 'lobby' && P !== 'final') {
      var line = { pick: 'is choosing what to draw', draw: 'is drawing', last: 'has put the pen down', reveal: 'drew that' }[P];
      var sub = { pick: 'Round ' + S.round + ' of ' + S.settings.rounds, draw: 'Type your guess. Early ones score more.', last: 'Last chance! Get your guesses in.', reveal: S.note || (S.burnt ? 'Nobody got it. Not one of you.' : 'Worth ' + a.gain + ' to the artist') }[P];
      $('who').innerHTML = T.character(a.icon, a.colour, P === 'pick' ? 'think' : P === 'reveal' ? (a.gain ? 'joy' : 'dead') : 'happy') + '<div>' + esc(a.name) + ' ' + line + '<small>' + esc(sub) + '</small></div>';
      var ans = $('answer'), txt = P === 'reveal' ? (S.word ? 'It was ' + S.word : 'No drawing this time') : S.blanks;
      ans.style.display = P === 'pick' ? 'none' : ''; ans.className = txt.length > 20 ? 'long' : '';
      ans.innerHTML = P === 'reveal' ? esc(txt) : slots(txt);
      $('cover').className = P === 'pick' ? 'on' : '';
      if (P === 'pick') $('cover').innerHTML = '<span>' + esc(a.name) + ', check your screen</span>'; if (P === 'pick') squeeze($('cover'), 84, 640, 420);
      if (P === 'reveal') {
        $('feed').innerHTML = S.wrong.length ? '<h3>Close, but also not at all</h3>' + S.wrong.map(function (w) { return '<p style="background:' + by(w.id).colour + '">' + esc(w.text) + '</p>'; }).join('') : '';
      } else {
        $('feed').innerHTML = S.feed.map(function (f) {
          var p = by(f.id), isNew = f.n > lastFeed;
          if (isNew) { if (f.kind === 'got') { X.play('got'); faces[p.id] = 'joy'; setTimeout(function () { delete faces[p.id]; paintPeople(); }, 2500); } else X.play(f.kind); }
          var words = f.kind === 'got' ? esc(p.name) + ' got it!' : f.kind === 'close' ? esc(p.name) + ' is so close' : esc(f.text);
          return '<p class="' + f.kind + (isNew ? ' new' : '') + '" style="background:' + p.colour + '">' + words + '</p>';
        }).join('');
        if (S.feed.length) lastFeed = S.feed[S.feed.length - 1].n;
      }
    }
    var burn = $('burn'), words = S.burnt || ''; if (burn.textContent !== words) { burn.innerHTML = '<span>' + esc(words) + '</span>'; squeeze(burn, 190, 660, 540); }
    // A way back in for anyone who has swiped the page away
    var gone = S.players.filter(function (p) { return !p.on; }).map(function (p) { return p.name; });
    $('back').className = P !== 'reveal' && (gone.length || P === 'pick') ? 'on' : '';
    $('backline').textContent = gone.length ? gone.join(' and ') + ' dropped out. Scan to get back in.' : 'Late to the party? Scan to join in.';
    paintPeople(); tick();
  }
  // Shrink the text until it fits the toast, whatever it says
  function squeeze(box, size, w, h) {
    var t = box.querySelector('span');
    if (!t) return;
    do { box.style.fontSize = size + 'px'; size -= 4; } while (size > 30 && (t.scrollWidth > w || t.offsetWidth > w || t.offsetHeight > h));
  }
  function podium() {
    var top = S.players.slice().sort(function (a, b) { return b.score - a.score; });
    if (!top.length) return;
    var best = top.filter(function (p) { return p.score === top[0].score; }), draw = best.length > 1, rest = top.slice(1);
    $('podium').className = top.length > 5 ? 'full' : '';
    function award(p) { var a = (S.awards || {})[p.id]; return a ? '<em>' + esc(a.title) + '</em><small>' + esc(a.detail) + '</small>' : ''; }
    $('podium').innerHTML = '<h2>' + (draw ? 'It’s a draw!' : esc(top[0].name) + ' is the toast of the town') + '</h2><div class="first">' + T.character(top[0].icon, top[0].colour, 'love') + '<p>' + (draw ? best.map(function (p) { return esc(p.name); }).join(' & ') + '<br>' : '') + top[0].score + ' points' + award(top[0]) + '</p></div><ol>' +
      rest.map(function (p, i) { return '<li>' + T.character(p.icon, p.colour, i === rest.length - 1 && rest.length > 1 ? 'dead' : 'happy') + '<div><span>' + esc(p.name) + '<b>' + p.score + '</b></span>' + award(p) + '</div></li>'; }).join('') + '</ol>';
  }
  function gallery(list) {
    items = list || []; shownItem = 0; clearInterval(galleryTimer);
    $('gallery').style.display = items.length ? '' : 'none';
    function next() { var g = items[shownItem++ % items.length]; art.load(g.strokes); $('caption').innerHTML = esc(g.word) + '<small>by ' + esc(g.artist) + '</small>'; }
    if (items.length) { next(); galleryTimer = setInterval(next, 4500); }
  }

  var lastSec = -1;
  function tick() {
    if (!S) return;
    var P = S.phase, left = Math.max(0, endsAt - Date.now()), sec = Math.ceil(left / 1000), f = S.total ? 1 - left / S.total : 0;
    $('clock').textContent = sec; $('clock').style.display = S.total && P !== 'reveal' ? '' : 'none';
    var hurry = (P === 'last' || P === 'draw') && sec <= 10;
    $('clock').className = hurry ? 'hurry' : ''; $('smoke').className = (hurry && P === 'last') || (P === 'reveal' && S.burnt) ? 'on' : '';
    if (sec !== lastSec && sec > 0) { if (hurry) X.play('tick', sec); else if (sec === 30 && P === 'draw') X.play('chime'); }
    lastSec = sec;
    // The bread is the timer: golden when drawing stops, charcoal when time is up.
    if (crust) { if (P === 'pick') crust.style.fill = T.burn(0); if (P === 'draw') crust.style.fill = T.burn(f * .45); if (P === 'last') crust.style.fill = T.burn(.45 + f * .55); if (P === 'reveal' && S.burnt) crust.style.fill = T.burn(1); }
  }
  setInterval(tick, 200);

  // Wi-Fi can die without telling anyone, so keep asking if the server is still there.
  var ws, heard = 0;
  setInterval(function () {
    if (!ws || ws.readyState !== 1) return;
    if (Date.now() - heard < 12000) return ws.send('{"t":"ping"}');
    ws.onmessage = ws.onclose = null; ws.close(); document.body.classList.add('lost'); connect();
  }, 4000);
  function connect() {
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
    ws.onopen = function () { heard = Date.now(); document.body.classList.remove('lost'); ws.send('{"t":"tv"}'); };
    ws.onclose = function () { document.body.classList.add('lost'); setTimeout(connect, 1500); };
    ws.onmessage = function (e) {
      heard = Date.now();
      var m = JSON.parse(e.data);
      if (m.t === 'state') { S = m; endsAt = Date.now() + m.left; paint(); }
      if (m.t === 'canvas') pad.load(m.strokes);
      if (m.t === 'pts') { pad.add(m); X.scribble(); }
      if (m.t === 'undo') pad.undo();
      if (m.t === 'gallery') gallery(m.items);
      if (m.t === 'face' && S) { setFace(m.id, ['wink', 'joy', 'shock', 'smug', 'love', 'dead'][Math.floor(Math.random() * 6)]); boing(m.id); X.play('squeak'); }
    };
  }
  connect();
  var x = new XMLHttpRequest(); x.open('GET', '/join-url'); x.onload = function () {
    if (!x.responseText) { document.body.classList.add('nolan'); $('url').innerHTML = '<span>Phones can’t reach “localhost”. Open this page with your computer’s network address instead.</span>'; return; }
    $('url').innerHTML = '<span>' + esc(x.responseText.replace(/^https?:\/\//, '').replace(/\/$/, '')) + '</span>'; }; x.send();
})();
