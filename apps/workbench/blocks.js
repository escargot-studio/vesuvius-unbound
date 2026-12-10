/* Blocks: every block in Explore, with the header stepper (public in the next release, her yes 2 Dec 22:10; the map tab
   blocks.html stays private). A module of its own:
   remove this file, blocks.html and the script tag and the workbench opens block 1 only, as before.

   Which block the 3D view shows comes from the address: index.html?block=g0_0_9 (no block, or block=b0: block 1, from this
   repository). Nothing is loaded up front: a block's files come down when it is opened (block.json with its strands and
   joins, the two scan pictures; bodies.json only when "Fibre bodies" is on; join pictures only when that join is shown).
   A second or two after a block opens, the strands of the blocks next to it on the map are fetched quietly, so a step to a
   neighbour is quick.

   Where the files come from: the claude.ai page may only read its own files (its security rules block Hugging Face), so
   there every block is a copy published with the page under blk/<id>/ (tools/stage_blocks.py), with the dataset's list at
   blk/summary.json. On any other host (a local server, GitHub Pages) every block except block 1 is read straight from the
   public Hugging Face dataset.

   Sets window.BlockSource = { id, dir, extras, pack } before block.js starts. extras is true only for block 1: the sheet
   layers and model answers exist for block 1 only so far (scan textures for other blocks come from blk/scan3d-all.json), and those modules read it to say so on other
   blocks. pack: the block's join pictures come packed in one file (joins.bin).

   Two pages use this file:
   - index.html (the 3D view): names the open block in the header and the "about this block" text, and prefetches neighbours.
   - blocks.html (the "Blocks" tab in the left panel, her ask 2 Dec 11:53): the map of every block. The blocks sit on a grid
     counted from block 1 (cell 0,0,0): one cell is 2 mm along the edge (it), 2 mm up (iz) and 0.51 mm deep (k). Across =
     along the edge, down = deeper into the scroll; a switch picks the height when there is more than one. Darker squares
     hold more strands. Bigger blocks (more than one cell) are listed under the map. Tapping a square opens that block in
     the 3D view (Explore). */
