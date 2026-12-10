/* Edge block tab: audit the joins of one block in 3D. This is the public core of the workbench.
   Saved in the page database: collection "block_checks" (one document per join, id = block_strandA(s|e)_strandB(s|e)).

   Optional modules plug in through window.BlockPlugins, a list each module adds itself to before block.js starts (see
   MODULES.md). Each plugin is an object with any of these functions, all optional:
     init(api)        the 3D view exists: build the module's own controls and wire them.
     connect(db)      the page database is ready: load and follow the module's own collections.
     local()          there is no database: load the module's own data from this browser.
     render(join)     the page redrew for this join.
     exportLines()    lines for the top of the "Export as text" table.
     describe(strand) words to add when a strand is selected (", turn 2").
     state(rec)       add fields to the "session/now" record of what is on screen.
     apply(s)         put the module into a saved view (BlockApp.apply).
     key(e)           a key was pressed on the block tab; return true when the module used it.
     swap(d)          another block is now on show in the same page (blocks.js, Next / Previous block): d is its data,
                      window.BlockSource names it. Forget everything of the block before and load this one's own files.
                      The module's controls and settings stay as they are. A module with an init but no swap makes
                      the step a page load, as before (BlockApp.swap returns false).
   pencil.js and turns.js are such modules. Take a module's file and its script tag away and the page runs without it. */
