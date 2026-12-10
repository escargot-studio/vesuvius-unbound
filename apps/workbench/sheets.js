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
  var DIR = (window.BlockSource && window.BlockSource.dir) || "blk/b0/", ONLY1 = !!(window.BlockSource && !window.BlockSource.extras);   // real bodies exist for block 1 only so far
  /* Sheet labels: block 1 since 1 Dec; every other block from the 2 Dec cloud run (wrap-sections thread,
     /mnt/project-files/wrap-sections/run-2026-12-02/<block>/sheets.json, published as blk/<block>/sheets.json; private).
     Their wrap numbers are counted inside each block, so they don't line up between neighbours yet (the joint count
     from a later run will replace these files in the same format). */
  /* Calm mid colours, one per wrap, kept off the join pink and green and the selected cyan. */
  var WRAP = ["#4e79a7", "#e08a3c", "#c44e52", "#b07aa1", "#d4b13f", "#7f6bd1", "#9c755f", "#3f8fa0", "#d1758f", "#8c8c3c", "#5b6c8f", "#c0703a"];
  var MID = [0.58, 0.58, 0.62];
  function rgb(h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; }
  function shade(c, f) { return f === "H" ? c.map(function (x) { return x + (1 - x) * 0.3; }) : c.map(function (x) { return x * 0.78; }); }
  function wrapColour(w, f) { return shade(rgb(WRAP[(w - 1) % WRAP.length]), f); }

  var api = null, view = null, S = null, J = {}, W = 0, on = true, liftAll = true, step = 0, mine = null, $ = function (id) { return document.getElementById(id); };
  /* Where the layers come from (her ask, 2 Dec 21:26): "ours" = the automatic labels below, "hx" = HerculeX's own layers,
     one per pass of the HerculeX sheet through the block (hxsheet.js, window.HxLayers). In "hx" her turn labels and the
     dispute flags are not used. */
  /* The public copy (html[data-public], her yes 2 Dec 22:10) peels by HerculeX layers only: our own wrap numbers stay private. */
  var PUB = document.documentElement.hasAttribute("data-public"), wanted = false;
  var src = PUB ? "hx" : "ours";
  function hx() { return src === "hx" && window.HxLayers && window.HxLayers.ready(); }
  function human(id) { return window.TurnLabels ? window.TurnLabels.of(id) : 0; }
  /* A strand traced on the wrapper round the scroll (hxsheet.js knows, once the HerculeX sheet is loaded): not papyrus,
     so it has no wrap from either source, takes no part in the peel and is drawn in the wrapper's pale colour. */
  function onWrapper(pc) { var H = window.HxLayers; return !!(H && H.wrapper && H.wrapper(pc.id)); }
  /* The wrap a strand is drawn and peeled with: her turn label, else the automatic wrap unless it is disputed. 0 = none. */
  function wrapOf(pc) {
    if (window.WrapBlind) return 0;          // handcheck.js: no wrap shows while she marks wrap sections blind
    if (onWrapper(pc)) return 0;
    if (src === "hx") return hx() ? window.HxLayers.of(pc.id) : 0;
    var h = human(pc.id); if (h) return h;
    var s = S && S[pc.id]; return s && s.wrap && !s.dispute ? s.wrap : 0;
  }
  /* Review flags of a fibre-flow block (tools/flow_wrap_sections.py), in words. */
  var WHY = { crosses: "sits on two HerculeX passes", disagree1: "HerculeX puts it one wrap section off", disagree2: "HerculeX puts it two or more wrap sections off",
    split: "its pieces landed on different sheets", lonely: "few strands in its wrap section", unsure: "our labeller was unsure", "short": "very short", no_hx: "no HerculeX pass near it" };
  function whyText(w) { return String(w).split(",").filter(Boolean).map(function (k) { return WHY[k] || k; }).join("; "); }
  function autoWrap(pc) { if (src === "hx" || onWrapper(pc)) return wrapOf(pc); var s = S && S[pc.id]; return s && s.wrap ? s.wrap : 0; }
  function maxWrap() {
    if (src === "hx") return Math.max(hx() ? window.HxLayers.count() : 1, 1);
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
  function setPeelKey() { W = maxWrap(); view.peelBy(on && (S || src === "hx") ? peelKey : null); }      // no layers to peel by (the test blocks): the peel goes by depth
  /* Layer in focus (her ask, 2 Dec 22:42: "a way to select the layer and grey out the one that is not selected"). With the
     layers button on the view switched on, tapping a strand keeps its layer in colour and greys every other strand, in any
     colour mode. The layer is the one the peel uses (our labels or HerculeX, whichever "Layers from" says). */
  /* Check inside one block (her ask, 2 Dec 23:33: "check inside the cut and flag disagreements"): our own label of a strand
     against the HerculeX layer it lies on. The two counts start at different layers, so the commonest difference (ours
     minus HerculeX, weighted by strand points) is the shift; a strand agrees when its difference equals the shift.
     Colour mode "our labels vs HerculeX": green = same layer, amber = one apart, red = further, grey = no label from one. */
  var CHK = { ok: [0.36, 0.72, 0.52], near: [0.93, 0.69, 0.25], far: [0.86, 0.33, 0.31] }, chk = null;
  function check() {
    if (chk) return chk;
    var H = window.HxLayers; if (!S || !H || !H.ready() || !api.data()) return null;
    var w = {}, tot = 0, best = 0, bw = -1, same = 0, near = 0;
    api.data().pieces.forEach(function (pc) { var o = S[pc.id] && S[pc.id].wrap, h = H.of(pc.id), m = pc.p.length / 3; if (!o || !h) return; w[o - h] = (w[o - h] || 0) + m; tot += m; });
    Object.keys(w).forEach(function (d) { if (w[d] > bw) { bw = w[d]; best = +d; } });
    if (!tot) return null;
    same = w[best] || 0; near = same + (w[best - 1] || 0) + (w[best + 1] || 0);
    chk = { shift: best, same: same / tot, near: near / tot }; return chk;
  }
  function checkDiff(pc) { var c = check(), o = S && S[pc.id] && S[pc.id].wrap, h = c && window.HxLayers.of(pc.id); return c && o && h ? o - h - c.shift : null; }
  var focusOn = false, focus = 0;
  function focusNow() { return focusOn && !window.WrapBlind ? focus : 0; }
  function focusShow() {
    var b = $("bk-shfocus"); if (!b) return;
    b.setAttribute("aria-pressed", String(focusOn));
    b.title = !focusOn ? "Layer focus: tap a strand, the other layers go grey" : focus ? "Layer " + focus + " in focus. Tap another strand to change, or press to end." : "Tap a strand: its layer stays in colour, the others go grey";
    view.refresh(); document.dispatchEvent(new Event("layer-focus"));
  }
  function setFocus(o) {
    focusOn = !!o; focus = 0;
    var p = focusOn && api.picked && api.picked(); if (p) focus = wrapOf(p);
    if (focusOn && !focus && $("bk-msg")) $("bk-msg").textContent = "Tap a strand: its layer stays in colour, the others go grey.";
    focusShow();
  }
  /* For hxsheet.js: the peel coordinate of a whole layer, so the HerculeX sheet lifts with its layer. */
  window.SheetLayers = { source: function () { return src; }, on: function () { return on && !window.WrapBlind; }, focus: focusNow,
    key: function (w) { if (!W || !view.range) return -1e9; var r = view.range(); return r[1] - (w - 0.5) / W * (r[1] - r[0]); } };
  function setSource(v) {
    src = v === "hx" || PUB ? "hx" : "ours"; $("bk-shsrc").value = src;
    if (src === "hx" && !hx()) document.dispatchEvent(new Event("hx-layers-want"));      // hxsheet.js loads the sheet, then sends "hx-layers"
    if (src === "hx" && $("b3mode").value !== "sheet") { $("b3mode").value = "sheet"; $("b3mode").dispatchEvent(new Event("change")); }
    if (api.data()) { setPeelKey(); view.refresh(); api.render(); }
  }
  function el(tag, attrs, html) { var x = document.createElement(tag); for (var k in attrs || {}) x.setAttribute(k, attrs[k]); if (html != null) x.innerHTML = html; return x; }

  function build() {
    var ids = $("bk-ids");
    if (ids) ids.parentNode.insertBefore(el("span", { "class": "chip", id: "bk-sheet", hidden: "", title: "Lasagna wave ripples counted straight across the gap. Automatic and unchecked." }), ids.nextSibling);
    var piece = $("b3mode") && $("b3mode").querySelector('option[value="piece"]');
    if (piece) piece.parentNode.insertBefore(el("option", { value: "sheet" }, PUB ? "by HerculeX layer" : "by sheet (automatic)"), piece.nextSibling);
    if (piece && !PUB) piece.parentNode.insertBefore(el("option", { value: "shcheck" }, "our labels vs HerculeX"), piece.nextSibling.nextSibling);
    var st = el("style"); st.textContent =
      "#b3peelrow{position:relative}.shbox{position:relative;display:flex;flex-direction:column;gap:8px;padding-top:8px;border-top:1px solid var(--line)}.shbox[data-ship]::after{display:none}" +
      ".shstep{display:inline-flex;align-items:center;gap:6px}.shstep b{font:500 12px var(--mono);color:var(--accent);min-width:1.6em;text-align:center}.shstep .ibtn{margin-left:4px}" +
      ".shchk{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:500;color:var(--ink2)}.shchk input{width:14px;height:14px;accent-color:var(--accent);margin:0}.shbox .status{margin:0;min-height:0}.shbox .status:empty{display:none}" +
      ".shinfo{position:absolute;z-index:30;left:0;right:0;bottom:calc(100% + 6px);padding:12px 40px 12px 14px;background:var(--surface);border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 32px rgba(15,23,42,.25);overflow-wrap:anywhere}.shinfo[hidden]{display:none}.shinfo .lede{margin:0}" +
      /* The popup hangs from its own box, just above the row of its (i), with a small tail pointing at the (i) (her 2 Dec 22:13: "your popup doesn't anchor to the (i)"). */
      ".shinfo{max-height:min(60vh,440px);overflow-y:auto}.shbox:has(.shinfo:not([hidden]))::before{content:'';position:absolute;z-index:31;right:5px;top:-13px;width:12px;height:12px;background:var(--surface);border-right:1px solid var(--line);border-bottom:1px solid var(--line);transform:rotate(45deg)}" +
      ".shinfo .iclose{position:absolute;right:6px;top:6px}";
    document.head.appendChild(st);
    /* Everything sits inside the page's Peel box (Minority Report mode), in its own rows and type. */
    var box = $("b3peelrow"); if (!box) return;
    var wrap = el("div", { "class": "shbox", id: "bk-sheets", "data-ship": "public" },
      '<div class="shinfo" id="bk-shinfo" role="dialog" aria-label="About sheet layers" hidden><button type="button" class="iclose" id="bk-shinfox" aria-label="Close">\u2715</button>' +
        '<p class="lede pub-only">The peel lifts whole <b>HerculeX layers</b>, the outermost first. A HerculeX layer is one pass through this block of a whole-scroll sheet of PHerc. 1545 that brak made with adam\u2019s open tool HerculeX; each strand goes with the layer it lies on. <b>Automatic, made by others, rough in places:</b> a strand\u2019s layer is a best guess. See \u201cShow HerculeX layers\u201d (i) below for the source and credit.</p>' +
        '<p class="lede" data-ship="private">Each strand is placed on a wrap of the papyrus by a script reading the Lasagna wave. Wrap 1 is the outermost wrap inside this block. <b>Automatic and unchecked: about 40% of strand length has a label every check agrees on.</b> Your own turn labels always win.</p><p class="lede" style="margin-top:8px"><b>Real bodies</b> are grown from the scan for every strand (coarse, an estimate), one file per layer, loaded only when asked for. With nothing peeled, the switch shows every layer. Tapping a strand shows its real body and its neighbours\u2019. Elsewhere strands stay ribbons.</p><p class="status" id="bk-shsum"></p></div>' +
      '<div class="prow"><span class="plab">Peel outer layers</span><span class="shstep"><button type="button" class="step" id="bk-shless" aria-label="Peel one layer fewer">\u2212</button><b id="bk-shn">0</b><button type="button" class="step" id="bk-shmore" aria-label="Peel one more layer">+</button>' +
        '<button type="button" class="ibtn" id="bk-shinfobtn" aria-expanded="false" aria-controls="bk-shinfo" aria-label="About the sheet layers" title="About the sheet layers">i</button></span></div>' +
      '<label class="shchk" data-ship="private">Layers from <select id="bk-shsrc"><option value="ours">our sheet labels</option><option value="hx">HerculeX layers</option></select></label>' +
      '<span class="status" id="bk-shsrcst"></span>' +
      '<label class="shchk"><input type="checkbox" id="bk-shon" checked> Peel by sheet</label>' +
      '<label class="shchk" data-ship="private"><input type="checkbox" id="bk-shall" checked> Lift disputed strands too</label>' +
      '<label class="shchk" title="Coarse bodies grown from the scan, loaded when asked for and kept in this browser"><input type="checkbox" id="bk-shreal"> Real bodies for peeled layers</label>' +
      '<span class="status" id="bk-shrealst"></span>' +
      (ONLY1 ? '<span class="status" id="bk-shnote">Wrap numbers count from this block\u2019s own outer wrap, so wrap 3 here is not yet wrap 3 in the block next door.</span>' : ""));
    box.appendChild(wrap);
  }
  function key() {
    var D = api.data(), n = {}, shown = {}, dis = 0, hum = 0;
    var wrp = 0;
    D.pieces.forEach(function (pc) { if (shown[pc.id]) return; shown[pc.id] = 1; var w = wrapOf(pc); if (human(pc.id)) hum++; if (w) n[w] = (n[w] || 0) + 1; else if (onWrapper(pc) && !window.WrapBlind) wrp++; else dis++; });
    var all = Object.keys(shown).length, wtxt = wrp ? " " + wrp + " lie on the wrapper, which is not papyrus." : "";
    if (src === "hx") { $("bk-shsum").textContent = (all - dis - wrp) + " of " + all + " strands lie on a HerculeX layer (" + W + " layers in this block)." + wtxt; return; }
    var c = check();
    $("bk-shsum").textContent = (all - dis - wrp) + " of " + all + " strands on a wrap, " + dis + " disputed" +
      (hum ? ", " + hum + " from your turn labels" : "") + "." + wtxt +
      (c ? " Against HerculeX in this block: " + Math.round(100 * c.same) + "% of strand length on the same layer, " + Math.round(100 * c.near) + "% within one layer. Colour \u201cour labels vs HerculeX\u201d shows where: green same, amber one apart, red further, grey no label from one of the two." : "");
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

  /* This block's own files: real bodies (block 1 only so far) and our sheet labels. Run at the start and again when another
     block is swapped in (blocks.js); an answer for a block that is no longer on show is dropped. */
  function loadBlock() {
    var SRCB = window.BlockSource || {}, bid = SRCB.id, a = api, now = function () { return window.BlockSource === SRCB; };
    DIR = SRCB.dir || "blk/b0/"; ONLY1 = !!(window.BlockSource && !SRCB.extras);
    if ($("bk-shnote")) $("bk-shnote").hidden = !ONLY1;
    if (!ONLY1) fetch(DIR + "wraps/index.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { if (d && d.files && now()) WI = d; })
      .catch(function () { /* no real bodies for this block */ });
    /* Other blocks: one packed file for all of them (blk/sheets-all.json, tools/pack_block_sheets.py: the page may hold
       only 511 files), else the block's own sheets.json where a host has it. */
    if (PUB) return;          // public copy: HerculeX layers only (loaded by hxsheet.js when asked for), no labels of our own
    /* A curved slice keeps its labels in the list of big cuts (blk/big.json, inline "sheets.json": [id, wrap, dispute] rows,
       tools/stage_sheet_slabs.py --layers; made by tools/sheet_label.py on the slice's flat grid). */
    (SRCB.box ? (SRCB.ready || Promise.resolve()).then(function () {
      var e = SRCB.inl && SRCB.inl["sheets.json"]; if (!e || !Array.isArray(e.strands)) return null;
      return { strands: e.strands.map(function (s) { return { id: s[0], wrap: s[1], dispute: !!s[2], why: s[3] || "", band: s[4], moved: s[5], loose: !!s[6] }; }), joins: [] };      // why: a fibre-flow block's review flags; band, moved, loose: the assembly line (tools/line_pack.py)
    }) : ONLY1 ? fetch("blk/sheets-all.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (p) {
      var e = p && p.blocks && p.blocks[bid]; if (!e) return fetch(DIR + "sheets.json").then(function (r) { return r.ok ? r.json() : null; });
      return { strands: e.strands.map(function (s) { return { id: s[0], wrap: s[1], dispute: !!s[2] }; }),
               joins: e.joins.map(function (j) { return { i: j[0], a: j[1], b: j[2], ripples_across: j[3] }; }) };
    }) : fetch(DIR + "sheets.json").then(function (r) { return r.ok ? r.json() : null; })).then(function (d) {
      if (!d || !Array.isArray(d.strands) || !now()) return;
      var m = {}; d.strands.forEach(function (s) { m[s.id] = s; }); S = m; chk = null;
      (d.joins || []).forEach(function (j) { J[j.i] = j; });
      if (api.data()) { setPeelKey(); view.refresh(); a.render(); }
    }).catch(function () { /* no file: the card says so */ });
  }

  (window.BlockPlugins = window.BlockPlugins || []).push({
    name: "sheets",
    init: function (a) {
      api = a; view = a.view; build();
      view.addDim(function (pc) { var f = focusNow(); return !!f && wrapOf(pc) !== f; });
      var bar = document.querySelector(".c3zoom"), help = $("b3help");       // the layers button, on the view's toolbar above the "?"
      if (bar) {
        var fb = el("button", { type: "button", id: "bk-shfocus", "aria-pressed": "false", "aria-label": "Layer focus: tap a strand, the other layers go grey", title: "Layer focus: tap a strand, the other layers go grey" },
          '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M8 2L14 5L8 8L2 5Z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><path d="M2 8L8 11L14 8M2 11L8 14L14 11" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/></svg>');
        bar.insertBefore(fb, help && help.parentNode === bar ? help : null);
        fb.addEventListener("click", function () { setFocus(!focusOn); });
      }
      view.addColour("shcheck", function (pc) { var d = checkDiff(pc); return [d == null ? MID : d === 0 ? CHK.ok : Math.abs(d) === 1 ? CHK.near : CHK.far, 1.0]; });
      $("b3mode").addEventListener("change", function () { if ($("b3mode").value === "shcheck" && !(window.HxLayers && window.HxLayers.ready())) document.dispatchEvent(new Event("hx-layers-want")); });
      view.addColour("sheet", function (pc) { var w = wrapOf(pc); return w ? [wrapColour(w, pc.f), 1.0] : onWrapper(pc) && !window.WrapBlind ? [window.HxLayers.wrapperColour(), 1.0] : [MID, 1.0]; });
      function info(o) { $("bk-shinfo").hidden = !o; $("bk-shinfobtn").setAttribute("aria-expanded", String(o)); }
      $("bk-shinfobtn").addEventListener("click", function (e) { e.stopPropagation(); info($("bk-shinfo").hidden); });
      $("bk-shinfox").addEventListener("click", function () { info(false); $("bk-shinfobtn").focus({ preventScroll: true }); });
      document.addEventListener("click", function (e) { if (!$("bk-shinfo").hidden && !$("bk-shinfo").contains(e.target)) info(false); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") info(false); });
      $("bk-shless").addEventListener("click", function () { lift(stepNow() - 1); });
      $("bk-shmore").addEventListener("click", function () { lift(stepNow() + 1); });
      document.addEventListener("wrap-blind", function () { if (S || src === "hx") setPeelKey(); view.refresh(); a.render(); });      // handcheck.js switched blind marking on or off
      $("bk-shsrc").addEventListener("change", function () { setSource($("bk-shsrc").value); });
      document.addEventListener("hx-layers", function () { chk = null; if ((src === "hx" || S) && api.data()) { setPeelKey(); view.refresh(); a.render(); } });      // also for our labels: the wrapper's strands drop out
      $("bk-shon").addEventListener("change", function () { on = $("bk-shon").checked; setPeelKey(); a.render(); });
      $("bk-shall").addEventListener("change", function () { liftAll = $("bk-shall").checked; setPeelKey(); a.render(); });
      $("bk-shreal").addEventListener("change", function () { realOnSwitch = $("bk-shreal").checked; updateReal(); });
      document.addEventListener("turn-labels", function () { if (S && api.data()) { setPeelKey(); view.refresh(); a.render(); } });
      loadBlock();
    },
    /* Another block swapped in (blocks.js, no page load): drop this block's labels and real bodies and load the new block's.
       The switches (peel by sheet, layers from, lift disputed, real bodies, layer focus) stay as they are. */
    swap: function () {
      S = null; J = {}; W = 0; chk = null; step = 0; curN = 0; WI = null; realSig = ""; tapSet = {}; prefetched = false; focus = 0; wanted = false;
      if ($("bk-sheet")) $("bk-sheet").hidden = true;
      setPeelKey(); loadBlock();
    },
    render: function (j) {
      var D = api.data(); if (!D) return;
      if (PUB && !wanted && !hx() && ($("b3mr").checked || $("b3mode").value === "sheet")) { wanted = true; document.dispatchEvent(new Event("hx-layers-want")); }
      var hs = $("bk-shsrcst"); hs.textContent = src !== "hx" ? "" : hx() ? "" :      // the note that stood here is in the (i) of "Show HerculeX layers" (her ask, 2 Dec 22:12: "remove this")
        (window.HxLayers && window.HxLayers.failed && window.HxLayers.failed()) ? "The HerculeX sheet does not reach this block, or could not be loaded." : PUB && !wanted ? "" : "Loading the HerculeX layers\u2026";
      $("bk-shall").disabled = src === "hx";
      if ($("bk-shnote")) $("bk-shnote").hidden = src === "hx";
      if (!S && src !== "hx") { $("bk-shsum").textContent = "No sheet layers for this block yet."; return; }
      if (!W) setPeelKey();
      key();
      var n = stepNow(); $("bk-shn").textContent = String(n);
      $("bk-shreal").disabled = !WI;
      updateReal();
      var none = !S && src !== "hx"; $("bk-shless").disabled = none || (on && n <= 0); $("bk-shmore").disabled = none || (on && n >= W);
      /* Sheet test: only after the join has an answer, so it never leads her mark. */
      var t = J[j.i], chip = $("bk-sheet"), txt = "";
      if (t && t.a === j.a && t.b === j.b && mine) {
        var r = Math.abs(t.ripples_across);
        txt = "Sheet test: " + (r < 0.35 ? "same sheet" : r >= 0.65 ? "sheet jump" : "unclear") + " (" + r.toFixed(2) + " wraps across the gap)";
      }
      chip.textContent = txt; chip.hidden = !txt;
    },
    describe: function (pc) {       // called when a strand is tapped: also brings in its real body and its neighbours'
      if (focusOn && pc && !window.WrapBlind) { var fw = wrapOf(pc); if (fw && fw !== focus) { focus = fw; setTimeout(focusShow, 0); } }      // layer focus follows the tap
      if (tapOn && WI && pc) { tapSet = neighbours(pc); updateReal(); }
      if (onWrapper(pc) && !window.WrapBlind) return ", on the wrapper (not papyrus)";
      if (src === "hx" && !window.WrapBlind) { var hl = wrapOf(pc); return hl ? ", HerculeX layer " + hl : ", not on a HerculeX layer"; }
      if (!S || window.WrapBlind) return ""; var h = human(pc.id), s = S[pc.id];
      if (h) return ""; if (!s || !s.wrap) return ", no sheet label";
      var cd = checkDiff(pc);
      if (s.why !== undefined) return ", wrap section " + s.wrap + (s.band != null ? " (band wrap " + s.band + ")" : "") + (s.moved ? ", moved to " + s.moved : "") + (s.loose ? ", kept as a loose strand" : "") +
        (s.dispute ? " (flagged: " + whyText(s.why) + ")" : s.why ? " (note: " + whyText(s.why) + ")" : "");
      return ", automatic wrap " + s.wrap + (s.dispute ? " (disputed)" : "") + (cd == null ? "" : cd === 0 ? ", same layer as HerculeX" : ", " + Math.abs(cd) + " layer" + (Math.abs(cd) === 1 ? "" : "s") + (cd > 0 ? " inside" : " outside") + " HerculeX\u2019s");
    },
    state: function (rec) { rec.sheet_peel = on; rec.sheet_lift_disputed = liftAll; rec.sheet_source = src; },
    apply: function (s) {
      if (s.sheet_source === "hx" || s.sheet_source === "ours") setSource(s.sheet_source);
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
