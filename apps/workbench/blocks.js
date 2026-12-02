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
  window.BlockSource = { id: id, dir: dirOf(id), extras: local, pack: !local, packFile: HOSTED ? "joins.b64.txt" : "joins.bin", data: DATA };
  /* The 10 x 10 x 2 mm boxes (pilot, 2 Dec; her go 22:06): private page only, their files in the page's asset store (the page may
     hold only 511 files). blk/big.json lists them with each file's address (tools/stage_big_blocks.py). They have no grown
     bodies, so "Fibre bodies" draws every strand as a flat ribbon. */
  var BOX = /^big\d+$/.test(id), bigList = null;
  function loadBig() {
    if (!HOSTED) return Promise.resolve([]);
    return bigList || (bigList = fetch("blk/big.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      return d && Array.isArray(d.blocks) ? d.blocks.filter(function (b) { return b && ID_OK.test(b.block || "") && b.files; }) : [];
    }, function () { return []; }));
  }
  if (BOX) {
    window.BlockSource.box = true; window.BlockSource.noBodies = true;
    window.BlockSource.ready = loadBig().then(function (l) {
      var e = l.filter(function (b) { return b.block === id; })[0];
      if (e) { window.BlockSource.files = e.files; window.BlockSource.inl = e.inline || {}; window.BlockSource.entry = e; }
    });
  }

  var $ = function (i) { return document.getElementById(i); };
  var list = null, mine = null;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function canOpen(b) { return b.block === "b0" || HOSTED || hfOk === true; }
  function big(b) { return !!b.box || (b.cell.st || 1) > 1 || (b.cell.sk || 1) > 1; }
  /* A block's number is its place in the header stepper (block 1 first, then map order), so the name in the header, the map
     and the stepper's "N / 54" always agree (fix, 2 Dec 21:35: block 1 showed "4 / 54"). The dataset id (b4, g-2_0_0) is
     only a label: "b4" is not block 4. */
  var num = {};
  function name(b) { var w = b.box ? "Test block " : "Block "; return b.block === "b0" ? "Block 1" : num[b.block] ? w + num[b.block] + " (" + b.block + ")" : w + b.block; }
  /* Two sizes kept apart (her ask 22:23): the small 2 x 2 x 0.5 mm blocks at the tip, and the 10 x 10 x 2 mm test boxes in the
     bulge. Each set is numbered and stepped through on its own; a drop-down beside the stepper picks the set. */
  function setOf(b) { return b && b.box ? "box" : "small"; }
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
      num = {}; ["small", "box"].forEach(function (k) { ordered().filter(canOpen).filter(function (b) { return setOf(b) === k; }).forEach(function (b, i) { num[b.block] = i + 1; }); });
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
    loadList().then(function () {
      var all = ordered().filter(canOpen), mySet = setOf(mine), o = all.filter(function (b) { return setOf(b) === mySet; }), at = 0;
      var sizes = { small: all.filter(function (b) { return setOf(b) === "small"; }), box: all.filter(function (b) { return setOf(b) === "box"; }) }, sel = $("bk-bset");
      if (sizes.box.length) {
        sel.innerHTML = '<option value="small">2 \u00d7 2 \u00d7 0.5 mm blocks (' + sizes.small.length + ')</option><option value="box">10 \u00d7 10 \u00d7 2 mm test blocks (' + sizes.box.length + ')</option>';
        sel.value = mySet; sel.hidden = false;
        sel.addEventListener("change", function () { var l = sizes[sel.value]; if (l && l.length) location.href = same(l[0].block); });
      }
      o.forEach(function (b, i) { if (b.block === id) at = i; });
      $("bk-bof").textContent = "/ " + o.length; box.max = o.length; box.value = at + 1;
      function go(i) { if (i >= 0 && i < o.length && o[i].block !== id) location.href = same(o[i].block); }
      prev.disabled = at <= 0; next.disabled = at >= o.length - 1;
      prev.addEventListener("click", function () { go(at - 1); });
      next.addEventListener("click", function () { go(at + 1); });
      box.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Enter") { var n = parseInt(box.value, 10); if (n >= 1 && n <= o.length) go(n - 1); else box.value = at + 1; } });
      box.addEventListener("change", function () { var n = parseInt(box.value, 10); if (n >= 1 && n <= o.length) go(n - 1); else box.value = at + 1; });
      var b = o[at]; if (b) s.title = name(b) + ": " + where(b);
      if (b && b.block === id) { box.value = num[id]; nameHeader(); }
    }, function () { s.hidden = true; });
  }

  /* Keep the right-panel settings when moving to another block (her ask, 2 Dec 12:05): Minority Report mode and the peel,
     colours, fibre bodies, scan cuts and their strength, the spread, the camera, and what other modules keep (sheet peel).
     Saved in this tab's sessionStorage when the page is left, put back once the next block is on screen, when the step was to
     another block on the same tab (Explore, Audit or Scan; the map tab leads back to Explore). Not the join. */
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
  var MODE = params.get("mode") || "view";
  function keep() { var s = snapshot(); if (!s) return; s.at = Date.now(); s.from = id; s.mode = MODE; try { sessionStorage.setItem(CARRY, JSON.stringify(s)); } catch (e) { /* blocked */ } }
  function restore() {
    var s = null; try { s = JSON.parse(sessionStorage.getItem(CARRY) || "null"); } catch (e) { /* blocked */ }
    // only on a step to another block within the same tab (Explore, Audit or Scan); a reload or a tab change keeps that page's own opening look
    if (!s || s.from === id || s.mode !== MODE || !(Date.now() - s.at < 6 * 3600e3) || !window.BlockApp || !window.BlockApp.apply) return;
    if (s.mr && !(s.peel > 0)) s.peel = 0.001;        // Minority Report mode with nothing lifted yet: switch it on without its demonstration
    if (!s.mr) s.peel = 0;
    window.BlockApp.apply(s);
  }
  window.addEventListener("pagehide", keep);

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
    var st = document.createElement("style");
    st.textContent = ".chip.edgetag{background:var(--warn-bg);color:var(--warn);border:1px solid var(--warn-line);cursor:help}";
    document.head.appendChild(st);
    var c = document.createElement("span"); c.className = "chip edgetag";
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
    var n = num[id], label = (BOX ? "Test block " : "Block ") + (n || id);
    if (t) t.textContent = label + " ";
    var c = h1.querySelector(".bkid");
    if (n) {
      if (!c) { c = document.createElement("span"); c.className = "chip h1chip bkid"; c.title = "The block's name in the Hugging Face block set"; h1.insertBefore(c, h1.querySelector(".h1chip")); }
      c.textContent = id;
    }
    document.title = label + " \u00b7 3D workbench";
  }

  var api = null, done = false;
  (window.BlockPlugins = window.BlockPlugins || []).push({
    name: "blocks",
    init: function (a) { api = a; stepper(); },
    render: function () {
      if (done || !api || !api.data()) return;
      done = true;
      setTimeout(restore, 30);        // after nav.js has set the tab's opening look (it waits 0 ms), so the carried settings win
      var me = api.data().meta, g = me.grid;
      edgeTag(api.data());
      if (!local) {             // the header and the "about this block" text name this block, not block 1
        nameHeader();
        var what = $("bk-what");
        if (what && me.big_block) {         // a 10 mm box: numbers only, so safe as HTML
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