(function () {
  "use strict";
  var MARKS = [
    { k: "right", label: "Same fibre", hint: "One continuous fibre; the tracer just broke it." },
    { k: "wrong", label: "Wrong fibre, same wrap", hint: "Lands on a neighbouring fibre in the same sheet layer." },
    { k: "jump", label: "Wrap jump", hint: "Crosses to another wrap of the scroll (a sheet switch)." },
    { k: "notpap", label: "Not papyrus", hint: "Holder, air or noise, not scroll." },
    { k: "unsure", label: "Unsure", hint: "Can't tell from these views." }
  ];
  var VALID = {}; MARKS.forEach(function (m) { VALID[m.k] = m; });
  var SRC = window.BlockSource || {}, UM = 9.362, DIR = SRC.dir || "blk/b0/", LS = "block-check-v1", AT = LS + "-at" + (SRC.id && SRC.id !== "b0" ? "-" + SRC.id : "");   // blocks.js picks the block (default: block 1)
  var $ = function (id) { return document.getElementById(id); };
  /* Optional hooks set by another script before the block loads (the community page's vote.js uses them). With none set, nothing changes.
     order(joins): reorder the joins in place.  onShow(join): a join came on screen.  onMark(join, rec): an answer is about to be saved; rec may gain fields.
     onRender(state): after each redraw, with { join, mark, marks, joins }. */
  function hook(name) { var h = window.BlockHooks; return h && typeof h[name] === "function" ? h[name] : null; }
  var mm = function (v) { return (v * UM / 1000).toFixed(2); };
  var view = null, D = null, idx = 0, marks = {}, picked = null, db = null, ready = false, started = false, chain = {}, swapIn = null;
  function plugins() { return Array.isArray(window.BlockPlugins) ? window.BlockPlugins : []; }
  function each(name) {           // call one plugin function on every plugin that has it; a broken plugin never stops the page
    var args = Array.prototype.slice.call(arguments, 1), out = [];
    plugins().forEach(function (p) { if (p && typeof p[name] === "function") { try { out.push(p[name].apply(p, args)); } catch (e) { if (window.console) console.error(e); } } });
    return out;
  }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* blocked */ } }
  function status(t, bad) { var s = $("bk-status"); s.textContent = t; s.className = "status" + (bad ? " err" : ""); }
  /* Save one document (rec null deletes it). With no database the whole collection, local, is kept in this browser instead.
     Saves to one document run in order. opt.ok and opt.err replace the default status messages. */
  function save(coll, id, rec, local, opt) {
    opt = opt || {};
    if (!db) { lsSet(LS + "-" + coll, JSON.stringify(local)); if (opt.ok) opt.ok(); else status("Saved in this browser only"); return; }
    var ref = db.collection(coll).doc(id), k = coll + "/" + id;
    chain[k] = (chain[k] || Promise.resolve()).then(function () { return rec ? ref.set(rec) : ref.delete(); })
      .then(function () { if (opt.ok) opt.ok(); else status("Saved"); },
        function (e) { if (opt.err) opt.err(e); else status("Could not save (" + ((e && e.code) || "error") + "). Your last change may be missing.", true); });
  }
  /* What is on screen now, saved (at most every 2 s, only when it changed) to "session/now" so Claude can be asked to look at the same view. */
  var nowTimer = null, nowLast = "", nowBusy = false;
  function nowState() {
    var o = view.viewer.o, st = view.state, j = D.joins[idx], r = function (x) { return Math.round(x * 1000) / 1000; };
    var rec = { block: D.meta.block, join: idx + 1, join_key: j.key, strand_a: j.a, strand_b: j.b, picked: picked ? picked.id : null,
      peel: r(st.peel), spread: st.gain, colour: st.colour, strands: st.col, scan_join: st.local, scan_across: st.p0, scan_upright: st.p1, scan_strength: st.alpha, fibre_bodies: !!st.bodies,
      camera: { theta: r(o.theta), phi: r(o.phi), dist: Math.round(o.dist), target: [Math.round(o.target.x), Math.round(o.target.y), Math.round(o.target.z)] } };
    each("state", rec);
    return rec;
  }
  function touch() {
    if (!db || !D || !view) return;
    clearTimeout(nowTimer);
    nowTimer = setTimeout(function () {
      if (nowBusy) { touch(); return; }
      var rec = nowState(), sig = JSON.stringify(rec); if (sig === nowLast) return;
      nowLast = sig; rec.at = Date.now(); nowBusy = true;
      db.collection("session").doc("now").set(rec).then(function () { nowBusy = false; }, function () { nowBusy = false; });
    }, 2000);
  }

  function render(resetNote) {
    if (!D) return;
    var j = D.joins[idx], m = marks[j.key];
    $("bk-title").textContent = "Join " + (idx + 1) + " of " + D.joins.length; $("bk-goto").value = idx + 1;
    $("bk-fam").textContent = j.f === "H" ? "Horizontal fibre" : "Vertical fibre";
    $("bk-fam").title = j.f === "H" ? "Runs around the roll" : "Runs along the roll";
    $("bk-gap").textContent = "Gap " + mm(j.gap) + " mm (" + Math.round(j.gap) + " voxels)";
    $("bk-dep").textContent = "Depth " + mm(Math.max(j.dep, 0)) + " mm from the outer surface";
    $("bk-ids").textContent = "Strands " + j.a + " and " + j.b;
    Array.prototype.forEach.call(document.querySelectorAll("#bk-answers .ans"), function (b) { b.setAttribute("aria-pressed", String(!!m && m.mark === b.dataset.k)); b.disabled = !ready; });
    var note = $("bk-note"); note.disabled = !ready;
    if (resetNote || document.activeElement !== note) note.value = m && m.note ? m.note : "";
    var done = 0;
    D.joins.forEach(function (jn) { if (marks[jn.key]) done++; });
    $("bk-done").textContent = done + " checked";
    if ($("bk-tick")) $("bk-tick").classList.toggle("on", !!m);       // green tick beside the page turner: this join has an answer
    each("render", j);
    var lines = [].concat.apply([], each("exportLines").filter(Array.isArray));
    if (lines.length) lines.push("");
    lines.push("block\tstrand_a\tend_a\tstrand_b\tend_b\tgap_mm\tmark\tnote");
    D.joins.forEach(function (q) { var mk = marks[q.key]; if (mk) lines.push([D.meta.block, q.a, q.ae ? "end" : "start", q.b, q.be ? "end" : "start", mm(q.gap), mk.mark, (mk.note || "").replace(/\s+/g, " ")].join("\t")); });
    $("bk-dump").value = lines.join("\n");
    if (hook("onRender")) hook("onRender")({ join: j, mark: m || null, marks: marks, joins: D.joins });
    touch();
  }
  function go(i, fly) {
    if (!D || i < 0 || i >= D.joins.length) return;
    setNote(); idx = i; picked = null; view.select(i, fly); lsSet(AT, String(i)); render(true);
    if (hook("onShow")) hook("onShow")(D.joins[i]);
  }
  function setMark(k) {
    if (!ready || !D) return;
    var j = D.joins[idx], cur = marks[j.key];
    marks = Object.assign({}, marks);
    if (cur && cur.mark === k) { delete marks[j.key]; view.setMarks(marks); render(true); save("block_checks", j.key, null, marks); return; }
    var rec = { block: D.meta.block, scan: D.meta.scan, fibre_set: D.meta.fibre_set, a: j.a, ae: j.ae, b: j.b, be: j.be, mark: k, note: cur && cur.note ? cur.note : "", at: Date.now() };
    if (hook("onMark")) hook("onMark")(j, rec, cur);
    marks[j.key] = rec; view.setMarks(marks); render(false); save("block_checks", j.key, rec, marks);
  }
  function setNote() {
    if (!ready || !D) return;
    var j = D.joins[idx], cur = marks[j.key], text = $("bk-note").value.trim().slice(0, 300);
    if (!cur || (cur.note || "") === text) return;
    marks = Object.assign({}, marks); marks[j.key] = Object.assign({}, cur, { note: text, at: Date.now() }); save("block_checks", j.key, marks[j.key], marks);
  }
  function cleanMark(v) {
    if (!v || typeof v.mark !== "string" || !VALID[v.mark]) return null;
    return { block: String(v.block || ""), scan: String(v.scan || ""), fibre_set: String(v.fibre_set || ""), a: +v.a, ae: +v.ae, b: +v.b, be: +v.be, mark: v.mark, note: typeof v.note === "string" ? v.note.slice(0, 300) : "", at: +v.at || 0, ms: +v.ms || 0 };
  }
  function useLocal(msg) {
    db = null; var m = {};
    try { var raw = JSON.parse(lsGet(LS + "-block_checks") || "{}"); for (var k in raw) { var c = cleanMark(raw[k]); if (c) m[k] = c; } } catch (e) { /* empty */ }
    marks = m; ready = true; status(msg); view.setMarks(marks); each("local"); render(true);
  }
  function connect() {
    var d = window.JC && window.JC.db;
    if (!d) { useLocal("Answers are kept in this browser only"); return; }
    db = d;
    d.collection("block_checks").onSnapshot(function (snap) {
      var m = {}; snap.docs.forEach(function (doc) { var c = cleanMark(doc.data()); if (c) m[doc.id] = c; });
      marks = m; view.setMarks(marks);
      if (!ready) { ready = true; status("Answers are saved as you go"); }
      render(false);
    }, function () { if (!ready) useLocal("Could not load saved answers. They stay in this browser for now."); });
    each("connect", d);
  }
  function start() {
    if (started) return; started = true;
    if (!window.V3D || !window.V3D.ok) { $("bk-msg").textContent = "The 3D view could not start in this browser."; return; }
    try { view = window.V3D.block($("b3"), function (t) { $("bk-msg").textContent = t; }); }
    catch (e) { $("bk-msg").textContent = "The 3D view could not start in this browser."; return; }
    /* What a plugin may use. Everything else in this file stays private to it. */
    each("init", {
      $: $, mm: mm, lsGet: lsGet, lsSet: lsSet, LS: LS, status: status, save: save, touch: touch,
      view: view, data: function () { return D; }, join: function () { return D ? D.joins[idx] : null; },
      picked: function () { return picked; }, ready: function () { return ready; }, live: function () { return !!db; },
      render: function () { render(false); }
    });
    var box = $("bk-answers");
    MARKS.forEach(function (m, i) {
      var b = document.createElement("button"); b.type = "button"; b.className = "ans"; b.dataset.k = m.k; b.setAttribute("aria-pressed", "false"); b.disabled = true;
      var k = document.createElement("kbd"); k.textContent = String(i + 1); var l = document.createElement("b"); l.textContent = m.label;
      var h = document.createElement("small"); h.textContent = m.hint;
      b.appendChild(k); b.appendChild(l); b.appendChild(h); b.addEventListener("click", function () { setMark(m.k); }); box.appendChild(b);
    });
    view.onBodies(function (ok) { if (!ok) $("b3body").checked = false; });
    /* Strands take the width of their body at every point ("cached ribbons", v3d.js) whenever the block has those numbers.
       ?ribbons=0 shows the plain strands instead, for comparison. Audit mode keeps the plain strands (?ribbons=1 to try them there). */
    (function () { var q = new URLSearchParams(location.search); if (q.get("ribbons") === "0" || (q.get("mode") === "audit" && q.get("ribbons") !== "1")) view.set("ribbons", false); })();      // the audit keeps its thin strands: real bodies are its tool
    [["b3col", "col"], ["b3p0", "p0"], ["b3p1", "p1"], ["b3local", "local"], ["b3body", "bodies"]].forEach(function (p) {
      $(p[0]).addEventListener("change", function () { view.set(p[1], $(p[0]).checked); render(false); });
    });
    $("b3mode").addEventListener("change", function () { view.set("colour", $("b3mode").value); touch(); });
    $("b3alpha").addEventListener("input", function () { view.set("alpha", +$("b3alpha").value / 100); touch(); });
    /* "Minority Report mode": a switch that brings out the peel controls. Switching it on turns the scan cuts off and locks
       them, because lifted strands are easier to follow against black. Switching it off (the switch, or the badge on the view)
       puts the layers back and returns each cut to the way the person had it. A view rebuilt from a saved state keeps the scan
       settings that state names; a saved peel above nothing switches the mode on.
       Switching it on by hand also sets a look that shows the layers well (fibre bodies, one colour per strand, a view along
       the sheets) and plays the peel slider once, out and back, as a short demonstration; switching it off returns the look the person had. */
    var SCANS = [["b3p0", "p0"], ["b3p1", "p1"], ["b3local", "local"]], mrOn = false, scanWas = null;
    function setScan(id, key, on) { if ($(id).checked !== on) { $(id).checked = on; view.set(key, on); } }
    function setPeel() {
      var p = +$("b3peel").value / 1000, r = view.range(); view.set("peel", p);
      $("b3peeltxt").textContent = p <= 0 ? "nothing lifted" : "lifting the outer " + mm(p * (r[1] - r[0])) + " mm";
      return p;
    }
    var MR_CAM = { theta: -1.535, phi: 1.481, dist: 562, t: [0, -40, 0] }, MR_PEEL = 370, lookWas = null, tourId = 0;
    function setLook(bodies, colour, cam) {
      if ($("b3body").checked !== bodies) { $("b3body").checked = bodies; view.set("bodies", bodies); }
      if ($("b3mode").value !== colour) { $("b3mode").value = colour; view.set("colour", colour); }
      var o = view.viewer.o, k = D && D.meta && D.meta.half > 300 ? D.meta.half / 171 : 1;      // a bigger box: the same look from further back
      o.theta = cam.theta; o.phi = cam.phi; o.dist = cam.dist * k; o.target.set(cam.t[0] * k, cam.t[1] * k, cam.t[2] * k); view.viewer.draw();
    }
    function tourStop() { if (tourId) { cancelAnimationFrame(tourId); tourId = 0; } $("b3peelrow").classList.remove("demo"); }
    function tour() {             // the peel slider moves by itself once: out to about a third, a short pause, back to nothing. Then it is the person's.
      var OUT = 1800, HOLD = 500, BACK = 1200, last = 0, run = 0;   // time counted in steps of at most 60 ms, so a busy page (bodies loading) slows the demonstration instead of skipping it
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      function ease(k) { return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }
      $("b3peelrow").classList.add("demo");
      function step(t) {
        if (last) run += Math.min(60, t - last); last = t;
        var f = run < OUT ? ease(run / OUT) : run < OUT + HOLD ? 1 : 1 - ease(Math.min(1, (run - OUT - HOLD) / BACK));
        $("b3peel").value = Math.round(MR_PEEL * f); setPeel();
        if (run < OUT + HOLD + BACK) tourId = requestAnimationFrame(step); else { tourStop(); render(false); }
      }
      tourId = requestAnimationFrame(step);
    }
    function minority(on, applied) {
      if (on === mrOn) return;
      tourStop();
      mrOn = on; $("b3mr").checked = on; $("b3minority").hidden = !on; $("b3peelrow").hidden = !on;
      SCANS.forEach(function (q) { $(q[0]).disabled = on; }); $("b3alpha").disabled = on; $("b3scanrow").classList.toggle("off", on);
      if (on) { scanWas = SCANS.map(function (q) { return $(q[0]).checked; }); if (!applied) SCANS.forEach(function (q) { setScan(q[0], q[1], false); });
        if (!applied) {
          var o = view.viewer.o;
          lookWas = { bodies: $("b3body").checked, colour: $("b3mode").value, cam: { theta: o.theta, phi: o.phi, dist: o.dist, t: [o.target.x, o.target.y, o.target.z] } };
          setLook(true, "piece", MR_CAM); view.aimJoin(); tour();        // Audit: the look along the sheets, but still on the join
        }
      }
      else {
        if (+$("b3peel").value > 0) { $("b3peel").value = 0; setPeel(); }
        if (scanWas && !applied) SCANS.forEach(function (q, i) { setScan(q[0], q[1], scanWas[i]); });
        if (lookWas && !applied) setLook(lookWas.bodies, lookWas.colour, lookWas.cam);
        scanWas = null; lookWas = null;
      }
      document.dispatchEvent(new CustomEvent("mr-mode", { detail: { on: on, applied: !!applied } }));      // hxsheet.js: HerculeX layers by default
    }
    function peel(e) {
      var p = setPeel(), applied = !!(e && e.isTrusted === false);
      if (p > 0) minority(true, applied); else if (applied) minority(false, true);
      render(false);
    }
    $("b3peel").addEventListener("input", peel);
    ["pointerdown", "keydown"].forEach(function (ev) { $("b3peel").addEventListener(ev, tourStop); });
    $("b3mr").addEventListener("change", function () { minority($("b3mr").checked, false); render(false); });
    $("b3minority").addEventListener("click", function () { minority(false, false); render(false); });
    $("b3gain").addEventListener("input", function () { view.set("gain", +$("b3gain").value); touch(); });
    $("b3less").addEventListener("click", function () { tourStop(); $("b3peel").value = Math.max(0, +$("b3peel").value - 2); peel(); });
    $("b3more").addEventListener("click", function () { tourStop(); $("b3peel").value = Math.min(1000, +$("b3peel").value + 2); peel(); });
    ["pointerup", "wheel", "keyup"].forEach(function (ev) { $("b3").addEventListener(ev, touch, { passive: true }); });
    $("b3in").addEventListener("click", function () { view.zoom(0.75); touch(); });
    $("b3out").addEventListener("click", function () { view.zoom(1.33); touch(); });
    /* Her ask, 2 Dec 22:38: with layers lifted far out, the box need not stay in the middle. "Fit" frames everything on
       show, lifted layers too; the hand makes a plain drag slide the view (Shift-drag did so already). */
    if ($("b3fit")) $("b3fit").addEventListener("click", function () { view.fit(); touch(); });
    if ($("b3slide")) $("b3slide").addEventListener("click", function () { var on = $("b3slide").getAttribute("aria-pressed") !== "true"; $("b3slide").setAttribute("aria-pressed", String(on)); view.slide(on); });
    /* Loupe: one rectangle, then the button lets go by itself (her ask, 2 Dec 22:42). */
    if ($("b3loupe")) $("b3loupe").addEventListener("click", function () {
      var b = $("b3loupe"), on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", String(on));
      view.loupe(on, function () { b.setAttribute("aria-pressed", "false"); touch(); });
    });
    Array.prototype.forEach.call(document.querySelectorAll("button[data-v]"), function (b) { b.addEventListener("click", function () { view.view(b.dataset.v); touch(); }); });
    view.onPick(function (pc) {
      picked = pc;
      $("bk-msg").textContent = !pc ? "" : "Selected (yellow): strand " + pc.id + (pc.f === "H" ? ", horizontal fibre" : ", vertical fibre") + each("describe", pc).join("") + ".";
      render(false);
    });
    $("bk-note").addEventListener("change", setNote);
    $("bk-prev").addEventListener("click", function () { go(idx - 1); });
    $("bk-goto").addEventListener("change", function () {       // type a join number, then Enter or leave the box
      var n = parseInt($("bk-goto").value, 10);
      if (n >= 1 && n <= D.joins.length) go(n - 1); else $("bk-goto").value = idx + 1;
    });
    $("bk-next").addEventListener("click", function () { go(idx + 1); });
    $("bk-nextopen").addEventListener("click", function () {
      for (var s = 1; s <= D.joins.length; s++) { var i = (idx + s) % D.joins.length; if (!marks[D.joins[i].key]) { go(i); return; } }
      status("Every join in this block is checked.");
    });
    document.addEventListener("keydown", function (e) {
      if (document.body.dataset.tab !== "block" || !D || e.metaKey || e.ctrlKey || e.altKey) return;
      var tag = e.target && e.target.tagName;
      if (tag === "INPUT" && (e.target.type === "text" || e.target.type === "number") || tag === "TEXTAREA" || tag === "SELECT") { if (e.key === "Enter") e.target.blur(); return; }
      if (each("key", e).indexOf(true) >= 0) return;
      if (e.target === $("b3") && !(e.key >= "1" && e.key <= "5")) return;      // the 3D view uses the arrows and + - itself
      if (e.key >= "1" && e.key <= "5") { setMark(MARKS[+e.key - 1].k); e.preventDefault(); }
      else if (e.key === "ArrowRight") { go(idx + 1); e.preventDefault(); }
      else if (e.key === "ArrowLeft") { go(idx - 1); e.preventDefault(); }
    });
    function loaded(d, swapped) {
      D = d; if (d.meta && d.meta.voxel_um > 0) UM = d.meta.voxel_um;
      if (swapped) each("swap", d);          // the modules drop the block before and take this one
      if ($("b3close")) $("b3close").hidden = !view.big();      // "Close up" only where the cut is bigger than a close-up (the 10 mm boxes)
      if (hook("order")) hook("order")(d.joins);
      var me = d.meta, ids = {}; d.pieces.forEach(function (p) { ids[p.id] = 1; });
      var half = mm(2 * me.audit_half), nIds = Object.keys(ids).length;   // numbers only, so safe to set as HTML
      $("bk-what").innerHTML = "This is one small test patch cut from the scroll's outer edge, a tiny part of the whole scroll: <b>" + half + " mm</b> along the edge, <b>" + half + " mm</b> high and <b>" + mm(me.audit_depth[1] - Math.max(0, me.audit_depth[0])) +
        " mm</b> deep. In the 3D view, a thin yellow wire box outlines it. Only what sits inside that box is being checked. <span class=\"audit-only\">Our own simple rule proposed <b>" + d.joins.length +
        " joins</b> there, places where two strand pieces seem to be the same fibre, listed from the surface inwards. </span><b>" + nIds + " traced strands</b> are drawn around it for context.";
      if ($("bk-pills")) $("bk-pills").innerHTML = '<span class="chip">' + nIds + " strands</span>";
      $("bk-of").textContent = "/ " + d.joins.length; $("bk-goto").max = d.joins.length;
      var at = parseInt(lsGet(AT) || "0", 10); idx = at >= 0 && at < d.joins.length ? at : 0;
      view.select(idx, true); render(true);
      if (hook("onShow")) hook("onShow")(d.joins[idx]);
      if (swapped) return;
      status("Loading saved answers…");
      if (window.JC) connect(); else document.addEventListener("jc-db", connect, { once: true });
    }
    view.load(DIR, function (d) { loaded(d, false); });
    /* Another block in place of this one, with no page load (her ask, 4 Dec 02:47: "when I navigate from one block to
       another, the viewport layout and icon should be the same and only the content will change"). blocks.js has set
       window.BlockSource to the new block. The old block stays on screen until the new one has arrived; the panel, the
       buttons, the camera and the settings are not touched here. */
    swapIn = function () {
      if (plugins().some(function (p) { return p && typeof p.init === "function" && typeof p.swap !== "function"; })) return false;
      tourStop(); setNote();
      SRC = window.BlockSource || {}; DIR = SRC.dir || "blk/b0/"; AT = LS + "-at" + (SRC.id && SRC.id !== "b0" ? "-" + SRC.id : ""); UM = 9.362;
      picked = null; $("bk-msg").textContent = "";
      view.load(DIR, function (d) { loaded(d, true); }, { swap: true });
      return true;
    };
  }
  function applyState(s) {        // put the app into a saved view (used to rebuild what someone was looking at)
    if (!D || !view || !s) return false;
    if (s.join >= 1 && s.join <= D.joins.length) go(s.join - 1, false);
    [["b3col", "strands", "col"], ["b3local", "scan_join", "local"], ["b3p0", "scan_across", "p0"], ["b3p1", "scan_upright", "p1"], ["b3body", "fibre_bodies", "bodies"]].forEach(function (p) {
      if (typeof s[p[1]] === "boolean") { $(p[0]).checked = s[p[1]]; view.set(p[2], s[p[1]]); }
    });
    if (typeof s.join_marks === "boolean") view.set("guide", s.join_marks);        // false: no join pair, join line or dots (Explore)
    if (typeof s.colour === "string" && $("b3mode").querySelector('option[value="' + s.colour.replace(/[^a-z]/g, "") + '"]')) { $("b3mode").value = s.colour; view.set("colour", s.colour); }
    if (typeof s.scan_strength === "number") { $("b3alpha").value = Math.round(s.scan_strength * 100); view.set("alpha", s.scan_strength); }
    if (typeof s.spread === "number") { $("b3gain").value = s.spread; view.set("gain", s.spread); }
    if (typeof s.peel === "number") { $("b3peel").value = Math.round(s.peel * 1000); $("b3peel").dispatchEvent(new Event("input")); }
    each("apply", s);
    var c = s.camera, o = view.viewer.o;
    if (c && c.target) { o.theta = +c.theta; o.phi = +c.phi; o.dist = +c.dist; o.target.set(+c.target[0], +c.target[1], +c.target[2]); view.viewer.draw(); }
    return true;
  }
  window.BlockApp = { start: start, apply: applyState, swap: function () { return !!(swapIn && D && swapIn()); } };
})();
