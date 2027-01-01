// Draws strokes on a canvas. Shared by the telly and the phones.
(function () {
  function Pad(canvas) { this.c = canvas; this.x = canvas.getContext('2d'); this.strokes = []; }
  Pad.prototype.piece = function (s, from) {
    var x = this.x, p = s.p, k = this.c.width / 1000, n = p.length / 2;
    if (!n) return;
    x.globalCompositeOperation = s.e ? 'destination-out' : 'source-over';
    x.strokeStyle = x.fillStyle = s.c; x.lineWidth = s.w * k; x.lineCap = x.lineJoin = 'round';
    if (n === 1) { x.beginPath(); x.arc(p[0] * k, p[1] * k, s.w * k / 2, 0, 7); x.fill(); return; }
    x.beginPath();
    var i = Math.max(1, from);
    // Curve through the midpoints so fast scribbles stay smooth.
    if (i === 1) x.moveTo(p[0] * k, p[1] * k);
    else x.moveTo((p[2 * i - 4] + p[2 * i - 2]) / 2 * k, (p[2 * i - 3] + p[2 * i - 1]) / 2 * k);
    for (; i < n; i++) {
      var ax = p[2 * i - 2], ay = p[2 * i - 1];
      x.quadraticCurveTo(ax * k, ay * k, (ax + p[2 * i]) / 2 * k, (ay + p[2 * i + 1]) / 2 * k);
    }
    x.lineTo(p[2 * n - 2] * k, p[2 * n - 1] * k);
    x.stroke();
  };
  Pad.prototype.add = function (m) {
    var s = this.strokes[this.strokes.length - 1];
    if (m.start || !s) { s = { c: m.c, w: m.w, e: m.e, p: [] }; this.strokes.push(s); }
    var from = s.p.length / 2;
    for (var i = 0; i < m.p.length; i++) s.p.push(m.p[i]);
    this.piece(s, from);
  };
  Pad.prototype.load = function (list) { this.strokes = list || []; this.redraw(); };
  Pad.prototype.undo = function () { this.strokes.pop(); this.redraw(); };
  Pad.prototype.redraw = function () {
    this.x.globalCompositeOperation = 'source-over';
    this.x.clearRect(0, 0, this.c.width, this.c.height);
    for (var i = 0; i < this.strokes.length; i++) this.piece(this.strokes[i], 1);
  };
  window.Pad = Pad;
})();
