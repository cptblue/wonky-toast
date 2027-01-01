// All the characters, drawn in code. Every one takes a colour and an expression.
// Written in older JavaScript on purpose: Samsung TV browsers can be years behind.
(function () {
  var INK = '#2A1238';
  function mix(hex, to, amt) {
    var a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16), out = '#';
    [16, 8, 0].forEach(function (s) {
      var x = (a >> s) & 255, y = (b >> s) & 255;
      out += ('0' + Math.round(x + (y - x) * amt).toString(16)).slice(-2);
    });
    return out;
  }
  function eyeDot(x, y, r) {
    return '<g class="eye"><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + INK + '"/><circle cx="' + (x - r * .32) + '" cy="' + (y - r * .36) + '" r="' + r * .36 + '" fill="#fff"/><circle cx="' + (x + r * .34) + '" cy="' + (y + r * .34) + '" r="' + r * .17 + '" fill="#fff"/></g>';
  }
  function line(d, w, fill) { return '<path d="' + d + '" fill="' + (fill || 'none') + '" stroke="' + INK + '" stroke-width="' + (w || 6) + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function heart(x, y) { return '<path transform="translate(' + x + ' ' + y + ')" d="M0 12C-16 0-12-12-5-12-2-12 0-9 0-7 0-9 2-12 5-12 12-12 16 0 0 12Z" fill="#FF2E63" stroke="' + INK + '" stroke-width="4"/>'; }

  // Expressions are drawn around 0,0 then placed on each body.
  var FACES = {
    happy: function () { return eyeDot(-24, 0, 10) + eyeDot(24, 0, 10) + line('M-10 11Q-5 19 0 12Q5 19 10 11', 5); },
    wink: function () { return eyeDot(-24, 0, 10) + line('M14 2Q24-9 34 2', 6) + '<path d="M-2 18Q-2 30 6 30 14 29 13 15Z" fill="#FF5C7A" stroke="' + INK + '" stroke-width="4"/>' + line('M-12 12Q2 23 15 11', 5); },
    shock: function () { return '<circle cx="-25" cy="-2" r="14" fill="#fff" stroke="' + INK + '" stroke-width="5"/><circle cx="25" cy="-2" r="14" fill="#fff" stroke="' + INK + '" stroke-width="5"/><circle cx="-25" cy="-2" r="4" fill="' + INK + '"/><circle cx="25" cy="-2" r="4" fill="' + INK + '"/><ellipse cx="0" cy="23" rx="7" ry="9" fill="' + INK + '"/>'; },
    smug: function () { return '<path d="M-35-3H-13A11 11 0 0 1-35-3Z M13-3H35A11 11 0 0 1 13-3Z" fill="' + INK + '"/>' + line('M-37-4H-11M11-4H37', 6) + line('M-4 17Q8 20 15 9', 5); },
    love: function () { return heart(-25, 0) + heart(25, 0) + '<path d="M-11 13H11Q9 28 0 28T-11 13Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>'; },
    dead: function () { return line('M-32-8L-17 7M-17-8L-32 7M17-8L32 7M32-8L17 7', 6) + line('M-13 19Q-8 12-3 19T7 19T15 17', 5); },
    think: function () { return '<circle cx="-24" cy="0" r="12" fill="#fff" stroke="' + INK + '" stroke-width="5"/><circle cx="24" cy="0" r="12" fill="#fff" stroke="' + INK + '" stroke-width="5"/><circle cx="-20" cy="-4" r="5" fill="' + INK + '"/><circle cx="28" cy="-4" r="5" fill="' + INK + '"/>' + line('M-4 20H10', 5); },
    sleep: function () { return line('M-34 0Q-24 9-14 0M14 0Q24 9 34 0', 6) + '<ellipse cx="0" cy="17" rx="5" ry="4" fill="' + INK + '"/>'; },
    joy: function () { return line('M-34 4Q-24-10-14 4M14 4Q24-10 34 4', 6) + '<path d="M-14 11H14Q12 30 0 30T-14 11Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/><path d="M-6 26Q0 19 7 26 3 29 0 29T-6 26Z" fill="#FF5C7A"/>'; }
  };

  // Each body: art, then where the face goes and how big it is.
  var S = ' stroke="' + INK + '" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"';
  var legs = function (a, b, y) { return '<path d="M' + a + ' ' + y + 'v16h-9M' + b + ' ' + y + 'v16h9" fill="none"' + S + '/>'; };
  var BODIES = {
    toaster: { n: 'Toaster', f: [96, 118, 1], d: function (c, k, l) {
      return '<path d="M62 62V34Q50 20 66 16H118Q134 20 122 34V62Z" fill="#F2B45A"' + S + '/><path d="M73 56V36Q68 28 76 27H108Q116 28 111 36V56Z" fill="#FFE3A8"/>' + legs(58, 134, 168) +
        '<path d="M24 92Q24 58 58 58H134Q168 58 168 92V156Q168 170 154 170H38Q24 170 24 156Z" fill="' + c + '"' + S + '/><path d="M38 92Q38 72 58 71" fill="none" stroke="' + l + '" stroke-width="8" stroke-linecap="round"/><path d="M28 156H164" stroke="' + k + '" stroke-width="10"/><path d="M168 96H186V112H168" fill="' + INK + '"' + S + '/>'; } },
    teabag: { n: 'Teabag', f: [100, 118, 1], d: function (c, k, l) {
      return '<path d="M100 56C100 20 130 44 150 26" fill="none"' + S + '/><path d="M142 8L178 14 172 46 136 40Z" fill="' + c + '"' + S + '/>' + legs(74, 126, 172) + '<path d="M66 54H134L166 84V160Q166 174 152 174H48Q34 174 34 160V84Z" fill="#FFF3DC"' + S + '/><path d="M40 146Q70 136 100 146T160 146V160Q160 168 152 168H48Q40 168 40 160Z" fill="' + c + '"/><path d="M66 54L80 68H120L134 54" fill="none"' + S + '/>'; } },
    sock: { n: 'Odd sock', f: [92, 92, .95], d: function (c, k, l) {
      return '<path d="M44 44H138V108Q140 124 158 130 186 140 180 162 174 182 146 180L78 176Q44 172 44 136Z" fill="' + c + '"' + S + '/><path d="M152 129Q142 152 156 179 176 178 180 162 184 142 158 131Z" fill="' + k + '"' + S + '/><path d="M36 18H146V46H36Z" fill="' + l + '"' + S + '/><path d="M62 20V44M84 20V44M106 20V44M128 20V44" stroke="' + INK + '" stroke-width="4"/><path d="M52 148l14 12M66 148l-14 12" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>'; } },
    bin: { n: 'Wheelie bin', f: [98, 112, 1], d: function (c, k, l) {
      return '<circle cx="146" cy="172" r="15" fill="' + INK + '"/><circle cx="146" cy="172" r="5" fill="#fff"/><path d="M36 64H160L148 178H50Z" fill="' + c + '"' + S + '/><path d="M58 150H142L140 172H60Z" fill="' + k + '"/><g transform="rotate(-9 166 60)"><path d="M26 42Q30 28 48 28H150Q168 28 172 46V60H26Z" fill="' + l + '"' + S + '/><path d="M172 42H188V56H172" fill="none"' + S + '/></g>'; } },
    looroll: { n: 'Loo roll', f: [88, 116, .95], d: function (c, k, l) {
      return '<path d="M150 62V150Q150 164 166 164L184 168V74Z" fill="#fff"' + S + '/><path d="M154 130L182 136M154 146L182 152" stroke="' + c + '" stroke-width="6"/><path d="M26 54V150Q26 176 88 176T150 150V54Z" fill="#FFFDF8"' + S + '/><path d="M30 142Q34 162 88 162T146 142V152Q142 171 88 171T30 152Z" fill="' + c + '"/><ellipse cx="88" cy="54" rx="62" ry="27" fill="#fff"' + S + '/><ellipse cx="88" cy="54" rx="24" ry="10" fill="' + c + '"' + S + '/>'; } },
    pigeon: { n: 'Pigeon', f: [84, 64, .72], beak: 1, d: function (c, k, l) {
      return '<path d="M82 172v16h-12M112 172v16h12" fill="none" stroke="#FF6B4A" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M40 62Q40 20 84 20T128 64Q130 84 150 100L190 132 154 142Q140 176 98 176 46 176 44 128 44 104 42 88Z" fill="' + c + '"' + S + '/><path d="M44 100Q84 122 128 92L134 104Q90 138 45 116Z" fill="' + k + '"/><path d="M94 124Q126 104 158 128 138 160 104 154 92 142 94 124Z" fill="' + l + '"' + S + '/>'; } },
    jelly: { n: 'Jelly', f: [100, 112, 1], d: function (c, k, l) {
      return '<ellipse cx="100" cy="170" rx="88" ry="16" fill="#fff"' + S + '/><path d="M28 164Q34 104 46 78 44 50 66 52 74 30 100 36 126 30 134 52 156 50 154 78 166 104 172 164Q154 178 136 166 118 178 100 166 82 178 64 166 46 178 28 164Z" fill="' + c + '"' + S + '/><path d="M58 78Q60 66 72 66" fill="none" stroke="' + l + '" stroke-width="9" stroke-linecap="round"/><path d="M64 92Q56 120 52 148M136 92Q144 120 148 148" stroke="' + k + '" stroke-width="6" stroke-linecap="round" fill="none"/><circle cx="100" cy="26" r="13" fill="#FF2E63"' + S + '/><path d="M102 14Q106 4 116 4" fill="none"' + S + '/>'; } },
    cone: { n: 'Traffic cone', f: [100, 102, .9], d: function (c, k, l) {
      return '<path d="M82 20H118L156 160H44Z" fill="' + c + '"' + S + '/><path d="M74 50H126L133 74H67Z" fill="#fff"' + S + '/><path d="M53 128H147L154 152H46Z" fill="#fff"' + S + '/><path d="M18 158H182V182H18Z" fill="' + k + '"' + S + '/>'; } },
    cheese: { n: 'Cheese', f: [88, 128, .95], d: function (c, k, l) {
      return '<path d="M18 92L128 30Q176 40 182 92Z" fill="' + l + '"' + S + '/><path d="M18 92H182V166Q182 174 174 174H26Q18 174 18 166Z" fill="' + c + '"' + S + '/><circle cx="156" cy="116" r="11" fill="' + k + '" stroke="' + INK + '" stroke-width="5"/><circle cx="150" cy="158" r="8" fill="' + k + '" stroke="' + INK + '" stroke-width="5"/><ellipse cx="124" cy="62" rx="15" ry="8" fill="' + k + '" stroke="' + INK + '" stroke-width="5"/><path d="M18 150Q28 146 28 158T18 166Z" fill="' + k + '"/>'; } },
    cactus: { n: 'Cactus', f: [100, 82, .86], d: function (c, k, l) {
      return '<path d="M62 104H42Q24 104 24 84V72Q24 62 34 62T44 72V82H62M138 92H156V66Q156 56 166 56T176 66V92Q176 114 156 114H138" fill="' + c + '"' + S + '/><path d="M60 142V56Q60 18 100 18T140 56V142Z" fill="' + c + '"' + S + '/><path d="M76 40v10M124 36v10M78 118v10M122 114v10M100 124v10" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/><path d="M100 20Q84 6 92 2 100 4 100 12 102 2 110 4 116 10 100 20Z" fill="#FF5CA8" stroke="' + INK + '" stroke-width="5"/><path d="M44 138H156L146 184H54Z" fill="#FF8B5C"' + S + '/><path d="M36 130H164V148H36Z" fill="#FFB08C"' + S + '/>'; } },
    egg: { n: 'Fried egg', f: [102, 98, .95], d: function (c, k, l) {
      return '<path d="M28 92Q16 48 58 42 82 10 116 30 158 20 166 62 198 88 176 124 178 166 134 162 106 192 76 168 34 176 30 138 10 120 28 92Z" fill="#FFFDF8"' + S + '/><circle cx="102" cy="102" r="55" fill="' + c + '"' + S + '/><path d="M64 88Q72 66 92 62" fill="none" stroke="' + l + '" stroke-width="9" stroke-linecap="round"/>'; } },
    glove: { n: 'Rubber glove', f: [94, 122, .95], d: function (c, k, l) {
      return '<path d="M44 160V54Q44 42 55 42T66 54V36Q66 22 78 22T90 36V28Q90 14 102 14T114 28V40Q114 28 126 28T138 40V94Q150 76 164 80T172 100L142 146V160Z" fill="' + c + '"' + S + '/><path d="M66 54V86M90 40V84M114 42V84" stroke="' + INK + '" stroke-width="6" stroke-linecap="round"/><path d="M36 156H152V184H36Z" fill="' + l + '"' + S + '/>'; } }
  };

  function character(icon, colour, mood) {
    var b = BODIES[icon] || BODIES.toaster, f = b.f;
    var cheeks = '<ellipse cx="-42" cy="15" rx="9" ry="6" fill="#FF3D6E" opacity=".55"/><ellipse cx="42" cy="15" rx="9" ry="6" fill="#FF3D6E" opacity=".55"/>';
    return '<svg viewBox="-4 -6 208 204" class="chara" aria-hidden="true">' + b.d(colour, mix(colour, INK, .28), mix(colour, '#FFFFFF', .5)) +
      '<g transform="translate(' + f[0] + ' ' + f[1] + ') scale(' + f[2] * (f[2] < .9 ? 1.08 : 1.16) + ')">' + cheeks + (FACES[mood] || FACES.happy)() + (b.beak ? '<path d="M-10-3Q0-10 10-3L0 11Z" fill="#FF8A3D" stroke="' + INK + '" stroke-width="5" stroke-linejoin="round"/>' : '') + '</g></svg>';
  }

  // The bread. Used as the drawing paper, the QR code and the timer.
  var SLICE = 'M70 30Q20 34 22 100 24 140 50 152V930Q50 974 94 974H906Q950 974 950 930V152Q976 140 978 100 980 34 930 30Q500-22 70 30Z';
  // Toasted flecks: little squares of crumb colour, thicker towards the crust. Same pattern every time.
  var slices = 0; // each slice needs its own clip name, or a hidden slice breaks the others
  function flecks(quietMiddle) {
    var seed = 7, sets = { a: '', b: '', c: '', d: '', e: '' };
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    function put(k, x, y, s) { sets[k] += 'M' + x + ' ' + y + 'h' + s + 'v' + s + 'h-' + s + 'z'; }
    for (var i = 0; i < 2600; i++) {
      var x = 8 * Math.floor(rnd() * 117 + 4), y = 8 * Math.floor(rnd() * 113 + 5), big = rnd(), pick = rnd();
      var edge = Math.max(Math.abs(x - 500) / 420, Math.abs(y - 500) / 440);
      if (quietMiddle && edge < .82) continue;
      if (rnd() > .1 + .75 * Math.pow(Math.min(1, edge), 5)) continue;
      put(pick < .36 ? 'a' : pick < .62 ? 'b' : pick < .78 ? 'c' : pick < .9 || edge < .8 ? 'd' : 'e', x, y, big < .72 ? 8 : 16);
    }
    return '<g clip-path="url(#crumbs' + slices + ')" class="flecks"><path d="' + sets.a + '" fill="#FBE6BC"/><path d="' + sets.b + '" fill="#F4D79F"/><path d="' + sets.c + '" fill="#FFFEF8"/><path d="' + sets.d + '" fill="#EBC27F"/><path d="' + sets.e + '" fill="#D9A257"/></g>';
  }
  function slice(quietMiddle) {
    return '<svg viewBox="-16 -16 1032 1016" class="slice" aria-hidden="true"><path class="crust" d="' + SLICE + '" fill="#F0B860" stroke="' + INK + '" stroke-width="16" stroke-linejoin="round"/><clipPath id="crumbs' + (++slices) + '"><path transform="translate(40 40) scale(.92)" d="' + SLICE + '"/></clipPath><path class="crumb" transform="translate(40 40) scale(.92)" d="' + SLICE + '" fill="#FFF6E0"/>' + flecks(quietMiddle) + '</svg>';
  }
  // 0 = barely warm, 1 = charcoal
  function burn(t) {
    var stops = [[0, '#F7CF85'], [.45, '#E29A3C'], [.75, '#A85A20'], [1, '#3B2018']];
    for (var i = 1; i < stops.length; i++) if (t <= stops[i][0]) return mix(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
    return '#3B2018';
  }

  window.Toast = {
    INK: INK, mix: mix, character: character, slice: slice, burn: burn,
    icons: Object.keys(BODIES), iconName: function (i) { return BODIES[i].n; }, moods: Object.keys(FACES),
    colours: ['#FF5C8A', '#FF7A3D', '#FFC928', '#A6DB3A', '#2FCB7A', '#2BD4C4', '#4FB8FF', '#8C9AFF', '#B98AFF', '#FF9BE3', '#E9A36B', '#D5D8E2'],
    esc: function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); },
    themes: {
      jam: { n: 'Jam', bg: '#FF3D72', alt: '#E4215B', pop: '#FFD93B' },
      custard: { n: 'Custard', bg: '#FFC61A', alt: '#F5AE00', pop: '#FF5A4D', on: INK },
      pea: { n: 'Mushy pea', bg: '#35C95F', alt: '#1FAE4A', pop: '#FFE14A', on: INK },
      beans: { n: 'Beans', bg: '#FF6B2C', alt: '#EA5312', pop: '#FFE14A', on: INK },
      blueberry: { n: 'Blueberry', bg: '#4A63FF', alt: '#3449E0', pop: '#FFD93B' },
      grape: { n: 'Grape', bg: '#9747FF', alt: '#7D2BE8', pop: '#5CF0C0' }
    }
  };
})();
