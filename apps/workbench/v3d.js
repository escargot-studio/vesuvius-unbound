/* 3D views for the fibre join check page. Needs three.js (global THREE).
   V3D.closeup(canvas) -> { show(i), set(name, value), view(name), zoom(f) }   one join at full scan detail
   V3D.band(canvas)    -> { load(), set(name, value), unroll(t), focus(i), view(name), zoom(f) }   the whole band, with a peel
   Local close-up axes: x = along the gap, y = across the stacked sheets, z = within the sheet (sign flipped so the view is not mirrored). */
(function () {
  "use strict";
  var T = window.THREE;
  var V3D = window.V3D = { ok: !!T };
  if (!T) return;

  function hsl(id) {              // one steady colour per piece id
    var h = (id * 0.61803398875) % 1, s = 0.62 + 0.3 * ((id * 0.137) % 1), l = 0.5 + 0.14 * ((id * 0.719) % 1);
    var c = new T.Color(); c.setHSL(h, s, l); return [c.r, c.g, c.b];
  }
  var GREY = [0.46, 0.46, 0.5], FAM = { H: [1, 0.62, 0.11], V: [0.18, 0.77, 1] }, PINK = [1, 0.235, 0.784], GREEN = [0.47, 1, 0.47];

  function Viewer(canvas, opts) {
    var self = this;
    this.canvas = canvas;
    this.renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x09090a, 1);
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(opts.fov || 32, 1, opts.near || 1, opts.far || 5000);
    this.light = new T.DirectionalLight(0xffffff, 0.55);
    this.scene.add(new T.AmbientLight(0xffffff, 0.7)); this.scene.add(this.light);
    this.home = opts.home; this.o = {}; this.reset();
    this.pending = false;
    var ptrs = {}, last = null, drawing = null;
    this.pencil = false; this.onDraw = null; this.after = null;
    function pts() { return Object.keys(ptrs).map(function (k) { return ptrs[k]; }); }
    canvas.addEventListener("pointerdown", function (e) {
      canvas.setPointerCapture(e.pointerId); ptrs[e.pointerId] = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; last = null; e.preventDefault(); canvas.focus({ preventScroll: true });
      /* Pencil on: one finger, pen or the left mouse button draws; a second finger stops the stroke and zooms or slides as usual. */
      var n = pts().length;
      if (self.pencil && self.onDraw && n === 1 && !e.shiftKey && (e.pointerType !== "mouse" || e.button === 0)) { drawing = e.pointerId; ptrs[e.pointerId].draw = true; self.onDraw("start", xy(e)); }
      else if (drawing !== null && n > 1) { ptrs[drawing] && (ptrs[drawing].draw = false); drawing = null; self.onDraw("cancel"); }
    });
    function xy(e) { var r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    canvas.addEventListener("pointermove", function (e) {
      if (!ptrs[e.pointerId]) return;
      var p = ptrs[e.pointerId], dx = e.clientX - p.x, dy = e.clientY - p.y, all;
      p.x = e.clientX; p.y = e.clientY; all = pts();
      if (p.draw) { self.onDraw("move", xy(e)); return; }
      if (self.pencil && all.length === 1 && !e.shiftKey && e.buttons === 1) return;   // a stroke that was stopped: do not start turning
      if (all.length === 1) {
        if (e.shiftKey || e.buttons === 2 || e.buttons === 4) self.pan(dx, dy);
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
      if (p && p.draw) { drawing = null; self.onDraw("end", xy(e)); up(e); return; }
      if (p && !self.pencil && self.onTap && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 5) { var r = canvas.getBoundingClientRect(); self.onTap(e.clientX - r.left, e.clientY - r.top); }
      up(e);
    });
    canvas.addEventListener("pointercancel", function (e) { var p = ptrs[e.pointerId]; if (p && p.draw) { drawing = null; self.onDraw("cancel"); } up(e); });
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
    this.light.position.copy(this.camera.position);
    if (this.before) this.before();
    this.renderer.render(this.scene, this.camera);
    if (this.after) this.after();
  };

  /* Tubes for a set of polylines, merged into one geometry with a colour per vertex. */
  function tubeGeometry(lines) {
    var SEG = 5, nv = 0, ni = 0, i, j, k;
    for (i = 0; i < lines.length; i++) { var n = lines[i].p.length / 3; nv += n * SEG; ni += (n - 1) * SEG * 6; }
    var pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), off = new Float32Array(nv);
    var idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), v = 0, q = 0;
    var t = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), ref = new T.Vector3();
    for (i = 0; i < lines.length; i++) {
      var p = lines[i].p, c = lines[i].c, r = lines[i].r, m = p.length / 3, base = v, oo = lines[i].oo, o1 = lines[i].o || 0;
      for (j = 0; j < m; j++) {
        var j0 = Math.max(j - 1, 0), j1 = Math.min(j + 1, m - 1);
        t.set(p[j1 * 3] - p[j0 * 3], p[j1 * 3 + 1] - p[j0 * 3 + 1], p[j1 * 3 + 2] - p[j0 * 3 + 2]);
        if (t.lengthSq() < 1e-9) t.set(1, 0, 0); t.normalize();
        var ax = Math.abs(t.x), ay = Math.abs(t.y), az = Math.abs(t.z);
        if (ax <= ay && ax <= az) ref.set(1, 0, 0); else if (ay <= az) ref.set(0, 1, 0); else ref.set(0, 0, 1);
        a.crossVectors(t, ref).normalize(); b.crossVectors(t, a);
        for (k = 0; k < SEG; k++) {
          var ang = k / SEG * Math.PI * 2, cs = Math.cos(ang), sn = Math.sin(ang);
          var nx = a.x * cs + b.x * sn, ny = a.y * cs + b.y * sn, nz = a.z * cs + b.z * sn;
          pos[v * 3] = p[j * 3] + nx * r; pos[v * 3 + 1] = p[j * 3 + 1] + ny * r; pos[v * 3 + 2] = p[j * 3 + 2] + nz * r;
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
  var TURN = [[0.2, 0.63, 0.17], [0.89, 0.1, 0.11], [0.12, 0.47, 0.71], [1, 0.5, 0], [0.42, 0.24, 0.6], [0.1, 0.75, 0.75], [0.85, 0.3, 0.6], [0.7, 0.7, 0.1]];
  function turnColour(n, f) { var c = TURN[(n - 1) % TURN.length], k = f === "H" ? 1.25 : 0.8; return [Math.min(1, c[0] * k + (f === "H" ? 0.12 : 0)), Math.min(1, c[1] * k + (f === "H" ? 0.12 : 0)), Math.min(1, c[2] * k + (f === "H" ? 0.12 : 0))]; }
  V3D.turnColour = turnColour;
  function depthColour(v) { var c = new T.Color(); c.setHSL((((v / 44) % 1) + 1) % 1, 0.85, 0.56); return [c.r, c.g, c.b]; }

  /* ---------- an edge block: every strand in a slab of the outer edge, with the joins to audit ---------- */
  V3D.block = function (canvas, onState) {
    var home = { theta: 0.5, phi: 1.0, dist: 1000, target: [0, -70, 0], min: 40, max: 20000 };
    var u = { thr: { value: 1e9 }, gain: { value: 4 }, dir: { value: new T.Vector3(0, 1, 0) } };
    var vw = new Viewer(canvas, { home: home, near: 2, far: 60000 });
    var st = { col: true, p0: true, p1: true, local: true, colour: "focus", alpha: 1, peel: 0, hideLabelled: false, bodies: false, gain: 4 };
    var D = null, M = null, group = null, others = null, cur = -1, curGroup = null, dots = null, sel = null, planes = {}, omMin = 0, omMax = 1;
    var loader = new T.TextureLoader(), onPick = null, base = "", marks = {}, labels = {}, bodies = null, bodyLab = null, bodyState = "none", onBodies = null;
    function V(p) { return [p[0], p[1], -p[2]]; }                    // local (t, n, z) -> view
    function om(x, y, z) { return x * M.x + y * M.y + z * M.z; }      // outward coordinate of a view-space point
    function lift(o) { return u.gain.value * Math.max(0, o - u.thr.value); }
    function paint(pc, mode) {      // colour and tube radius of one piece in a colour mode
      var c, r = 1.0, lab = labels[pc.id];
      if (mode === "turn") { c = lab ? turnColour(lab, pc.f) : GREY; r = lab ? 1.2 : 0.7; }
      else if (mode === "focus") { c = pc.near ? FAM[pc.f] : GREY; r = pc.near ? 1.3 : 0.7; }
      else if (mode === "family") c = FAM[pc.f]; else if (mode === "depth") c = depthColour(pc.d); else c = hsl(pc.id);
      return [c, r];
    }
    function lines(mode) {
      var out = [], j = cur >= 0 ? D.joins[cur] : null;
      D.pieces.forEach(function (pc) {
        if (j && (pc.id === j.a || pc.id === j.b)) return;
        if (st.hideLabelled && labels[pc.id]) return;
        var cr = paint(pc, mode);
        out.push({ p: pc.q, c: cr[0], r: cr[1], o: pc.d });
      });
      return out;
    }
    /* Fibre bodies: each strand grown outwards through bright papyrus voxels (tools/block_grow.py), one mesh with a piece
       index on every vertex. An estimate of the fibre's real shape; the fibre set itself stores centre-lines only. */
    function bodyColours() {
      if (!bodies) return;
      var col = bodies.geometry.attributes.color.array, j = cur >= 0 ? D.joins[cur] : null, k, c;
      var per = D.pieces.map(function (pc) {
        if (j && pc.id === j.a) return PINK; if (j && pc.id === j.b) return GREEN;
        if (st.hideLabelled && labels[pc.id]) return [0.13, 0.13, 0.14];
        return paint(pc, st.colour)[0];
      });
      for (k = 0; k < bodyLab.length; k++) { c = per[bodyLab[k]] || GREY; col[3 * k] = c[0]; col[3 * k + 1] = c[1]; col[3 * k + 2] = c[2]; }
      bodies.geometry.attributes.color.needsUpdate = true;
    }
    function loadBodies() {
      if (bodyState !== "none") return; bodyState = "loading"; if (onState) onState("Loading the fibre bodies…");
      var meta;
      fetch(base + "bodies.json").then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); })
        .then(function (m) {
          meta = m; var bin = atob(m.b64), n = bin.length, bytes = new Uint8Array(n), i; m.b64 = null;
          for (i = 0; i < n; i++) bytes[i] = bin.charCodeAt(i);
          return bytes.buffer;
        })
        .then(function (buf) {
          var nv = meta.nv, q = new Uint16Array(buf, 0, nv * 3), o = meta.origin, s = meta.scale, k;
          bodyLab = new Uint16Array(buf, nv * 6, nv);
          var pos = new Float32Array(nv * 3), off = new Float32Array(nv);
          for (k = 0; k < nv; k++) {
            pos[3 * k] = o[0] + q[3 * k] * s; pos[3 * k + 1] = o[1] + q[3 * k + 1] * s; pos[3 * k + 2] = -(o[2] + q[3 * k + 2] * s);
            off[k] = D.pieces[bodyLab[k]] ? D.pieces[bodyLab[k]].d : 0;
          }
          var g = new T.BufferGeometry();
          g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("off", new T.BufferAttribute(off, 1));
          g.setAttribute("color", new T.BufferAttribute(new Float32Array(nv * 3), 3));
          g.setIndex(new T.BufferAttribute(new Uint32Array(buf, nv * 8, meta.nf * 3), 1)); g.computeVertexNormals();
          bodies = new T.Mesh(g, addPeel(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), u)); bodies.frustumCulled = false;
          group.getObjectByName("fibres").add(bodies); bodyState = "ready"; bodyColours(); if (onState) onState(""); apply();
        }).catch(function () { bodyState = "none"; st.bodies = false; if (onState) onState("The fibre bodies could not be loaded."); if (onBodies) onBodies(false); });
    }
    function texPlane(geom, url) {
      var pa = geom.attributes.position, off = new Float32Array(pa.count), k;
      for (k = 0; k < pa.count; k++) off[k] = om(pa.getX(k), pa.getY(k), pa.getZ(k));
      geom.setAttribute("off", new T.BufferAttribute(off, 1));
      var mat = addPeel(new T.MeshBasicMaterial({ color: 0x222224, side: T.DoubleSide }), u);
      var m = new T.Mesh(geom, mat); m.frustumCulled = false; m.renderOrder = 2;
      loader.load(url, function (tex) {
        tex.flipY = false; tex.minFilter = T.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
        mat.map = tex; mat.color.set(0xffffff); mat.needsUpdate = true; vw.draw();
      });
      return m;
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
      if (bodies) bodies.visible = st.bodies;
      u.thr.value = st.peel <= 0 ? 1e9 : omMax - st.peel * (omMax - omMin);
      vw.draw();
    }
    function drawDots() {
      if (dots) { group.remove(dots); dispose(dots); }
      dots = new T.Group();
      var cols = { none: 0xffffff, right: 0x3ddc84, wrong: 0xff5a4f, jump: 0xff5a4f, notpap: 0x9a9aa2, unsure: 0xffc94d };
      D.joins.forEach(function (j, i) {
        if (i === cur) return;
        var c = V(j.c), g = new T.SphereGeometry(2.6, 10, 8); g.translate(c[0], c[1], c[2]);
        var o = new Float32Array(g.attributes.position.count); o.fill(om(c[0], c[1], c[2])); g.setAttribute("off", new T.BufferAttribute(o, 1));
        var mk = marks[j.key];
        var m = new T.Mesh(g, addPeel(new T.MeshBasicMaterial({ color: cols[mk ? mk.mark : "none"] || 0xffffff }), u)); m.frustumCulled = false; dots.add(m);
      });
      group.add(dots);
    }
    function showJoin(i, fly) {
      if (!D) return;
      cur = i; var j = D.joins[i];
      if (curGroup) { group.getObjectByName("fibres").remove(curGroup); dispose(curGroup); }
      if (sel) sel.visible = false;
      curGroup = new T.Group();
      var role = [], two = [], oa = 0, ob = 0, fib = group.getObjectByName("fibres");
      D.pieces.forEach(function (pc) {
        if (pc.id === j.a) { role.push(pc.q); two.push({ p: pc.q, c: PINK, r: 2.4, o: pc.d }); oa = pc.d; }
        else if (pc.id === j.b) { role.push(pc.q); two.push({ p: pc.q, c: GREEN, r: 2.4, o: pc.d }); ob = pc.d; }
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
      var top = addPeel(new T.MeshLambertMaterial({ vertexColors: true, depthTest: false, transparent: true }), u);
      var tm = new T.Mesh(tubeGeometry(two), top); tm.frustumCulled = false; tm.renderOrder = 9; curGroup.add(tm);
      [[pa, oa, 0xff3cc8], [pb, ob, 0x78ff78]].forEach(function (e) {
        var g = new T.SphereGeometry(4.2, 18, 12); g.translate(e[0][0], e[0][1], e[0][2]);
        var o = new Float32Array(g.attributes.position.count); o.fill(e[1]); g.setAttribute("off", new T.BufferAttribute(o, 1));
        var b = new T.Mesh(g, addPeel(new T.MeshBasicMaterial({ color: e[2], depthTest: false, transparent: true }), u)); b.frustumCulled = false; b.renderOrder = 11; curGroup.add(b);
      });
      var JH = D.meta.join_half, ax = j.fr.map(V), nn = ("000" + (j.i != null ? j.i : i)).slice(-4);   // j.i: the join's place in block.json, so a reordered list keeps its pictures
      [["s", ax[0], ax[2]], ["f", ax[0], ax[1]]].forEach(function (s) {       // the full-detail scan through this gap: side cut and face cut
        var m = texPlane(quad(cc, s[1], s[2], [-JH, JH], [-JH, JH], 16), base + "j" + nn + s[0] + ".jpg"); m.userData.scan = true; m.renderOrder = 3; curGroup.add(m);
      });
      fib.add(curGroup); drawDots(); apply();
      if (fly) { vw.o.target.set(cc[0], cc[1] + lift(om(cc[0], cc[1], cc[2])), cc[2]); vw.o.dist = Math.min(vw.o.dist, 330); vw.draw(); }
    }
    vw.onTap = function (x, y) {
      if (!D || !st.col) return;
      var w = canvas.clientWidth, h = canvas.clientHeight, v = new T.Vector3(), best = null, bd = 12, k;
      D.pieces.forEach(function (pc) {
        if (st.hideLabelled && labels[pc.id]) return;
        var q = pc.q, l = lift(pc.d);
        for (k = 0; k < q.length; k += 3) {
          v.set(q[k] + M.x * l, q[k + 1] + M.y * l, q[k + 2] + M.z * l).project(vw.camera);
          if (v.z < -1 || v.z > 1) continue;
          var d = Math.hypot((v.x + 1) / 2 * w - x, (1 - v.y) / 2 * h - y);
          if (d < bd) { bd = d; best = pc; }
        }
      });
      sel.visible = !!best;
      if (best) { sel.geometry.dispose(); sel.geometry = tubeGeometry([{ p: best.q, c: [1, 1, 1], r: 1.6, o: best.d }]); }
      if (onPick) onPick(best); vw.draw();
    };
    function build(d) {
      D = d; var me = d.meta, TH = me.half, A = me.audit_half, lo = -me.n_in, hi = me.n_out, m = V(me.sheet_normal);
      M = new T.Vector3(m[0], m[1], m[2]); u.dir.value.copy(M);
      omMin = 1e9; omMax = -1e9;
      d.pieces.forEach(function (pc) { var q = pc.p.slice(), k; for (k = 2; k < q.length; k += 3) q[k] = -q[k]; pc.q = q; omMin = Math.min(omMin, pc.d); omMax = Math.max(omMax, pc.d); });
      d.joins.forEach(function (j) { j.key = me.block + "_" + j.a + (j.ae ? "e" : "s") + "_" + j.b + (j.be ? "e" : "s"); });
      group = new T.Group();
      planes.p0 = texPlane(quad([0, 0, 0], [1, 0, 0], [0, 1, 0], [-TH, TH], [lo, hi], 48), base + "p0.jpg");
      planes.p1 = texPlane(quad([0, 0, 0], [0, 0, -1], [0, 1, 0], [-TH, TH], [lo, hi], 48), base + "p1.jpg");
      group.add(planes.p0); group.add(planes.p1);
      var fib = new T.Group(); fib.name = "fibres"; group.add(fib);
      others = new T.Mesh(new T.BufferGeometry(), addPeel(new T.MeshLambertMaterial({ vertexColors: true }), u)); others.frustumCulled = false; fib.add(others);
      sel = new T.Mesh(new T.BufferGeometry(), addPeel(new T.MeshBasicMaterial({ color: 0xffe84d, depthTest: false, transparent: true, opacity: 0.9 }), u));
      sel.frustumCulled = false; sel.renderOrder = 10; sel.visible = false; fib.add(sel);
      var zone = new T.BoxGeometry(2 * A, hi - lo, 2 * A); zone.translate(0, (hi + lo) / 2, 0);
      group.add(new T.LineSegments(new T.EdgesGeometry(zone), new T.LineBasicMaterial({ color: 0xffe84d })));
      var all = new T.BoxGeometry(2 * TH, hi - lo, 2 * TH); all.translate(0, (hi + lo) / 2, 0);
      group.add(new T.LineSegments(new T.EdgesGeometry(all), new T.LineBasicMaterial({ color: 0x55555c })));
      vw.scene.add(group);
    }
    return {
      load: function (dir, done) {
        base = dir; if (onState) onState("Loading the block…");
        fetch(dir + "block.json").then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); })
          .then(function (d) { build(d); if (onState) onState(""); done(d); })
          .catch(function () { if (onState) onState("The block could not be loaded. Reload the page to try again."); });
      },
      select: function (i, fly) { showJoin(i, fly !== false); },
      setMarks: function (m) { marks = m; if (D && group) { drawDots(); vw.draw(); } },
      setLabels: function (m) { labels = m; if (D && others) { others.geometry.dispose(); others.geometry = tubeGeometry(lines(st.colour)); bodyColours(); vw.draw(); } },
      onBodies: function (f) { onBodies = f; },
      lifted: function () { return D ? D.pieces.filter(function (pc) { return pc.d > u.thr.value; }) : []; },
      clearPick: function () { if (sel) { sel.visible = false; vw.draw(); } },
      set: function (name, value) {
        st[name] = value;
        if (name === "gain") u.gain.value = value;                 // how far a lifted strand flies out per voxel of depth past the peel line
        if ((name === "colour" || name === "hideLabelled") && others && D) { others.geometry.dispose(); others.geometry = tubeGeometry(lines(st.colour)); bodyColours(); }
        apply();
      },
      view: function (name) {
        var j = cur >= 0 && D ? V(D.joins[cur].c) : null;
        vw.reset();
        if (name === "join" && j) { vw.o.target.set(j[0], j[1] + lift(om(j[0], j[1], j[2])), j[2]); vw.o.dist = 300; }
        else if (name === "side") { vw.o.theta = 0; vw.o.phi = Math.PI / 2; }
        else if (name === "top") { vw.o.theta = 0; vw.o.phi = 0.02; }
        vw.draw();
      },
      zoom: function (f) { vw.zoom(f); }, onPick: function (f) { onPick = f; }, range: function () { return [omMin, omMax]; }, state: st, viewer: vw
    };
  };
  /* Pencil layer: freehand notes for the person, never data. Strokes are kept as 3D points on the flat pane that faced the
     camera through the view centre when they were drawn, so they stay on the spot when the view turns. They are painted on a
     separate 2D canvas over the 3D one, as a flat dotted violet line with a dark edge: no strand is drawn dotted, and the layer
     never touches the strands, the join answers or the turn labels. */
  V3D.PENCIL = "#c9a2ff";
  V3D.doodle = function (vw, cv, onChange) {
    var ctx = cv.getContext("2d"), strokes = [], cur = null, lastXY = null, show = true, v = new T.Vector3(), fwd = new T.Vector3();
    var MAXS = 400, MAXP = 1500;
    function world(x, y) {
      var c = vw.canvas, cam = vw.camera;
      var d = new T.Vector3(x / c.clientWidth * 2 - 1, 1 - y / c.clientHeight * 2, 0.5).unproject(cam).sub(cam.position).normalize();
      cam.getWorldDirection(fwd);
      var t = vw.o.target.clone().sub(cam.position).dot(fwd) / Math.max(d.dot(fwd), 1e-6);
      var p = cam.position.clone().addScaledVector(d, t), r = function (a) { return Math.round(a * 10) / 10; };
      return [r(p.x), r(p.y), r(p.z)];
    }
    function path(s, w, h) {
      var cam = vw.camera, open = false, n = s.p.length / 3, i;
      for (i = 0; i < n; i++) {
        v.set(s.p[3 * i], s.p[3 * i + 1], s.p[3 * i + 2]).project(cam);
        if (v.z > 1 || v.z < -1) { open = false; continue; }
        var x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h;
        if (open) ctx.lineTo(x, y); else { ctx.moveTo(x, y); if (n === 1 || i === n - 1) ctx.lineTo(x + 0.01, y); open = true; }
      }
    }
    function paint() {
      var c = vw.canvas, w = c.clientWidth, h = c.clientHeight, pr = Math.min(window.devicePixelRatio || 1, 2), all, k;
      if (!w || !h) return;
      if (cv.width !== Math.round(w * pr) || cv.height !== Math.round(h * pr)) { cv.width = Math.round(w * pr); cv.height = Math.round(h * pr); }
      ctx.setTransform(pr, 0, 0, pr, 0, 0); ctx.clearRect(0, 0, w, h);
      if (!show) return;
      all = cur ? strokes.concat([cur]) : strokes; if (!all.length) return;
      ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.setLineDash([0.01, 7.5]);
      ctx.beginPath(); for (k = 0; k < all.length; k++) path(all[k], w, h);
      ctx.strokeStyle = "rgba(0,0,0,.9)"; ctx.lineWidth = 6.5; ctx.stroke();
      ctx.strokeStyle = V3D.PENCIL; ctx.lineWidth = 3.6; ctx.stroke();
      ctx.setLineDash([]);
    }
    vw.after = paint;
    vw.onDraw = function (what, at) {
      if (what === "start") {
        if (strokes.length >= MAXS) { cur = null; if (onChange) onChange("full"); return; }
        cur = { p: world(at[0], at[1]) }; lastXY = at; show = true;
      } else if (what === "move" && cur) {
        if (Math.hypot(at[0] - lastXY[0], at[1] - lastXY[1]) < 2.5 || cur.p.length >= MAXP * 3) return;
        Array.prototype.push.apply(cur.p, world(at[0], at[1])); lastXY = at;
      } else if (what === "end" && cur) { strokes.push(cur); cur = null; if (onChange) onChange("drawn"); }
      else if (what === "cancel") cur = null;
      paint();
    };
    function clean(list) {
      var out = [];
      (Array.isArray(list) ? list : []).forEach(function (s) {
        var p = s && s.p; if (!Array.isArray(p) || p.length < 3 || p.length % 3 || p.length > MAXP * 3) return;
        for (var i = 0; i < p.length; i++) if (typeof p[i] !== "number" || !isFinite(p[i])) return;
        if (out.length < MAXS) out.push({ p: p.slice() });
      });
      return out;
    }
    return {
      on: function (b) { vw.pencil = !!b; vw.canvas.style.cursor = b ? "crosshair" : ""; if (!b) { cur = null; paint(); } },
      undo: function () { if (!strokes.length) return false; strokes.pop(); paint(); if (onChange) onChange("undone"); return true; },
      clear: function () { if (!strokes.length) return false; strokes = []; paint(); if (onChange) onChange("cleared"); return true; },
      show: function (b) { show = !!b; paint(); },
      get: function () { return strokes.map(function (s) { return { p: s.p.slice() }; }); },
      set: function (list) { if (cur) return; strokes = clean(list); paint(); },
      count: function () { return strokes.length; }, busy: function () { return !!cur; }
    };
  };
  V3D.addPeel = addPeel;
  V3D.Viewer = Viewer; V3D.hsl = hsl; V3D.FAM = FAM; V3D.PINK = PINK; V3D.GREEN = GREEN; V3D.tubeGeometry = tubeGeometry;
})();
