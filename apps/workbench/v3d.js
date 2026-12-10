/* 3D views for the fibre join check page. Needs three.js (global THREE).
   V3D.closeup(canvas) -> { show(i), set(name, value), view(name), zoom(f) }   one join at full scan detail
   V3D.band(canvas)    -> { load(), set(name, value), unroll(t), focus(i), view(name), zoom(f) }   the whole band, with a peel
   Local close-up axes: x = along the gap, y = across the stacked sheets, z = within the sheet (sign flipped so the view is not mirrored). */
(function () {
  "use strict";
  var T = window.THREE;
  var V3D = window.V3D = { ok: !!T };
  if (!T) return;

  /* Hue-wheel colour codes (by depth) keep clear of hues that already mean something: the pink and the green of the join being
     audited and the cyan of the selected strand. A hue asked for is squeezed into what is left of the colour wheel. */
  var FREE = [[0, 0.28], [0.38, 0.46], [0.56, 0.84], [0.93, 1]], FREE_SUM = FREE.reduce(function (a, r) { return a + r[1] - r[0]; }, 0);
  function freeHue(h) {
    var x = (((h % 1) + 1) % 1) * FREE_SUM, i;
    for (i = 0; i < FREE.length; i++) { if (x < FREE[i][1] - FREE[i][0]) return FREE[i][0] + x; x -= FREE[i][1] - FREE[i][0]; }
    return 0;
  }
  function hsl(id) {              // one steady colour per piece id
    // hue, strength and lightness each step through their own range, so neighbours differ in more than hue: dark, pale and vivid mixed
    var h = freeHue(id * 0.61803398875), s = 0.42 + 0.55 * ((id * 0.7548776662) % 1), l = 0.36 + 0.4 * ((id * 0.5698402910) % 1);
    var c = new T.Color(); c.setHSL(h, s, l); return [c.r, c.g, c.b];
  }
  var GREY = [0.46, 0.46, 0.5], FAM = { H: [1, 0.62, 0.11], V: [0.3, 0.49, 1] }, SELECTED = 0x00f0ff, PINK = [1, 0.235, 0.784], GREEN = [0.47, 1, 0.47];

  /* "One per strand" colours: a fixed set of 40 calm colours of mid lightness with no pastels, picked by tools/pick_colours.py to
     be as far apart as the eye can tell (the look of the organisers' fibre renders, measured on their lit faces). They are handed
     out so that strands lying against or across each other get colours that are far apart. Kept out of the set: the pink and
     the green of the join being audited, and the neon cyan of the selected strand. */
  var POOL = ["#966624", "#3072C0", "#007E5A", "#E4968A", "#AEA87E", "#A2A2CC", "#A85454", "#008A9C", "#6C7824", "#5AA8F6", "#726696", "#D89654", "#729C7E", "#C06C48", "#A88A36", "#7884D8", "#4E8A42", "#A88466", "#906654", "#0090C6", "#369084", "#8A845A", "#969C42", "#667854", "#00A278", "#CCA28A", "#7E6C2A", "#90A8F6", "#B47E72", "#E48A60", "#12789C", "#8484AE", "#2A7878", "#606CB4", "#C6A854", "#4E8AD8", "#BA783C", "#C0A278", "#D26C60", "#7E9660"]
    .map(function (h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; });
  function lab(c) {               // sRGB (0-1) to CIE Lab, so "far apart" means far apart to the eye
    var l = c.map(function (v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    var f = function (t) { return t > 0.008856 ? Math.pow(t, 1 / 3) : 7.787 * t + 16 / 116; };
    var x = f((0.4124 * l[0] + 0.3576 * l[1] + 0.1805 * l[2]) / 0.95047), y = f(0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]), z = f((0.0193 * l[0] + 0.1192 * l[1] + 0.9505 * l[2]) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  var ALIKE = (function () {      // how alike two pool colours look: 1 = the same, towards 0 = very different
    var L = POOL.map(lab);
    return L.map(function (a) { return L.map(function (b) { return Math.exp(-Math.sqrt(Math.pow(a[0] - b[0], 2) + Math.pow(a[1] - b[1], 2) + Math.pow(a[2] - b[2], 2)) / 28); }); });
  })();
  function spreadColours(pieces) {          // -> { strand id: [r, g, b] }
    /* Cells are numbered (x, y, z packed in one number, 4096 cells a side) rather than named by text: the same neighbours and
       the same colours as before, about ten times faster (a fibre-flow block of 2,000 strands took 1.8 s, which held the
       page each time a block opened or was swapped in). */
    var CELL = 8, REACH = 3, ids = [], at = {}, cells = [], grid = new Map(), k, G = 4096, H = 2048;       // strands up to about 24 voxels apart count as neighbours: a ribbon is up to 20 wide
    function cellKey(x, y, z) { return ((x + H) * G + (y + H)) * G + (z + H); }
    pieces.forEach(function (pc) {
      if (at[pc.id] === undefined) { at[pc.id] = ids.length; ids.push(pc.id); cells.push(new Map()); }
      var c = cells[at[pc.id]];
      for (k = 0; k < pc.q.length; k += 3) {
        var x = Math.floor(pc.q[k] / CELL), y = Math.floor(pc.q[k + 1] / CELL), z = Math.floor(pc.q[k + 2] / CELL), key = cellKey(x, y, z);
        if (!c.has(key)) c.set(key, [x, y, z]);
      }
    });
    cells.forEach(function (c, s) { c.forEach(function (_, key) { var l = grid.get(key); if (l) l.push(s); else grid.set(key, [s]); }); });
    /* Where the box of cells is not too big, a dense table finds a cell's strands faster than the map. */
    var lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], lists = [], dense = null, nx = 0, ny = 0, nz = 0;
    cells.forEach(function (c) { c.forEach(function (q) { for (var a = 0; a < 3; a++) { if (q[a] < lo[a]) lo[a] = q[a]; if (q[a] > hi[a]) hi[a] = q[a]; } }); });
    if (grid.size) { lo = lo.map(function (v) { return v - REACH; }); nx = hi[0] - lo[0] + REACH + 1; ny = hi[1] - lo[1] + REACH + 1; nz = hi[2] - lo[2] + REACH + 1; }
    if (grid.size && nx * ny * nz <= 16e6) {
      dense = new Int32Array(nx * ny * nz);
      cells.forEach(function (c) { c.forEach(function (q, key) { var j = ((q[0] - lo[0]) * ny + (q[1] - lo[1])) * nz + (q[2] - lo[2]); if (!dense[j]) { lists.push(grid.get(key)); dense[j] = lists.length; } }); });
    }
    function strandsAt(x, y, z) {
      if (!dense) return grid.get(cellKey(x, y, z));
      var j = dense[((x - lo[0]) * ny + (y - lo[1])) * nz + (z - lo[2])]; return j ? lists[j - 1] : null;
    }
    var acc = new Int32Array(ids.length), seen = [];
    var near = cells.map(function (c, s) {  // near[s] = { other strand: closeness }; the closer and the longer two strands run together, the more
      var w = {}, dx, dy, dz, i;
      c.forEach(function (q) {
        for (dx = -REACH; dx <= REACH; dx++) for (dy = -REACH; dy <= REACH; dy++) for (dz = -REACH; dz <= REACH; dz++) {
          var o = strandsAt(q[0] + dx, q[1] + dy, q[2] + dz), add = REACH + 1 - Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz));
          if (o) for (i = 0; i < o.length; i++) if (o[i] !== s) { if (!acc[o[i]]) seen.push(o[i]); acc[o[i]] += add; }
        }
      });
      seen.sort(function (a, b) { return a - b; });
      for (i = 0; i < seen.length; i++) { w[seen[i]] = acc[seen[i]]; acc[seen[i]] = 0; }
      seen.length = 0;
      var top = 0; Object.keys(w).forEach(function (o) { top = Math.max(top, w[o]); });
      Object.keys(w).forEach(function (o) { w[o] = Math.sqrt(w[o] / top); });       // 1 = the closest neighbour of this strand
      return w;
    });
    var crowd = near.map(function (w) { var t = 0; Object.keys(w).forEach(function (o) { t += w[o]; }); return t; });
    var order = ids.map(function (_, s) { return s; }).sort(function (a, b) { return crowd[b] - crowd[a] || ids[a] - ids[b]; });   // the most crowded strands choose first
    var got = [], used = POOL.map(function () { return 0; }), done = 0, out = {};
    order.forEach(function (s) {
      var best = 0, bestCost = Infinity, nb = Object.keys(near[s]).filter(function (o) { return got[o] !== undefined; });
      for (k = 0; k < POOL.length; k++) {
        var kk = (k + ids[s]) % POOL.length, worst = 0, sum = 0, i;                   // start the search at a different colour for each strand
        for (i = 0; i < nb.length; i++) { var a = near[s][nb[i]] * ALIKE[kk][got[nb[i]]]; sum += a; if (a > worst) worst = a; }
        // what counts most is the one neighbour it could be mistaken for; then all neighbours together; then a pull towards
        // colours used less so far, so the whole set shows and not only its loudest members
        var cost = worst + 0.5 * sum / Math.max(nb.length, 1) + 1.2 * used[kk] / Math.max(done, 1);
        if (cost < bestCost - 1e-9) { bestCost = cost; best = kk; }
      }
      got[s] = best; used[best]++; done++; out[ids[s]] = POOL[best];
    });
    return out;
  }

  function Viewer(canvas, opts) {
    var self = this;
    this.canvas = canvas;
    this.renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x090d16, 1);
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(opts.fov || 32, 1, opts.near || 1, opts.far || 5000);
    this.light = new T.DirectionalLight(0xffffff, 0.5);          // the main light sits up and to the left of the camera, so surfaces show their shape
    this.head = new T.DirectionalLight(0xffffff, 0.25);          // a weaker one at the camera keeps whatever faces you from going dark
    this.scene.add(new T.AmbientLight(0xffffff, 0.5)); this.scene.add(this.light); this.scene.add(this.head);
    this.home = opts.home; this.o = {}; this.reset();
    this.pending = false;
    var ptrs = {}, last = null, drawing = null;
    /* Drawing mode, for an optional module (pencil.js): while pencil is true, one-finger drags go to onDraw instead of turning
       the view, and after() runs after each frame. With no such module both stay unset and nothing changes. */
    this.pencil = false; this.onDraw = null; this.after = null; this.slide = false;
    /* Loupe (her ask, 2 Dec 22:42: "draw a rectangle and zoom in there"): while loupe is true a drag draws a rectangle and,
       on letting go, the camera moves in until the rectangle fills the view (zoomRect). One rectangle, then the loupe is off
       again and onLoupeEnd() says so. depthIn(x0, y0, x1, y1), if a view sets it, says how far away the things inside are. */
    this.loupe = false; this.onLoupeEnd = null; this.depthIn = null;
    var box = null;
    function rect(p, e) {
      if (!box) { box = document.createElement("div"); box.style.cssText = "position:absolute;border:2px solid #e6f4ff;box-shadow:0 0 0 1px rgba(8,20,40,.9);background:rgba(96,165,250,.22);pointer-events:none;display:none;z-index:3"; canvas.parentNode.appendChild(box); }
      if (!p) { box.style.display = "none"; return; }
      var r = canvas.getBoundingClientRect(), x0 = Math.min(p.x0, e.clientX) - r.left, y0 = Math.min(p.y0, e.clientY) - r.top;
      box.style.left = canvas.offsetLeft + x0 + "px"; box.style.top = canvas.offsetTop + y0 + "px";
      box.style.width = Math.abs(e.clientX - p.x0) + "px"; box.style.height = Math.abs(e.clientY - p.y0) + "px"; box.style.display = "block";
    }
    function pts() { return Object.keys(ptrs).map(function (k) { return ptrs[k]; }); }
    canvas.addEventListener("pointerdown", function (e) {
      canvas.setPointerCapture(e.pointerId); ptrs[e.pointerId] = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; last = null; e.preventDefault(); canvas.focus({ preventScroll: true });
      /* Pencil on: one finger, pen or the left mouse button draws; a second finger stops the stroke and zooms or slides as usual. */
      var n = pts().length;
      if (self.loupe && n === 1 && (e.pointerType !== "mouse" || e.button === 0)) { ptrs[e.pointerId].rect = true; return; }
      if (self.pencil && self.onDraw && n === 1 && !e.shiftKey && (e.pointerType !== "mouse" || e.button === 0)) { drawing = e.pointerId; ptrs[e.pointerId].draw = true; self.onDraw("start", xy(e)); }
      else if (drawing !== null && n > 1) { ptrs[drawing] && (ptrs[drawing].draw = false); drawing = null; self.onDraw("cancel"); }
    });
    function xy(e) { var r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    canvas.addEventListener("pointermove", function (e) {
      if (!ptrs[e.pointerId]) return;
      var p = ptrs[e.pointerId], dx = e.clientX - p.x, dy = e.clientY - p.y, all;
      p.x = e.clientX; p.y = e.clientY; all = pts();
      if (p.rect) { rect(p, e); return; }
      if (p.draw) { self.onDraw("move", xy(e)); return; }
      if (self.pencil && all.length === 1 && !e.shiftKey && e.buttons === 1) return;   // a stroke that was stopped: do not start turning
      if (all.length === 1) {
        if (e.shiftKey || self.slide || e.buttons === 2 || e.buttons === 4) self.pan(dx, dy);      // slide: the hand button on the view makes a plain drag slide
        else { self.o.theta -= dx * 0.008; self.o.phi = Math.max(0.02, Math.min(Math.PI - 0.02, self.o.phi - dy * 0.008)); }
      } else if (all.length === 2) {
        var d = Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y), cx = (all[0].x + all[1].x) / 2, cy = (all[0].y + all[1].y) / 2;
        if (last) { self.o.dist = self.clampDist(self.o.dist * last.d / Math.max(d, 1)); self.pan(cx - last.cx, cy - last.cy); }
        last = { d: d, cx: cx, cy: cy };
      }
      self.draw();
    });
    function up(e) { delete ptrs[e.pointerId]; last = null; }
    canvas.addEventListener("pointerup", function (e) {
      var p = ptrs[e.pointerId];
      if (p && p.rect) {
        rect(null);
        if (Math.abs(e.clientX - p.x0) > 8 && Math.abs(e.clientY - p.y0) > 8) {
          var cr = canvas.getBoundingClientRect();
          self.zoomRect(p.x0 - cr.left, p.y0 - cr.top, e.clientX - cr.left, e.clientY - cr.top);
          self.loupe = false; canvas.style.cursor = ""; if (self.onLoupeEnd) self.onLoupeEnd();
        }
        up(e); return;
      }
      if (p && p.draw) { drawing = null; self.onDraw("end", xy(e)); up(e); return; }
      if (p && !self.pencil && self.onTap && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 5) { var r = canvas.getBoundingClientRect(); self.onTap(e.clientX - r.left, e.clientY - r.top); }
      up(e);
    });
    canvas.addEventListener("pointercancel", function (e) { var p = ptrs[e.pointerId]; if (p && p.rect) rect(null); if (p && p.draw) { drawing = null; self.onDraw("cancel"); } up(e); });
    canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    canvas.addEventListener("wheel", function (e) {
      e.preventDefault(); self.zoom(Math.exp(e.deltaY * (e.deltaMode ? 0.05 : 0.0015)));
    }, { passive: false });
    canvas.addEventListener("keydown", function (e) {
      var k = e.key, used = true;
      if (k === "+" || k === "=") self.zoom(0.8); else if (k === "-") self.zoom(1.25);
      else if (k === "ArrowLeft") self.o.theta -= 0.1; else if (k === "ArrowRight") self.o.theta += 0.1;
      else if (k === "ArrowUp") self.o.phi = Math.max(0.02, self.o.phi - 0.1); else if (k === "ArrowDown") self.o.phi = Math.min(Math.PI - 0.02, self.o.phi + 0.1);
      else used = false;
      if (used) { e.preventDefault(); e.stopPropagation(); self.draw(); }
    });
    if (window.ResizeObserver) new ResizeObserver(function () { self.draw(); }).observe(canvas);
    window.addEventListener("resize", function () { self.draw(); });
  }
  Viewer.prototype.reset = function () { var h = this.home; this.o = { theta: h.theta, phi: h.phi, dist: h.dist, target: new T.Vector3(h.target[0], h.target[1], h.target[2]) }; this.min = h.min; this.max = h.max; };
  Viewer.prototype.clampDist = function (d) { return Math.max(this.min, Math.min(this.max, d)); };
  Viewer.prototype.zoom = function (f) { this.o.dist = this.clampDist(this.o.dist * f); this.draw(); };
  Viewer.prototype.pan = function (dx, dy) {
    var k = this.o.dist * 2 * Math.tan(this.camera.fov * Math.PI / 360) / Math.max(this.canvas.clientHeight, 1);
    var r = new T.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0), u = new T.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    this.o.target.addScaledVector(r, -dx * k).addScaledVector(u, dy * k);
  };
  /* Move in until the rectangle (canvas pixels) fills the view. The camera keeps its angle and looks at the point in the
     middle of the rectangle, at the depth of what is inside it (depthIn), else at the depth it was looking at. */
  Viewer.prototype.zoomRect = function (x0, y0, x1, y1) {
    var w = this.canvas.clientWidth, h = this.canvas.clientHeight, s = Math.max(Math.abs(x1 - x0) / w, Math.abs(y1 - y0) / h);
    if (!w || !h || !(s > 0)) return;
    var e = this.camera.matrixWorld.elements, F = new T.Vector3(-e[8], -e[9], -e[10]);
    var d = this.depthIn ? this.depthIn(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)) : null;
    if (!(d > 0)) d = this.o.dist;
    var ray = new T.Vector3((x0 + x1) / w - 1, 1 - (y0 + y1) / h, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
    this.o.target.copy(this.camera.position).addScaledVector(ray, d / Math.max(ray.dot(F), 1e-6));
    this.o.dist = this.clampDist(d * Math.min(s, 1)); this.draw();
  };
  Viewer.prototype.draw = function () {
    var self = this; if (this.pending) return; this.pending = true;
    requestAnimationFrame(function () { self.pending = false; self.render(); });
  };
  Viewer.prototype.render = function () {
    var c = this.canvas, w = c.clientWidth, h = c.clientHeight, o = this.o;
    if (!w || !h) return;
    var pr = this.renderer.getPixelRatio();
    if (c.width !== Math.round(w * pr) || c.height !== Math.round(h * pr)) this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    var s = Math.sin(o.phi);
    this.camera.position.set(o.target.x + o.dist * s * Math.sin(o.theta), o.target.y + o.dist * Math.cos(o.phi), o.target.z + o.dist * s * Math.cos(o.theta));
    this.camera.lookAt(o.target); this.camera.updateMatrixWorld();
    var me = this.camera.matrixWorld.elements, ld = o.dist * 0.75;      // camera right = columns 0-2, up = 4-6
    this.light.position.set(this.camera.position.x + ld * (me[4] * 0.9 - me[0] * 0.8), this.camera.position.y + ld * (me[5] * 0.9 - me[1] * 0.8), this.camera.position.z + ld * (me[6] * 0.9 - me[2] * 0.8));
    this.light.target.position.copy(o.target); this.light.target.updateMatrixWorld();
    this.head.position.copy(this.camera.position); this.head.target.position.copy(o.target); this.head.target.updateMatrixWorld();
    if (this.before) this.before();
    this.renderer.render(this.scene, this.camera);
    if (this.after) this.after();
  };

  /* Tubes for a set of polylines, merged into one geometry with a colour per vertex. A line with `flat` (a unit vector, the sheet
     normal) is drawn as a flat ribbon instead: `w` wide to each side within the sheet and `h` thick across it, like a fibre body.
     A flat line with `ww` (four numbers per point, in voxels: how far its body reaches to +side, -side, +normal, -normal; the cached
     ribbons of tools/grow_block.py) takes its width and thickness from those, point by point; a point with no reach keeps w and h. */
  function tubeGeometry(lines) {
    var SEG = 6, nv = 0, ni = 0, i, j, k;
    for (i = 0; i < lines.length; i++) { var n = lines[i].p.length / 3; nv += n * SEG; ni += (n - 1) * SEG * 6; }
    var pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), off = new Float32Array(nv);
    var idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), v = 0, q = 0;
    var t = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), ref = new T.Vector3();
    for (i = 0; i < lines.length; i++) {
      var p = lines[i].p, c = lines[i].c, r = lines[i].r, m = p.length / 3, base = v, oo = lines[i].oo, o1 = lines[i].o || 0, fl = lines[i].flat, rw = r, rh = r;
      if (fl) { rw = lines[i].w || 3; rh = lines[i].h || 1; }
      var ww = fl ? lines[i].ww : null, rw0 = rw, rh0 = rh, ca = 0, cb = 0;
      for (j = 0; j < m; j++) {
        if (ww) {
          var wp = ww[4 * j], wn = ww[4 * j + 1], hp = ww[4 * j + 2], hn = ww[4 * j + 3];
          if (wp + wn > 0) { rw = (wp + wn) / 2 + 0.5; ca = (wp - wn) / 2; rh = (hp + hn) / 2 + 0.5; cb = (hp - hn) / 2; } else { rw = rw0; rh = rh0; ca = cb = 0; }
        }
        var j0 = Math.max(j - 1, 0), j1 = Math.min(j + 1, m - 1);
        t.set(p[j1 * 3] - p[j0 * 3], p[j1 * 3 + 1] - p[j0 * 3 + 1], p[j1 * 3 + 2] - p[j0 * 3 + 2]);
        if (t.lengthSq() < 1e-9) t.set(1, 0, 0); t.normalize();
        var ax = Math.abs(t.x), ay = Math.abs(t.y), az = Math.abs(t.z);
        if (ax <= ay && ax <= az) ref.set(1, 0, 0); else if (ay <= az) ref.set(0, 1, 0); else ref.set(0, 0, 1);
        if (fl) { b.set(fl[0], fl[1], fl[2]); a.crossVectors(t, b); if (a.lengthSq() < 1e-9) a.crossVectors(t, ref); a.normalize(); b.crossVectors(a, t).normalize(); }
        else { a.crossVectors(t, ref).normalize(); b.crossVectors(t, a); }
        for (k = 0; k < SEG; k++) {
          var ang = k / SEG * Math.PI * 2, cs = Math.cos(ang), sn = Math.sin(ang);
          var nx = a.x * cs + b.x * sn, ny = a.y * cs + b.y * sn, nz = a.z * cs + b.z * sn;
          var da = ca + cs * rw, db = cb + sn * rh;
          pos[v * 3] = p[j * 3] + (a.x * da + b.x * db); pos[v * 3 + 1] = p[j * 3 + 1] + (a.y * da + b.y * db); pos[v * 3 + 2] = p[j * 3 + 2] + (a.z * da + b.z * db);
          if (fl) { nx = a.x * cs / rw + b.x * sn / rh; ny = a.y * cs / rw + b.y * sn / rh; nz = a.z * cs / rw + b.z * sn / rh; var nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl; }
          nor[v * 3] = nx; nor[v * 3 + 1] = ny; nor[v * 3 + 2] = nz;
          col[v * 3] = c[0]; col[v * 3 + 1] = c[1]; col[v * 3 + 2] = c[2]; off[v] = oo ? oo[j] : o1; v++;
        }
        if (j > 0) for (k = 0; k < SEG; k++) {
          var k1 = (k + 1) % SEG, p0 = base + (j - 1) * SEG, p1 = base + j * SEG;
          idx[q++] = p0 + k; idx[q++] = p1 + k; idx[q++] = p0 + k1; idx[q++] = p0 + k1; idx[q++] = p1 + k; idx[q++] = p1 + k1;
        }
      }
    }
    var g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("normal", new T.BufferAttribute(nor, 3));
    g.setAttribute("color", new T.BufferAttribute(col, 3)); g.setAttribute("off", new T.BufferAttribute(off, 1)); g.setIndex(new T.BufferAttribute(idx, 1));
    return g;
  }
  function dispose(obj) {
    obj.traverse(function (m) { if (m.geometry) m.geometry.dispose(); if (m.material) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } });
  }

  /* Peel: a vertex whose outward coordinate `off` lies beyond the threshold lifts outwards by gain * (off - threshold).
     dir is the outward direction (close-up: +y or -y; patch: per-vertex attribute `odir`). */
  function addPeel(mat, u, perVertexDir) {
    mat.onBeforeCompile = function (sh) {
      sh.uniforms.uThr = u.thr; sh.uniforms.uGain = u.gain; sh.uniforms.uDir = u.dir;
      sh.vertexShader = "attribute float off;\n" + (perVertexDir ? "attribute vec3 odir;\n" : "") + "uniform float uThr;\nuniform float uGain;\nuniform vec3 uDir;\n" +
        sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed += " + (perVertexDir ? "odir" : "uDir") + " * (uGain * max(0.0, off - uThr));");
    };
    return mat;
  }

  /* ---------- close-up of one join ---------- */
  V3D.closeup = function (canvas, onState) {
    var H = 100, home = { theta: 0.62, phi: 1.02, dist: 520, target: [0, 0, 0], min: 40, max: 5000 };
    var u = { thr: { value: 1e9 }, gain: { value: 3 }, dir: { value: new T.Vector3(0, 1, 0) } };
    var vw = new Viewer(canvas, { home: home, near: 2, far: 14000 });
    var st = { col: true, side: true, face: true, cross: false, colour: "focus", alpha: 1, peel: 0 };
    var group = null, data = null, token = 0, planes = {}, others = null, sel = null, loader = new T.TextureLoader(), onPick = null;
    vw.onTap = function (x, y) {
      if (!data || !st.col) return;
      var w = canvas.clientWidth, h = canvas.clientHeight, v = new T.Vector3(), best = null, bd = 12, gain = u.gain.value, thr = u.thr.value, dy = u.dir.value.y;
      data.pieces.forEach(function (pc) {
        var q = pc.q, lift = dy * gain * Math.max(0, pc.my - thr), k;
        for (k = 0; k < q.length; k += 3) {
          v.set(q[k], q[k + 1] + lift, q[k + 2]).project(vw.camera);
          if (v.z < -1 || v.z > 1) continue;
          var d = Math.hypot((v.x + 1) / 2 * w - x, (1 - v.y) / 2 * h - y) - (pc.r ? 3 : 0);
          if (d < bd) { bd = d; best = pc; }
        }
      });
      if (sel) {
        sel.visible = !!best;
        if (best) { sel.geometry.dispose(); sel.geometry = tubeGeometry([{ p: best.q, c: [1, 1, 1], r: best.r ? 1.2 : 1.5, o: best.my }]); }
      }
      if (onPick) onPick(best);
      vw.draw();
    };
    function lines(mode) {
      var out = [];
      data.pieces.forEach(function (pc) {
        if (pc.r) return;
        if (mode === "focus") out.push({ p: pc.q, c: pc.near ? FAM[pc.f] : GREY, r: pc.near ? 1.2 : 0.6, o: pc.my });
        else out.push({ p: pc.q, c: mode === "family" ? FAM[pc.f] : mode === "depth" ? depthColour(pc.my) : hsl(pc.id), r: 0.9, o: pc.my });
      });
      return out;
    }
    function apply() {
      if (!group) return;
      ["side", "face", "cross"].forEach(function (n) {
        var m = planes[n]; if (!m) return;
        m.visible = st[n]; m.material.opacity = st.alpha; m.material.transparent = st.alpha < 1; m.material.depthWrite = st.alpha >= 1; m.material.needsUpdate = true;
      });
      group.getObjectByName("fibres").visible = st.col;
      if (st.bodies && bodyState === "none") loadBodies();
      if (bodies) bodies.visible = st.bodies;
      u.thr.value = st.peel <= 0 ? 1e9 : H - st.peel * 2 * H;
      vw.draw();
    }
    function build(i, d) {
      if (group) { vw.scene.remove(group); dispose(group); }
      data = d; group = new T.Group(); H = d.half; planes = {};
      var out = d.out || 1; u.dir.value.set(0, out, 0);
      d.pieces.forEach(function (pc) { var q = pc.p.slice(), k, sy = 0; for (k = 2; k < q.length; k += 3) { q[k] = -q[k]; sy += q[k - 1]; } pc.q = q; pc.my = out * sy / (q.length / 3); });
      var role = []; d.pieces.forEach(function (pc) { if (pc.r) role.push(pc.q); });
      d.pieces.forEach(function (pc) {            // near = runs within about 0.1 mm of either piece of the join
        pc.near = false; if (pc.r) return;
        var q = pc.q, a, b, k, r;
        for (r = 0; r < role.length && !pc.near; r++) for (a = 0; a < q.length && !pc.near; a += 3) for (b = 0, k = role[r]; b < k.length; b += 3) {
          var dx = q[a] - k[b], dy = q[a + 1] - k[b + 1], dz = q[a + 2] - k[b + 2];
          if (dx * dx + dy * dy + dz * dz < 121) { pc.near = true; break; }
        }
      });
      var nn = ("0" + i).slice(-2);
      [["side", 0, 0, 0], ["face", 1, -Math.PI / 2, 0], ["cross", 2, 0, Math.PI / 2]].forEach(function (s) {
        var g = new T.PlaneGeometry(2 * H, 2 * H, 1, s[0] === "face" ? 1 : 80);
        if (s[2]) g.rotateX(s[2]); if (s[3]) g.rotateY(s[3]);
        var pa = g.attributes.position, off = new Float32Array(pa.count), k;
        for (k = 0; k < pa.count; k++) off[k] = out * pa.getY(k);
        g.setAttribute("off", new T.BufferAttribute(off, 1));
        var mat = addPeel(new T.MeshBasicMaterial({ color: 0x222224, side: T.DoubleSide }), u);
        var m = new T.Mesh(g, mat); m.renderOrder = 2; m.frustumCulled = false; planes[s[0]] = m; group.add(m);
        loader.load("img/" + nn + "x" + s[1] + ".jpg", function (tex) {
          tex.flipY = false; tex.minFilter = T.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
          mat.map = tex; mat.color.set(0xffffff); mat.needsUpdate = true; vw.draw();
        });
      });
      var fib = new T.Group(); fib.name = "fibres"; group.add(fib);
      var lam = addPeel(new T.MeshLambertMaterial({ vertexColors: true }), u);
      others = new T.Mesh(tubeGeometry(lines(st.colour)), lam); others.frustumCulled = false; fib.add(others);
      var two = [], ma = 0, mb = 0;
      d.pieces.forEach(function (pc) { if (pc.r) { two.push({ p: pc.q, c: pc.r === 1 ? PINK : GREEN, r: 2.3, o: pc.my }); if (pc.r === 1) ma = pc.my; else mb = pc.my; } });
      two.push({ p: [d.a[0], d.a[1], -d.a[2], d.b[0], d.b[1], -d.b[2]], c: [1, 1, 1], r: 0.8, oo: [ma, mb] });
      var top = addPeel(new T.MeshLambertMaterial({ vertexColors: true, depthTest: false, transparent: true }), u);
      var tm = new T.Mesh(tubeGeometry(two), top); tm.frustumCulled = false; tm.renderOrder = 9; fib.add(tm);
      [[d.a, ma, 0xff3cc8], [d.b, mb, 0x78ff78]].forEach(function (e) {      // a ball on each of the two ends, so even a very short piece shows
        var g = new T.SphereGeometry(4.2, 18, 12); g.translate(e[0][0], e[0][1], -e[0][2]);
        var o = new Float32Array(g.attributes.position.count); o.fill(e[1]); g.setAttribute("off", new T.BufferAttribute(o, 1));
        var b = new T.Mesh(g, addPeel(new T.MeshBasicMaterial({ color: e[2], depthTest: false, transparent: true }), u));
        b.frustumCulled = false; b.renderOrder = 11; fib.add(b);
      });
      sel = new T.Mesh(new T.BufferGeometry(), addPeel(new T.MeshBasicMaterial({ color: 0xffe84d, depthTest: false, transparent: true, opacity: 0.9 }), u));
      sel.frustumCulled = false; sel.renderOrder = 10; sel.visible = false; fib.add(sel);
      var edge = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(2 * H, 2 * H, 2 * H)), new T.LineBasicMaterial({ color: 0x55555c }));
      group.add(edge);
      vw.scene.add(group); apply();
    }
    return {
      show: function (i) {
        var my = ++token; if (onState) onState("Loading the 3D view…");
        fetch("d3/" + ("0" + i).slice(-2) + ".json").then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); })
          .then(function (d) { if (my !== token) return; build(i, d); if (onState) onState(""); })
          .catch(function () { if (my === token && onState) onState("The 3D view could not be loaded. The flat views below still work."); });
      },
      set: function (name, value) {
        st[name] = value;
        if (name === "colour" && others) { others.geometry.dispose(); others.geometry = tubeGeometry(lines(value)); }
        apply();
      },
      view: function (name) {
        vw.reset();
        if (name === "side") { vw.o.theta = 0; vw.o.phi = Math.PI / 2; }
        else if (name === "face") { vw.o.theta = 0; vw.o.phi = 0.02; }
        else if (name === "close") { vw.o.dist = 150; }
        vw.draw();
      },
      zoom: function (f) { vw.zoom(f); },
      onPick: function (f) { onPick = f; }, state: st, viewer: vw
    };
  };
  function depthColour(v) { var c = new T.Color(); c.setHSL(freeHue(v / 44), 0.85, 0.56); return [c.r, c.g, c.b]; }

  /* ---------- an edge block: every strand in a slab of the outer edge, with the joins to audit ---------- */
  V3D.block = function (canvas, onState) {
    var home = { theta: 0.5, phi: 1.0, dist: 1000, target: [0, -70, 0], min: 40, max: 20000 };
    var JOIN_DIST = 850;      // how far back a join first opens: far enough to see where in the block it sits (330 was too close to tell)
    var u = { thr: { value: 1e9 }, gain: { value: 10.5 }, dir: { value: new T.Vector3(0, 1, 0) } };
    var vw = new Viewer(canvas, { home: home, near: 2, far: 60000 });
    var st = { col: true, p0: true, p1: true, local: true, colour: "focus", alpha: 1, peel: 0, bodies: false, ribbons: true, gain: 10.5, guide: true };      // guide: show the join being audited and the dots of the other joins (off in Explore)
    var D = null, M = null, group = null, others = null, cur = -1, curGroup = null, dots = null, sel = null, selHalo = null, own = {}, want = 0, planes = {}, omMin = 0, omMax = 1;
    var loader = new T.TextureLoader(), onPick = null, base = "", marks = {}, modes = {}, hideFn = null, hides = [], bodies = null, bodyLab = null, bodyState = "none", bodyGone = "", onBodies = null;
    /* A block file's address. Blocks kept in the page's asset store (the 10 mm boxes, blocks.js) name each file by its own
       address (BlockSource.file); every other block reads base + name. BlockSource.inline holds small files kept in the list. */
    function src(name) { var S = window.BlockSource; return S && S.files && S.files[name] ? S.files[name] : base + name; }
    function inline(name) { var S = window.BlockSource; return S && S.inl && S.inl[name] ? S.inl[name] : null; }
    /* A module can change what the peel lifts by (peelBy: a function from a piece to its peel coordinate, or null for the
       piece's own depth `d`). sheets.js gives every strand of one wrap the same coordinate, so a wrap lifts as one sheet. */
    var peelFn = null, byId = {};
    /* With the fibre bodies on, strands are drawn as flat ribbons lying in the sheet (half-width RIB_W, half-thickness RIB_H voxels).
       Bodies are grown from the scan only inside the yellow box; outside it the ribbon gives the same flat look. A ribbon is a drawing
       aid, not a measurement: its width is fixed, not read from the scan. */
    var RIB_W = 3.5, RIB_H = 1.1;
    function offOf(pc) { if (peelFn) { var v = peelFn(pc); if (v != null && isFinite(v)) return v; } return pc.d; }
    function joinOff(j) { var a = byId[j.a], b = byId[j.b]; return peelFn && a && b ? (offOf(a) + offOf(b)) / 2 : null; }
    function V(p) { return [p[0], p[1], -p[2]]; }                    // local (t, n, z) -> view
    function om(x, y, z) { return x * M.x + y * M.y + z * M.z; }      // outward coordinate of a view-space point
    function lift(o) { return u.gain.value * Math.max(0, o - u.thr.value); }
    /* The camera rides with the join on show. A lifted strand moves along the sheet normal M (the shader's uDir), so the
       join's place on screen is its centre plus M times its lift. aim() points the camera there; follow() moves the target
       by however far the join has moved since (peel slider, spread, another peel coordinate), so the join stays in frame. */
    var aimL = 0;
    function joinLift() {
      if (cur < 0 || !D) return 0;
      var j = D.joins[cur], jo = joinOff(j), c = V(j.c);
      return lift(jo != null ? jo : om(c[0], c[1], c[2]));
    }
    function aim() {
      if (cur < 0 || !D) return false;
      var c = V(D.joins[cur].c), l = joinLift();
      vw.o.target.set(c[0] + M.x * l, c[1] + M.y * l, c[2] + M.z * l); aimL = l; return true;
    }
    function pairSpan() {        // how far apart the two ends of the join on show are drawn (each end lifts with its own strand)
      if (cur < 0 || !D) return 0;
      var j = D.joins[cur], a = byId[j.a], b = byId[j.b], pa = V(j.pa), pb = V(j.pb);
      var dl = (a ? lift(offOf(a)) : 0) - (b ? lift(offOf(b)) : 0);
      return Math.hypot(pa[0] - pb[0] + M.x * dl, pa[1] - pb[1] + M.y * dl, pa[2] - pb[2] + M.z * dl);
    }
    function follow() {
      var l = joinLift(), dl = l - aimL;
      if (dl) { vw.o.target.x += M.x * dl; vw.o.target.y += M.y * dl; vw.o.target.z += M.z * dl; aimL = l; }
    }
    /* Optional modules can add colour modes (addColour: a function from a piece to [colour, tube radius]) and hide some
       strands (setHide: a function from a piece to true or false; addHide adds another). turns.js uses both for its turn labels. */
    /* addDim: a reason to grey a strand out, in every colour mode (sheets.js: the layers that are not in focus). */
    var dims = [], DIM = [0.2, 0.21, 0.25];
    function dimmed(pc) { for (var h = 0; h < dims.length; h++) if (dims[h](pc)) return true; return false; }
    function gone(pc) { for (var h = 0; h < hides.length; h++) if (hides[h](pc)) return true; return false; }
    function hidden(pc) { return !!(hideFn && hideFn(pc)) || gone(pc); }
    var big = false;      // a 10 mm box: the camera buttons frame what is on show instead of using the small blocks' fixed distance
    function paint(pc, mode) {      // colour and tube radius of one piece in a colour mode
      var c, r = 1.0;
      if (modes[mode]) { var x = modes[mode](pc); c = x[0] || GREY; r = x[1] || 1.0; }
      else if (mode === "focus") { c = pc.near ? FAM[pc.f] : GREY; r = pc.near ? 1.3 : 0.7; }
      else if (mode === "family") c = FAM[pc.f]; else if (mode === "depth") c = depthColour(pc.d); else c = own[pc.id] || hsl(pc.id);
      if (dims.length && dimmed(pc)) return [DIM, r * 0.4, true];      // greyed and thin, so the strands in colour show through
      return [c, r];
    }
    function lines(mode) {
      var out = [], j = cur >= 0 ? D.joins[cur] : null;
      D.pieces.forEach(function (pc) {
        if (j && (pc.id === j.a || pc.id === j.b)) return;
        if (hidden(pc) || realOn(pc)) return;
        var cr = paint(pc, mode), c = cr[0];
        var ln = { p: pc.q, c: c, r: cr[1], o: offOf(pc) };
        if (st.ribbons && rib && !(st.bodies && bodyState === "ready" && fineHas && fineHas[pc.k])) { ln.flat = [M.x, M.y, M.z]; ln.w = RIB_W; ln.h = RIB_H; ln.ww = rib[pc.k] || null; }      // cached ribbons: the body's own width at every point
        else if (st.bodies && bodyState === "ready") { ln.flat = [M.x, M.y, M.z]; ln.w = RIB_W; ln.h = RIB_H; }      // bodies on: every strand a flat ribbon in its sheet, so strands outside the grown part match the bodies
        if (cr[2] && ln.flat) { ln.w = 0.9; ln.h = 0.5; ln.ww = null; }      // a greyed ribbon shrinks to a thread
        out.push(ln);
      });
      return out;
    }
    /* Fibre bodies: each strand grown outwards through bright papyrus voxels (tools/block_grow.py), one mesh with a piece
       index on every vertex. An estimate of the fibre's real shape; the fibre set itself stores centre-lines only. */
    function bodyColours() {
      extraUpdate();
      if (!bodies) return;
      var col = bodies.geometry.attributes.color.array, j = cur >= 0 ? D.joins[cur] : null, k, c;
      var per = D.pieces.map(function (pc) {
        if (j && pc.id === j.a) return PINK; if (j && pc.id === j.b) return GREEN;
        if (hidden(pc)) return [0.13, 0.13, 0.14];
        return paint(pc, st.colour)[0];
      });
      for (k = 0; k < bodyLab.length; k++) { c = per[bodyLab[k]] || GREY; col[3 * k] = c[0]; col[3 * k + 1] = c[1]; col[3 * k + 2] = c[2]; }
      bodies.geometry.attributes.color.needsUpdate = true;
      /* Strands hidden through addHide leave the body mesh altogether (setHide's stay as dark shapes, as before):
         the mesh keeps its full list of triangles and draws the ones whose strand is still there. */
      var out = [], sig; D.pieces.forEach(function (pc, i) { if (gone(pc) && !(j && (pc.id === j.a || pc.id === j.b))) out.push(i); }); sig = out.join(",");
      if (sig === bodyGone) return; bodyGone = sig;
      var full = bodies.userData.idx, g = bodies.geometry;
      if (!out.length) { g.setIndex(new T.BufferAttribute(full, 1)); return; }
      var skip = new Uint8Array(D.pieces.length), keep = new full.constructor(full.length), m = 0; out.forEach(function (i) { skip[i] = 1; });
      for (k = 0; k < full.length; k += 3) if (!skip[bodyLab[full[k]]]) { keep[m++] = full[k]; keep[m++] = full[k + 1]; keep[m++] = full[k + 2]; }
      g.setIndex(new T.BufferAttribute(keep.subarray(0, m), 1));
    }
    /* Soft contact shadows, worked out once when the bodies load (so they cost nothing while drawing): for every corner of the
       mesh, look outwards from the surface along five directions for up to 12 voxels; another strand found close by darkens
       that corner. The shade never goes below SHADE_FLOOR of the colour, so a shadow is a darker tone, never black. */
    var SHADE_FLOOR = 0.58, SHADE_REACH = 12, SHADE_CELL = 2;
    function contactShade(pos, idx, lab) {
      var nv = lab.length, nrm = new Float32Array(nv * 3), ao = new Float32Array(nv), k, t, vol = 0;
      var lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (k = 0; k < nv * 3; k++) { var a3 = k % 3; if (pos[k] < lo[a3]) lo[a3] = pos[k]; if (pos[k] > hi[a3]) hi[a3] = pos[k]; }
      for (t = 0; t < idx.length; t += 3) {
        var a = 3 * idx[t], b = 3 * idx[t + 1], c = 3 * idx[t + 2];
        var ax = pos[a], ay = pos[a + 1], az = pos[a + 2], ux = pos[b] - ax, uy = pos[b + 1] - ay, uz = pos[b + 2] - az, wx = pos[c] - ax, wy = pos[c + 1] - ay, wz = pos[c + 2] - az;
        var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
        vol += ax * nx + ay * ny + az * nz;
        nrm[a] += nx; nrm[a + 1] += ny; nrm[a + 2] += nz; nrm[b] += nx; nrm[b + 1] += ny; nrm[b + 2] += nz; nrm[c] += nx; nrm[c + 1] += ny; nrm[c + 2] += nz;
      }
      var sign = vol >= 0 ? 1 : -1, C = SHADE_CELL, gx = Math.ceil((hi[0] - lo[0]) / C) + 1, gy = Math.ceil((hi[1] - lo[1]) / C) + 1, gz = Math.ceil((hi[2] - lo[2]) / C) + 1;
      var grid = new Uint16Array(gx * gy * gz);
      for (k = 0; k < nv; k++) grid[((pos[3 * k] - lo[0]) / C | 0) + gx * (((pos[3 * k + 1] - lo[1]) / C | 0) + gy * ((pos[3 * k + 2] - lo[2]) / C | 0))] = lab[k] + 1;
      var steps = [2.5, 4, 5.5, 7, 8.5, 10, 12], T5 = [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]];
      for (k = 0; k < nv; k++) {
        var x = pos[3 * k], y = pos[3 * k + 1], z = pos[3 * k + 2], n0 = nrm[3 * k] * sign, n1 = nrm[3 * k + 1] * sign, n2 = nrm[3 * k + 2] * sign, len = Math.hypot(n0, n1, n2);
        if (!len) { ao[k] = 1; continue; }
        n0 /= len; n1 /= len; n2 /= len;
        var hx = Math.abs(n0) < 0.9 ? 1 : 0, hy = hx ? 0 : 1, t0 = n1 * 0 - n2 * hy, t1 = n2 * hx - n0 * 0, t2 = n0 * hy - n1 * hx, tl = Math.hypot(t0, t1, t2);   // two directions across the surface
        t0 /= tl; t1 /= tl; t2 /= tl;
        var b0 = n1 * t2 - n2 * t1, b1 = n2 * t0 - n0 * t2, b2 = n0 * t1 - n1 * t0, me = lab[k] + 1, occ = 0, d, i;
        for (d = 0; d < 5; d++) {
          var p = T5[d][0], q = T5[d][1], dx = n0 + p * t0 + q * b0, dy = n1 + p * t1 + q * b1, dz = n2 + p * t2 + q * b2, dl = Math.hypot(dx, dy, dz);
          dx /= dl; dy /= dl; dz /= dl;
          for (i = 0; i < steps.length; i++) {
            var s = steps[i], cx = (x + dx * s - lo[0]) / C | 0, cy = (y + dy * s - lo[1]) / C | 0, cz = (z + dz * s - lo[2]) / C | 0;
            if (cx < 0 || cy < 0 || cz < 0 || cx >= gx || cy >= gy || cz >= gz) break;
            var hit = grid[cx + gx * (cy + gy * cz)];
            if (hit && hit !== me) { occ += 1 - (s - 2.5) / SHADE_REACH; break; }
          }
        }
        ao[k] = 1 - (1 - SHADE_FLOOR) * Math.min(1, occ / 2.4);
      }
      return ao;
    }
    /* Cached ribbons: for every strand with a body, how far the body reaches from the centre-line at each point. With "ribbons" on
       (the default), such a strand is drawn as a flat ribbon of that width: the look of a body for the cost of a line, with no body
       file loaded. The numbers come from one packed file for all blocks (blk/ribbons-all.json, tools/ribbons_from_bodies.py), or
       else from the block's own ribbons.json (tools/grow_block.py). A block with neither keeps its plain strands.
       The numbers are smoothed a little along the strand (1-2-1), since they are read in half-voxel steps. */
    var rib = null, ribState = "none";
    function loadRibbons() {
      if (ribState !== "none") return; ribState = "loading"; var g = gen;
      V3D.ribbonPack = V3D.ribbonPack || fetch("blk/ribbons-all.json").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
      V3D.ribbonPack.then(function (pk) {
        var mine = pk && pk.blocks && D && pk.blocks[D.meta.block];
        if (mine) return { scale: pk.scale, pieces: mine };
        return fetch(base + "ribbons.json").then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); });
      }).then(function (m) {
        if (g !== gen) return;          // another block came in meanwhile
        var out = {}, s = m.scale || 0.25;
        Object.keys(m.pieces).forEach(function (k) {
          var a = m.pieces[k], n = a.length / 4, w = new Float32Array(a.length), j, c;
          for (j = 0; j < n; j++) for (c = 0; c < 4; c++) {
            var x0 = a[4 * Math.max(j - 1, 0) + c], x1 = a[4 * j + c], x2 = a[4 * Math.min(j + 1, n - 1) + c];
            w[4 * j + c] = (a[4 * j] + a[4 * j + 1] > 0 ? (x0 + 2 * x1 + x2) / 4 : 0) * s;
          }
          out[k] = w;
        });
        rib = out; ribState = "ready";
        if (D && others) { others.geometry.dispose(); others.geometry = tubeGeometry(lines(st.colour)); vw.draw(); }
      }).catch(function () { if (g === gen) ribState = "missing"; });      // no cached ribbons for this block: plain strands
    }
    function loadBodies() {
      if (bodyState !== "none") return;
      if (window.BlockSource && window.BlockSource.noBodies) {      // a block with no grown bodies (the 10 mm boxes): every strand a flat ribbon
        bodyState = "ready"; if (others) { others.geometry.dispose(); others.geometry = tubeGeometry(lines(st.colour)); } apply(); return;
      }
      bodyState = "loading"; if (onState) onState("Loading the fibre bodies…");
      var meta, g = gen;
      fetch(src("bodies.json")).then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); })
        .then(function (m) {
          meta = m; var bin = atob(m.b64), n = bin.length, bytes = new Uint8Array(n), i; m.b64 = null;
          for (i = 0; i < n; i++) bytes[i] = bin.charCodeAt(i);
          if (meta.enc !== "delta-deflate-1") return bytes.buffer;
          if (typeof DecompressionStream === "undefined") throw new Error("inflate");      // needs a browser from 2023 or later
          return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer();
        })
        .then(function (buf) {
          if (g !== gen) return;          // another block came in meanwhile
          var nv = meta.nv, q = new Uint16Array(buf, 0, nv * 3), o = meta.origin, s = meta.scale, packed = meta.enc === "delta-deflate-1", k;
          bodyLab = new Uint16Array(buf, nv * 6, nv);
          fineHas = new Uint8Array(D.pieces.length); for (k = 0; k < nv; k++) fineHas[bodyLab[k]] = 1;
          var pos = new Float32Array(nv * 3), off = new Float32Array(nv), idx = new Uint32Array(buf, nv * 8, meta.nf * 3);
          if (packed) {             // every number is stored as its step from the one before: positions as all x, all y, all z; then the triangle list
            var x = 0, y = 0, z = 0, run = 0, steps = new Int32Array(buf, nv * 8, meta.nf * 3);
            for (k = 0; k < nv; k++) {
              x = (x + q[k]) & 65535; y = (y + q[nv + k]) & 65535; z = (z + q[2 * nv + k]) & 65535;
              pos[3 * k] = o[0] + x * s; pos[3 * k + 1] = o[1] + y * s; pos[3 * k + 2] = -(o[2] + z * s);
            }
            for (k = 0; k < steps.length; k++) { run += steps[k]; idx[k] = run; }
          }
          else for (k = 0; k < nv; k++) { pos[3 * k] = o[0] + q[3 * k] * s; pos[3 * k + 1] = o[1] + q[3 * k + 1] * s; pos[3 * k + 2] = -(o[2] + q[3 * k + 2] * s); }
          for (k = 0; k < nv; k++) off[k] = D.pieces[bodyLab[k]] ? offOf(D.pieces[bodyLab[k]]) : 0;
          var g = new T.BufferGeometry();
          g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("off", new T.BufferAttribute(off, 1));
          g.setAttribute("color", new T.BufferAttribute(new Float32Array(nv * 3), 3));
          g.setIndex(new T.BufferAttribute(idx, 1));        // no vertex normals: the bodies are flat-shaded, so every voxel step of the scan shows
          g.setAttribute("ao", new T.BufferAttribute(contactShade(pos, idx, bodyLab), 1));
          var bm = addPeel(new T.MeshPhongMaterial({ vertexColors: true, side: T.DoubleSide, flatShading: true, shininess: 0, specular: 0x000000 }), u), peelShader = bm.onBeforeCompile;
          bm.onBeforeCompile = function (sh) {      // the contact shade multiplies the colour; it fades out on a strand as the peel lifts it away from its neighbours
            peelShader(sh);
            sh.vertexShader = "attribute float ao;\nvarying float vAo;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvAo = mix(ao, 1.0, clamp(uGain * max(0.0, off - uThr) / 30.0, 0.0, 1.0));");
            sh.fragmentShader = "varying float vAo;\n" + sh.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= vAo;");
          };
          bodies = new T.Mesh(g, bm); bodies.frustumCulled = false; bodies.userData.idx = idx; bodyGone = "";
          group.getObjectByName("fibres").add(bodies); bodyState = "ready"; bodyColours(); others.geometry.dispose(); others.geometry = tubeGeometry(lines(st.colour)); if (onState) onState(""); apply();
        }).catch(function () { if (g !== gen) return; bodyState = "none"; st.bodies = false; if (onState) onState("The fibre bodies could not be loaded."); if (onBodies) onBodies(false); });
    }
    /* Extra body files loaded on demand (sheets.js: coarse bodies grown from the scan for the whole block by tools/grow_wraps.py,
       one file per wrap). Each file is one mesh in the bodies.json format. realFn(piece) says which pieces show their extra body;
       such a piece gets no tube or ribbon, and inside the yellow box the fine body wins while "Fibre bodies" is on.
       Files are kept in the browser's Cache Storage, so a file is downloaded once per device. */
    var extras = {}, extraList = [], realFn = null, fineHas = null;
    function realOn(pc) { return !!(realFn && pc.extra && realFn(pc) && !(st.bodies && bodies && fineHas && fineHas[pc.k])); }
    function cachedFetch(url) {
      var C = typeof caches !== "undefined" ? caches : null;
      if (!C) return fetch(url);
      return C.open("vc-bodies-1").then(function (c) {
        return c.match(url).then(function (hit) {
          if (hit) return hit;
          return fetch(url).then(function (r) { if (r.ok) c.put(url, r.clone()).catch(function () { /* full or blocked */ }); return r; });
        });
      }).catch(function () { return fetch(url); });
    }
    function decodeMesh(m) {
      var bin = atob(m.b64), n = bin.length, bytes = new Uint8Array(n), i; m.b64 = null;
      for (i = 0; i < n; i++) bytes[i] = bin.charCodeAt(i);
      if (typeof DecompressionStream === "undefined") return Promise.reject(new Error("inflate"));
      return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer().then(function (buf) {
        var nv = m.nv, q = new Uint16Array(buf, 0, nv * 3), o = m.origin, s = m.scale, k, x = 0, y = 0, z = 0, run = 0;
        var lab = new Uint16Array(buf, nv * 6, nv), steps = new Int32Array(buf, nv * 8, m.nf * 3), idx = new Uint32Array(m.nf * 3), pos = new Float32Array(nv * 3);
        for (k = 0; k < nv; k++) {
          x = (x + q[k]) & 65535; y = (y + q[nv + k]) & 65535; z = (z + q[2 * nv + k]) & 65535;
          pos[3 * k] = o[0] + x * s; pos[3 * k + 1] = o[1] + y * s; pos[3 * k + 2] = -(o[2] + z * s);
        }
        for (k = 0; k < steps.length; k++) { run += steps[k]; idx[k] = run; }
        return { pos: pos, idx: idx, lab: lab };
      });
    }
    function loadExtra(url) {
      if (extras[url]) return extras[url].ready;
      var e = { url: url, mesh: null }, g = gen;
      e.ready = cachedFetch(url).then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); }).then(decodeMesh).then(function (mm) {
        if (g !== gen) throw new Error("gone");          // another block came in meanwhile
        var nv = mm.lab.length, g = new T.BufferGeometry(), k;
        g.setAttribute("position", new T.BufferAttribute(mm.pos, 3)); g.setAttribute("off", new T.BufferAttribute(new Float32Array(nv), 1));
        g.setAttribute("color", new T.BufferAttribute(new Float32Array(nv * 3), 3)); g.setIndex(new T.BufferAttribute(new Uint32Array(mm.idx.length), 1));
        e.all = mm.idx; e.lab = mm.lab;
        for (k = 0; k < nv; k++) if (D.pieces[mm.lab[k]]) D.pieces[mm.lab[k]].extra = true;
        e.mesh = new T.Mesh(g, addPeel(new T.MeshPhongMaterial({ vertexColors: true, side: T.DoubleSide, flatShading: true, shininess: 0, specular: 0x000000 }), u));
        e.mesh.frustumCulled = false; group.getObjectByName("fibres").add(e.mesh); extraList.push(e);
        others.geometry.dispose(); others.geometry = tubeGeometry(lines(st.colour)); bodyColours(); vw.draw();
        return true;
      });
      e.ready.catch(function () { delete extras[url]; });
      extras[url] = e; return e.ready;
    }
    function extraUpdate() {            // which triangles show, their colours and their peel coordinate
      if (!extraList.length) return;
      var j = cur >= 0 ? D.joins[cur] : null, n = D.pieces.length, show = new Uint8Array(n), col = new Array(n), off = new Float32Array(n), k;
      for (k = 0; k < n; k++) {
        var pc = D.pieces[k]; if (!pc.extra || hidden(pc) || !realOn(pc)) continue;
        show[k] = 1; off[k] = offOf(pc);
        col[k] = j && pc.id === j.a ? PINK : j && pc.id === j.b ? GREEN : paint(pc, st.colour)[0];
      }
      extraList.forEach(function (e) {
        var g = e.mesh.geometry, L = e.lab, all = e.all, ix = g.index.array, c = g.attributes.color.array, o = g.attributes.off.array, t, q = 0, v;
        for (t = 0; t < all.length; t += 3) if (show[L[all[t]]]) { ix[q++] = all[t]; ix[q++] = all[t + 1]; ix[q++] = all[t + 2]; }
        g.setDrawRange(0, q); g.index.needsUpdate = true;
        for (v = 0; v < L.length; v++) { var p = L[v]; if (!show[p]) continue; var cc = col[p]; c[3 * v] = cc[0]; c[3 * v + 1] = cc[1]; c[3 * v + 2] = cc[2]; o[v] = off[p]; }
        g.attributes.color.needsUpdate = true; g.attributes.off.needsUpdate = true;
      });
    }
    /* A scan cut stays where it is while the peel lifts strands off it. Moving it with the strands stretched the picture
       into long smears once the lifted layers spread far. The part of the cut whose strands have lifted is dimmed instead,
       so the peel line shows on the scan. */
    function dimPeeled(mat) {
      mat.onBeforeCompile = function (sh) {
        sh.uniforms.uThr = u.thr;
        sh.vertexShader = "attribute float off;\nvarying float vOff;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvOff = off;");
        sh.fragmentShader = "uniform float uThr;\nvarying float vOff;\n" + sh.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\nif (vOff > uThr) gl_FragColor.rgb *= 0.3;");
      };
      return mat;
    }
    function texPlane(geom, url) {
      var pa = geom.attributes.position, off = new Float32Array(pa.count), k;
      for (k = 0; k < pa.count; k++) off[k] = om(pa.getX(k), pa.getY(k), pa.getZ(k));
      geom.setAttribute("off", new T.BufferAttribute(off, 1));
      var mat = dimPeeled(new T.MeshBasicMaterial({ color: 0x222224, side: T.DoubleSide }));
      var m = new T.Mesh(geom, mat); m.frustumCulled = false; m.renderOrder = 2;
      if (typeof url === "string" && preTex[url]) { mat.map = preTex[url]; mat.color.set(0xffffff); delete preTex[url]; return m; }      // fetched before a swap (see load)
      Promise.resolve(url).then(function (u) {
        loader.load(u, function (tex) {
          tex.flipY = false; tex.minFilter = T.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
          mat.map = tex; mat.color.set(0xffffff); mat.needsUpdate = true; vw.draw();
        });
      });
      return m;
    }
    /* A join picture. Blocks from the block set keep their join pictures packed in one file (joins.bin, with joins.json
       giving each picture's place in it); window.BlockSource.pack says so (blocks.js). The pack comes down once, the
       first time a join is shown, and each picture is cut out of it. Without a pack: one file per picture, as block 1. */
    var pack = null;
    function joinPic(name) {
      if (!(window.BlockSource && window.BlockSource.pack)) return base + name;
      if (!pack) {
        pack = Promise.all([
          inline("joins.json") ? Promise.resolve(inline("joins.json")) : fetch(src("joins.json")).then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); }),
          fetch(src(window.BlockSource.packFile || "joins.bin")).then(function (r) {
            if (!r.ok) throw new Error("http");
            if (!/\.b64\.txt$/.test(window.BlockSource.packFile || "")) return r.arrayBuffer();
            return r.text().then(function (t) {   // the same bytes written as base64 text (claude.ai serves no binary .txt)
              var s = atob(t.replace(/\s+/g, "")), u = new Uint8Array(s.length);
              for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
              return u.buffer;
            });
          })
        ]).then(function (x) { return { idx: x[0].files || {}, buf: x[1], type: x[0].type || "image/jpeg", urls: {} }; }, function () { return null; });
      }
      return pack.then(function (p) {
        var at = p && p.idx[name];
        if (!at) return base + name;
        return p.urls[name] || (p.urls[name] = URL.createObjectURL(new Blob([p.buf.slice(at[0], at[0] + at[1])], { type: p.type })));
      });
    }
    function quad(c, a1, a2, h1, h2, seg) {      // a plane through c spanned by view-space axes a1, a2; uv runs 0..1 along each
      var n = seg + 1, pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), idx = [], i, j, k = 0;
      for (j = 0; j < n; j++) for (i = 0; i < n; i++, k++) {
        var a = h1[0] + (h1[1] - h1[0]) * i / seg, b = h2[0] + (h2[1] - h2[0]) * j / seg;
        pos[k * 3] = c[0] + a * a1[0] + b * a2[0]; pos[k * 3 + 1] = c[1] + a * a1[1] + b * a2[1]; pos[k * 3 + 2] = c[2] + a * a1[2] + b * a2[2];
        uv[k * 2] = i / seg; uv[k * 2 + 1] = j / seg;
      }
      for (j = 0; j < seg; j++) for (i = 0; i < seg; i++) { var q = j * n + i; idx.push(q, q + 1, q + n, q + 1, q + n + 1, q + n); }
      var g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("uv", new T.BufferAttribute(uv, 2)); g.setIndex(idx);
      return g;
    }
    function setAlpha(m) { m.material.opacity = st.alpha; m.material.transparent = st.alpha < 1; m.material.depthWrite = st.alpha >= 1; m.material.needsUpdate = true; }
    function apply() {
      if (!group) return;
      planes.p0.visible = st.p0; planes.p1.visible = st.p1; setAlpha(planes.p0); setAlpha(planes.p1);
      if (curGroup) curGroup.children.forEach(function (m) { if (m.userData.scan) { m.visible = st.local; setAlpha(m); } });
      group.getObjectByName("fibres").visible = st.col;
      if (st.bodies && bodyState === "none") loadBodies();
      if (st.ribbons && ribState === "none") loadRibbons();
      if (bodies) bodies.visible = st.bodies;
      u.thr.value = st.peel <= 0 ? 1e9 : omMax - st.peel * (omMax - omMin);
      follow();
      vw.draw();
    }
    function drawDots() {
      if (dots) { group.remove(dots); dispose(dots); }
      dots = new T.Group();
      var cols = { none: 0xffffff, right: 0x3ddc84, wrong: 0xff5a4f, jump: 0xff5a4f, notpap: 0x9a9aa2, unsure: 0xb48cff };
      if (st.guide) D.joins.forEach(function (j, i) {
        if (i === cur) return;
        var c = V(j.c), g = new T.SphereGeometry(2.6, 10, 8); g.translate(c[0], c[1], c[2]);
        var o = new Float32Array(g.attributes.position.count), jo = joinOff(j); o.fill(jo != null ? jo : om(c[0], c[1], c[2])); g.setAttribute("off", new T.BufferAttribute(o, 1));
        var mk = marks[j.key];
        var m = new T.Mesh(g, addPeel(new T.MeshBasicMaterial({ color: cols[mk ? mk.mark : "none"] || 0xffffff }), u)); m.frustumCulled = false; dots.add(m);
      });
      group.add(dots);
    }
    function showJoin(i, fly) {
      if (!D) return;
      var was = cur; want = i; cur = st.guide ? i : -1; var j = D.joins[i];
      if (cur !== was) aimL = joinLift();          // another join on show: nothing to follow from the last one
      if (curGroup) { group.getObjectByName("fibres").remove(curGroup); dispose(curGroup); }
      if (sel) sel.visible = selHalo.visible = false;
      curGroup = new T.Group();
      var role = [], two = [], oa = 0, ob = 0, fib = group.getObjectByName("fibres");
      if (cur < 0) {                // no join shown (Explore): every strand is an ordinary strand, no pair, no join line, no dots
        D.pieces.forEach(function (pc) { pc.near = false; });
        others.geometry.dispose(); others.geometry = tubeGeometry(lines(st.colour)); bodyColours();
        fib.add(curGroup); drawDots(); apply(); return;
      }
      D.pieces.forEach(function (pc) {
        if (pc.id === j.a) { role.push(pc.q); oa = offOf(pc); two.push({ p: pc.q, c: PINK, r: 2.4, o: oa }); }
        else if (pc.id === j.b) { role.push(pc.q); ob = offOf(pc); two.push({ p: pc.q, c: GREEN, r: 2.4, o: ob }); }
      });
      D.pieces.forEach(function (pc) {
        pc.near = false; if (pc.id === j.a || pc.id === j.b) return;
        var q = pc.q, a, b, k, r;
        for (r = 0; r < role.length && !pc.near; r++) for (a = 0; a < q.length && !pc.near; a += 3) for (b = 0, k = role[r]; b < k.length; b += 3) {
          var dx = q[a] - k[b], dy = q[a + 1] - k[b + 1], dz = q[a + 2] - k[b + 2];
          if (dx * dx + dy * dy + dz * dz < 121) { pc.near = true; break; }
        }
      });
      others.geometry.dispose(); others.geometry = tubeGeometry(lines(st.colour)); bodyColours();
      var pa = V(j.pa), pb = V(j.pb), cc = V(j.c);
      two.push({ p: pa.concat(pb), c: [1, 1, 1], r: 0.8, oo: [oa, ob] });
      var top = addPeel(new T.MeshBasicMaterial({ vertexColors: true, depthTest: false, transparent: true }), u);      // unlit: the pair keeps its exact legend colours
      var tm = new T.Mesh(tubeGeometry(two), top); tm.frustumCulled = false; tm.renderOrder = 9; curGroup.add(tm);
      [[pa, oa, 0xff3cc8], [pb, ob, 0x78ff78]].forEach(function (e) {
        var g = new T.SphereGeometry(4.2, 18, 12); g.translate(e[0][0], e[0][1], e[0][2]);
        var o = new Float32Array(g.attributes.position.count); o.fill(e[1]); g.setAttribute("off", new T.BufferAttribute(o, 1));
        var b = new T.Mesh(g, addPeel(new T.MeshBasicMaterial({ color: e[2], depthTest: false, transparent: true }), u)); b.frustumCulled = false; b.renderOrder = 11; curGroup.add(b);
      });
      var JH = D.meta.join_half, ax = j.fr.map(V), nn = ("000" + (j.i != null ? j.i : i)).slice(-4);   // j.i: the join's place in block.json, so a reordered list keeps its pictures
      [["s", ax[0], ax[2]], ["f", ax[0], ax[1]]].forEach(function (s) {       // the full-detail scan through this gap: side cut and face cut
        var m = texPlane(quad(cc, s[1], s[2], [-JH, JH], [-JH, JH], 16), joinPic("j" + nn + s[0] + ".jpg")); m.userData.scan = true; m.renderOrder = 3; curGroup.add(m);
      });
      fib.add(curGroup); drawDots(); apply();
      if (fly) { aim(); vw.o.dist = vw.clampDist(Math.max(Math.min(vw.o.dist, JOIN_DIST), 1.5 * pairSpan())); vw.draw(); }      // close, but far enough back to hold both ends when a peel pulls them apart
    }
    /* With the fibre bodies on, a tap picks the ribbon it lands on: a ray from the camera through the tap, tested against
       every triangle as it is drawn (lifted by the peel like the shader does); the nearest hit names the strand. Without a
       hit (or with bodies off) the tap falls back to the nearest centre-line within 12 pixels. */
    function bodyAt(x, y, w, h) {
      if (!bodies || !bodies.visible || bodyState !== "ready") return null;
      var ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2(x / w * 2 - 1, 1 - y / h * 2), vw.camera);
      bodies.updateMatrixWorld(); ray.ray.applyMatrix4(new T.Matrix4().copy(bodies.matrixWorld).invert());
      var O = ray.ray.origin, Dn = ray.ray.direction, ox = O.x, oy = O.y, oz = O.z, dx = Dn.x, dy = Dn.y, dz = Dn.z;
      var P = bodies.geometry.attributes.position.array, I = bodies.geometry.index.array, n = D.pieces.length, k, t, bestT = Infinity, bestP = -1;
      var L = new Float32Array(n), skip = new Uint8Array(n), mx = M.x, my = M.y, mz = M.z;
      for (k = 0; k < n; k++) { L[k] = lift(offOf(D.pieces[k])); skip[k] = hidden(D.pieces[k]) ? 1 : 0; }
      for (t = 0; t < I.length; t += 3) {
        var a = I[t], b = I[t + 1], c = I[t + 2], pa = bodyLab[a];
        if (pa >= n || skip[pa]) continue;
        var la = L[pa], lb = L[bodyLab[b]] || 0, lc = L[bodyLab[c]] || 0;
        var ax = P[3 * a] + mx * la, ay = P[3 * a + 1] + my * la, az = P[3 * a + 2] + mz * la;
        var e1x = P[3 * b] + mx * lb - ax, e1y = P[3 * b + 1] + my * lb - ay, e1z = P[3 * b + 2] + mz * lb - az;
        var e2x = P[3 * c] + mx * lc - ax, e2y = P[3 * c + 1] + my * lc - ay, e2z = P[3 * c + 2] + mz * lc - az;
        var px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
        if (det > -1e-9 && det < 1e-9) continue;
        var inv = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az, uu = (sx * px + sy * py + sz * pz) * inv;
        if (uu < 0 || uu > 1) continue;
        var qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, vv = (dx * qx + dy * qy + dz * qz) * inv;
        if (vv < 0 || uu + vv > 1) continue;
        var tt = (e2x * qx + e2y * qy + e2z * qz) * inv;
        if (tt > 0 && tt < bestT) { bestT = tt; bestP = pa; }
      }
      return bestP >= 0 ? D.pieces[bestP] : null;
    }
    vw.onTap = function (x, y) {
      if (!D || !st.col) return;
      var w = canvas.clientWidth, h = canvas.clientHeight, v = new T.Vector3(), best = bodyAt(x, y, w, h), bd = 12, k;
      if (!best) D.pieces.forEach(function (pc) {
        if (hidden(pc)) return;
        var q = pc.q, l = lift(offOf(pc));
        for (k = 0; k < q.length; k += 3) {
          v.set(q[k] + M.x * l, q[k + 1] + M.y * l, q[k + 2] + M.z * l).project(vw.camera);
          if (v.z < -1 || v.z > 1) continue;
          var d = Math.hypot((v.x + 1) / 2 * w - x, (1 - v.y) / 2 * h - y);
          if (d < bd) { bd = d; best = pc; }
        }
      });
      sel.visible = selHalo.visible = !!best;
      if (best) {
        sel.geometry.dispose(); sel.geometry = tubeGeometry([{ p: best.q, c: [1, 1, 1], r: 1.7, o: offOf(best) }]);
        selHalo.geometry.dispose(); selHalo.geometry = tubeGeometry([{ p: best.q, c: [1, 1, 1], r: 3.0, o: offOf(best) }]);
      }
      if (onPick) onPick(best); vw.draw();
    };
    /* Frame everything on show, lifted layers too (her ask, 2 Dec 22:38: "give me a button to optimize my view"). The camera
       keeps its angle; it moves to the middle of what is on show as seen from there and backs off until all of it fits.
       A lifted strand is counted where it is drawn (its points plus its lift along the peel direction). */
    function fitAll() {
        if (!D) return false;
        var e = vw.camera.matrixWorld.elements, R = [e[0], e[1], e[2]], U = [e[4], e[5], e[6]], F = [e[8], e[9], e[10]];      // camera right, up, and back towards the camera
        var pts = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], a, k;
        D.pieces.forEach(function (pc) {
          if (hidden(pc)) return;
          var q = pc.q, l = lift(offOf(pc)), step = 3 * Math.max(1, Math.floor(q.length / 3 / 12));
          for (k = 0; k < q.length; k += step) pts.push(q[k] + M.x * l, q[k + 1] + M.y * l, q[k + 2] + M.z * l);
        });
        if (!pts.length) return false;
        function span(ax) { var mn = 1e9, mx = -1e9, v; for (k = 0; k < pts.length; k += 3) { v = pts[k] * ax[0] + pts[k + 1] * ax[1] + pts[k + 2] * ax[2]; if (v < mn) mn = v; if (v > mx) mx = v; } return [mn, mx]; }
        var sr = span(R), su = span(U), sf = span(F), cr = (sr[0] + sr[1]) / 2, cu = (su[0] + su[1]) / 2, cf = (sf[0] + sf[1]) / 2;
        var c = [0, 1, 2].map(function (i) { return R[i] * cr + U[i] * cu + F[i] * cf; });
        var tv = Math.tan(vw.camera.fov * Math.PI / 360), th = tv * Math.max(vw.camera.aspect, 0.2), need = 0;
        for (k = 0; k < pts.length; k += 3) {
          var dx = pts[k] - c[0], dy = pts[k + 1] - c[1], dz = pts[k + 2] - c[2];
          var x = Math.abs(dx * R[0] + dy * R[1] + dz * R[2]), y = Math.abs(dx * U[0] + dy * U[1] + dz * U[2]), z = dx * F[0] + dy * F[1] + dz * F[2];
          need = Math.max(need, z + x / th, z + y / tv);
        }
        if (need * 1.15 > vw.max) vw.max = need * 1.15;      // a far lift may need more room than the usual limit
        vw.o.target.set(c[0], c[1], c[2]); vw.o.dist = vw.clampDist(need * 1.15); aimL = joinLift(); vw.draw();
        return true;
      }
    /* For the loupe: how far from the camera (along its line of sight) the strands inside a rectangle of the canvas are:
       the middle one of their sampled points, each counted where it is drawn. */
    vw.depthIn = function (x0, y0, x1, y1) {
      if (!D) return null;
      var w = canvas.clientWidth, h = canvas.clientHeight, cam = vw.camera, e = cam.matrixWorld.elements, cp = cam.position, v = new T.Vector3(), ds = [], k;
      D.pieces.forEach(function (pc) {
        if (hidden(pc)) return;
        var q = pc.q, l = lift(offOf(pc)), step = 3 * Math.max(1, Math.floor(q.length / 3 / 12));
        for (k = 0; k < q.length; k += step) {
          var X = q[k] + M.x * l, Y = q[k + 1] + M.y * l, Z = q[k + 2] + M.z * l;
          v.set(X, Y, Z).project(cam); if (v.z < -1 || v.z > 1) continue;
          var sx = (v.x + 1) / 2 * w, sy = (1 - v.y) / 2 * h;
          if (sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1) ds.push(-((X - cp.x) * e[8] + (Y - cp.y) * e[9] + (Z - cp.z) * e[10]));
        }
      });
      if (!ds.length) return null;
      ds.sort(function (a, b) { return a - b; }); return ds[ds.length >> 1];
    };
    function build(d) {
      D = d; var me = d.meta, TH = me.half, A = me.audit_half, lo = -me.n_in, hi = me.n_out, m = V(me.sheet_normal);
      M = new T.Vector3(m[0], m[1], m[2]); u.dir.value.copy(M);
      omMin = 1e9; omMax = -1e9;
      d.pieces.forEach(function (pc, kk) { var q = pc.p.slice(), k; for (k = 2; k < q.length; k += 3) q[k] = -q[k]; pc.q = q; pc.k = kk; byId[pc.id] = pc; omMin = Math.min(omMin, pc.d); omMax = Math.max(omMax, pc.d); });
      d.joins.forEach(function (j) { j.key = me.block + "_" + j.a + (j.ae ? "e" : "s") + "_" + j.b + (j.be ? "e" : "s"); });
      own = spreadColours(d.pieces);
      group = new T.Group();
      planes.p0 = texPlane(quad([0, 0, 0], [1, 0, 0], [0, 1, 0], [-TH, TH], [lo, hi], 48), src("p0.jpg"));
      planes.p1 = texPlane(quad([0, 0, 0], [0, 0, -1], [0, 1, 0], [-TH, TH], [lo, hi], 48), src("p1.jpg"));
      group.add(planes.p0); group.add(planes.p1);
      var fib = new T.Group(); fib.name = "fibres"; group.add(fib);
      others = new T.Mesh(new T.BufferGeometry(), addPeel(new T.MeshLambertMaterial({ vertexColors: true }), u)); others.frustumCulled = false; fib.add(others);
      // the selected strand: a neon cyan tube inside a dark halo. No colour code uses this cyan, and nothing else has a halo.
      selHalo = new T.Mesh(new T.BufferGeometry(), addPeel(new T.MeshBasicMaterial({ color: 0x02060c, depthTest: false, transparent: true, opacity: 0.8 }), u));
      selHalo.frustumCulled = false; selHalo.renderOrder = 9.5; selHalo.visible = false; fib.add(selHalo);
      sel = new T.Mesh(new T.BufferGeometry(), addPeel(new T.MeshBasicMaterial({ color: SELECTED, depthTest: false, transparent: true }), u));
      sel.frustumCulled = false; sel.renderOrder = 10; sel.visible = false; fib.add(sel);
      var zone = new T.BoxGeometry(2 * A, hi - lo, 2 * A); zone.translate(0, (hi + lo) / 2, 0);
      group.add(new T.LineSegments(new T.EdgesGeometry(zone), new T.LineBasicMaterial({ color: 0xffe84d })));
      var all = new T.BoxGeometry(2 * TH, hi - lo, 2 * TH); all.translate(0, (hi + lo) / 2, 0);
      group.add(new T.LineSegments(new T.EdgesGeometry(all), new T.LineBasicMaterial({ color: 0x55555c })));
      vw.scene.add(group);
    }
    /* Another block in the same view (her ask, 4 Dec 02:47: "only the content will change"): everything drawn for the block
       before goes, and every per-block store starts empty. Modules' hooks (colours, hides, peelBy) stay: they are the modules',
       and each module clears its own data (block.js calls their swap()). The camera, the canvas and the settings stay. */
    var loadTok = 0, gen = 0, preTex = {};
    /* A swap fetches the new block's two scan pictures before the old block leaves, so the new block comes in whole: no
       empty grey cuts for a moment while their pictures arrive. Given up after 5 s (the cuts then fill in when they come). */
    function preload(names) {
      return Promise.race([Promise.all(names.map(function (n) {
        var u = src(n);
        return new Promise(function (ok) {
          loader.load(u, function (tex) { tex.flipY = false; tex.minFilter = T.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true; preTex[u] = tex; ok(); }, undefined, function () { ok(); });
        });
      })), new Promise(function (ok) { setTimeout(ok, 5000); })]);
    }
    function teardown() {
      gen++;
      if (group) { vw.scene.remove(group); dispose(group); }
      D = null; M = null; group = null; others = null; cur = -1; curGroup = null; dots = null; sel = null; selHalo = null; own = {}; want = 0; planes = {};
      bodies = null; bodyLab = null; bodyState = "none"; bodyGone = ""; rib = null; ribState = "none"; extras = {}; extraList = []; fineHas = null; byId = {}; pack = null; aimL = 0;
    }
    return {
      /* opt.swap: a block in place of the one on show. The old block stays drawn until the new one has arrived, and the camera
         is not moved (blocks.js puts the carried or saved view on it right after). */
      load: function (dir, done, opt) {
        var swap = !!(opt && opt.swap), tok = ++loadTok;
        base = dir; pack = null;
        var slow = !onState ? 0 : swap ? setTimeout(function () { if (tok === loadTok) onState("Loading the block…"); }, 400) : (onState("Loading the block…"), 0);      // a swap says so only when it takes a while, so a quick one shows no text at all
        var ready = window.BlockSource && window.BlockSource.ready || Promise.resolve();      // blocks.js: a 10 mm box's file list comes first
        ready.then(function () { return fetch(src("block.json")); }).then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); })
          .then(function (d) { return swap ? preload(["p0.jpg", "p1.jpg"]).then(function () { return d; }) : d; })
          .then(function (d) {
            if (tok !== loadTok) return;          // a newer block was asked for meanwhile
            clearTimeout(slow);
            if (swap) teardown();
            var k = d.meta && d.meta.half > 300 ? d.meta.half / 171 : 1;      // a bigger box (the 10 mm boxes): start far enough back to see it whole
            big = k > 1;
            home.dist = 1000 * k; home.target = [0, -70 * k, 0]; home.max = 20000 * k;
            if (swap) vw.max = Math.max(vw.max, home.max); else if (k > 1) vw.reset();
            build(d); Object.keys(preTex).forEach(function (k) { preTex[k].dispose(); }); preTex = {};      // left over from a block asked for and then skipped
            if (onState) onState(""); done(d);
          })
          .catch(function () { if (tok === loadTok) { clearTimeout(slow); if (onState) onState("The block could not be loaded. Reload the page to try again."); } });
      },
      select: function (i, fly) { showJoin(i, fly !== false); },
      setMarks: function (m) { marks = m; if (D && group) { drawDots(); vw.draw(); } },
      addColour: function (name, f) { modes[name] = f; },
      setHide: function (f) { hideFn = f; },
      addHide: function (f) { hides.push(f); },
      addDim: function (f) { dims.push(f); },          // one more reason to hide a strand, beside setHide's (hxsheet.js: the wrapper)
      loadBodyFile: function (url) { return D ? loadExtra(url) : Promise.reject(new Error("not loaded")); },      // extra bodies on demand (see loadExtra)
      prefetch: function (url) { return cachedFetch(url).then(function () { return true; }, function () { return false; }); },
      realBodies: function (f) { realFn = typeof f === "function" ? f : null; if (D && others) { others.geometry.dispose(); others.geometry = tubeGeometry(lines(st.colour)); bodyColours(); vw.draw(); } },
      peelBy: function (f) {        // lift by another coordinate (null: back to depth); rebuilds what carries a peel coordinate
        peelFn = typeof f === "function" ? f : null;
        if (!D || !group) return;
        if (bodies) { var off = bodies.geometry.attributes.off, k; for (k = 0; k < bodyLab.length; k++) off.array[k] = D.pieces[bodyLab[k]] ? offOf(D.pieces[bodyLab[k]]) : 0; off.needsUpdate = true; }
        showJoin(want, false);
      },
      refresh: function () { if (D && others) { others.geometry.dispose(); others.geometry = tubeGeometry(lines(st.colour)); bodyColours(); vw.draw(); } },
      onBodies: function (f) { onBodies = f; },
      /* For a module that adds its own surface (hxsheet.js): a material that lifts with the peel by a per-vertex "off"
         attribute, and the peel coordinate of any strand. */
      overlay: function () { return D ? { peel: function (mat) { return addPeel(mat, u); }, offOf: offOf } : null; },
      lifted: function () { return D ? D.pieces.filter(function (pc) { return offOf(pc) > u.thr.value; }) : []; },
      clearPick: function () { if (sel) { sel.visible = selHalo.visible = false; vw.draw(); } },
      /* Select a strand by its id, as a tap would (every piece with that id), and fly the camera to its middle when asked. */
      selectId: function (id, fly) {
        if (!D || !sel) return null;
        var ps = D.pieces.filter(function (pc) { return pc.id === id; });
        sel.visible = selHalo.visible = ps.length > 0;
        if (ps.length) {
          sel.geometry.dispose(); sel.geometry = tubeGeometry(ps.map(function (pc) { return { p: pc.q, c: [1, 1, 1], r: 1.7, o: offOf(pc) }; }));
          selHalo.geometry.dispose(); selHalo.geometry = tubeGeometry(ps.map(function (pc) { return { p: pc.q, c: [1, 1, 1], r: 3.0, o: offOf(pc) }; }));
          if (fly) {
            var sx = 0, sy = 0, sz = 0, n = 0;
            ps.forEach(function (pc) { var q = pc.q, l = lift(offOf(pc)); for (var k = 0; k < q.length; k += 3) { sx += q[k] + M.x * l; sy += q[k + 1] + M.y * l; sz += q[k + 2] + M.z * l; n++; } });
            if (n) { vw.o.target.set(sx / n, sy / n, sz / n); vw.o.dist = 420; }
          }
        }
        if (onPick) onPick(ps[0] || null); vw.draw();
        return ps[0] || null;
      },
      set: function (name, value) {
        st[name] = value;
        if (name === "gain") u.gain.value = value;                 // how far a lifted strand flies out per voxel of depth past the peel line
        if ((name === "colour" || name === "bodies" || name === "ribbons") && others && D) { others.geometry.dispose(); others.geometry = tubeGeometry(lines(st.colour)); bodyColours(); }
        if (name === "guide" && D && group) showJoin(want, false);
        apply();
      },
      view: function (name) {
        if (name === "close") { vw.o.dist = vw.clampDist(1000); vw.draw(); return; }      // the small blocks' own level (about 5 mm across), where she is looking, same angle
        vw.reset(); aimL = joinLift();
        if (name === "join" && aim()) vw.o.dist = vw.clampDist(Math.max(300, 1.5 * pairSpan()));
        else if (name === "side") { vw.o.theta = 0; vw.o.phi = Math.PI / 2; }
        else if (name === "top") { vw.o.theta = 0; vw.o.phi = 0.02; }
        if (big && name !== "join") { vw.render(); fitAll(); }      // a big cut: the same angles, framed on what is on show (lifted layers too)
        vw.draw();
      },
      fit: function () { return fitAll(); },
      loupe: function (on, done) { vw.loupe = !!on; vw.onLoupeEnd = done || null; canvas.style.cursor = on ? "crosshair" : ""; },
      big: function () { return big; },
      slide: function (on) { vw.slide = !!on; },             // true: a plain drag slides the view (the hand button)
      aimJoin: function () { var ok = aim(); if (ok) vw.draw(); return ok; },        // point the camera at the join on show, keeping its angle and distance (false: no join on show)
      zoom: function (f) { vw.zoom(f); }, onPick: function (f) { onPick = f; }, range: function () { return [omMin, omMax]; }, state: st, viewer: vw
    };
  };
  V3D.addPeel = addPeel;
  V3D.Viewer = Viewer; V3D.hsl = hsl; V3D.FAM = FAM; V3D.PINK = PINK; V3D.GREEN = GREEN; V3D.tubeGeometry = tubeGeometry;
})();
