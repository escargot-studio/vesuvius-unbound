/* Sheet layers, public since 2 Dec (her go, 10:37). A module of its own: remove this file, blk/<block>/sheets.json and its
   script tag and the workbench runs without sheets. Loaded after turns.js, before block.js.

   Reads the automatic sheet labels (tools/sheet_label.py, copied from research/sheets-block1/sheets.json): for each strand the
   wrap it lies on (1 = the outermost wrap met inside this block, counted along the sheet normal, so local to the block),
   a confidence and a dispute flag; for each proposed join the Lasagna ripples counted straight across its gap.
   A turn label she set by hand (turns.js) always wins over the automatic wrap.

   Adds to the page: the colour mode "by sheet (automatic)" (one colour per wrap, the strands around the roll a lighter shade
   than the strands along it, disputed strands a plain mid tone), a folded card "Sheet layers (automatic)" with a peel that
   lifts whole wraps (wrap 1, then 1 and 2, ...) and a switch to lift the disputed strands too (both on by default, her ask 2 Dec), and a "Sheet test" chip on
   the join card that shows only once the join has an answer, so it never leads her mark. Nothing is saved. */
(function () {
  "use strict";
  var DIR = "blk/b0/";
  /* Calm mid colours, one per wrap, kept off the join pink and green and the selected cyan. */
  var WRAP = ["#4e79a7", "#e08a3c", "#c44e52", "#b07aa1", "#d4b13f", "#7f6bd1", "#9c755f", "#3f8fa0", "#d1758f", "#8c8c3c", "#5b6c8f", "#c0703a"];
  var MID = [0.58, 0.58, 0.62];
  function rgb(h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; }
  function shade(c, f) { return f === "H" ? c.map(function (x) { return x + (1 - x) * 0.3; }) : c.map(function (x) { return x * 0.78; }); }
  function wrapColour(w, f) { return shade(rgb(WRAP[(w - 1) % WRAP.length]), f); }

  var api = null, view = null, S = null, J = {}, W = 0, on = true, liftAll = true, step = 0, mine = null, $ = function (id) { return document.getElementById(id); };
  function human(id) { return window.TurnLabels ? window.TurnLabels.of(id) : 0; }
  /* The wrap a strand is drawn and peeled with: her turn label, else the automatic wrap unless it is disputed. 0 = none. */
  function wrapOf(pc) {
    var h = human(pc.id); if (h) return h;
    var s = S && S[pc.id]; return s && s.wrap && !s.dispute ? s.wrap : 0;
  }
  function autoWrap(pc) { var s = S && S[pc.id]; return s && s.wrap ? s.wrap : 0; }
  function maxWrap() {
    var m = 0; api.data().pieces.forEach(function (pc) { m = Math.max(m, human(pc.id) || autoWrap(pc)); }); return Math.max(m, 1);
  }
  /* Peel coordinate: every strand of wrap w gets the same value, between the peel slider's marks for w-1 and w wraps lifted,
     so the slider at n/W lifts wraps 1..n as whole sheets. A disputed strand stays put unless "lift disputed too" is on. */
  function peelKey(pc) {
    var r = view.range(), w = wrapOf(pc);
    if (!w && liftAll) w = autoWrap(pc);
    if (!w) return -1e9;
    return r[1] - (w - 0.5) / W * (r[1] - r[0]);
  }
  function setPeelKey() { W = maxWrap(); view.peelBy(on ? peelKey : null); }
  function el(tag, attrs, html) { var x = document.createElement(tag); for (var k in attrs || {}) x.setAttribute(k, attrs[k]); if (html != null) x.innerHTML = html; return x; }

  function build() {
    var ids = $("bk-ids");
    if (ids) ids.parentNode.insertBefore(el("span", { "class": "chip", id: "bk-sheet", hidden: "", title: "Lasagna wave ripples counted straight across the gap. Automatic and unchecked." }), ids.nextSibling);
    var piece = $("b3mode") && $("b3mode").querySelector('option[value="piece"]');
    if (piece) piece.parentNode.insertBefore(el("option", { value: "sheet" }, "by sheet (automatic)"), piece.nextSibling);
    var st = el("style"); st.textContent =
      "#b3peelrow{position:relative}.shbox{display:flex;flex-direction:column;gap:8px;padding-top:8px;border-top:1px solid var(--line)}.shbox[data-ship]::after{display:none}" +
      ".shstep{display:inline-flex;align-items:center;gap:6px}.shstep b{font:500 12px var(--mono);color:var(--accent);min-width:1.6em;text-align:center}.shstep .ibtn{margin-left:4px}" +
      ".shchk{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:500;color:var(--ink2)}.shchk input{width:14px;height:14px;accent-color:var(--accent);margin:0}.shbox .status{margin:0;min-height:0}.shbox .status:empty{display:none}" +
      ".shinfo{position:absolute;z-index:30;left:0;right:0;bottom:calc(100% + 6px);padding:12px 40px 12px 14px;background:var(--surface);border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 32px rgba(15,23,42,.25)}.shinfo[hidden]{display:none}.shinfo .lede{margin:0}" +
      ".shinfo .iclose{position:absolute;right:6px;top:6px}";
    document.head.appendChild(st);
    /* Everything sits inside the page's Peel box (Minority Report mode), in its own rows and type. */
    var box = $("b3peelrow"); if (!box) return;
    var wrap = el("div", { "class": "shbox", id: "bk-sheets", "data-ship": "public" },
      '<div class="shinfo" id="bk-shinfo" role="dialog" aria-label="About sheet layers" hidden><button type="button" class="iclose" id="bk-shinfox" aria-label="Close">\u2715</button><p class="lede">Each strand is placed on a wrap of the papyrus by a script reading the Lasagna wave. Wrap 1 is the outermost wrap inside this block. <b>Automatic and unchecked: about 40% of strand length has a label every check agrees on.</b> Your own turn labels always win.</p><p class="lede" style="margin-top:8px"><b>Real bodies</b> are grown from the scan for every strand (coarse, an estimate), one file per layer, loaded only when asked for. With nothing peeled, the switch shows every layer. Tapping a strand shows its real body and its neighbours\u2019. Elsewhere strands stay ribbons.</p><p class="status" id="bk-shsum"></p></div>' +
      '<div class="prow"><span class="plab">Peel outer layers</span><span class="shstep"><button type="button" class="step" id="bk-shless" aria-label="Peel one layer fewer">\u2212</button><b id="bk-shn">0</b><button type="button" class="step" id="bk-shmore" aria-label="Peel one more layer">+</button>' +
        '<button type="button" class="ibtn" id="bk-shinfobtn" aria-expanded="false" aria-controls="bk-shinfo" aria-label="About the sheet layers" title="About the sheet layers">i</button></span></div>' +
      '<label class="shchk"><input type="checkbox" id="bk-shon" checked> Peel by sheet</label>' +
      '<label class="shchk"><input type="checkbox" id="bk-shall" checked> Lift disputed strands too</label>' +
      '<label class="shchk" title="Coarse bodies grown from the scan, loaded when asked for and kept in this browser"><input type="checkbox" id="bk-shreal"> Real bodies for peeled layers</label>' +
      '<span class="status" id="bk-shrealst"></span>');
    box.appendChild(wrap);
  }
  function key() {
    var D = api.data(), n = {}, shown = {}, dis = 0, hum = 0;
    D.pieces.forEach(function (pc) { if (shown[pc.id]) return; shown[pc.id] = 1; var w = wrapOf(pc); if (human(pc.id)) hum++; if (w) n[w] = (n[w] || 0) + 1; else dis++; });
    $("bk-shsum").textContent = (Object.keys(shown).length - dis) + " of " + Object.keys(shown).length + " strands on a wrap, " + dis + " disputed" +
      (hum ? ", " + hum + " from your turn labels" : "") + ".";
  }
  /* Move the page's peel slider to n wraps lifted. Goes through the page's own "peel less" button so Minority Report mode,
     its demonstration and the read-out all behave as if she had moved the slider herself. */
  function lift(n) {
    W = maxWrap(); step = Math.max(0, Math.min(W, n));
    if (!on) { on = true; $("bk-shon").checked = true; setPeelKey(); }
    if (!$("b3mr").checked) { $("b3mr").checked = true; $("b3mr").dispatchEvent(new Event("change")); }
    if ($("b3mode").value !== "sheet") { $("b3mode").value = "sheet"; $("b3mode").dispatchEvent(new Event("change")); }
    $("b3peel").value = Math.round(1000 * step / W) + 2; $("b3less").click();
  }
  function stepNow() {            // how many whole wraps the slider lifts now
    if (!on) return 0; var p = +$("b3peel").value / 1000; return Math.max(0, Math.min(W, Math.floor(p * W + 0.5 + 1e-6)));
  }

  /* Real bodies on demand: blk/<block>/wraps/ holds coarse bodies for every strand, one file per automatic wrap (tools/grow_wraps.py).
     "Real bodies for peeled layers" shows them for the layers the peel has lifted (all layers when nothing is peeled); a tap shows
     the tapped strand and its neighbours. Only the files needed are fetched; the 3D view keeps them in the browser's cache, and
     once one is asked for the rest are fetched quietly in the background. */
  var curN = 0, WI = null, realOnSwitch = false, tapOn = true, tapSet = {}, realSig = "", prefetched = false;
  function wantReal(pc) {
    if (tapSet[pc.id]) return true;
    if (!realOnSwitch) return false;
    var n = curN; if (!n) return true;
    var w = wrapOf(pc) || (liftAll ? autoWrap(pc) : 0); return !!w && w <= n;
  }
  function fileUrl(w) { var f = WI && WI.files[String(w)]; return f ? DIR + "wraps/" + f.file + "?v=" + f.triangles : null; }
  function updateReal() {
    if (!WI || !api.data()) return;
    curN = stepNow();
    var need = {}; api.data().pieces.forEach(function (pc) { if (wantReal(pc)) { var w = WI.strand_wrap[String(pc.id)]; if (w != null) need[w] = 1; } });
    var ws = Object.keys(need).sort(), sig = ws.join(",") + "|" + stepNow() + "|" + realOnSwitch + "|" + liftAll + "|" + Object.keys(tapSet).join(",");
    if (sig === realSig) return; realSig = sig;
    view.realBodies(wantReal);
    if (!ws.length) { $("bk-shrealst").textContent = ""; return; }
    $("bk-shrealst").textContent = "Loading real bodies\u2026";
    Promise.all(ws.map(function (w) { return view.loadBodyFile(fileUrl(w)); })).then(function () {
      $("bk-shrealst").textContent = ""; view.realBodies(wantReal);
      if (!prefetched) { prefetched = true; setTimeout(function () { Object.keys(WI.files).forEach(function (w) { view.prefetch(fileUrl(w)); }); }, 1500); }
    }, function () { $("bk-shrealst").textContent = "Real bodies could not be loaded."; realSig = ""; });
  }
  function neighbours(pc) {       // the tapped strand and every strand passing within 12 voxels of it
    var out = {}, p = pc.p, D = api.data(), R2 = 144; out[pc.id] = 1;
    var lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], k, a;
    for (k = 0; k < p.length; k++) { a = k % 3; lo[a] = Math.min(lo[a], p[k] - 12); hi[a] = Math.max(hi[a], p[k] + 12); }
    D.pieces.forEach(function (q) {
      if (out[q.id]) return; var x = q.p, i, j;
      for (i = 0; i < x.length; i += 3) {
        if (x[i] < lo[0] || x[i] > hi[0] || x[i + 1] < lo[1] || x[i + 1] > hi[1] || x[i + 2] < lo[2] || x[i + 2] > hi[2]) continue;
        for (j = 0; j < p.length; j += 3) { var dx = x[i] - p[j], dy = x[i + 1] - p[j + 1], dz = x[i + 2] - p[j + 2]; if (dx * dx + dy * dy + dz * dz < R2) { out[q.id] = 1; return; } }
      }
    });
    return out;
  }

  (window.BlockPlugins = window.BlockPlugins || []).push({
    name: "sheets",
    init: function (a) {
      api = a; view = a.view; build();
      view.addColour("sheet", function (pc) { var w = wrapOf(pc); return w ? [wrapColour(w, pc.f), 1.0] : [MID, 1.0]; });
      function info(o) { $("bk-shinfo").hidden = !o; $("bk-shinfobtn").setAttribute("aria-expanded", String(o)); }
      $("bk-shinfobtn").addEventListener("click", function (e) { e.stopPropagation(); info($("bk-shinfo").hidden); });
      $("bk-shinfox").addEventListener("click", function () { info(false); $("bk-shinfobtn").focus({ preventScroll: true }); });
      document.addEventListener("click", function (e) { if (!$("bk-shinfo").hidden && !$("bk-shinfo").contains(e.target)) info(false); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") info(false); });
      $("bk-shless").addEventListener("click", function () { lift(stepNow() - 1); });
      $("bk-shmore").addEventListener("click", function () { lift(stepNow() + 1); });
      $("bk-shon").addEventListener("change", function () { on = $("bk-shon").checked; setPeelKey(); a.render(); });
      $("bk-shall").addEventListener("change", function () { liftAll = $("bk-shall").checked; setPeelKey(); a.render(); });
      $("bk-shreal").addEventListener("change", function () { realOnSwitch = $("bk-shreal").checked; updateReal(); });
      fetch(DIR + "wraps/index.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { if (d && d.files) WI = d; })
        .catch(function () { /* no real bodies for this block */ });
      document.addEventListener("turn-labels", function () { if (S && api.data()) { setPeelKey(); view.refresh(); a.render(); } });
      fetch(DIR + "sheets.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        if (!d || !Array.isArray(d.strands)) return;
        var m = {}; d.strands.forEach(function (s) { m[s.id] = s; }); S = m;
        (d.joins || []).forEach(function (j) { J[j.i] = j; });
        if (api.data()) { setPeelKey(); view.refresh(); a.render(); }
      }).catch(function () { /* no file: the card says so */ });
    },
    render: function (j) {
      var D = api.data(); if (!D) return;
      if (!S) { $("bk-shsum").textContent = "The sheet labels could not be loaded."; return; }
      if (!W) setPeelKey();
      key();
      var n = stepNow(); $("bk-shn").textContent = String(n);
      $("bk-shreal").disabled = !WI;
      updateReal();
      $("bk-shless").disabled = !S || (on && n <= 0); $("bk-shmore").disabled = !S || (on && n >= W);
      /* Sheet test: only after the join has an answer, so it never leads her mark. */
      var t = J[j.i], chip = $("bk-sheet"), txt = "";
      if (t && t.a === j.a && t.b === j.b && mine) {
        var r = Math.abs(t.ripples_across);
        txt = "Sheet test: " + (r < 0.35 ? "same sheet" : r >= 0.65 ? "sheet jump" : "unclear") + " (" + r.toFixed(2) + " wraps across the gap)";
      }
      chip.textContent = txt; chip.hidden = !txt;
    },
    describe: function (pc) {       // called when a strand is tapped: also brings in its real body and its neighbours'
      if (tapOn && WI && pc) { tapSet = neighbours(pc); updateReal(); }
      if (!S) return ""; var h = human(pc.id), s = S[pc.id];
      if (h) return ""; if (!s || !s.wrap) return ", no sheet label";
      return ", automatic wrap " + s.wrap + (s.dispute ? " (disputed)" : "");
    },
    state: function (rec) { rec.sheet_peel = on; rec.sheet_lift_disputed = liftAll; },
    apply: function (s) {
      if (typeof s.sheet_lift_disputed === "boolean") { liftAll = s.sheet_lift_disputed; $("bk-shall").checked = liftAll; }
      if (typeof s.sheet_peel === "boolean") { on = s.sheet_peel; $("bk-shon").checked = on; }
      if (S) setPeelKey();
    }
  });
  /* Whether the join on screen has an answer, from the page's redraw hook (chained, so other modules keep theirs). */
  var prev = window.BlockHooks || {}, hooks = {};
  Object.keys(prev).forEach(function (k) { hooks[k] = prev[k]; });
  hooks.onRender = function (s) { if (typeof prev.onRender === "function") prev.onRender(s); var had = !!mine; mine = s.mark || null; if (had !== !!mine && api) api.render(); };
  window.BlockHooks = hooks;
})();
