// Every sound is made on the spot, so there are no files to load. Shared by the telly and the phones.
(function () {
  var ac = null, out = null, level = 1, scratch = null, filter = null, hiss = null;
  function unlock() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)(); setup(ac);
      }
      if (ac.state === 'suspended') ac.resume();
    } catch (e) { ac = null; }
  }
  function setup(ctx) {
    ac = ctx; out = ac.createGain(); out.gain.value = level;
    var squash = ac.createDynamicsCompressor(); out.connect(squash); squash.connect(ac.destination);
    hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    var d = hiss.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // The pen: noise that only opens up while strokes are arriving
    var n = ac.createBufferSource(); n.buffer = hiss; n.loop = true;
    filter = ac.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 2400; filter.Q.value = 1.4;
    scratch = ac.createGain(); scratch.gain.value = 0;
    n.connect(filter); filter.connect(scratch); scratch.connect(out); n.start();
  }
  // f: pitch, at: when, len: seconds, to: slide to this pitch
  function tone(f, at, len, type, vol, to) {
    var o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + at;
    o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(vol || .2, t + .012); v.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(v); v.connect(out); o.start(t); o.stop(t + len + .02);
  }
  function noise(at, len, f, vol, to) {
    var n = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain(), t = ac.currentTime + at;
    n.buffer = hiss; n.loop = true; b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len); b.Q.value = .8;
    v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.0001, t + len);
    n.connect(b); b.connect(v); v.connect(out); n.start(t); n.stop(t + len + .02);
  }
  function horn(f, at, len, vol) { tone(f, at, len, 'sawtooth', vol || .1); tone(f * 1.005, at, len, 'square', (vol || .1) * .5); tone(f / 2, at, len, 'triangle', (vol || .1) * 1.2); }
  var S = {
    // Each player joins with their own little tune
    join: function (n) { var b = [392, 440, 494, 523, 587, 659][(n || 0) % 6]; tone(b * .6, 0, .12, 'sine', .3, b * 1.6); tone(b * 1.25, .12, .12, 'triangle', .22); tone(b * 1.5, .22, .25, 'triangle', .22); },
    leave: function () { tone(520, 0, .16, 'triangle', .18, 390); tone(350, .16, .3, 'triangle', .18, 200); },
    start: function () { [392, 523, 659, 784].forEach(function (f, i) { horn(f, i * .11, .16); }); horn(1047, .46, .5); noise(.46, .4, 6000, .12); },
    think: function () { tone(330, 0, .18, 'sine', .2); tone(415, .2, .18, 'sine', .2); tone(370, .4, .35, 'sine', .2); },
    pen: function () { noise(0, .05, 900, .3); tone(700, .04, .1, 'sine', .25, 1100); },
    down: function () { noise(0, .04, 500, .5); tone(1568, .05, .6, 'sine', .22); tone(2349, .05, .5, 'sine', .08); },
    wrong: function () { [function () { tone(240, 0, .26, 'square', .2, 110); }, function () { tone(180, 0, .12, 'sawtooth', .24); tone(140, .14, .22, 'sawtooth', .24); }, function () { tone(300, 0, .28, 'sine', .28, 90); tone(150, .1, .2, 'sine', .2, 320); }][Math.floor(Math.random() * 3)](); },
    close: function () { tone(440, 0, .35, 'sine', .25, 700); tone(700, .35, .25, 'sine', .2, 560); },
    got: function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, i * .07, .22, 'triangle', .2); }); tone(3136, .3, .4, 'sine', .06); },
    chime: function () { tone(988, 0, .3, 'sine', .2); tone(784, .18, .4, 'sine', .2); },
    tick: function (sec) { tone(sec <= 5 ? 1320 : 880, 0, .07, 'square', .15); if (sec <= 5) tone(1320, .5, .06, 'square', .12); },
    reveal: function () { noise(0, .06, 400, .6); tone(200, 0, .14, 'sine', .4, 600); horn(523, .16, .14); horn(659, .3, .14); horn(784, .44, .5); },
    burnt: function () { noise(0, 1.8, 5200, .14, 1800); [[311, 0], [294, .34], [277, .68]].forEach(function (n) { horn(n[0], n[1], .3, .11); }); tone(262, 1.02, 1, 'sawtooth', .12, 196); tone(131, 1.02, 1, 'triangle', .2, 98); },
    win: function () {
      for (var i = 0; i < 16; i++) noise(i * .05, .05, 300, .08 + i * .015);
      [[523, .85, .13], [523, 1, .13], [523, 1.15, .13], [659, 1.3, .3], [523, 1.62, .2], [659, 1.84, .2], [784, 2.06, .9]].forEach(function (n) { horn(n[0], n[1], n[2], .13); horn(n[0] * 1.26, n[1], n[2], .06); });
      noise(2.06, .9, 6000, .16); [1047, 1319, 1568, 2093].forEach(function (f, i) { tone(f, 2.3 + i * .09, .4, 'triangle', .1); });
    },
    steal: function () { for (var i = 0; i < 6; i++) tone(i % 2 ? 622 : 494, i * .11, .1, 'sawtooth', .13); tone(740, .68, .35, 'sawtooth', .14); },
    squeak: function () { tone(700, 0, .09, 'sine', .22, 1500); tone(1500, .09, .1, 'sine', .18, 900); }
  };
  window.Sfx = {
    names: Object.keys(S), unlock: unlock, setup: setup,
    volume: function (v) { level = v; if (out) out.gain.value = v; },
    play: function (name, arg) { if (ac && level && S[name]) S[name](arg); },
    scribble: function () {
      if (!ac || !level) return;
      var t = ac.currentTime; filter.frequency.setTargetAtTime(1700 + Math.random() * 1900, t, .02);
      scratch.gain.cancelScheduledValues(t); scratch.gain.setTargetAtTime(.13, t, .01); scratch.gain.setTargetAtTime(0, t + .07, .035);
    }
  };
})();
