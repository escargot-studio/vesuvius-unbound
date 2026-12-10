/* Scan textures in 3D (the Slice viewer), in the private and public workbench. A module of its own: remove this file,
   blk/<block>/scan3d.jpg and scan3d.json and its script tag, and the workbench runs without it. The public copy reads
   each block's scan3d files from the Hugging Face dataset, block 1's from blk/b0/.

   Shows the raw X-ray scan of the block's yellow box as a solid you can cut, the way the official renders sweep a cut
   through a scroll: everything on one side of a cut plane is taken away, the cut face shows the scan at full detail
   (one scan voxel, 9.4 um, per texture step), and where the cut face is air the view looks on through the gap to the
   next papyrus surface, lit so its shape shows. The data is the scan itself (tools/prep_scan3d.py), not the fibre
   model, so it shows everything the strands leave out: voids, mineral specks, cracks, crackle, flakes.

   Tagging: "Tag a spot", tap the scan, pick a bucket. Each tag keeps the block, its place in block voxels and in scan
   coordinates (x, y, z of the full scroll volume, so a tag survives a fibre-model rerun), the cut it was seen on, and
   the time. Saved in the page database, collection "texture_tags", one document per tag (id: block_time). */
(function () {
  "use strict";
  var DIR = (window.BlockSource && window.BlockSource.dir) || "blk/b0/", OTHER = !!(window.BlockSource && !window.BlockSource.extras);
  /* Block 1's scan cut sits in blk/b0/ (scan3d.json + scan3d.jpg). The other blocks' cuts would need 53 more files and the
     claude.ai page is at its file limit, so there their pictures live in the page's asset store and ONE index,
     blk/scan3d-all.json, holds every block's card plus "src", the picture's address (tools/pack_scan3d.py). Anywhere else
     (a local copy staged with scan3d.json/scan3d.jpg per block) the block folder is read as for block 1. */
  var BID = (window.BlockSource && window.BlockSource.id) || "b0";
  function scanCard() {
    var own = function () { return fetch(DIR + "scan3d.json").then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); }).then(function (h) { h.src = DIR + "scan3d.jpg"; return h; }); };
    if (!OTHER || (document.documentElement.hasAttribute("data-public") && !window.claude)) return own();      // the public copy on GitHub Pages reads every block's cut from its Hugging Face folder (a claude.ai preview uses the index)
    return fetch("blk/scan3d-all.json").then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); }).then(function (all) {
      var h = all.blocks && all.blocks[BID]; if (!h) throw new Error("none"); return h;
    }).catch(function (e) { if (e && e.message === "none") throw e; return own(); });
  }
  var BUCKETS = [
    { k: "fibres", label: "Fibres", c: "#e8c35a" },
    { k: "voids", label: "Dark voids", c: "#5aa9ff" },
    { k: "specks", label: "Mineral specks", c: "#ffffff" },
    { k: "flakes", label: "Flakes", c: "#ff9f43" },
    { k: "cracks", label: "Cracks", c: "#ff5a4f" },
    { k: "crackle", label: "Crackle", c: "#ff4fd8" },
    { k: "creases", label: "Creases", c: "#b48cff" },
    { k: "hairs", label: "Hair-like lines", c: "#7dffb0" },
    { k: "meshing", label: "Meshing artefact", c: "#9a9aa2" },
    { k: "other", label: "Other / unsure", c: "#3fd0d0" }
  ];
  var BK = {}; BUCKETS.forEach(function (b) { BK[b.k] = b; });
  var AXES = { z: "Horizontal", sheet: "Along the sheet", t: "Upright, along the edge" };

  var api = null, view = null, vw = null, T = null, $ = function (id) { return document.getElementById(id); };
  var head = null, vox = null, tex = null, mesh = null, mat = null, marks = null, loading = false, failed = false;
  var st = { on: false, axis: "z", pos: 0.5, flip: false, iso: 0.42, bright: 1, hide: true, hx: false, hxa: 0.85 };
  var hxMesh = null, hxSegs = [], hxSig = "";       // HerculeX layers where the sheet crosses the cut (hxsheet.js has the data)
  var SURF = null;      // the papyrus surface from block.json (n where papyrus starts, on a grid over t and z), to hide the holder wall
  var tags = {}, tagging = false, pending = null, playing = 0, scanWas = null;
  var B = null;
  var scanTab = document.documentElement.getAttribute("data-mode") === "scan", autoOn = false;     // nav.js: the "Slice viewer" tab      // box in view space: { lo: [x, y, z], hi: [x, y, z] }

  function el(tag, attrs, html) { var x = document.createElement(tag); for (var k in attrs || {}) x.setAttribute(k, attrs[k]); if (html != null) x.innerHTML = html; return x; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function msg(t) { $("s3msg").textContent = t || ""; }

  /* ---------- the cut ---------- */
  function cutNormal() {      // view space; points to the side that is taken away first
    if (st.axis === "z") return [0, 0, -1];             // local +z (up the scroll) is view -z
    if (st.axis === "t") return [1, 0, 0];
    var m = api.data().meta.sheet_normal, v = [m[0], m[1], -m[2]], l = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / l, v[1] / l, v[2] / l];
  }
  function cutRange(n) {
    var lo = 1e9, hi = -1e9;
    [0, 1].forEach(function (a) { [0, 1].forEach(function (b) { [0, 1].forEach(function (c) {
      var d = (a ? B.hi[0] : B.lo[0]) * n[0] + (b ? B.hi[1] : B.lo[1]) * n[1] + (c ? B.hi[2] : B.lo[2]) * n[2];
      lo = Math.min(lo, d); hi = Math.max(hi, d);
    }); }); });
    return [lo, hi];
  }
  function cut() {            // { n, d, s }: keep the points p with s * (p.n - d) <= 0
    var n = cutNormal(), r = cutRange(n), s = st.flip ? -1 : 1;
    var d = st.flip ? r[0] + st.pos * (r[1] - r[0]) : r[1] - st.pos * (r[1] - r[0]);
    return { n: n, d: d, s: s };
  }
  function kept(p, c) { return c.s * (p[0] * c.n[0] + p[1] * c.n[1] + p[2] * c.n[2] - c.d) <= 0.5; }

  /* ---------- the shader: march each pixel's ray through the kept part of the box ---------- */
  var VS = "varying vec3 vPos;\nvoid main(){ vec4 w = modelMatrix * vec4(position, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
  var FS = [
    "precision highp float; precision highp sampler3D;",
    "uniform sampler3D uVol; uniform vec3 uLo; uniform vec3 uHi; uniform vec3 uSize; uniform vec3 uN; uniform float uD; uniform float uS;",
    "uniform float uIso; uniform float uAir; uniform float uBright; uniform vec3 uLight; uniform mat4 uVP;",
    "uniform sampler2D uSurf; uniform float uHide; uniform vec3 uSurfG;",
    "varying vec3 vPos;",
    "vec3 tc(vec3 p){ vec3 f = (vec3(p.x, p.y, -p.z) - vec3(uLo.x, uLo.y, -uHi.z)) / (vec3(uHi.x, uHi.y, -uLo.z) - vec3(uLo.x, uLo.y, -uHi.z)); return f * (uSize - 1.0) / uSize + 0.5 / uSize; }",
    "float surfN(vec3 p){ vec2 g = (vec2(p.x, -p.z) - uSurfG.x) / uSurfG.y + 0.5; return texture(uSurf, g / uSurfG.z).r * 260.0 - 190.0; }",
    "float sv(vec3 p){ if (uHide > 0.5 && p.y > surfN(p) + 6.0) return 0.0; return texture(uVol, tc(p)).r; }",
    "void main(){",
    "  vec3 ro = cameraPosition, rd = normalize(vPos - ro);",
    "  vec3 inv = 1.0 / (rd + vec3(1e-7)); vec3 a = (uLo - ro) * inv, b = (uHi - ro) * inv, mn = min(a, b), mx = max(a, b);",
    "  float tn = max(max(max(mn.x, mn.y), mn.z), 0.0), tf = min(min(mx.x, mx.y), mx.z);",
    "  float g0 = uS * (dot(ro, uN) - uD), gd = uS * dot(rd, uN);",
    "  if (abs(gd) > 1e-6) { float tp = -g0 / gd; if (gd > 0.0) tf = min(tf, tp); else tn = max(tn, tp); } else if (g0 > 0.0) discard;",
    "  if (tn >= tf) discard;",
    "  vec3 p = ro + rd * tn; float v = sv(p); vec3 col; float th = tn;",
    "  if (v > uAir) {",                     // the ray enters through a cut face (the cut plane or a side of the box) on papyrus or holder
    "    col = vec3(clamp(v * uBright, 0.0, 1.0));",
    "  } else {",                           // air on the face: look on through the gap to the next surface
    "    float t = tn; bool hit = false;",
    "    for (int i = 0; i < 900; i++) { t += 0.7; if (t > tf) break; v = sv(ro + rd * t); if (v > uIso) { hit = true; break; } }",
    "    if (!hit) discard;",
    "    float lo = t - 0.7, hi = t;",
    "    for (int k = 0; k < 4; k++) { float m = 0.5 * (lo + hi); if (sv(ro + rd * m) > uIso) hi = m; else lo = m; }",
    "    th = hi; p = ro + rd * th;",
    "    vec3 g = vec3(sv(p + vec3(1,0,0)) - sv(p - vec3(1,0,0)), sv(p + vec3(0,1,0)) - sv(p - vec3(0,1,0)), sv(p + vec3(0,0,1)) - sv(p - vec3(0,0,1)));",
    "    vec3 nrm = length(g) > 1e-5 ? -normalize(g) : -rd;",
    "    float lam = 0.35 + 0.45 * max(dot(nrm, normalize(uLight)), 0.0) + 0.3 * max(dot(nrm, -rd), 0.0);",
    "    float depthFade = 1.0 - clamp((th - tn) / 260.0, 0.0, 0.55);",
    "    col = vec3(0.93, 0.9, 0.84) * clamp(sv(p + nrm * 1.2) * 0.0 + 0.55 + 0.45 * clamp(v * uBright, 0.0, 1.0), 0.0, 1.0) * lam * depthFade;",
    "  }",
    "  vec4 clip = uVP * vec4(p, 1.0);",
    "  gl_FragDepth = clamp(0.5 * clip.z / clip.w + 0.5, 0.0, 1.0);",
    "  gl_FragColor = vec4(col, 1.0);",
    "}"
  ].join("\n");

  function build3d() {
    var S = head.size;
    tex = new T.DataTexture3D(vox, S[0], S[1], S[2]);
    tex.format = T.RedFormat; tex.type = T.UnsignedByteType; tex.minFilter = tex.magFilter = T.LinearFilter;
    tex.unpackAlignment = 1; tex.generateMipmaps = false; tex.needsUpdate = true;
    mat = new T.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS, side: T.BackSide, depthTest: true, depthWrite: true,
      uniforms: {
        uVol: { value: tex }, uLo: { value: new T.Vector3().fromArray(B.lo) }, uHi: { value: new T.Vector3().fromArray(B.hi) },
        uSize: { value: new T.Vector3(S[0], S[1], S[2]) }, uN: { value: new T.Vector3() }, uD: { value: 0 }, uS: { value: 1 },
        uIso: { value: st.iso }, uAir: { value: st.iso }, uBright: { value: st.bright }, uLight: { value: new T.Vector3(-0.5, 0.8, 0.6) }, uVP: { value: new T.Matrix4() }, uSurf: { value: surfTex() }, uHide: { value: st.hide ? 1 : 0 }, uSurfG: { value: new T.Vector3(SURF.lo, SURF.step, SURF.n) }
      }
    });
    var g = new T.BoxGeometry(B.hi[0] - B.lo[0], B.hi[1] - B.lo[1], B.hi[2] - B.lo[2]);
    g.translate((B.hi[0] + B.lo[0]) / 2, (B.hi[1] + B.lo[1]) / 2, (B.hi[2] + B.lo[2]) / 2);
    mesh = new T.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 1;
    marks = new T.Group(); marks.renderOrder = 12;
    vw.scene.add(mesh); vw.scene.add(marks);
    var before = vw.before;
    vw.before = function () {      // the light follows the camera, up and to the left, like the strands' light
      if (before) before();
      if (!mat) return;
      vw.camera.updateMatrixWorld(); vw.camera.matrixWorldInverse.copy(vw.camera.matrixWorld).invert();
      mat.uniforms.uVP.value.multiplyMatrices(vw.camera.projectionMatrix, vw.camera.matrixWorldInverse);
      var e = vw.camera.matrixWorld.elements, f = new T.Vector3().subVectors(vw.o.target, vw.camera.position).normalize();
      mat.uniforms.uLight.value.set(e[4] * 0.9 - e[0] * 0.8 - f.x, e[5] * 0.9 - e[1] * 0.8 - f.y, e[6] * 0.9 - e[2] * 0.8 - f.z);
    };
  }
  function update() {
    if (!mat) return;
    var c = cut();
    mat.uniforms.uN.value.fromArray(c.n); mat.uniforms.uD.value = c.d; mat.uniforms.uS.value = c.s;
    mat.uniforms.uIso.value = st.iso; mat.uniforms.uAir.value = st.iso; mat.uniforms.uBright.value = st.bright; mat.uniforms.uHide.value = st.hide ? 1 : 0;
    mesh.visible = st.on; marks.visible = st.on;
    marks.children.forEach(function (m) { m.visible = m.userData.pending || kept(m.userData.v, c); });
    $("s3postxt").textContent = depthWords();
    hxDraw(); hxStatus();
    flatSoon();
    vw.draw();
  }
  function depthWords() {
    var n = cutNormal(), r = cutRange(n), um = api.data().meta.voxel_um || 9.362;
    return st.pos <= 0 ? "nothing cut away" : (st.pos * (r[1] - r[0]) * um / 1000).toFixed(2) + " mm cut away";
  }

  /* ---------- loading: one JPEG mosaic of z slices -> a 3D texture ---------- */
  function load() {
    if (loading || vox) return;
    loading = true; msg("Loading the scan (about 3 MB)…");
    if (!vw.renderer.capabilities.isWebGL2) { failed = true; msg("This browser cannot show 3D scans (it needs WebGL 2)."); return; }
    var me = BID;          // a block swapped in meanwhile drops this load
    scanCard().then(function (h) {
      if (me !== BID) throw new Error("gone");
      head = h;
      return new Promise(function (ok, bad) { var im = new Image(); im.crossOrigin = "anonymous"; im.onload = function () { ok(im); }; im.onerror = bad; im.src = h.src;     /* crossOrigin: Hugging Face on the public copy; without CORS the canvas cannot be read */ });
    }).then(function (im) {
      if (me !== BID) throw new Error("gone");
      var S = head.size, W = S[0], N = S[1], Z = S[2], cols = head.cols;
      var cv = document.createElement("canvas"); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
      var cx = cv.getContext("2d"); cx.drawImage(im, 0, 0);
      var px = cx.getImageData(0, 0, cv.width, cv.height).data, cw = cv.width, k, y, x;
      vox = new Uint8Array(W * N * Z);
      for (k = 0; k < Z; k++) {
        var ox = (k % cols) * W, oy = Math.floor(k / cols) * N, base = k * W * N;
        for (y = 0; y < N; y++) { var row = ((oy + y) * cw + ox) * 4, o = base + y * W; for (x = 0; x < W; x++) vox[o + x] = px[row + 4 * x]; }
      }
      cv.width = cv.height = 1;
      B = { lo: [head.t[0], head.n[0], -head.z[1]], hi: [head.t[1], head.n[1], -head.z[0]] };
      surfInit(); if (!SURF) { st.hide = false; $("s3hide").checked = false; $("s3hide").disabled = true; }
      build3d(); loading = false; drawTags(); update(); msg("");
    }).catch(function (e) { if (me !== BID) return; loading = false; failed = true; msg(e && e.message === "none" ? "There is no scan cut for this block yet." : "The 3D scan could not be loaded."); });
  }

  /* The holder wall: the scan of the tube the scroll sits in, a smooth bright shell just outside the papyrus. With "Hide the
     holder wall" on, anything more than 6 voxels outside the papyrus surface found by prep_block.py counts as air. */
  function surfInit() {
    var s = api.data().surf; if (!s || !Array.isArray(s.data)) return;
    var n = s.n, h = (n - 1) * s.step / 2, b = new Uint8Array(n * n), k;
    for (k = 0; k < n * n; k++) b[k] = Math.max(0, Math.min(255, Math.round((s.data[k] + 190) / 260 * 255)));
    SURF = { lo: -h, step: s.step, n: n, b: b, d: s.data };
  }
  function surfTex() {
    if (!SURF) return null;
    var t = new T.DataTexture(SURF.b, SURF.n, SURF.n, T.RedFormat, T.UnsignedByteType);
    t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
  }
  function surfAt(t, z) {
    if (!SURF) return 1e9;
    var i = Math.max(0, Math.min(SURF.n - 1, Math.round((t - SURF.lo) / SURF.step))), j = Math.max(0, Math.min(SURF.n - 1, Math.round((z - SURF.lo) / SURF.step)));
    return SURF.d[j * SURF.n + i];
  }


  /* ---------- HerculeX layers on the cut (her ask, 2 Dec 21:48: "add HerculeX layers here too, similar UX control") ----------
     The HerculeX sheet (hxsheet.js, window.HxLayers) is a surface; where it crosses the cut plane it leaves a line. Each line
     is drawn in its layer's colour on the cut face in 3D (a thin band lying in the cut, a hair in front of it) and on the
     flat view. Layer 1 is the outermost pass of the sheet through the block, as in the Peel box. */
  function hxColour(l) { var c = window.HxLayers.colour(l - 1); return c; }
  function hxCss(l, a) { var c = hxColour(l); return "rgba(" + Math.round(c[0] * 255) + "," + Math.round(c[1] * 255) + "," + Math.round(c[2] * 255) + "," + a + ")"; }
  function clipBox(q) {      // the part of a segment inside the scan box (the sheet reaches beyond it), or null
    var t0 = 0, t1 = 1, a;
    for (a = 0; a < 3; a++) {
      var p = q[a], d = q[a + 3] - p;
      if (Math.abs(d) < 1e-9) { if (p < B.lo[a] || p > B.hi[a]) return null; continue; }
      var u = (B.lo[a] - p) / d, v = (B.hi[a] - p) / d; if (u > v) { var w = u; u = v; v = w; }
      t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 >= t1) return null;
    }
    return [0, 1, 2].map(function (i) { return q[i] + t0 * (q[i + 3] - q[i]); }).concat([0, 1, 2].map(function (i) { return q[i] + t1 * (q[i + 3] - q[i]); }));
  }
  function hxCut() {          // the sheet's triangles cut by the plane: [[x0, y0, z0, x1, y1, z1, layer], ...] in view space
    var G = window.HxLayers && window.HxLayers.sheet(), out = [];
    if (!G || !B) return out;
    var c = cut(), n = c.n, P = G.pos, I = G.idx, L = G.layer, k;
    var dist = function (i) { return P[i * 3] * n[0] + P[i * 3 + 1] * n[1] + P[i * 3 + 2] * n[2] - c.d; };
    for (k = 0; k < I.length; k += 3) {
      var ids = [I[k], I[k + 1], I[k + 2]], d = ids.map(dist), pts = [], e;
      if ((d[0] > 0 && d[1] > 0 && d[2] > 0) || (d[0] < 0 && d[1] < 0 && d[2] < 0)) continue;
      for (e = 0; e < 3; e++) {
        var a = e, b = (e + 1) % 3;
        if ((d[a] < 0) === (d[b] < 0) || d[a] === d[b]) continue;
        var f = d[a] / (d[a] - d[b]), A = ids[a] * 3, Bb = ids[b] * 3;
        pts.push(P[A] + f * (P[Bb] - P[A]), P[A + 1] + f * (P[Bb + 1] - P[A + 1]), P[A + 2] + f * (P[Bb + 2] - P[A + 2]));
      }
      if (pts.length === 6) { var sg = clipBox(pts); if (sg) { sg.push(L[ids[0]]); out.push(sg); } }
    }
    return out;
  }
  function hxDraw() {         // rebuild the bands when the cut or the switch changed
    if (!vox) return;
    var G = st.hx && window.HxLayers && window.HxLayers.sheet(), c = cut(), sig = G ? [st.axis, st.pos, st.flip].join("|") : "off";
    if (sig === hxSig && hxMesh) { hxMesh.visible = !!G && st.on; hxMesh.material.opacity = st.hxa; return; }
    hxSig = sig; hxSegs = G ? hxCut() : [];
    if (hxMesh) { vw.scene.remove(hxMesh); hxMesh.geometry.dispose(); hxMesh.material.dispose(); hxMesh = null; }
    if (!hxSegs.length) return;
    var pos = new Float32Array(hxSegs.length * 18), col = new Float32Array(hxSegs.length * 18), W = 1.3, n = c.n, lift = c.s * 0.8;   // a hair onto the cut-away side, where the viewer looks from
    hxSegs.forEach(function (g, i) {
      var dx = g[3] - g[0], dy = g[4] - g[1], dz = g[5] - g[2];
      var wx = dy * n[2] - dz * n[1], wy = dz * n[0] - dx * n[2], wz = dx * n[1] - dy * n[0], l = Math.hypot(wx, wy, wz) || 1;
      wx *= W / l; wy *= W / l; wz *= W / l;
      var ox = n[0] * lift, oy = n[1] * lift, oz = n[2] * lift, cc = hxColour(g[6]);
      var q = [[g[0] - wx, g[1] - wy, g[2] - wz], [g[0] + wx, g[1] + wy, g[2] + wz], [g[3] + wx, g[4] + wy, g[5] + wz], [g[3] - wx, g[4] - wy, g[5] - wz]];
      [0, 1, 2, 0, 2, 3].forEach(function (v, j) { var o = i * 18 + j * 3; pos[o] = q[v][0] + ox; pos[o + 1] = q[v][1] + oy; pos[o + 2] = q[v][2] + oz; col[o] = cc[0]; col[o + 1] = cc[1]; col[o + 2] = cc[2]; });
    });
    var geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("color", new T.BufferAttribute(col, 3));
    hxMesh = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, opacity: st.hxa, depthWrite: false }));
    hxMesh.frustumCulled = false; hxMesh.renderOrder = 11; hxMesh.visible = st.on; vw.scene.add(hxMesh);
  }
  function hxStatus() {
    var H = window.HxLayers, el2 = $("s3hxmsg"), lg = $("s3hxkey"); if (!el2) return;
    lg.innerHTML = "";
    if (!st.hx) { el2.textContent = ""; return; }
    if (!H) { el2.textContent = "HerculeX layers are not part of this page."; return; }
    if (H.failed()) { el2.textContent = "The HerculeX sheet does not reach this block."; return; }
    var G = H.sheet(); if (!G) { el2.textContent = "Loading the HerculeX sheet\u2026"; return; }
    var seen = {}; hxSegs.forEach(function (g) { seen[g[6]] = 1; });
    var ls = Object.keys(seen).map(Number).sort(function (a, b) { return a - b; });
    var wrp = ls[0] === 0, np = ls.length - (wrp ? 1 : 0);      // layer 0 is the wrapper round the scroll (hxsheet.js): not papyrus, not counted
    el2.textContent = ls.length ? "This cut crosses " + np + " of the block\u2019s " + G.n + " HerculeX layer" + (G.n === 1 ? "" : "s") + (wrp ? ", and the wrapper." : ".") : "The HerculeX sheet does not cross this cut. Move the cut.";
    ls.forEach(function (l) { var s2 = el("span", {}, ""); s2.innerHTML = '<i style="background:' + hxCss(l, 1) + '"></i>'; s2.appendChild(document.createTextNode(l ? "Layer " + l + (l === 1 ? " (outermost)" : "") : "Wrapper (not papyrus)")); lg.appendChild(s2); });
  }
  function setHx(on) {
    st.hx = !!on; $("s3hx").checked = st.hx; $("s3hxa").disabled = !st.hx; $("s3hxop").setAttribute("aria-disabled", String(!st.hx));
    if (st.hx && window.HxLayers && !window.HxLayers.sheet()) window.HxLayers.want();
    update();
  }

  /* ---------- the flat view: the cut face as a plain picture, one pixel per scan voxel, like the organisers' cross-sections ---------- */
  function trilin(x, y, z) {      // block voxel coordinates (t, n, local z) -> 0..255, 0 outside
    var S = head.size, fx = (x - head.t[0]) / head.step, fy = (y - head.n[0]) / head.step, fz = (z - head.z[0]) / head.step;
    var i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz);
    if (i < 0 || j < 0 || k < 0 || i >= S[0] - 1 || j >= S[1] - 1 || k >= S[2] - 1) return -1;
    var a = fx - i, b = fy - j, c = fz - k, X = S[0], XY = S[0] * S[1], o = i + X * j + XY * k;
    var v00 = vox[o] * (1 - a) + vox[o + 1] * a, v10 = vox[o + X] * (1 - a) + vox[o + X + 1] * a;
    var v01 = vox[o + XY] * (1 - a) + vox[o + XY + 1] * a, v11 = vox[o + XY + X] * (1 - a) + vox[o + XY + X + 1] * a;
    return (v00 * (1 - b) + v10 * b) * (1 - c) + (v01 * (1 - b) + v11 * b) * c;
  }
  function flatAxes() {           // in local (t, n, z): the cut normal and two directions across the picture (right, up)
    var n = cutNormal(), N = [n[0], n[1], -n[2]], up, right;
    if (st.axis === "z") { right = [1, 0, 0]; up = [0, 1, 0]; }          // looking down the scroll: along the edge across, outwards up
    else if (st.axis === "t") { right = [0, 0, 1]; up = [0, 1, 0]; }
    else {                                                               // along the sheet: up the scroll is up, the edge direction across
      var z = [0, 0, 1], d = z[0] * N[0] + z[1] * N[1] + z[2] * N[2];
      up = [z[0] - d * N[0], z[1] - d * N[1], z[2] - d * N[2]]; var l = Math.hypot(up[0], up[1], up[2]); up = up.map(function (x) { return x / l; });
      right = [up[1] * N[2] - up[2] * N[1], up[2] * N[0] - up[0] * N[2], up[0] * N[1] - up[1] * N[0]];
    }
    return { N: N, up: up, right: right };
  }
  function drawFlat(cv) {
    if (!vox || !cv) return;
    var c = cut(), A = flatAxes(), H = 0, k;
    var cen = [(B.lo[0] + B.hi[0]) / 2, (B.lo[1] + B.hi[1]) / 2, -(B.lo[2] + B.hi[2]) / 2];      // local
    var dc = cen[0] * A.N[0] + cen[1] * A.N[1] + cen[2] * A.N[2], on = [cen[0] + (c.d - dc) * A.N[0], cen[1] + (c.d - dc) * A.N[1], cen[2] + (c.d - dc) * A.N[2]];
    [[head.t[0], head.t[1]], [head.n[0], head.n[1]], [head.z[0], head.z[1]]].forEach(function (r, i) { H += Math.pow((r[1] - r[0]) / 2, 2); });
    H = Math.ceil(Math.sqrt(H));
    var x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, W = 2 * H, img = new ImageData(W, W), px = img.data, lo = 255 * st.iso * 0.75, hi = Math.max(lo + 20, 255 / st.bright), any = false;
    for (var y = 0; y < W; y++) for (var x = 0; x < W; x++) {
      var a = x - H + 0.5, b = H - y - 0.5;
      var v = trilin(on[0] + a * A.right[0] + b * A.up[0], on[1] + a * A.right[1] + b * A.up[1], on[2] + a * A.right[2] + b * A.up[2]);
      if (v > 0 && st.hide && on[1] + a * A.right[1] + b * A.up[1] > surfAt(on[0] + a * A.right[0] + b * A.up[0], on[2] + a * A.right[2] + b * A.up[2]) + 6) v = 0;
      var g = v < 0 ? 0 : Math.max(0, Math.min(255, (v - lo) / (hi - lo) * 235 + 20));
      if (v >= 0) { any = true; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      k = 4 * (y * W + x); px[k] = px[k + 1] = px[k + 2] = v < 0 ? 0 : g; px[k + 3] = 255;
    }
    if (!any) { cv.width = cv.height = 8; return false; }
    var tmp = document.createElement("canvas"); tmp.width = W; tmp.height = W; tmp.getContext("2d").putImageData(img, 0, 0);
    cv.width = x1 - x0 + 1; cv.height = y1 - y0 + 1;      // only the part of the cut inside the box
    var cx = cv.getContext("2d"); cx.drawImage(tmp, -x0, -y0);
    if (st.hx && hxSegs.length) {      // the HerculeX lines on the picture: local (t, n, z) = view (t, n, -z)
      var px2 = function (x, y, z) { var dx = x - on[0], dy = y - on[1], dz = -z - on[2]; return [dx * A.right[0] + dy * A.right[1] + dz * A.right[2] + H - x0, H - (dx * A.up[0] + dy * A.up[1] + dz * A.up[2]) - y0]; };
      cx.lineWidth = Math.max(1.5, cv.width / 160); cx.lineCap = "round";
      hxSegs.forEach(function (g) { var p = px2(g[0], g[1], g[2]), q = px2(g[3], g[4], g[5]); cx.strokeStyle = hxCss(g[6], st.hxa); cx.beginPath(); cx.moveTo(p[0], p[1]); cx.lineTo(q[0], q[1]); cx.stroke(); });
    }
    return true;
  }
  var flatTimer = 0;
  function flatSoon() { if (!vox) return; clearTimeout(flatTimer); flatTimer = setTimeout(function () { drawFlat($("s3flat")); if ($("s3big").open) drawFlat($("s3bigcv")); }, 60); }

  /* ---------- picking a spot: the same ray march as the shader, on the processor ---------- */
  function sampleAt(p) {
    var S = head.size, f = [(p[0] - B.lo[0]) / (B.hi[0] - B.lo[0]), (p[1] - B.lo[1]) / (B.hi[1] - B.lo[1]), (-p[2] + B.hi[2]) / (B.hi[2] - B.lo[2])];
    var i = Math.round(f[0] * (S[0] - 1)), j = Math.round(f[1] * (S[1] - 1)), k = Math.round(f[2] * (S[2] - 1));
    if (i < 0 || j < 0 || k < 0 || i >= S[0] || j >= S[1] || k >= S[2]) return 0;
    if (st.hide && p[1] > surfAt(p[0], -p[2]) + 6) return 0;
    return vox[i + S[0] * (j + S[1] * k)] / 255;
  }
  function pick(x, y) {
    var w = vw.canvas.clientWidth, h = vw.canvas.clientHeight, ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(x / w * 2 - 1, 1 - y / h * 2), vw.camera);
    var ro = ray.ray.origin.toArray(), rd = ray.ray.direction.toArray(), tn = 0, tf = 1e9, a, c = cut();
    for (a = 0; a < 3; a++) {
      var iv = 1 / (rd[a] || 1e-9), t0 = (B.lo[a] - ro[a]) * iv, t1 = (B.hi[a] - ro[a]) * iv;
      tn = Math.max(tn, Math.min(t0, t1)); tf = Math.min(tf, Math.max(t0, t1));
    }
    var g0 = c.s * (ro[0] * c.n[0] + ro[1] * c.n[1] + ro[2] * c.n[2] - c.d), gd = c.s * (rd[0] * c.n[0] + rd[1] * c.n[1] + rd[2] * c.n[2]);
    if (Math.abs(gd) > 1e-6) { var tp = -g0 / gd; if (gd > 0) tf = Math.min(tf, tp); else tn = Math.max(tn, tp); } else if (g0 > 0) return null;
    if (tn >= tf) return null;
    var at = function (t) { return [ro[0] + rd[0] * t, ro[1] + rd[1] * t, ro[2] + rd[2] * t]; };
    if (sampleAt(at(tn + 0.01)) > st.iso) return at(tn + 0.01);
    for (var t = tn; t <= tf; t += 0.5) if (sampleAt(at(t)) > st.iso) return at(t);
    return null;
  }

  /* ---------- tags ---------- */
  function toScan(v) {      // view (t, n, -z) -> scan x, y, z of the whole volume
    var me = api.data().meta, o = me.origin_xyz, A = me.axes, t = v[0], n = v[1], z = -v[2];
    return [0, 1, 2].map(function (i) { return Math.round((o[i] + t * A.t[i] + n * A.n_out[i] + z * A.z[i]) * 10) / 10; });
  }
  function sphere(v, colour, r, pend) {
    var g = new T.SphereGeometry(r, 14, 10); g.translate(v[0], v[1], v[2]);
    var m = new T.Mesh(g, new T.MeshBasicMaterial({ color: colour, depthTest: !pend, transparent: !!pend, opacity: pend ? 0.9 : 1 }));
    m.frustumCulled = false; m.renderOrder = 12; m.userData = { v: v, pending: !!pend }; return m;
  }
  function drawTags() {
    if (!marks) return;
    marks.children.slice().forEach(function (m) { marks.remove(m); m.geometry.dispose(); m.material.dispose(); });
    var blk = api.data().meta.block;
    Object.keys(tags).forEach(function (id) { var t = tags[id]; if (t.block !== blk) return; marks.add(sphere([t.p[0], t.p[1], -t.p[2]], (BK[t.b] || BK.other).c, 2.4)); });
    if (pending) marks.add(sphere(pending, 0x00f0ff, 3.2, true));
    list(); update();
  }
  function list() {
    var D = api.data(), blk = D ? D.meta.block : "", n = {}, ids = Object.keys(tags).filter(function (id) { return tags[id].block === blk; });
    ids.forEach(function (id) { n[tags[id].b] = (n[tags[id].b] || 0) + 1; });
    $("s3count").textContent = ids.length ? ids.length + ": " + BUCKETS.filter(function (b) { return n[b.k]; }).map(function (b) { return b.label.toLowerCase() + " " + n[b.k]; }).join(", ") : "none yet";
    var ul = $("s3list"); ul.innerHTML = "";
    ids.sort(function (a, b) { return tags[b].at - tags[a].at; }).slice(0, 40).forEach(function (id) {
      var t = tags[id], b = BK[t.b] || BK.other, li = el("li");
      li.innerHTML = '<i class="sw" style="background:' + b.c + '"></i><button type="button" class="s3go">' + esc(b.label) + "</button>" +
        '<span class="s3where">' + esc(AXES[t.cut && t.cut.axis] || "") + (t.note ? " · " + esc(t.note) : "") + '</span><button type="button" class="s3del" aria-label="Delete this tag">×</button>';
      li.querySelector(".s3go").addEventListener("click", function () { goTo(t); });
      li.querySelector(".s3del").addEventListener("click", function () { remove(id); });
      ul.appendChild(li);
    });
  }
  function goTo(t) {
    if (t.cut) { st.axis = t.cut.axis in AXES ? t.cut.axis : st.axis; st.pos = +t.cut.pos || 0; st.flip = !!t.cut.flip; syncControls(); }
    vw.o.target.set(t.p[0], t.p[1], -t.p[2]); vw.o.dist = Math.min(vw.o.dist, 260); update();
  }
  function localSave() { var o = {}; Object.keys(tags).forEach(function (k) { o[k] = tags[k]; }); return o; }
  function saveTag(id, rec) {
    if (rec) tags[id] = rec; else delete tags[id];
    api.save("texture_tags", id, rec, localSave(), { ok: function () { msg(rec ? "Tag saved." : "Tag deleted."); }, err: function () { msg("The tag could not be saved."); } });
    drawTags();
  }
  function remove(id) { saveTag(id, null); }
  function choose(k) {
    if (!pending) return;
    var D = api.data(), now = Date.now(), id = D.meta.block + "_" + now, v = pending, r = function (x) { return Math.round(x * 10) / 10; };
    var rec = { block: D.meta.block, scan: D.meta.scan, b: k, p: [r(v[0]), r(v[1]), r(-v[2])], xyz: toScan(v), space: "p: block voxels (t, n, z); xyz: scan voxels of the full volume",
      cut: { axis: st.axis, pos: Math.round(st.pos * 1000) / 1000, flip: st.flip }, note: ($("s3note").value || "").slice(0, 200), at: now };
    pending = null; $("s3note").value = ""; $("s3pick").hidden = true; saveTag(id, rec);
  }
  function cleanTag(v) {
    if (!v || typeof v !== "object" || !Array.isArray(v.p) || v.p.length !== 3 || !BK[v.b]) return null;
    for (var i = 0; i < 3; i++) if (typeof v.p[i] !== "number" || !isFinite(v.p[i])) return null;
    return { block: String(v.block || ""), scan: String(v.scan || ""), b: v.b, p: v.p.slice(), xyz: Array.isArray(v.xyz) ? v.xyz.slice(0, 3) : null, space: String(v.space || ""),
      cut: v.cut && typeof v.cut === "object" ? { axis: String(v.cut.axis), pos: +v.cut.pos || 0, flip: !!v.cut.flip } : null,
      note: typeof v.note === "string" ? v.note.slice(0, 200) : "", at: +v.at || 0 };
  }
  function setTagging(on) {
    tagging = !!on; $("s3tag").setAttribute("aria-pressed", String(tagging));
    vw.canvas.style.cursor = tagging ? "crosshair" : "";
    if (!tagging) { pending = null; $("s3pick").hidden = true; drawTags(); }
    msg(tagging ? "Tap the scan where you see the texture." : "");
  }

  /* ---------- the card ---------- */
  /* Same look as the Controls card (index.html "App layout and look"): an uppercase header, rows of .tools with a .gl label,
     label.spread for a name and its control, .seg buttons, .btn buttons, the switch, and (i) buttons that open a pop-up. */
  var CSS = "#bk-s3 .insphead{display:flex;flex-direction:row;align-items:center;justify-content:flex-start;gap:8px;padding-right:120px}#bk-s3 .insphead .ibtn{margin-left:0}#bk-s3 .insphead h2{flex:none}" +
    "#bk-s3 .s3pop{position:relative}#bk-s3 .s3info{position:absolute;z-index:30;left:12px;right:12px;margin-top:6px;padding:12px 40px 12px 14px;background:var(--surface);border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 32px rgba(15,23,42,.25)}#bk-s3 .s3info[hidden]{display:none}#bk-s3 .s3info .lede{margin:0;font-size:12px;line-height:1.5}#bk-s3 .s3info .iclose{position:absolute;right:6px;top:6px}" +
    "#bk-s3 #s3axis{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px}#bk-s3 .seg button{padding:8px 6px;line-height:1.3}" +
    "#bk-s3 .seg.s3btns{display:grid;grid-template-columns:1fr 1fr;gap:6px}" +
    "#bk-s3 .s3line{display:flex;align-items:center;gap:8px}#bk-s3 .s3line input[type=range]{flex:1;width:auto}#bk-s3 .s3line .depth{min-width:0;font:400 11px var(--mono);color:var(--muted)}" +
    "#bk-s3 .s3tagrow{display:flex}" +
    "#bk-s3 button[aria-pressed=true]{background:var(--accent-soft);border-color:var(--accent);color:var(--accent)}" +
    "#bk-s3 .gl .ibtn{margin-left:auto}" +
    "#s3pick{padding:10px;border-radius:12px;border:1px solid var(--line);background:var(--bg)}#s3pick .chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}" +
    "#s3pick b{font-size:12px;font-weight:600;color:var(--ink)}" +
    "#s3pick .chips button{font:500 11.5px var(--sans);padding:6px 9px;border-radius:8px;border:1px solid var(--line);background:var(--surface);color:var(--ink2);cursor:pointer;display:inline-flex;align-items:center;gap:6px}#s3pick .chips button:hover{background:var(--soft)}" +
    "#s3pick .chips i,#s3list i{display:inline-block;width:10px;height:10px;border-radius:50%;border:1px solid #0004}" +
    "#s3note{width:100%;margin-top:8px;font:13px var(--sans);padding:7px 9px;border-radius:8px;border:1px solid var(--line);background:var(--surface);color:var(--ink);box-sizing:border-box}" +
    "#s3list{list-style:none;padding:0;margin:0;max-height:220px;overflow:auto}#s3list:empty{display:none}#s3list li{display:flex;align-items:center;gap:6px;font-size:12px;padding:3px 0}" +
    "#s3list .s3go{font:600 12px var(--sans);background:none;border:0;padding:0;color:var(--ink);cursor:pointer}#s3list .s3go:hover{color:var(--accent)}" +
    "#s3list .s3where{color:var(--muted);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#s3list .s3del{background:none;border:0;color:var(--muted);cursor:pointer;font-size:1rem}" +
    "#bk-s3 .s3guide dl{margin:0}#bk-s3 .s3guide dt{font-size:12px;font-weight:600;color:var(--ink);margin-top:10px;display:flex;align-items:center;gap:6px}#bk-s3 .s3guide dd{margin:2px 0 0 16px;font-size:11.5px;line-height:1.45;color:var(--muted)}" +
    "#bk-s3 .s3guide dt i{display:inline-block;width:10px;height:10px;border-radius:50%;border:1px solid #0004}" +
    "#bk-s3 .s3hxop{display:flex;flex-direction:column;align-items:stretch;gap:4px;padding-left:22px;font-size:12px;font-weight:500;color:var(--ink2)}#bk-s3 .s3hxop input[type=range]{width:100%}#bk-s3 .s3hxop[aria-disabled=true]{opacity:.45}" +
    "#bk-s3 .s3hxrow{display:flex;align-items:center;justify-content:space-between;gap:8px}#bk-s3 .s3hxrow label{display:inline-flex;align-items:center;gap:8px;font-weight:500}" +
    "#s3hxkey{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:11px;color:var(--ink2)}#s3hxkey:empty{display:none}#s3hxkey i{display:inline-block;width:12px;height:4px;border-radius:2px;margin-right:5px;vertical-align:middle}" +
    "#s3flat{width:100%;border-radius:10px;border:1px solid var(--line);background:#000;cursor:zoom-in;display:block}";
  function ib(id, box, what) { return '<button type="button" class="ibtn" id="' + id + '" aria-expanded="false" aria-controls="' + box + '" aria-label="About ' + what + '" title="About ' + what + '">i</button>'; }
  function pop(id, x, what, text) { return '<div class="s3info" id="' + id + '" role="dialog" aria-label="About ' + what + '" hidden><button type="button" class="iclose" id="' + x + '" aria-label="Close">✕</button><p class="lede">' + text + "</p></div>"; }
  function build() {
    var s = el("style"); s.textContent = CSS; document.head.appendChild(s);
    var axisBtns = Object.keys(AXES).map(function (k) { return '<button type="button" data-a="' + k + '">' + AXES[k] + "</button>"; }).join("");
    var chips = BUCKETS.map(function (b) { return '<button type="button" data-b="' + b.k + '"><i style="background:' + b.c + '"></i>' + b.label + "</button>"; }).join("");
    var guide = BUCKETS.map(function (b) { return "<dt><i style=\"background:" + b.c + '"></i>' + b.label + '</dt><dd id="s3g-' + b.k + '"></dd>'; }).join("");
    var card = el("div", { "class": "ctl card s3pop", "data-ship": "public", id: "bk-s3" },
      '<div class="insphead"><h2>Slice viewer</h2>' + ib("s3infobtn", "s3info", "the scan view") + "</div>" +
      pop("s3info", "s3infox", "the scan view", "The raw X-ray scan of the yellow box, as a solid block you can cut. The cut face shows the scan at full detail; where it meets air you see on to the next papyrus surface. Unlike the strands, this is the scan itself, so it shows everything: voids, specks, cracks, crackle.") +
      '<div class="panel">' +
        '<div class="tools"><label class="spread">Show the scan in 3D <input type="checkbox" id="s3on"></label></div>' +
        '<div id="s3ctl" hidden>' +
          '<div class="tools"><span class="gl">Cut <small>Direction</small></span>' +
            '<span class="seg cam" id="s3axis" role="group" aria-label="Cut direction">' + axisBtns + "</span>" +
            '<div class="s3line"><input type="range" id="s3pos" min="0" max="1000" value="250" aria-label="How much of the block the cut takes away"><span class="depth" id="s3postxt"></span></div>' +
            '<span class="seg cam s3btns" role="group" aria-label="Move the cut"><button type="button" id="s3play">▶ Sweep</button><button type="button" id="s3flip">Flip side</button></span></div>' +
          '<div class="tools"><span class="gl">Look</span>' +
            '<label class="spread">Papyrus from <input type="range" id="s3iso" min="15" max="80" value="42"></label>' +
            '<label class="spread">Brightness <input type="range" id="s3bright" min="60" max="200" value="100"></label>' +
            '<label class="spread">Hide the holder wall <input type="checkbox" id="s3hide" checked></label>' +
            '<label class="spread">Strands too <input type="checkbox" id="s3str"></label></div>' +
          '<div class="tools s3pop" id="s3hxbox" data-ship="public"><div class="s3hxrow"><label><input type="checkbox" id="s3hx"> Show HerculeX layers</label>' + ib("s3hxibtn", "s3hxinfo", "HerculeX layers") + "</div>" +
            pop("s3hxinfo", "s3hxinfox", "HerculeX layers", "A whole-scroll sheet of PHerc. 1545 that brak made with adam\u2019s open tool HerculeX follows the papyrus as one long strip, wound round and round. Each time the strip passes through the block is one HerculeX layer; layer 1 is the outermost. Here each layer is drawn as a coloured line where it crosses the cut, in 3D and on the flat view, so you can check it against the papyrus you see in the scan. It is an automatic estimate by others, rough in places. Sheet: huggingface.co/datasets/broekzak/herculex_sheets (brak), CC BY-NC 4.0. Tool: github.com/adambetka2/HerculeX (adam), MIT.") +
            '<label class="s3hxop" id="s3hxop" aria-disabled="true">HerculeX layer opacity <input type="range" id="s3hxa" min="10" max="100" step="5" value="85" disabled></label>' +
            '<div id="s3hxkey"></div><span class="status" id="s3hxmsg" role="status"></span></div>' +
          '<div class="tools s3pop" id="s3flatbox"><span class="gl">Flat view <small>of the cut</small>' + ib("s3flatibtn", "s3flatinfo", "the flat view") + "</span>" +
            pop("s3flatinfo", "s3flatinfox", "the flat view", "The cut face as a plain picture, one pixel per scan voxel (9.4 µm), outside facing up. Slide the cut to go layer by layer. Tap the picture to see it big.") +
            '<canvas id="s3flat"></canvas></div>' +
          '<dialog id="s3big" style="padding:0;border:0;background:#000;max-width:96vw;max-height:96vh"><canvas id="s3bigcv" style="display:block;max-width:94vw;max-height:94vh;width:auto;height:min(90vh,900px)"></canvas><form method="dialog" style="position:absolute;top:8px;right:8px"><button class="btn">Close</button></form></dialog>' +
          '<div class="tools s3pop s3guide" data-ship="private"><span class="gl">Tags <small id="s3count"></small>' + ib("s3guidebtn", "s3guidebox", "the texture buckets") + "</span>" +
            '<div class="s3info" id="s3guidebox" role="dialog" aria-label="About the texture buckets" hidden><button type="button" class="iclose" id="s3guidex" aria-label="Close">✕</button>' +
              '<p class="lede">What we are testing: which of the textures seen in the scrolls that have been read also show up in PHerc. 1545. They are all the same burnt papyrus, so they should. A tag is a guess, not a fact: "Other / unsure" is a good answer. Tip: cut <b>along the sheet</b> to see the papyrus face-on (fibres, crackle, flakes); use the <b>horizontal</b> cut to see the layers edge-on, wrap by wrap (voids, cracks, creases).</p><dl>' + guide + "</dl></div>" +
            '<div class="s3tagrow"><button type="button" class="btn" id="s3tag" aria-pressed="false">+ Tag a spot</button></div><span class="status" id="s3msg" role="status"></span>' +
            '<div id="s3pick" hidden><b>What is it?</b><div class="chips">' + chips + '</div><input id="s3note" maxlength="200" placeholder="Note (optional), then pick a bucket"></div>' +
            '<ul id="s3list"></ul></div>' +
        "</div>" +
      "</div>");
    var exp = $("bk-export"), host = exp ? exp.parentNode : document.querySelector("#blockapp");
    if (host) host.insertBefore(card, exp || null);
    GUIDE.forEach(function (g) { var d = $("s3g-" + g[0]); if (d) d.textContent = g[1]; });
  }
  /* After Casey Handmer's "ontology of texture features" (Reading ancient scrolls, 5 Aug 2023), mostly seen in flattened
     sheet images at 8 um pixels; our cut faces are raw scan slices, so some look different here. */
  var GUIDE = [
    ["fibres", "Regular parallel stripes, in two directions at right angles: the papyrus fibres. Face-on they are fine stripes; edge-on, a row of dots."],
    ["voids", "Dark areas: little X-ray signal, so empty space, where layers split, bubbled or pulled apart."],
    ["specks", "Tiny bright dots, much brighter than papyrus: mineral grit, usually inside the papyrus itself."],
    ["flakes", "Bright, odd-shaped bits stuck on the surface, up to 3 or 4 mm, usually on their own. Casey wondered if they were very thick ink; one was part of a letter."],
    ["cracks", "Long dark breaks, usually running with the papyrus grain."],
    ["crackle", "The ink sign: light patches 0.1 to 0.5 mm across, split by narrow sharp dark channels meeting at 60 to 90 degrees, like dried mud, sitting slightly proud of the surface. It shows best while sliding the cut slowly, a few voxels at a time."],
    ["creases", "Straight bright-and-dark lines: creases, a layer peeling apart (delamination), or rolling damage the flattening did not smooth out."],
    ["hairs", "Bright, thin, curved lines that do not follow the fibres. Unknown; perhaps salt left by drying sea spray or sweat."],
    ["meshing", "Triangular \"shark bite\" notches made by the software that flattens a sheet. They live in flattened pictures, not in the raw scan, so expect none here."],
    ["other", "Anything you cannot place, or are not sure of. Add a note."]
  ];
  function syncControls() {
    [].forEach.call($("s3axis").querySelectorAll("button"), function (b) { b.setAttribute("aria-pressed", String(b.dataset.a === st.axis)); });
    $("s3pos").value = Math.round(st.pos * 1000); $("s3flip").setAttribute("aria-pressed", String(st.flip));
    $("s3iso").value = Math.round(st.iso * 100); $("s3bright").value = Math.round(st.bright * 100);
  }
  function setOn(on) {
    st.on = !!on; $("s3on").checked = st.on; $("s3ctl").hidden = !st.on;
    var scans = ["b3p0", "b3p1", "b3local", "b3col", "b3body"];   // strands and bodies hide too, so the scan shows clean; "Strands too" brings them back      // the flat cuts would sit inside the solid: hide them while it shows, then put them back
    if (st.on) { scanWas = scans.map(function (id) { return $(id) && $(id).checked; }); scans.forEach(function (id) { var c = $(id); if (c && c.checked) { c.checked = false; c.dispatchEvent(new Event("change")); } }); }
    else if (scanWas) { scans.forEach(function (id, i) { var c = $(id); if (c && scanWas[i] && !c.checked) { c.checked = true; c.dispatchEvent(new Event("change")); } }); scanWas = null; }
    if (!st.on) { setTagging(false); stop(); }
    $("s3str").checked = !!($("b3col") && $("b3col").checked);
    if (st.on && !vox) load(); else update();
    api.touch();
  }
  function stop() { if (playing) cancelAnimationFrame(playing); playing = 0; $("s3play").textContent = "▶ Sweep"; }
  function play() {
    if (playing) { stop(); return; }
    var t0 = performance.now(), from = st.pos >= 0.98 ? 0 : st.pos, DUR = 9000 * (1 - from);
    $("s3play").textContent = "❚❚ Pause";
    var tick = function (now) {
      st.pos = Math.min(1, from + (now - t0) / 9000); $("s3pos").value = Math.round(st.pos * 1000); update();
      if (st.pos < 1 && now - t0 < DUR + 50) playing = requestAnimationFrame(tick); else stop();
    };
    playing = requestAnimationFrame(tick);
  }

  (window.BlockPlugins = window.BlockPlugins || []).push({
    name: "scan3d",
    init: function (a) {
      api = a; view = a.view; vw = view.viewer; T = window.THREE; build(); syncControls();
      $("s3on").addEventListener("change", function () { setOn($("s3on").checked); });
      [["s3info", "s3infobtn", "s3infox"], ["s3flatinfo", "s3flatibtn", "s3flatinfox"], ["s3hxinfo", "s3hxibtn", "s3hxinfox"], ["s3guidebox", "s3guidebtn", "s3guidex"]].forEach(function (q) {     // the (i) pop-ups
        var box = $(q[0]), btn = $(q[1]);
        function info(o) { box.hidden = !o; btn.setAttribute("aria-expanded", String(o)); }
        btn.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); info(box.hidden); });
        $(q[2]).addEventListener("click", function () { info(false); btn.focus({ preventScroll: true }); });
        document.addEventListener("click", function (e) { if (!box.hidden && !box.contains(e.target)) info(false); });
        document.addEventListener("keydown", function (e) { if (e.key === "Escape") info(false); });
      });
      [].forEach.call($("s3axis").querySelectorAll("button"), function (b) { b.addEventListener("click", function () { st.axis = b.dataset.a; syncControls(); update(); api.touch(); }); });
      $("s3pos").addEventListener("input", function () { stop(); st.pos = +$("s3pos").value / 1000; update(); });
      $("s3flip").addEventListener("click", function () { st.flip = !st.flip; syncControls(); update(); });
      $("s3iso").addEventListener("input", function () { st.iso = +$("s3iso").value / 100; update(); });
      $("s3bright").addEventListener("input", function () { st.bright = +$("s3bright").value / 100; update(); });
      $("s3play").addEventListener("click", play);
      $("s3hx").addEventListener("change", function () { setHx($("s3hx").checked); api.touch(); });
      $("s3hxa").addEventListener("input", function () { st.hxa = +$("s3hxa").value / 100; if (hxMesh) { hxMesh.material.opacity = st.hxa; vw.draw(); } flatSoon(); });
      document.addEventListener("hx-layers", function () { hxSig = ""; update(); });
      $("s3flat").addEventListener("click", function () { var d = $("s3big"); if (d.showModal) { d.showModal(); drawFlat($("s3bigcv")); } });
      $("s3hide").addEventListener("change", function () { st.hide = $("s3hide").checked; update(); });
      $("s3str").addEventListener("change", function () { var c = $("b3col"); if (c && c.checked !== $("s3str").checked) { c.checked = $("s3str").checked; c.dispatchEvent(new Event("change")); } });
      $("s3tag").addEventListener("click", function () { setTagging(!tagging); });
      [].forEach.call($("s3pick").querySelectorAll("button[data-b]"), function (b) { b.addEventListener("click", function () { choose(b.dataset.b); }); });
      var tap = vw.onTap;
      vw.onTap = function (x, y) {
        if (!(tagging && st.on && vox)) { if (tap) tap(x, y); return; }
        var p = pick(x, y);
        if (!p) { msg("No papyrus there. Tap on the scan."); return; }
        pending = p; $("s3pick").hidden = false; msg("Now pick a bucket below."); drawTags();
      };
    },
    local: function () {
      try { var raw = JSON.parse(api.lsGet(api.LS + "-texture_tags") || "{}"); Object.keys(raw).forEach(function (k) { var c = cleanTag(raw[k]); if (c) tags[k] = c; }); } catch (e) { /* none */ }
      if (api.data()) drawTags();
    },
    connect: function (db) {
      db.collection("texture_tags").onSnapshot(function (snap) {
        var m = {}; snap.docs.forEach(function (doc) { var c = cleanTag(doc.data()); if (c) m[doc.id] = c; }); tags = m;
        if (api.data()) drawTags();
      }, function () { msg("Tags stay in this browser for now."); });
    },
    render: function () {
      if (api.data() && $("s3count")) list();
      if (scanTab && !autoOn && api.data()) { autoOn = true; setOn(true); view.view("home"); }      // the Slice viewer tab opens straight onto the scan
    },
    exportLines: function () {
      var blk = api.data() ? api.data().meta.block : "";
      return Object.keys(tags).filter(function (k) { return tags[k].block === blk; }).map(function (k) {
        var t = tags[k]; return ["texture", t.b, "block " + t.p.join(" "), "scan " + (t.xyz || []).join(" "), t.note].join("\t");
      });
    },
    /* Another block swapped in (blocks.js, no page load): this block's scan leaves the view, the new block's comes in if the
       scan is on. The cut, its level and the switches stay. */
    swap: function () {
      stop(); if (tagging) setTagging(false);
      if (mesh) { vw.scene.remove(mesh); mesh.geometry.dispose(); }
      if (mat) mat.dispose(); if (tex) tex.dispose();
      if (marks) { vw.scene.remove(marks); marks.children.slice().forEach(function (m) { m.geometry.dispose(); m.material.dispose(); }); }
      if (hxMesh) { vw.scene.remove(hxMesh); hxMesh.geometry.dispose(); hxMesh.material.dispose(); }
      DIR = (window.BlockSource && window.BlockSource.dir) || "blk/b0/"; OTHER = !!(window.BlockSource && !window.BlockSource.extras); BID = (window.BlockSource && window.BlockSource.id) || "b0";
      head = null; vox = null; tex = null; mesh = null; mat = null; marks = null; loading = false; failed = false;
      hxMesh = null; hxSegs = []; hxSig = ""; SURF = null; B = null; pending = null;
      if ($("s3pick")) $("s3pick").hidden = true;
      msg("");
      if ($("s3hide")) { $("s3hide").disabled = false; }
      if (st.on) load();
      if (st.hx && window.HxLayers) setTimeout(function () { if (!window.HxLayers.sheet()) window.HxLayers.want(); }, 0);      // after hxsheet.js has dropped the block before
    },
    state: function (rec) { rec.scan3d = st.on; rec.scan3d_cut = { axis: st.axis, pos: Math.round(st.pos * 1000) / 1000, flip: st.flip }; rec.scan3d_level = st.iso; rec.scan3d_hx = st.hx; rec.texture_tags = Object.keys(tags).length; },
    apply: function (s) {
      if (s.scan3d_cut) { st.axis = s.scan3d_cut.axis in AXES ? s.scan3d_cut.axis : st.axis; st.pos = +s.scan3d_cut.pos || 0; st.flip = !!s.scan3d_cut.flip; }
      if (typeof s.scan3d_level === "number") st.iso = s.scan3d_level;
      if (typeof s.scan3d_hx === "boolean" && s.scan3d_hx !== st.hx) setHx(s.scan3d_hx);
      syncControls(); if (typeof s.scan3d === "boolean" && s.scan3d !== st.on) setOn(s.scan3d); else update();
    },
    key: function (e) {
      if (!st.on) return false;
      if (e.key === "[" || e.key === "]") { st.pos = Math.max(0, Math.min(1, st.pos + (e.key === "]" ? 0.01 : -0.01))); syncControls(); update(); e.preventDefault(); return true; }
      return false;
    }
  });
})();