(function () {
  "use strict";
  var DATA = "https://huggingface.co/datasets/sannya1803/vesuvius-unbound-blocks/resolve/main/";
  var ID_OK = /^[A-Za-z0-9_-]{1,80}$/;
  var params = new URLSearchParams(location.search), asked = params.get("block") || "b0";
  var id = ID_OK.test(asked) ? asked : "b0", local = id === "b0";
  var HOSTED = !!window.claude, hfOk = HOSTED ? false : null;
  function dirOf(bid) { return bid === "b0" || HOSTED ? "blk/" + bid + "/" : DATA + bid + "/"; }
  var B0 = { block: "b0", cell: { it: 0, iz: 0, k: 0, st: 1, sk: 1 }, size_mm: [2, 2, 0.51], strands: 709, joins: 46 };   // block 1 lives in this repository, not in the dataset
  // packFile: claude.ai serves only web text and image types, so there the pack is published as base64 text (joins.b64.txt)
  function source(bid) { var l = bid === "b0"; return { id: bid, dir: dirOf(bid), extras: l, pack: !l, packFile: HOSTED ? "joins.b64.txt" : "joins.bin", data: DATA }; }
  window.BlockSource = source(id);
  /* The 10 x 10 x 2 mm boxes (pilot, 2 Dec; her go 22:06): private page only, their files in the page's asset store (the page may
     hold only 511 files). blk/big.json lists them with each file's address (tools/stage_big_blocks.py). They have no grown
     bodies, so "Fibre bodies" draws every strand as a flat ribbon. */
  function kindOf(bid) { return /^flow(z\d+b)?\d+$/.test(bid) ? "flow" : /^slab\d+$/.test(bid) ? "slab" : /^(big|slab|flow)\d+$|^flowz\d+b\d+$/.test(bid) ? "box" : "small"; }
  var BOX = /^(big|slab|flow)\d+$|^flowz\d+b\d+$/.test(id), SLAB = /^slab\d+$/.test(id), FLOW = /^flow(z\d+b)?\d+$/.test(id), bigList = null;      // flow: a block of the fibre-flow layout, test cut (her go 3 Dec 21:46)      // slab: a curved test slice that follows the HerculeX sheet (her ask 23:04)
  function loadBig() {
    /* also off claude.ai: a private copy may serve its own blk/big.json; the public site has none */
    return bigList || (bigList = fetch("blk/big.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      return d && Array.isArray(d.blocks) ? d.blocks.filter(function (b) { return b && ID_OK.test(b.block || "") && b.files; }) : [];
    }, function () { return []; }));
  }
  function boxSource(S, bid) {        // a big cut's files: their addresses from blk/big.json, the small ones from the block's pack.json
    S.box = true; S.noBodies = true;
    S.ready = loadBig().then(function (l) {
      var e = l.filter(function (b) { return b.block === bid; })[0];
      if (!e) return;
      S.files = e.files; S.inl = Object.assign({}, e.inline || {}); S.entry = e;
      if (e.files["joins.b64.txt"]) S.packFile = "joins.b64.txt";      // the join pictures as base64 text, wherever the page runs
      /* Station 5b (4 Dec): the list keeps only each block's card. A block's small files (block.json, joins.json, hx.json, hx.b64.txt,
         sheets.json) travel as ONE asset, pack.json {name: content}, so blk/big.json stays far under the 16 MB page
         limit for a whole scroll and an upload is one file per block. Files read by address get a local address (blob URL). */
      var inl = S.inl, files = S.files = Object.assign({}, e.files);
      if (!files["pack.json"]) return;
      /* The band packs (station 5b, from 4 Dec) were written by Python with bare NaN in block.json's meta (origin_xyz, axes):
         not JSON, so r.json() failed and every band block showed "could not be loaded" on claude.ai (found 9 Dec). Read the
         text and turn a bare NaN between delimiters into null; base64 strings hold no commas or brackets, so they are safe. */
      return fetch(files["pack.json"]).then(function (r) { return r.ok ? r.text() : null; }).then(function (t) {
        return t == null ? null : JSON.parse(t.replace(/([:,\[]\s*)-?NaN(?=\s*[,\]}])/g, "$1null"));
      }).then(function (p) {
        if (!p) return;
        Object.keys(p).forEach(function (k) {
          if (!inl[k]) inl[k] = p[k];
          if (!files[k] && k === "block.json")
            files[k] = URL.createObjectURL(new Blob([typeof p[k] === "string" ? p[k] : JSON.stringify(p[k])], { type: k.slice(-5) === ".json" ? "application/json" : "text/plain" }));
        });
      }, function () { /* no pack: the cards say so */ });
    });
    return S;
  }
  if (BOX) boxSource(window.BlockSource, id);

  var $ = function (i) { return document.getElementById(i); };
  var list = null, mine = null;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function canOpen(b) { return b.block === "b0" || HOSTED || hfOk === true; }
  function big(b) { return !!b.box || (b.cell.st || 1) > 1 || (b.cell.sk || 1) > 1; }
  /* A block's number is its place in the header stepper (block 1 first, then map order), so the name in the header, the map
     and the stepper's "N / 54" always agree (fix, 2 Dec 21:35: block 1 showed "4 / 54"). The dataset id (b4, g-2_0_0) is
     only a label: "b4" is not block 4. */
  var num = {};
  function name(b) { var w = b.kind === "flow" ? "Fibre-flow block " : b.kind === "slab" ? "Curved test slice " : b.box ? "Test block " : "Block "; return b.block === "b0" ? "Block 1" : num[b.block] ? w + num[b.block] + " (" + b.block + ")" : w + b.block; }
  /* Two sizes kept apart (her ask 22:23): the small 2 x 2 x 0.5 mm blocks at the tip, and the 10 x 10 x 2 mm test boxes in the
     bulge. Each set is numbered and stepped through on its own; a drop-down beside the stepper picks the set. */
  function setOf(b) { return b && b.kind === "flow" ? (b.group === "band" ? "band" : "flow") : b && b.kind === "slab" ? "slab" : b && b.box ? "box" : "small"; }
  function depth(b) { return (b.cell.k * 0.51).toFixed(1); }
  function view(bid) { return "index.html" + (bid === "b0" ? "" : "?block=" + encodeURIComponent(bid)); }   // the 3D view (Explore) of a block
  function same(bid) {          // this page (same tab: Explore, Audit or Scan) on another block
    var p = new URLSearchParams(location.search);
    if (bid === "b0") p.delete("block"); else p.set("block", bid);
    var q = p.toString(); return "index.html" + (q ? "?" + q : "");
  }
  /* The order the header's block stepper walks: block 1 first, then the map read like a page, row by row from the outer
     surface inwards and left to right along the edge, the level row first, then the row 2 mm lower, then the bigger blocks. */
  function ordered() {
    return list.slice().sort(function (a, b) {
      return ((a.block !== "b0") - (b.block !== "b0")) || (big(a) - big(b)) || (b.cell.iz - a.cell.iz) || (a.cell.k - b.cell.k) || (a.cell.it - b.cell.it) || (a.block < b.block ? -1 : 1);
    });
  }
  function where(b) {
    if (b.kind === "flow" && b.group === "band") return "block " + (b.layout_block || "") + " of the fibre-flow cutting layout, ring " + (b.ring != null ? b.ring : "?") + ", band " + (b.band || "") +
      " (assembly line test" + (b.link && b.link.shift != null ? "; band wrap = wrap section " + (b.link.shift < 0 ? "\u2212 " + (-b.link.shift) : "+ " + b.link.shift) : "; not linked to the band yet") +
      (b.moves ? ", " + b.moves + " strands moved to a neighbour" : "") + (b.loose ? ", " + b.loose + " loose strands kept" : "") + ")";
    if (b.kind === "flow") return "block " + (b.layout_block || "") + " of the fibre-flow cutting layout, ring " + (b.ring != null ? b.ring : "?") + ", band z 5,700\u20136,700 (test cut)";
    if (b.kind === "slab") return "10 \u00d7 10 mm curved slice following the HerculeX sheet, " + (b.radius_mm ? b.radius_mm.toFixed(1) + " mm from the scroll\u2019s centre" : "") + " (pilot)";
    if (b.box) return (b.size_mm || []).join(" \u00d7 ") + " mm box inside the roll, " + (b.radius_mm ? b.radius_mm.toFixed(1) + " mm from the scroll\u2019s centre" : "") + " (pilot)";
    var c = b.cell, s = depth(b) + " mm in from the outer surface";
    if (c.it) s += ", " + Math.abs(c.it * 2) + " mm " + (c.it > 0 ? "one way" : "the other way") + " along the edge";
    if (c.iz) s += ", " + Math.abs(c.iz * 2) + " mm " + (c.iz > 0 ? "higher" : "lower");
    return s;
  }

  /* The dataset's list of blocks (summary.json, about 45 KB). */
  function loadList() {
    function get(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); }); }
    return (HOSTED ? get("blk/summary.json") : get(DATA + "summary.json").then(function (s) { hfOk = true; return s; })).then(function (s) {
      if (!Array.isArray(s)) throw new Error("list");
      list = [B0].concat(s.filter(function (b) { return b && b.cell && ID_OK.test(b.block || "") && b.block !== "b0" && (!b.state || b.state === "done"); }));
      return loadBig();
    }).then(function (boxes) {
      list = list.concat(boxes);
      mine = list.filter(function (b) { return b.block === id; })[0] || null;
      num = {}; ["small", "box", "slab", "flow", "band"].forEach(function (k) { ordered().filter(canOpen).filter(function (b) { return setOf(b) === k; }).forEach(function (b, i) { num[b.block] = i + 1; }); });
      return list;
    });
  }

  /* ---------- blocks.html: the map ---------- */
  function mapPage() {
    var box = $("bm-map"), hb = $("bm-h"), now = $("bm-now"), height = 0;
    function tell(b) {
      $("bm-pick").innerHTML = b ? "<b>" + esc(name(b)) + "</b>: " + esc(where(b)) + ". " + (b.strands || 0) + " strands, " + (b.joins || 0) + " joins." +
        (b.block === "b0" ? " The only block with sheet layers and the slice viewer so far." : "") : "Point at a square to see what is there; tap it to open it in 3D.";
    }
    function draw() {
      var grid = list.filter(function (b) { return !big(b); }), heights = {}, cells = {}, maxS = 1;
      grid.forEach(function (b) { heights[b.cell.iz] = 1; cells[b.cell.it + "," + b.cell.iz + "," + b.cell.k] = b; maxS = Math.max(maxS, b.strands || 0); });
      var hs = Object.keys(heights).map(Number).sort(function (a, b) { return b - a; });
      hb.innerHTML = ""; hb.hidden = hs.length < 2;
      hs.forEach(function (h) {
        var b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-pressed", String(h === height));
        b.textContent = h === 0 ? "Level with block 1" : (h > 0 ? "+" : "\u2212") + Math.abs(h * 2) + " mm";
        b.addEventListener("click", function () { height = h; draw(); }); hb.appendChild(b);
      });
      var its = grid.map(function (b) { return b.cell.it; }), ks = grid.map(function (b) { return b.cell.k; });
      var it0 = Math.min.apply(null, its), it1 = Math.max.apply(null, its), k1 = Math.max.apply(null, ks), cols = it1 - it0 + 1;
      var side = "", cellsHtml = "", it, k;
      for (k = 0; k <= k1; k++) {
        side += "<span>" + (k % 2 ? "" : (k * 0.51).toFixed(1)) + "</span>";
        for (it = it0; it <= it1; it++) {
          var b = cells[it + "," + height + "," + k];
          if (!b) { cellsHtml += '<span class="c" aria-hidden="true"></span>'; continue; }
          var f = Math.max(0.12, Math.min(1, (b.strands || 0) / maxS)).toFixed(2), on = b.block === id;
          if (!canOpen(b)) { cellsHtml += '<span class="c far" title="' + esc(name(b) + ": could not be reached") + '"></span>'; continue; }
          cellsHtml += '<a class="c' + (on ? " on" : "") + '" style="--f:' + f + '" href="' + view(b.block) + '" data-b="' + esc(b.block) + '"' + (on ? ' aria-current="true"' : "") +
            ' aria-label="' + esc(name(b) + ", " + where(b) + ", " + (b.strands || 0) + " strands") + '"></a>';
        }
      }
      box.innerHTML =
        '<div class="bmwrap"><span></span><div class="bmtop">\u2190 along the edge \u2192</div>' +
        '<div class="bmside" style="grid-template-rows:repeat(' + (k1 + 1) + ',var(--cell))">' + side + "</div>" +
        '<div class="bmgrid" style="grid-template-columns:repeat(' + cols + ',minmax(28px,1fr));grid-template-rows:repeat(' + (k1 + 1) + ',var(--cell))">' + cellsHtml + "</div></div>";
      var bigs = list.filter(big).filter(canOpen);
      $("bm-big").hidden = !bigs.length;
      $("bm-bigl").innerHTML = bigs.map(function (b) {
        return '<a href="' + view(b.block) + '" class="' + (b.block === id ? "on" : "") + '" data-b="' + esc(b.block) + '">' + esc(b.block) + " \u00b7 " + esc((b.size_mm || []).join(" \u00d7 ")) + " mm \u00b7 " + (b.strands || 0) + " strands</a>";
      }).join("");
      var byId = {}; list.forEach(function (b) { byId[b.block] = b; });
      [].forEach.call(document.querySelectorAll("#bm-map a.c, #bm-bigl a"), function (a) {
        var b = byId[a.dataset.b];
        a.addEventListener("mouseenter", function () { tell(b); }); a.addEventListener("focus", function () { tell(b); });
      });
    }
    loadList().then(function () {
      if (mine && !big(mine)) height = mine.cell.iz;
      if (mine) now.innerHTML = 'Open in 3D now: <a href="' + view(id) + '">' + esc(name(mine)) + "</a>";
      $("bm-count").textContent = list.length + " blocks";
      tell(mine); draw();
      // for the 3D scroll above the map (scrollview.js): the list and how to name and open a block
      window.BlockMap = { list: list, id: id, view: view, canOpen: canOpen, name: name, where: where, big: big };
      document.dispatchEvent(new Event("blockmap"));
    }).catch(function () { box.innerHTML = '<p class="bmmsg">The list of blocks could not be loaded. <a href="index.html">Block 1</a> still works.</p>'; });
  }

  /* ---------- index.html: name the open block, then prefetch its neighbours ---------- */
  function prefetch() {
    if (!mine || big(mine) || !navigator.onLine) return;
    var c = mine.cell, near = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]], todo = [];
    near.forEach(function (d) {
      var b = list.filter(function (x) { return !big(x) && x.cell.it === c.it + d[0] && x.cell.iz === c.iz + d[1] && x.cell.k === c.k + d[2]; })[0];
      if (b && b.block !== "b0" && canOpen(b)) ["block.json", "p0.jpg", "p1.jpg"].forEach(function (f) { todo.push(dirOf(b.block) + f); });
    });
    (function next() {
      var u = todo.shift(); if (!u) return;
      fetch(u, { mode: "cors", priority: "low" }).then(function (r) { return r.ok ? r.blob() : null; }).catch(function () { return null; }).then(function () { setTimeout(next, 150); });
    })();
  }
  if (document.documentElement.hasAttribute("data-blocks-page")) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mapPage); else mapPage();
    return;
  }
  /* The block stepper in the header: < [number] / 53 >, the same look as the join stepper. */
  function stepper() {
    var bar = document.querySelector(".appbar"), info = $("bk-infobtn"); if (!bar) return;
    var s = document.createElement("span"); s.className = "pager bkstep"; s.setAttribute("role", "group"); s.setAttribute("aria-label", "Go to a block"); s.setAttribute("data-ship", "public");
    s.innerHTML = '<button class="btn" id="bk-bprev" type="button" aria-label="Previous block" title="Previous block">\u2039</button>' +
      '<input id="bk-bgoto" type="number" inputmode="numeric" min="1" value="1" autocomplete="off" aria-label="Block number. Type one and press Enter." title="Block 1 first, then the rest in map order: from the outer surface inwards, left to right along the edge">' +
      '<span class="of" id="bk-bof">/ \u2026</span><button class="btn" id="bk-bnext" type="button" aria-label="Next block" title="Next block">\u203a</button>' +
      '<select id="bk-bset" aria-label="Which blocks to step through" title="Which blocks to step through" hidden></select>';
    if (info && info.nextSibling) bar.insertBefore(s, info.nextSibling); else bar.appendChild(s);
    var st = document.createElement("style");
    st.textContent = ".appbar .pager.bkstep::after{display:none}.appbar .pager.bkstep .btn:disabled{opacity:.4;cursor:default}" +
      ".appbar .pager.bkstep select{margin-left:8px;font:inherit;font-size:12px;padding:3px 6px;border-radius:8px;border:1px solid var(--line);background:var(--surface);color:var(--ink)}";
    document.head.appendChild(st);
    var prev = $("bk-bprev"), next = $("bk-bnext"), box = $("bk-bgoto"); prev.disabled = next.disabled = true;
    var pre = null; try { pre = JSON.parse(sessionStorage.getItem("vc-block-step") || "null"); sessionStorage.removeItem("vc-block-step"); } catch (e) { /* blocked */ }
    if (pre && pre.to === id && Date.now() - pre.at < 60e3) {        // stepped here: the header shows this block's number and the set from the first paint (her ask 02:47)
      box.value = +pre.pos || 1; $("bk-bof").textContent = "/ " + (+pre.of || "\u2026"); prev.disabled = pre.pos <= 1; next.disabled = pre.pos >= pre.of;
      var sl = $("bk-bset"); if (pre.selShown && typeof pre.sel === "string" && /^(<option value="[a-z]+">[^<]*<\/option>)+$/.test(pre.sel)) { sl.innerHTML = pre.sel; sl.value = pre.set; sl.hidden = false; }
      if (+pre.n) { num[id] = +pre.n; nameHeader(); }
    }
    loadList().then(function () {
      var all = ordered().filter(canOpen), mySet = setOf(mine), o = all.filter(function (b) { return setOf(b) === mySet; }), at = 0;
      var sizes = { small: [], box: [], slab: [], flow: [], band: [] }, sel = $("bk-bset");
      all.forEach(function (b) { sizes[setOf(b)].push(b); });
      if (sizes.box.length || sizes.slab.length || sizes.flow.length || sizes.band.length) {
        sel.innerHTML = '<option value="small">2 \u00d7 2 \u00d7 0.5 mm blocks (' + sizes.small.length + ')</option>' +
          (sizes.box.length ? '<option value="box">10 \u00d7 10 \u00d7 2 mm test blocks (' + sizes.box.length + ')</option>' : "") +
          (sizes.slab.length ? '<option value="slab">Curved test slices, 10 mm (' + sizes.slab.length + ')</option>' : "") +
          (sizes.flow.length ? '<option value="flow">Fibre-flow blocks, test cut (' + sizes.flow.length + ')</option>' : "") +
          (sizes.band.length ? '<option value="band">Band z5700-6700 (' + sizes.band.length + ')</option>' : "");
        sel.value = mySet; sel.hidden = false;
        sel.addEventListener("change", function () { var l = sizes[sel.value]; if (l && l.length) location.href = same(l[0].block); });
      }
      o.forEach(function (b, i) { if (b.block === id) at = i; });
      $("bk-bof").textContent = "/ " + o.length; box.max = o.length; box.value = at + 1;
      function load(i) {          // the old way: open the block as a new page
        try { sessionStorage.setItem("vc-block-step", JSON.stringify({ to: o[i].block, at: Date.now(), n: num[o[i].block] || i + 1, pos: i + 1, of: o.length, sel: sel.innerHTML, set: sel.value, selShown: !sel.hidden })); } catch (e) { /* blocked */ }
        location.href = same(o[i].block);
      }
      function show() {           // the stepper and its tooltip for the block on show
        prev.disabled = at <= 0; next.disabled = at >= o.length - 1; box.value = at + 1;
        var b = o[at]; if (b) s.title = name(b) + ": " + where(b);
      }
      /* Next / Previous swap the block in place (her ask, 4 Dec 02:47; her pick 02:53 "Yes, swap blocks in place"): no page
         load, so the layout, the panel, the buttons and the map's button stay exactly where they are and only the 3D content
         changes. The address follows (history), so a reload, a shared link or Back still land on the same block. Blocks of
         another kind, and block 1 (its own files and extras), still open as a page. */
      function go(i, fromHistory) {
        if (!(i >= 0 && i < o.length && o[i].block !== id)) return;
        var to = o[i].block;
        if (id === "b0" || to === "b0" || kindOf(to) !== KIND || !window.BlockApp || !window.BlockApp.swap || !api || !api.data()) { load(i); return; }
        keep(false);
        var was = { id: id, mine: mine, src: window.BlockSource, at: at };
        id = to; local = false; mine = o[i]; at = i;
        window.BlockSource = source(to); if (BOX) boxSource(window.BlockSource, to);
        done = false;
        if (!window.BlockApp.swap()) { id = was.id; mine = was.mine; at = was.at; window.BlockSource = was.src; done = true; load(i); return; }
        if (!fromHistory) try { history.pushState({ block: to }, "", same(to)); } catch (e) { /* the address stays; the block still changes */ }
        show(); box.value = num[id] || at + 1; nameHeader(); clearBlockBits();
        document.dispatchEvent(new CustomEvent("block-change", { detail: { id: to } }));      // nav.js: the tab links follow
      }
      window.addEventListener("popstate", function () {          // Back / Forward between blocks swapped in place
        var want = new URLSearchParams(location.search).get("block") || "b0", i = -1;
        o.forEach(function (b, k) { if (b.block === want) i = k; });
        if (i >= 0 && want !== id) go(i, true); else if (want !== id) location.reload();
      });
      show();
      prev.addEventListener("click", function () { go(at - 1); });
      next.addEventListener("click", function () { go(at + 1); });
      box.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Enter") { var n = parseInt(box.value, 10); if (n >= 1 && n <= o.length) go(n - 1); else box.value = at + 1; } });
      box.addEventListener("change", function () { var n = parseInt(box.value, 10); if (n >= 1 && n <= o.length) go(n - 1); else box.value = at + 1; });
      var b = o[at];
      if (b && b.block === id) { box.value = num[id]; nameHeader(); }
    }, function () { s.hidden = true; });
  }

  /* Keep the right-panel settings when moving to another block (her ask, 2 Dec 12:05): Minority Report mode and the peel,
     colours, fibre bodies, scan cuts and their strength, the spread, the camera, and what other modules keep (sheet peel).
     Saved in this tab's sessionStorage when the page is left, put back once the next block is on screen, when the step was to
     another block on the same tab (Explore, Audit or Scan; the map tab leads back to Explore). Not the join.
     Each block also keeps its own view (her ask, 2 Dec 23:37): what a block looked like when it was left is saved for this
     tab, and coming back to it puts that view back exactly. A block not seen yet takes the settings of the block just left,
     and where Minority Report mode was on there it opens with the mode on, the same spread and nothing lifted yet.
     "Layers from" comes along only between blocks of one kind (small block, test block, curved slice); from another kind
     the block picks its own, as when the mode is switched on by hand (a choice carried from a curved slice once left the
     test blocks peeling by depth). */
  var CARRY = "vc-block-carry";
  function snapshot() {
    var v = api && api.view; if (!v || !v.state || !api.data()) return null;
    var st = v.state, o = v.viewer.o, r = function (x) { return Math.round(x * 1000) / 1000; }, mr = $("b3mr");
    var rec = { mr: !!(mr && mr.checked), peel: r(st.peel), spread: st.gain, colour: st.colour, strands: st.col, scan_join: st.local,
      scan_across: st.p0, scan_upright: st.p1, scan_strength: st.alpha, fibre_bodies: !!st.bodies,
      camera: { theta: r(o.theta), phi: r(o.phi), dist: Math.round(o.dist), target: [Math.round(o.target.x), Math.round(o.target.y), Math.round(o.target.z)] } };
    (window.BlockPlugins || []).forEach(function (p) { if (p && p.name !== "blocks" && typeof p.state === "function") { try { p.state(rec); } catch (e) { /* skip */ } } });
    return rec;
  }
  var MODE = params.get("mode") || "view", OWN = "vc-block-views", KIND = FLOW ? "flow" : SLAB ? "slab" : BOX ? "box" : "small";
  function views() { var v = null; try { v = JSON.parse(sessionStorage.getItem(OWN) || "null"); } catch (e) { /* blocked */ } return v && typeof v === "object" ? v : {}; }
  /* No flash between blocks (her ask, 4 Dec 02:47: "the viewport layout and icon should be the same and only the content will
     change"; "if I click next the whole thing flashes"). Each block is still its own page, so on leaving one: a picture of the
     3D view is kept for this tab, and the next page shows it in place of the empty view until its own block is drawn; the
     panel's settings and the view's buttons are put in place before the first paint (preset() below); index.html cross-fades
     the two pages (@view-transition) instead of a white flash. */
  var GHOST = "vc-block-ghost";
  function keepGhost() {
    var cv = $("b3"), v = api && api.view; if (!cv || !v || !v.viewer) return;
    try { if (v.viewer.render) v.viewer.render(); sessionStorage.setItem(GHOST, JSON.stringify({ at: Date.now(), mode: MODE, url: cv.toDataURL("image/jpeg", 0.8) })); } catch (e) { /* blocked or too big: no picture */ }
  }
  function showGhost() {
    var g = null; try { g = JSON.parse(sessionStorage.getItem(GHOST) || "null"); sessionStorage.removeItem(GHOST); } catch (e) { /* blocked */ }
    var cv = $("b3"); if (!g || !cv || g.mode !== MODE || !(Date.now() - g.at < 60e3) || !/^data:image\/jpeg;base64,/.test(g.url || "")) return;
    var im = document.createElement("img"); im.id = "b3ghost"; im.alt = ""; im.src = g.url;
    im.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:fill;pointer-events:none;transition:opacity .25s";
    cv.parentNode.insertBefore(im, cv.nextSibling);
    var gone = false, drop = function () { if (gone) return; gone = true; im.style.opacity = "0"; setTimeout(function () { if (im.parentNode) im.parentNode.removeChild(im); }, 300); };
    document.addEventListener("block-ready", drop); setTimeout(drop, 15000);
    var msg = $("bk-msg"); if (msg && window.MutationObserver) new MutationObserver(function () { if (/could not/.test(msg.textContent)) drop(); }).observe(msg, { childList: true, characterData: true, subtree: true });
  }
  function preset() {        // the panel shows the carried settings from the first paint; block.js applies them for real once the block is in
    var s = null; try { s = JSON.parse(sessionStorage.getItem(CARRY) || "null"); var own = s && views()[MODE + ":" + id]; if (own) s = own; } catch (e) { /* blocked */ }
    if (!s || s.from === id || s.mode !== MODE || !(Date.now() - s.at < 6 * 3600e3)) { try { s = JSON.parse(localStorage.getItem(DEF) || "null"); } catch (e) { s = null; } }
    if (!s || typeof s !== "object") return;
    [["b3col", "strands"], ["b3local", "scan_join"], ["b3p0", "scan_across"], ["b3p1", "scan_upright"], ["b3body", "fibre_bodies"]].forEach(function (p) { var el = $(p[0]); if (el && typeof s[p[1]] === "boolean") el.checked = s[p[1]]; });
    var m = $("b3mode"); if (m && typeof s.colour === "string" && m.querySelector('option[value="' + s.colour.replace(/[^a-z]/g, "") + '"]')) m.value = s.colour;
    if ($("b3alpha") && typeof s.scan_strength === "number") $("b3alpha").value = Math.round(s.scan_strength * 100);
    if ($("b3gain") && typeof s.spread === "number") $("b3gain").value = s.spread;
  }
  function keep(ghost) {
    if (ghost !== false) keepGhost();
    var s = snapshot(); if (!s) return; s.at = Date.now(); s.from = id; s.mode = MODE; s.box = BOX; s.kind = KIND;
    try { sessionStorage.setItem(CARRY, JSON.stringify(s)); var v = views(); v[MODE + ":" + id] = s; sessionStorage.setItem(OWN, JSON.stringify(v)); } catch (e) { /* blocked */ }
  }
  function restore() {
    var s = null; try { s = JSON.parse(sessionStorage.getItem(CARRY) || "null"); } catch (e) { /* blocked */ }
    // only on a step to another block within the same tab (Explore, Audit or Scan); a reload or a tab change keeps that page's own opening look
    if (!s || s.from === id || s.mode !== MODE || !(Date.now() - s.at < 6 * 3600e3) || !window.BlockApp || !window.BlockApp.apply) { useDefault(); return; }
    var own = views()[MODE + ":" + id], fresh = false, refit = false;
    if (own) s = own;         // seen before in this tab: the view it was left with
    else {
      if (s.mr) { refit = s.peel > 0.002; s.peel = 0; }        // a block not seen yet: nothing lifted
      if (!!s.box !== BOX && s.camera) {        // from a small block to a 10 mm box or back: the same look, from 3.3 times further or nearer
        var k = BOX ? 3.3 : 1 / 3.3, c = s.camera; c.dist *= k; if (c.target) c.target = c.target.map(function (x) { return x * k; });
      }
      if ((s.kind || (s.box ? "box" : "small")) !== KIND) { delete s.sheet_source; fresh = !!s.mr; }
    }
    if (s.mr && !(s.peel > 0)) s.peel = 0.001;        // Minority Report mode with nothing lifted yet: switch it on without its demonstration
    if (!s.mr) s.peel = 0;
    window.BlockApp.apply(s);
    if (refit && api.view.fit) api.view.fit();        // the camera came from a view with layers lifted: same angle, framed on what is here
    if (fresh) document.dispatchEvent(new CustomEvent("mr-mode", { detail: { on: true, applied: true, fresh: true } }));      // hxsheet.js: this block's own layers
  }
  window.addEventListener("pagehide", function () { keep(); });

  /* "Set as default" (her ask, 4 Dec 01:37: "can the current set be the default?"): a button under the camera's quick views
     keeps what is on screen now (the same record as above) as the opening look for every block of this kind (small block,
     test box, curved slice, fibre-flow block). It is used when a block opens with nothing carried from the block before:
     a reload, a link, or a new tab. Kept in this browser (localStorage), so each copy of the page has its own. */
  var DEF = "vc-block-default:" + KIND;
  function useDefault() {
    if (!window.BlockApp || !window.BlockApp.apply) return;
    var d = null; try { d = JSON.parse(localStorage.getItem(DEF) || "null"); } catch (e) { /* blocked */ }
    if (!d || typeof d !== "object") return;
    if (d.mr && !(d.peel > 0)) d.peel = 0.001;        // Minority Report mode on without its demonstration
    if (!d.mr) d.peel = 0;
    window.BlockApp.apply(d);
    if (d.mr) document.dispatchEvent(new CustomEvent("mr-mode", { detail: { on: true, applied: true, fresh: !d.sheet_source } }));
    if (api && api.view && api.view.fit && d.peel > 0.002) api.view.fit();
  }
  function defaultButton() {
    var cams = document.querySelector(".c3cams"); if (!cams || $("b3def")) return;
    var b = document.createElement("button"); b.type = "button"; b.id = "b3def";
    b.title = "Open every block of this kind the way this one looks now (settings, colours, Minority Report mode, camera)";
    var has = function () { try { return !!localStorage.getItem(DEF); } catch (e) { return false; } };
    var label = function (t) { b.textContent = t || (has() ? "Default \u2713" : "Set as default"); };
    label();
    b.addEventListener("click", function () {
      var s = snapshot(); if (!s) return;
      try { localStorage.setItem(DEF, JSON.stringify(s)); label("Saved \u2713"); setTimeout(function () { label(); }, 1600); } catch (e) { label("Not saved"); }
    });
    b.addEventListener("contextmenu", function (e) { e.preventDefault(); try { localStorage.removeItem(DEF); } catch (x) { /* blocked */ } label("Default cleared"); setTimeout(function () { label(); }, 1600); });
    cams.appendChild(b);
  }

  /* The band mini-map (her ask, 4 Dec 01:37-01:41: "block in band in a small corner at the bottom, like a map in game. rest of
     the band show the blocks border but non selected blocks should be grey out"; "corner of the black portion, like a world map
     in a rpg game"). Fibre-flow blocks only: the band seen from above at mid height (tools/band_minimap.py writes
     scroll/map-<band>.json, every block's outline), this block in orange, the others grey with their borders. A map button on
     the view's toolbar shows or hides it; the choice is kept in this browser. Her ask 01:47: hidden until turned on, 70% see-through,
     half the first size. Her ask 02:42: a button puts the map back to its first size; the map is solid now, not see-through
     (the coordinator's suggestion, her question "or no transparent?"). The size choice is kept in this browser too. */
  var MAPS = { "z5700-6700": ["/_blob/eca5f28669ddd94a1d20e2580d759544", "scroll/map-z5700-6700.json"] };
  function mapButton() {        // the map's button, put in place before the block loads so it does not pop in (her ask 02:47)
    var wrap = document.querySelector(".c3wrap"); if (!FLOW || !wrap || $("b3map")) return $("b3map");
    var st = document.createElement("style");
    st.textContent = ".c3mapbtn{position:absolute;right:14px;bottom:14px;z-index:1;width:36px;height:36px;padding:0;border-radius:10px;border:1px solid rgba(51,65,85,.8);background:rgba(15,23,42,.85);color:#E2E8F0;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 10px 25px rgba(0,0,0,.35)}" +
      ".c3mapbtn:hover{background:#1E293B}.c3mapbtn[aria-pressed=true]{background:#E2E8F0;color:#0F172A}.c3mapbtn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.c3wrap.has-mapbtn .c3foot{right:64px}";
    document.head.appendChild(st);
    var btn = document.createElement("button"); btn.type = "button"; btn.id = "b3map"; btn.className = "c3mapbtn";      // her ask 02:43: bottom right of the view, a band-cut-into-blocks icon
    btn.title = "Map: where this block sits in its band"; btn.setAttribute("aria-label", "Show the band map");
    btn.innerHTML = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M2.5 12.5A8.5 8.5 0 0 1 17.5 12.5L14 13.6A5 5 0 0 0 6 13.6Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M4.3 8.6L6.9 10.6M8.4 5.9L9.2 9M11.6 5.9L10.8 9M15.7 8.6L13.1 10.6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><path d="M8.4 5.9A8.5 8.5 0 0 1 11.6 5.9L10.8 9A5 5 0 0 0 9.2 9Z" fill="#F97316"/></svg>';
    var on = false; try { on = localStorage.getItem("vc-minimap-on") === "1"; } catch (x) { /* blocked */ }
    btn.setAttribute("aria-pressed", String(on));
    wrap.appendChild(btn); wrap.classList.add("has-mapbtn");
    return btn;
  }
  var mapSet = null, mapCss = false, mapGot = {};      // mapSet: shows or hides the map on show (one map at a time; a swapped-in block draws its own)
  function miniMap() {
    var e = window.BlockSource.entry, wrap = document.querySelector(".c3wrap"), me0 = id;
    if (!FLOW || !e || !e.layout_block || !wrap) return;
    var band = e.band || "z5700-6700", urls = MAPS[band]; if (!urls) return;
    var KEYM = "vc-minimap-on", on = false; try { on = localStorage.getItem(KEYM) === "1"; } catch (x) { /* blocked */ }
    var get = function (i) { return i >= urls.length ? Promise.reject(new Error("no map")) : fetch(urls[i]).then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); }).catch(function () { return get(i + 1); }); };
    (mapGot[band] || (mapGot[band] = get(HOSTED ? 0 : 1))).then(function (m) {
      if (me0 !== id) return;          // another block came in meanwhile: it draws its own
      var old = wrap.querySelector(".c3map"); if (old) old.parentNode.removeChild(old);
      if (!mapCss) { mapCss = true;
      var st = document.createElement("style");
      st.textContent = ".c3map{position:absolute;right:14px;bottom:14px;z-index:1;padding:5px 5px 4px;border-radius:12px;background:rgba(15,23,42,.85);border:1px solid rgba(51,65,85,.8);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);box-shadow:0 10px 25px rgba(0,0,0,.35);pointer-events:none}" +
        ".c3map[hidden]{display:none}.c3map canvas{display:block;width:var(--mw);height:var(--mh);cursor:default}.c3map p{margin:3px 1px 0;font:500 9.5px var(--sans);color:#CBD5E1;white-space:nowrap}.c3map p b{color:#FDBA74;font-weight:600}" +
        ".c3map .mapsz{position:absolute;top:3px;right:3px;width:20px;height:20px;padding:0;border:0;border-radius:6px;background:rgba(15,23,42,.8);color:#E2E8F0;cursor:pointer;pointer-events:auto;display:inline-flex;align-items:center;justify-content:center}.c3map .mapsz:hover{background:#334155}.c3map .mapsz:focus-visible{outline:2px solid var(--accent);outline-offset:1px}" +
        ".c3wrap.has-map .c3foot{right:calc(var(--mw) + 30px)}.c3wrap.has-mapbtn .c3map{bottom:58px}" +
        "";
      document.head.appendChild(st); }
      var box = document.createElement("div"); box.className = "c3map"; box.setAttribute("role", "img");
      var KEYS = "vc-minimap-big", big = false; try { big = localStorage.getItem(KEYS) === "1"; } catch (x) { /* blocked */ }
      var W = 176, H = Math.round(W * m.h / m.w); if (H > 176) { H = 176; W = Math.round(H * m.w / m.h); }      // drawn at the first size, shown at half unless "big"
      function size() { var f = big ? 1 : 0.5; wrap.style.setProperty("--mw", Math.round(W * f) + "px"); box.style.setProperty("--mh", Math.round(H * f) + "px"); }
      box.setAttribute("aria-label", "Map of band " + band + " seen from above, with block " + e.layout_block + " marked");
      var cv = document.createElement("canvas"), dpr = Math.min(window.devicePixelRatio || 1, 2); cv.width = W * dpr; cv.height = H * dpr;
      var cap = document.createElement("p"); cap.innerHTML = "<b>block " + (+e.layout_block) + "</b>"; cap.title = "Band " + band;
      var sz = document.createElement("button"); sz.type = "button"; sz.className = "mapsz";
      function szLabel() { var t = big ? "Make the map small" : "Bring the map back to its full size"; sz.title = t; sz.setAttribute("aria-label", t); sz.setAttribute("aria-pressed", String(big));
        sz.innerHTML = big ? '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M9.5 2.5v4h4M6.5 13.5v-4h-4M9.5 6.5l4.5-4.5M6.5 9.5L2 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
                           : '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M10 2h4v4M6 14H2v-4M14 2L9 7M2 14l5-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'; }
      sz.addEventListener("click", function () { big = !big; try { localStorage.setItem(KEYS, big ? "1" : "0"); } catch (z) { /* blocked */ } size(); szLabel(); });
      box.appendChild(cv); box.appendChild(cap); box.appendChild(sz); wrap.appendChild(box); size(); szLabel();
      var x = cv.getContext("2d"), k = W * dpr / m.w, me = String(e.layout_block);
      function path(p) { x.beginPath(); p.forEach(function (q, i) { x[i ? "lineTo" : "moveTo"](q[0] * k, q[1] * k); }); x.closePath(); }
      x.lineJoin = "round";
      Object.keys(m.blocks).forEach(function (b) { if (b === me) return; path(m.blocks[b]); x.fillStyle = "rgba(100,116,139,.32)"; x.fill(); x.strokeStyle = "rgba(148,163,184,.75)"; x.lineWidth = 1.2 * dpr; x.stroke(); });
      if (m.blocks[me]) { path(m.blocks[me]); x.fillStyle = "#F97316"; x.fill(); x.strokeStyle = "#FFF7ED"; x.lineWidth = 2 * dpr; x.stroke(); }
      var btn = $("b3map") || mapButton(); if (!btn) return;
      function set(v) { on = v; box.hidden = !v; wrap.classList.toggle("has-map", v); btn.setAttribute("aria-pressed", String(v)); try { localStorage.setItem(KEYM, v ? "1" : "0"); } catch (z) { /* blocked */ } }
      if (!btn.dataset.wired) { btn.dataset.wired = "1"; btn.addEventListener("click", function () { if (mapSet) mapSet(); }); }
      mapSet = function () { set(!on); };
      set(on);
    }, function () { var b = $("b3map"); if (b) { b.parentNode.removeChild(b); wrap.classList.remove("has-mapbtn"); } });      // no map for this band: no button either
  }

  /* A pill in the header for blocks past the scroll's end (her ask, 2 Dec 12:39: keep them, tag them "edge / almost empty").
     A block's strands are loaded from a window wider than its own 2 mm box, so a block in air still lists the strands of the
     block above it. The tag shows when fewer than 1 in 5 strands reach into the block's own box (along the edge and in
     height). On 2 Dec that is the four blocks of the "2 mm lower" row. */
  function edgeTag(d) {
    var pills = $("bk-pills"), ah = d.meta && d.meta.audit_half; if (!pills || !(ah > 0) || !d.pieces.length) return;
    var inside = d.pieces.filter(function (p) {
      for (var i = 0; i + 2 < p.p.length; i += 3) if (Math.abs(p.p[i]) <= ah && Math.abs(p.p[i + 2]) <= ah) return true;
      return false;
    }).length;
    if (inside >= 0.2 * d.pieces.length) return;
    var st = document.createElement("style"); if ($("bk-edgetag")) return;
    st.textContent = ".chip.edgetag{background:var(--warn-bg);color:var(--warn);border:1px solid var(--warn-line);cursor:help}";
    document.head.appendChild(st);
    var c = document.createElement("span"); c.className = "chip edgetag"; c.id = "bk-edgetag";
    c.textContent = "Edge · almost empty";
    c.title = "This block sits at the scroll's end, mostly in air. Only " + inside + " of its " + d.pieces.length +
      " strands reach into its own box; the rest belong to the block above and are shown for context.";
    pills.appendChild(c);
  }

  /* The header names the open block by its stepper number, the dataset id in a small chip beside it. Runs when the block is
     on screen and again when the list arrives (whichever is later has the number). Block 1 keeps "Edge block 1". */
  function nameHeader() {
    if (local) return;
    var h1 = document.querySelector(".appbar h1"); if (!h1) return;
    var t = [].filter.call(h1.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); })[0];
    var n = num[id], label = (FLOW ? "Fibre-flow block " : SLAB ? "Curved test slice " : BOX ? "Test block " : "Block ") + (n || id);
    if (t) t.textContent = label + " ";
    var c = h1.querySelector(".bkid");
    if (n) {
      if (!c) { c = document.createElement("span"); c.className = "chip h1chip bkid"; c.title = "The block's name in the Hugging Face block set"; h1.insertBefore(c, h1.querySelector(".h1chip")); }
      c.textContent = id;
    }
    document.title = label + " \u00b7 3D workbench";
  }

  var api = null, done = false, swapped = false;
  function clearBlockBits() {        // what the block before put on the page that the new block must not keep
    var t = $("bk-edgetag"); if (t) t.parentNode.removeChild(t);
    swapped = true;
  }
  (window.BlockPlugins = window.BlockPlugins || []).push({
    name: "blocks",
    init: function (a) { api = a; stepper(); preset(); showGhost(); defaultButton(); mapButton(); },
    swap: function () { /* the stepper's go() did this module's part */ },
    render: function () {
      if (done || !api || !api.data()) return;
      done = true;
      if (swapped) Promise.resolve().then(function () { restore(); document.dispatchEvent(new Event("block-ready")); });      // swapped in place: the carried or saved view goes on before the next frame is drawn
      else setTimeout(function () { restore(); setTimeout(function () { document.dispatchEvent(new Event("block-ready")); }, 120); }, 30);        // after nav.js has set the tab's opening look (it waits 0 ms), so the carried settings win
      defaultButton(); miniMap();
      var me = api.data().meta, g = me.grid;
      edgeTag(api.data());
      if (!local) {             // the header and the "about this block" text name this block, not block 1
        nameHeader();
        var what = $("bk-what");
        if (what && me.curved && me.curved.kind === "fibre-flow-block") {          // a fibre-flow block: numbers only, so safe as HTML
          var fe = window.BlockSource.entry || {}, bs2 = (me.big_block && me.big_block.size_mm) || [], rv = fe.review || {};
          what.innerHTML = "This is <b>block " + (+me.curved.layout_block) + "</b> of the fibre-flow cutting layout (ring " + (+me.curved.ring + 1) + " of 7, 1 = outside, band z 5,700\u20136,700), the first test cut (3 Dec; <a href=\"blocks.html?band=z5700-6700&block=" + (+me.curved.layout_block) + "\">show in scroll</a>)" +
            (bs2.length ? ": about <b>" + bs2[0] + " \u00d7 " + bs2[1] + " mm</b>, <b>" + bs2[2] + " mm</b> deep" : "") +
            ". It is drawn flattened: across the view runs round the ring, up runs up the scroll, and depth is our fibre depth map, so the layers lie roughly flat. " +
            "Our own sheet labels are numbered by the HerculeX overlay: <b>wrap section 1</b> is the outermost HerculeX pass met in the block. " +
            (rv.high != null ? "<b>" + (+rv.high) + "</b> strands are flagged for a look by hand (tap a strand to see why). " : "") +
            "No grown fibre bodies, so strands are flat ribbons. <b>" + api.data().pieces.length + " strand pieces</b>, <b>" + api.data().joins.length + " joins</b>.";
          if (!$("b3body").checked) $("b3body").click();
        }
        else if (what && me.curved) {          // a curved test slice: numbers only, so safe as HTML
          var ce = window.BlockSource.entry || {}, pl = ce.peel || {};
          what.innerHTML = "This is a <b>10 \u00d7 10 mm</b> curved slice that follows the HerculeX sheet, with <b>1 mm</b> either side of it" +
            (ce.radius_mm ? ", about <b>" + (+ce.radius_mm).toFixed(1) + " mm</b> from the scroll\u2019s centre" : "") + ". It is drawn flattened: across the view runs round the scroll, up runs up the sheet, and depth is distance from the sheet, so the layers lie flat" +
            (pl.tiles_median_deg != null ? " (tilted about <b>" + (+pl.tiles_median_deg).toFixed(1) + "\u00b0</b>)" : "") + ". Black in the scan cuts is where the HerculeX sheet has holes. A pilot (2 Dec). No grown fibre bodies yet, so strands are flat ribbons. <b>" +
            api.data().pieces.length + " strand pieces</b>, <b>" + api.data().joins.length + " joins</b>.";
          if (!$("b3body").checked) $("b3body").click();
        }
        else if (what && me.big_block) {         // a 10 mm box: numbers only, so safe as HTML
          var bs = me.big_block.size_mm || [10, 10, 2], e = window.BlockSource.entry || {};
          what.innerHTML = "This is a <b>" + bs[0] + " \u00d7 " + bs[1] + " mm</b> box, <b>" + bs[2] + " mm</b> deep, cut inside the roll" +
            (e.radius_mm ? " about <b>" + (+e.radius_mm).toFixed(1) + " mm</b> from the scroll\u2019s centre" : "") + ", centred on a point of the HerculeX sheet. A pilot of the new block size (2 Dec). " +
            "It has no grown fibre bodies yet, so \u201cFibre bodies\u201d draws each strand as a flat ribbon. <b>" + api.data().pieces.length + " strand pieces</b>, <b>" + api.data().joins.length + " joins</b>.";
          if (!$("b3body").checked) $("b3body").click();       // opens with flat ribbons (her call, 22:04)
        }
        else if (what && g) what.innerHTML = "This block is cut <b>" + (g.k * 0.51).toFixed(2) + " mm</b> in from the scroll's outer surface" +
          (g.it || g.iz ? ", " + [g.it ? Math.abs(g.it * 2) + " mm along the edge" : "", g.iz ? Math.abs(g.iz * 2) + " mm " + (g.iz > 0 ? "higher" : "lower") : ""].filter(Boolean).join(" and ") + " from block 1" : ", straight in from block 1") +
          ". It comes from the public block set on Hugging Face. " + what.innerHTML.replace(/^This is one small test patch cut from the scroll's outer edge, a tiny part of the whole scroll: /, "Size: ");
      }
      setTimeout(function () { (list ? Promise.resolve() : loadList()).then(prefetch, function () { /* no list: no prefetch */ }); }, 1500);
    }
  });
})();
