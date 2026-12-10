/* HerculeX sheet over the fibres (2 Dec; public in the next release, her yes 2 Dec 22:10, with credit to brak's sheet and adam's HerculeX). A module of its own: remove this file and its script tag and the
   workbench runs without it. Loaded after scan3d.js, before block.js. Its controls sit in the Peel box ("Show HerculeX layers").

   Her goal (2 Dec): lay the sheet from HerculeX over our fibres, then inspect it in the unroll view or in Minority Report mode.
   This is the block-view half. The points come from the fibres thread (/mnt/project-files/herculex-check/overlay/hx-blocks.json,
   brak's PHerc. 1545 sheet made with adam's HerculeX, CC BY-NC 4.0), packed for the page by tools/pack_hx_blocks.py into
   blk/hx-all.json (index) and blk/hx-all.b64.txt (gzip, base64), loaded only when the switch is turned on.

   Each "stretch" is one connected piece of the HerculeX sheet inside the block box, drawn as a see-through surface in its own
   colour. Stretch colours are not wrap numbers. When the fibres are peeled, each stretch lifts with the fibre layer it mostly
   lies on (the median peel coordinate of the strands nearest its points), so it stays with its layer in Minority Report mode.

   The wrapper (her ask, 2 Dec 22:1x: "label it as wrapper and keep it, then have a check box to hide it"). Around PHerc. 1545
   lies a thin smooth sleeve, about 9 voxels thick, apart from the papyrus by a dark gap. The HerculeX sheet follows it for a
   short strip of its grid (WRAPPER_COLS), and a few of our strands were traced on it. That strip is named "wrapper", drawn
   in its own pale colour, left out of the layer count and the peel, and "Hide the wrapper" takes it and its strands away. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var SRC = window.BlockSource || {}, BID = SRC.id || "b0";
  var api = null, view = null, vw = null, T = null, mesh = null, near = null, offSig = "", state = "off", entry = null, loading = null;
  var st = { on: false, alpha: 0.35, hideWrap: false };
  /* Grid columns of the HerculeX sheet (brak's hx6 sheet of scan 20250821151648) that lie on the wrapper, not on papyrus.
     Found on block 1 by reading the scan under the sheet's outer pass, then seen again on four more blocks (g3_0_1, g-3_0_1,
     g2_0_3, g-2_0_3). Another scroll or another sheet needs its own list, or none. */
  var WRAPPER_COLS = [[12950, 13080]], WRAPC = [0.90, 0.88, 0.78];
  function onWrapper(c) { for (var k = 0; k < WRAPPER_COLS.length; k++) if (c >= WRAPPER_COLS[k][0] && c <= WRAPPER_COLS[k][1]) return true; return false; }
  var CSS =
    "#bk-hx .hxop{display:flex;flex-direction:column;align-items:stretch;text-align:left;gap:4px;padding-left:22px;font-size:12px;font-weight:500;color:var(--ink2)}" +
    "#bk-hx .hxop input[type=range]{width:100%}#bk-hx .hxop[aria-disabled=true]{opacity:.45}" +
    "#bk-hx .prow .ibtn{margin-left:4px}#bk-hx .shinfo .lede+.lede{margin-top:8px}#bk-hx .shinfo .status{margin-top:8px}" +
    "#bk-hx .hxwkey{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px;background:rgb(230,224,199);border:1px solid var(--line)}#bk-hx .shchk[aria-disabled=true]{opacity:.45}";

  function el(tag, attrs, html) { var e = document.createElement(tag); Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); }); if (html) e.innerHTML = html; return e; }
  /* Under the switches only what she must know now (loading, or a failure). The counts for this block sit in the (i)
     popup (her ask, 2 Dec 22:13: "hide the text in the info pop up. otherwise why do you even need a popup info icon"). */
  function msg(t) { var m = $("hxmsg"); if (m) m.textContent = t; }
  function facts(id, t) { var m = $(id); if (m) m.textContent = t; }

  /* Sits in the page's Peel box (Minority Report mode), under the sheet layer controls (her ask, 2 Dec 21:32). */
  function build() {
    var s = el("style"); s.textContent = CSS; document.head.appendChild(s);
    var box = $("b3peelrow"); if (!box) return;
    var wrap = el("div", { "class": "shbox", id: "bk-hx", "data-ship": "public" },
      '<div class="shinfo" id="hxinfo" role="dialog" aria-label="About HerculeX layers" hidden><button type="button" class="iclose" id="hxinfox" aria-label="Close">\u2715</button>' +
        '<p class="lede"><b>HerculeX layers</b> come from a whole-scroll sheet of PHerc. 1545 that brak made with adam\u2019s open tool HerculeX. It follows the papyrus as one long strip, wound round and round. Here it is cut to this block and drawn see-through over our fibres.</p>' +
        '<p class="lede"><b>Colours</b> follow HerculeX\u2019s own layer numbering along the whole sheet, so the same colour is the same layer in every block. Grey is a piece the numbering is unsure of. This numbering is automatic and not yet checked by hand.<span data-ship="private"> Each 10 mm test block is numbered on its own (they sit centimetres apart), so there the same colour is the same layer within that block only.</span></p>' +
        '<p class="lede">Each time the strip passes through the block is one HerculeX layer; layer 1 is the outermost. <span data-ship="private">With \u201cLayers from: HerculeX\u201d the peel</span><span class="pub-inline">The peel</span> lifts whole HerculeX layers, and each strand goes with the layer it lies on.</p>' +
        '<p class="lede"><b>The wrapper</b> is a thin smooth sleeve around the scroll, not papyrus. Where the HerculeX sheet follows it, it is drawn pale, is not counted as a layer and does not lift with the peel. \u201cHide the wrapper\u201d takes it, and the strands traced on it, out of the view.</p>' +
        '<p class="lede pub-only"><b>How sure:</b> it is an automatic sheet made by others. Its own notes say the order of the wraps is exact inside one height part, and only approximate where height parts join (off by part of a wrap or more). Where a strand sits between two layers, its layer here is a best guess.</p>' +
        '<p class="lede"><b>Credit:</b> sheet by brak, <a href="https://huggingface.co/datasets/broekzak/herculex_sheets" target="_blank" rel="noopener">broekzak/herculex_sheets</a> (CC BY-NC 4.0), made with adam\u2019s <a href="https://github.com/adambetka2/HerculeX" target="_blank" rel="noopener">HerculeX</a> (MIT). Cut to this block and shown thinned (one point every 16 voxels).</p>' +
        '<p class="lede" data-ship="private"><b>How sure:</b> checked on six tip blocks (2 Dec), our fibres run along the HerculeX layers. But they sit spread evenly between one layer and the next, not on the sheet itself, so depth alone cannot say which layer a fibre belongs to: a strand\u2019s layer here is a best guess. Source: huggingface.co/datasets/broekzak/herculex_sheets, CC BY-NC 4.0.</p>' +
        '<p class="status" id="hxfacts"></p><p class="status" id="hxwrapfacts"></p></div>' +
      '<div class="prow"><label class="shchk"><input type="checkbox" id="hxon"> Show HerculeX layers</label>' +
        '<button type="button" class="ibtn" id="hxibtn" aria-expanded="false" aria-controls="hxinfo" aria-label="About HerculeX layers" title="About HerculeX layers">i</button></div>' +
      '<label class="hxop" id="hxopbox" aria-disabled="true">HerculeX layer opacity <input type="range" id="hxalpha" min="10" max="100" step="5" value="35" disabled></label>' +
      '<label class="shchk" id="hxwrapbox"><input type="checkbox" id="hxwrap"> Hide the wrapper</label>' +
      '<span class="status" id="hxmsg" role="status"></span>');
    box.appendChild(wrap);
    var pop = $("hxinfo"), btn = $("hxibtn");
    function info(o) { pop.hidden = !o; btn.setAttribute("aria-expanded", String(o)); }
    btn.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); info(pop.hidden); });
    $("hxinfox").addEventListener("click", function () { info(false); btn.focus({ preventScroll: true }); });
    document.addEventListener("click", function (e) { if (!pop.hidden && !pop.contains(e.target)) info(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") info(false); });
  }

  /* blk/hx-all.json + blk/hx-all.b64.txt: int16, 5 per point (t, n, z times scale, row and col from the stretch's corner). */
  function load() {
    if (loading) return loading;
    if (SRC.box) {        // a 10 mm box (blocks.js): its own HerculeX pack, the index kept in blk/big.json, the points in the asset store
      loading = (SRC.ready || Promise.resolve()).then(function () {
        var ix = SRC.inl && SRC.inl["hx.json"], url = SRC.files && SRC.files["hx.b64.txt"], txt = SRC.inl && SRC.inl["hx.b64.txt"];      // a curved slice keeps its small pack in the list
        return ix && (url || txt) ? unpack(ix, url, txt) : null;
      });
      return loading;
    }
    loading = fetch("blk/hx-all.json").then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); }).then(function (ix) {
      return unpack(ix, "blk/hx-all.b64.txt");
    });
    return loading;
  }
  /* Unzip bytes. The stream and its reader are held until the bytes are out: Chrome may otherwise throw a stream that nothing
     points at away mid-way (a garbage collection while a block is swapped in, with many meshes freed), and the promise
     then never settles, so the HerculeX layers stayed "loading" after a swap (found 4 Dec). */
  var HOLD = [];
  function inflate(u) {
    var r = new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("gzip"))), k = [r]; HOLD.push(k);
    var free = function () { var i = HOLD.indexOf(k); if (i >= 0) HOLD.splice(i, 1); };
    return r.arrayBuffer().then(function (x) { free(); return x; }, function (e) { free(); throw e; });
  }
  function gunzip(b64) {
    var b = atob(b64), u = new Uint8Array(b.length), i;
    for (i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return inflate(u);
  }
  function unpack(ix, url, txt) {
      var e = ix.blocks && ix.blocks[BID];
      if (!e) return null;
      return (txt ? Promise.resolve(txt) : fetch(url).then(function (r) { if (!r.ok) throw new Error("http"); return r.text(); })).then(function (t) {
        var b = atob(t.replace(/\s+/g, "")), u = new Uint8Array(b.length), i;
        for (i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
        return inflate(u);
      }).then(function (buf) {
        var out = { scale: ix.scale, stretches: e.stretches, a: new Int16Array(buf, e.at * 10, e.n * 5), gl: null, glWrap: e.gl_wrap == null ? null : e.gl_wrap, glOwn: !!e.gl_own, glPeel: !!e.gl_peel };
        if (!e.gl) return out;
        return gunzip(e.gl).then(function (g) { if (g.byteLength === e.n) out.gl = new Uint8Array(g); return out; }, function () { return out; });
      });
  }

  var COLS = [[0.98, 0.55, 0.15], [0.20, 0.75, 0.95], [0.95, 0.35, 0.65], [0.55, 0.90, 0.30], [0.75, 0.55, 1.0], [1.0, 0.85, 0.25], [0.25, 0.95, 0.75], [0.95, 0.45, 0.40]];
  /* HerculeX's whole-sheet layer numbers (thread "Match sheet layers across blocks with HerculeX", 2 Dec; her ask 22:11:
     the same layer the same colour in every block). code = layer + 2; 0 = no number or unsure (grey); layer 0 is the
     outermost layer met in block 1, found to be the wrapper sleeve, so it gets the wrapper's pale colour. */
  var UNSURE = [0.42, 0.44, 0.48];
  function layerColour(code, wrapLayer) { return !code ? UNSURE : wrapLayer != null && code === wrapLayer + 2 ? WRAPC : colour(code - 2 + 24); }
  function colour(k) { var c = COLS[k % COLS.length], f = 1 - 0.18 * (Math.floor(k / COLS.length) % 3); return [c[0] * f, c[1] * f, c[2] * f]; }

  /* One surface per stretch, from its grid: a square of four neighbouring points makes two triangles (three points one). */
  function tris(e) {
    var sc = 1 / e.scale, a = e.a, n = a.length / 5, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), off = new Float32Array(n), idx = [];
    var MAXE2 = 48 * 48, at = 0, groups = [], wr = new Uint8Array(n), bare = [];
    e.stretches.forEach(function (s, k) {
      var cnt = s[2], key = {}, i, c = colour(k), lo = at, gl = e.gl;
      for (i = at; i < at + cnt; i++) {
        pos[i * 3] = a[i * 5] * sc; pos[i * 3 + 1] = a[i * 5 + 1] * sc; pos[i * 3 + 2] = -a[i * 5 + 2] * sc;     // view space: (t, n, -z), as the strands
        wr[i] = onWrapper(s[1] + a[i * 5 + 4]) ? 1 : 0; var cc = wr[i] ? WRAPC : gl ? layerColour(gl[i], e.glWrap) : c;
        col[i * 3] = cc[0]; col[i * 3 + 1] = cc[1]; col[i * 3 + 2] = cc[2];
        key[a[i * 5 + 3] + "," + a[i * 5 + 4]] = i;
      }
      function ok(p, q) { var dx = pos[p * 3] - pos[q * 3], dy = pos[p * 3 + 1] - pos[q * 3 + 1], dz = pos[p * 3 + 2] - pos[q * 3 + 2]; return dx * dx + dy * dy + dz * dz < MAXE2; }
      function tri(p, q, r) {          // never across the wrapper's edge; "bare" is the sheet without the wrapper
        if (wr[p] !== wr[q] || wr[p] !== wr[r] || !ok(p, q) || !ok(q, r) || !ok(p, r)) return;
        idx.push(p, q, r); if (!wr[p]) bare.push(p, q, r);
      }
      for (i = at; i < at + cnt; i++) {
        var r0 = a[i * 5 + 3], c0 = a[i * 5 + 4], A = i, B = key[r0 + "," + (c0 + 1)], C = key[(r0 + 1) + "," + c0], Dd = key[(r0 + 1) + "," + (c0 + 1)];
        var hb = B != null, hc = C != null, hd = Dd != null;
        if (hb && hc && hd) { tri(A, B, Dd); tri(A, Dd, C); }
        else if (hb && hc) tri(A, B, C);
        else if (hb && hd) tri(A, B, Dd);
        else if (hc && hd) tri(A, Dd, C);
      }
      groups.push([lo, cnt]); at += cnt;
    });
    return { pos: pos, col: col, off: off, idx: idx, bare: bare, groups: groups };
  }
  function makeMesh(e, ov) {
    var t = tris(e), pos = t.pos, col = t.col, off = t.off, idx = t.idx, groups = t.groups;
    var g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("color", new T.BufferAttribute(col, 3));
    g.setAttribute("off", new T.BufferAttribute(off, 1)); g.setIndex(st.hideWrap ? t.bare : idx);
    var mat = ov.peel(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, opacity: st.alpha, depthWrite: false }));
    var m = new T.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.userData.groups = groups; m.userData.idx = idx; m.userData.bare = t.bare;
    return m;
  }

  /* The strands nearest each stretch (within 24 voxels of a sample of its points), found once; the lift is worked out from
     their peel coordinate at each redraw, so a change of peel (depth or sheet wraps) carries the stretch along. */
  function nearest(e) {
    var D = api.data(), cell = 24, grid = {}, out = [], sc = 1 / e.scale, a = e.a;
    D.pieces.forEach(function (pc) {
      var p = pc.p, k;
      for (k = 0; k < p.length; k += 3) {
        var g = Math.floor(p[k] / cell) + "," + Math.floor(p[k + 1] / cell) + "," + Math.floor(p[k + 2] / cell);
        (grid[g] || (grid[g] = [])).push(pc.k, p[k], p[k + 1], p[k + 2]);
      }
    });
    var at = 0;
    e.stretches.forEach(function (s) {
      var cnt = s[2], step = Math.max(1, Math.floor(cnt / 150)), list = [], i;
      for (i = at; i < at + cnt; i += step) {
        var x = a[i * 5] * sc, y = a[i * 5 + 1] * sc, z = a[i * 5 + 2] * sc, gx = Math.floor(x / cell), gy = Math.floor(y / cell), gz = Math.floor(z / cell), best = -1, bd = cell * cell, dx, dy, dz;
        for (dx = -1; dx <= 1; dx++) for (dy = -1; dy <= 1; dy++) for (dz = -1; dz <= 1; dz++) {
          var L = grid[(gx + dx) + "," + (gy + dy) + "," + (gz + dz)], j;
          if (!L) continue;
          for (j = 0; j < L.length; j += 4) { var ex = L[j + 1] - x, ey = L[j + 2] - y, ez = L[j + 3] - z, d2 = ex * ex + ey * ey + ez * ez; if (d2 < bd) { bd = d2; best = L[j]; } }
        }
        if (best >= 0) list.push(best);
      }
      out.push(list); at += cnt;
    });
    return out;
  }
  function median(v) { if (!v.length) return null; v.sort(function (x, y) { return x - y; }); return v[v.length >> 1]; }
  /* HerculeX's own layers (her ask, 2 Dec 21:26: peel by HerculeX instead of our labels). The sheet is one long strip;
     each time it passes through the block it shows up as a run of neighbouring grid columns. Runs more than 40 columns
     apart are different passes, so different layers. Layer 1 is the pass lying furthest out, and so on in (see the ordering below).
     A strand gets the layer most of its sampled points lie on (nearest sheet point within 16 voxels); none if none is near.
     The wrapper's columns are no pass: their points get layer 0, and a strand with at least 6 in 10 of its sampled points
     nearest to them is "on the wrapper" and gets no layer. */
  var ptLayer = null, strandLayer = null, strandWrap = null, nLayers = 0, nWrapPts = 0, nWrapStrands = 0, failed = false;
  function computeLayers() {
    var e = entry, a = e.a, sc = 1 / e.scale, n = a.length / 5, col = new Int32Array(n), at = 0, i;
    e.stretches.forEach(function (s) { for (i = at; i < at + s[2]; i++) col[i] = s[1] + a[i * 5 + 4]; at += s[2]; });
    var wr = new Uint8Array(n); nWrapPts = 0;
    for (i = 0; i < n; i++) if (onWrapper(col[i])) { wr[i] = 1; nWrapPts++; }
    var uniq = Array.from(new Set(Array.prototype.filter.call(col, function (c) { return !onWrapper(c); }))).sort(function (x, y) { return x - y; }), runOf = {}, run = 0, k;
    for (k = 0; k < uniq.length; k++) { if (k && uniq[k] - uniq[k - 1] > 40) run++; runOf[uniq[k]] = run; }
    var nr = uniq.length ? run + 1 : 0, sumN = new Float64Array(nr), cnt = new Float64Array(nr);
    for (i = 0; i < n; i++) { if (wr[i]) continue; var r = runOf[col[i]]; sumN[r] += a[i * 5 + 1] * sc; cnt[r]++; }
    /* Order the passes outermost first. A pass is tilted inside the box, so its average depth says little; instead,
       wherever two passes cross the same spot (32-voxel squares in t and z), the one with the larger n there is further
       out. Each pass scores one point per pass it lies outside of; ties fall back to average depth. */
    var CELL = 32, cellN = [], c2, r2;
    for (k = 0; k < nr; k++) cellN.push({});
    for (i = 0; i < n; i++) {
      if (wr[i]) continue;
      c2 = Math.floor(a[i * 5] * sc / CELL) + "," + Math.floor(a[i * 5 + 2] * sc / CELL); r2 = cellN[runOf[col[i]]];
      var q = r2[c2] || (r2[c2] = [0, 0]); q[0] += a[i * 5 + 1] * sc; q[1]++;
    }
    var score = new Float64Array(nr), x2, y2;
    for (x2 = 0; x2 < nr; x2++) for (y2 = x2 + 1; y2 < nr; y2++) {
      var d = 0, m2 = 0;
      Object.keys(cellN[x2]).forEach(function (key) { var u = cellN[x2][key], v = cellN[y2][key]; if (v) { d += u[0] / u[1] - v[0] / v[1]; m2++; } });
      if (!m2) continue;
      if (d > 0) score[x2]++; else if (d < 0) score[y2]++;
    }
    var order = []; for (k = 0; k < nr; k++) order.push(k);
    order.sort(function (x, y) { return (score[y] - score[x]) || (sumN[y] / cnt[y] - sumN[x] / cnt[x]); });
    var rank = new Int32Array(nr); order.forEach(function (r, j) { rank[r] = j + 1; });
    ptLayer = new Int32Array(n); for (i = 0; i < n; i++) ptLayer[i] = wr[i] ? 0 : rank[runOf[col[i]]];
    nLayers = nr;
    /* A curved slice (tools/slab_layers.py): its layers lie flat and each point carries a solved layer number (1 = outermost),
       so the layers are those numbers, not the col runs. A point with no sure number (0) belongs to no layer. */
    if (e.gl && e.glPeel) { nLayers = 0; for (i = 0; i < n; i++) { ptLayer[i] = e.gl[i] ? e.gl[i] - 2 : 0; if (ptLayer[i] > nLayers) nLayers = ptLayer[i]; } }
    var cell = 16, grid = {};
    for (i = 0; i < n; i++) {
      var g = Math.floor(a[i * 5] * sc / cell) + "," + Math.floor(a[i * 5 + 1] * sc / cell) + "," + Math.floor(a[i * 5 + 2] * sc / cell);
      (grid[g] || (grid[g] = [])).push(i);
    }
    strandLayer = {}; strandWrap = {}; nWrapStrands = 0;
    api.data().pieces.forEach(function (pc) {
      var p = pc.p, m = p.length / 3, step = Math.max(1, Math.floor(m / 30)), votes = {}, best = 0, bw = 0, tried = 0, onW = 0, j;
      for (j = 0; j < m; j += step) {
        var x = p[j * 3], y = p[j * 3 + 1], z = p[j * 3 + 2], gx = Math.floor(x / cell), gy = Math.floor(y / cell), gz = Math.floor(z / cell), bi = -1, bd = cell * cell, dx, dy, dz;
        for (dx = -1; dx <= 1; dx++) for (dy = -1; dy <= 1; dy++) for (dz = -1; dz <= 1; dz++) {
          var L = grid[(gx + dx) + "," + (gy + dy) + "," + (gz + dz)], q;
          if (!L) continue;
          for (q = 0; q < L.length; q++) { var t = L[q], ex = a[t * 5] * sc - x, ey = a[t * 5 + 1] * sc - y, ez = a[t * 5 + 2] * sc - z, d2 = ex * ex + ey * ey + ez * ez; if (d2 < bd) { bd = d2; bi = t; } }
        }
        tried++;
        if (bi >= 0) { var l = ptLayer[bi]; if (!l) { if (wr[bi]) onW++; continue; } votes[l] = (votes[l] || 0) + 1; if (votes[l] > bw) { bw = votes[l]; best = l; } }
      }
      if (onW >= 0.6 * tried) { if (!strandWrap[pc.id]) nWrapStrands++; strandWrap[pc.id] = 1; }
      else if (best) strandLayer[pc.id] = best;
    });
    wrapNote(); if (nWrapStrands) view.refresh();      // their colour, and whether they show
    document.dispatchEvent(new Event("hx-layers"));
  }
  /* For the Slice viewer (scan3d.js): the sheet as triangles in view space (t, n, -z) and each point's HerculeX layer.
     want() starts the download; "hx-layers" fires when it is ready or failed, and again when the wrapper is hidden or shown.
     The wrapper: its points have layer 0 (never a papyrus layer; n counts papyrus layers only), colour(-1) is its colour,
     and while it is hidden the triangles leave it out. wrapper(id) says whether a strand lies on it. */
  var geo = null;
  window.HxLayers = {
    want: function () { if (state === "none") { failed = true; return; } failed = false; fetchData(); },
    sheet: function () { if (!entry || !ptLayer) return null; if (!geo) { var t = tris(entry); geo = { pos: t.pos, idx: st.hideWrap ? t.bare : t.idx, layer: ptLayer, n: nLayers }; } return geo; },
    colour: function (k) { return k < 0 ? WRAPC : colour(k); },
    wrapper: function (id) { return !!(strandWrap && strandWrap[id]); }, wrapperHidden: function () { return st.hideWrap; }, wrapperColour: function () { return WRAPC; },
    wrapperStrands: function () { return nWrapStrands; },
    ready: function () { return !!strandLayer; }, failed: function () { return failed; },
    of: function (id) { return strandLayer ? strandLayer[id] || 0 : 0; }, count: function () { return nLayers; }
  };

  function updateLift() {
    if (!mesh || !near) return;
    var ov = view.overlay(); if (!ov) return;
    var SL = window.SheetLayers, byLayer = SL && SL.source() === "hx" && SL.on() && ptLayer;
    var off = mesh.geometry.attributes.off, groups = mesh.userData.groups, i;
    if (byLayer) {       // HerculeX layers: every point lifts with its own layer
      var keys = [], k; for (k = 1; k <= nLayers; k++) keys.push(SL.key(k));
      var sig = "hx|" + keys.join(","); if (sig === offSig) return; offSig = sig;
      for (i = 0; i < ptLayer.length; i++) off.array[i] = ptLayer[i] ? keys[ptLayer[i] - 1] : -1e9;      // the wrapper stays where it is
      off.needsUpdate = true; return;
    }
    var D = api.data(), offs = near.map(function (list) { return median(list.map(function (k) { return ov.offOf(D.pieces[k]); })); });
    var stay = !!(SL && SL.on() && ptLayer && nWrapPts), sig2 = offs.join(",") + "|" + stay; if (sig2 === offSig) return; offSig = sig2;
    groups.forEach(function (gr, k) {
      var v = offs[k];
      if (v == null) v = -1e9;     // no strand near it: it stays where it is
      for (i = gr[0]; i < gr[0] + gr[1]; i++) off.array[i] = stay && !ptLayer[i] ? -1e9 : v;      // peeling by sheet: the wrapper is no sheet, it stays
    });
    off.needsUpdate = true;
  }

  /* Load the sheet for this block once, for the overlay, the layers or both. */
  function fetchData() {
    if (entry || state === "loading" || state === "none") return;
    state = "loading"; if (st.on || st.hideWrap) msg("Loading the HerculeX sheet\u2026");
    var me = SRC;          // the block this load is for: a block swapped in meanwhile drops it
    load().then(function (e) {
      if (me !== SRC) return;
      if (!e) { state = "none"; failed = true; msg("The HerculeX sheet does not reach this block."); wrapNote(); ourLabels(); document.dispatchEvent(new Event("hx-layers")); return; }
      state = "done"; entry = e; msg("");
      if (api.data()) { computeLayers(); if (st.on) show(); api.render(); }
    }, function () { if (me !== SRC) return; state = "off"; loading = null; failed = true; msg("The HerculeX sheet could not be loaded. Turn it off and on to try again."); document.dispatchEvent(new Event("hx-layers")); });
  }
  /* No HerculeX sheet here: peel by our own labels instead (a carried-over or default choice of HerculeX falls back quietly). */
  function ourLabels() { var sel = $("bk-shsrc"); if (sel && sel.value === "hx") { sel.value = "ours"; sel.dispatchEvent(new Event("change")); } }
  /* Minority Report mode switched on by hand: HerculeX layers by default (her ask, 2 Dec 21:47), shown and used for the peel,
     where the sheet reaches this block; elsewhere our labels stay. A view rebuilt from a saved state keeps that state's choices. */
  function mrDefault(applied, fresh) {
    load().then(function (e) {
      if (!e) return;
      var slab = SRC.entry && (SRC.entry.kind === "slab" || SRC.entry.kind === "flow");
      if (applied && slab && !fresh) return;          // a curved slice keeps the saved state's choices
      if (!st.on && !applied) setOn(true);
      var sel = $("bk-shsrc"); if (sel && sel.value !== "hx") { sel.value = "hx"; sel.dispatchEvent(new Event("change")); }
    }).catch(function () { /* no index: our labels stay */ });
  }
  /* Which triangles of the sheet are drawn: all, or all but the wrapper ("Hide the wrapper"), and, while one layer is in
     focus (sheets.js, the layers button on the view) and the peel goes by HerculeX layers, only that layer's, so the
     other layers' sheets do not cover it. */
  function meshIndex() {
    if (!mesh) return;
    var SL = window.SheetLayers, f = ptLayer && SL && SL.focus && SL.source() === "hx" ? SL.focus() : 0, src = st.hideWrap ? mesh.userData.bare : mesh.userData.idx, k;
    if (f) { var keep = []; for (k = 0; k < src.length; k += 3) if (ptLayer[src[k]] === f && ptLayer[src[k + 1]] === f && ptLayer[src[k + 2]] === f) keep.push(src[k], src[k + 1], src[k + 2]); src = keep; }
    mesh.geometry.setIndex(src); if (vw) vw.draw();
  }
  function setOn(on) {
    st.on = on; $("hxon").checked = on;
    $("hxalpha").disabled = !on; $("hxopbox").setAttribute("aria-disabled", String(!on));
    if (mesh) { mesh.visible = on; vw.draw(); }
    if (on && !mesh) { if (entry) show(); else { failed = false; fetchData(); } }
  }
  /* The wrapper's line under its switch, and the switch itself: off and greyed where this block has no wrapper. */
  function wrapNote() {
    var box = $("hxwrapbox"), cb = $("hxwrap"), m = $("hxwrapfacts"); if (!cb) return;
    var none = state === "none" || (!!ptLayer && !nWrapPts);
    cb.disabled = none; box.setAttribute("aria-disabled", String(none)); box.title = none ? "No wrapper in this block\u2019s HerculeX sheet" : "";
    if (none || !ptLayer) { m.textContent = none ? "No wrapper in this block\u2019s HerculeX sheet." : ""; return; }
    m.innerHTML = '<i class="hxwkey"></i>';
    m.appendChild(document.createTextNode("The wrapper in this block: " + nWrapStrands + " strand" + (nWrapStrands === 1 ? " lies" : "s lie") + " on it" + (st.hideWrap ? "; hidden now." : ".")));
  }
  function setHideWrap(h) {
    st.hideWrap = !!h; $("hxwrap").checked = st.hideWrap; geo = null;
    meshIndex();
    if (st.hideWrap && !entry) { failed = false; fetchData(); }
    wrapNote();
    if (strandWrap) { view.refresh(); document.dispatchEvent(new Event("hx-layers")); api.render(); if (vw) vw.draw(); }
  }
  function show() {
    if (!entry || mesh || !api.data()) return;
    var ov = view.overlay(); if (!ov) return;
    mesh = makeMesh(entry, ov); near = nearest(entry); offSig = ""; meshIndex();
    vw.scene.add(mesh); mesh.visible = st.on; updateLift(); vw.draw();
    var pts = entry.a.length / 5;
    facts("hxfacts", "In this block: " + entry.stretches.length + " stretch" + (entry.stretches.length === 1 ? "" : "es") + " of the HerculeX sheet (" + pts.toLocaleString() + " points, one every 16 voxels), " + nLayers + " layer" + (nLayers === 1 ? "" : "s") + (nWrapPts ? ", plus the wrapper." : "."));
  }

  (window.BlockPlugins = window.BlockPlugins || []).push({
    name: "hxsheet",
    init: function (a) {
      api = a; view = a.view; vw = view.viewer; T = window.THREE; build();
      $("hxon").addEventListener("change", function () { setOn($("hxon").checked); });
      document.addEventListener("layer-focus", meshIndex);
      $("hxwrap").addEventListener("change", function () { setHideWrap($("hxwrap").checked); });
      view.addHide(function (pc) { return st.hideWrap && !!strandWrap && !!strandWrap[pc.id]; });
      document.addEventListener("hx-layers-want", function () { failed = false; fetchData(); });      // sheets.js: "Layers from HerculeX"
      /* A 10 mm test block has no layer labels of ours, only HerculeX layers. So there a view rebuilt from a saved state takes
         the HerculeX layers too: settings carried over from a curved slice or a small block, with "Layers from" on our labels,
         left the test blocks peeling by depth, a cloud instead of layers (fix, 2 Dec 23:40). */
      /* fresh (blocks.js): a block opened for the first time with the mode carried over from a block of another kind picks
         its own layers, as by hand, but leaves "Show HerculeX layers" as carried. */
      document.addEventListener("mr-mode", function (e) { var d = e.detail; if (d && d.on && (!d.applied || d.fresh || SRC.box)) mrDefault(!!d.applied, !!d.fresh); });
      $("hxalpha").addEventListener("input", function () {
        st.alpha = +$("hxalpha").value / 100;
        if (mesh) { mesh.material.opacity = st.alpha; mesh.material.depthWrite = st.alpha >= 1; mesh.material.needsUpdate = true; vw.draw(); }
      });
    },
    render: function () {
      if (entry && !strandLayer && api.data()) computeLayers();
      if (entry && st.on && !mesh) show();
      updateLift();
    },
    /* Another block swapped in (blocks.js, no page load): this block's sheet leaves the view and the new block's is loaded
       when it is wanted (shown, the wrapper hidden, or the peel going by HerculeX layers). The switches stay. */
    swap: function () {
      if (mesh) { vw.scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); }
      SRC = window.BlockSource || {}; BID = SRC.id || "b0";
      mesh = null; near = null; offSig = ""; state = "off"; entry = null; loading = null; geo = null;
      ptLayer = null; strandLayer = null; strandWrap = null; nLayers = 0; nWrapPts = 0; nWrapStrands = 0; failed = false;
      msg(""); facts("hxfacts", ""); wrapNote();
      var SL = window.SheetLayers;
      if (st.on || st.hideWrap || (SL && SL.source() === "hx") || ($("b3mode") && $("b3mode").value === "shcheck")) fetchData();
    },
    state: function (rec) { rec.hx_sheet = st.on; rec.hx_wrapper_hidden = st.hideWrap; },
    apply: function (s) {
      if (typeof s.hx_sheet === "boolean" && s.hx_sheet !== st.on) setOn(s.hx_sheet);
      if (typeof s.hx_wrapper_hidden === "boolean" && s.hx_wrapper_hidden !== st.hideWrap) setHideWrap(s.hx_wrapper_hidden);
    }
  });
})();
