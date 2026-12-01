/* Edge block tab: audit the joins of one block, and label strands by turn, working from the outer edge in.
   Saved in the page database: collection "block_checks" (one document per join, id = block_strandA(s|e)_strandB(s|e)),
   collection "strand_labels" (one document per block: { block, turns: { "1": [strand ids], ... }, at }),
   collection "doodles" (one document per block: { block, space, strokes: [{ p: [x,y,z, x,y,z, ...] }], at }). Doodles are the
   person's pencil notes. They are kept apart on purpose and are never read as answers or labels. */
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
  var UM = 9.362, DIR = "blk/b0/", LS = "block-check-v1";
  var NOPEN = document.documentElement.hasAttribute("data-no-pencil");      // the public copy of the page has no pencil
  var $ = function (id) { return document.getElementById(id); };
  /* Optional hooks set by another script before the block loads (the community page's vote.js uses them). With none set, nothing changes.
     order(joins): reorder the joins in place.  onShow(join): a join came on screen.  onMark(join, rec): an answer is about to be saved; rec may gain fields.
     onRender(state): after each redraw, with { join, mark, marks, joins }. */
  function hook(name) { var h = window.BlockHooks; return h && typeof h[name] === "function" ? h[name] : null; }
  var mm = function (v) { return (v * UM / 1000).toFixed(2); };
  var view = null, D = null, idx = 0, marks = {}, labels = {}, turn = 1, picked = null, db = null, ready = false, started = false, chain = {};
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* blocked */ } }
  function status(t, bad) { var s = $("bk-status"); s.textContent = t; s.className = "status" + (bad ? " err" : ""); }
  function byId() { var m = {}; Object.keys(labels).forEach(function (t) { labels[t].forEach(function (id) { m[id] = +t; }); }); return m; }

  function save(coll, id, rec) {
    if (!db) { lsSet(LS + "-" + coll, JSON.stringify(coll === "block_checks" ? marks : labels)); status("Saved in this browser only"); return; }
    var ref = db.collection(coll).doc(id), k = coll + "/" + id;
    chain[k] = (chain[k] || Promise.resolve()).then(function () { return rec ? ref.set(rec) : ref.delete(); })
      .then(function () { status("Saved"); }, function (e) { status("Could not save (" + ((e && e.code) || "error") + "). Your last change may be missing.", true); });
  }
  /* Pencil notes: their own document, their own browser key. */
  var ink = null, inkAt = 0, inkTimer = null, wipeTimer = null;
  function inkButtons() { var n = ink ? ink.count() : 0; $("b3undo").disabled = !n; $("b3wipe").disabled = !n; }
  function inkMsg(t) { $("b3penmsg").textContent = t || ""; }
  function saveInk() {
    var list = ink.get(), blk = D.meta.block;
    if (!db) { lsSet(LS + "-doodles", JSON.stringify(list)); return; }
    clearTimeout(inkTimer);
    inkTimer = setTimeout(function () {
      inkAt = Date.now();
      var ref = db.collection("doodles").doc(blk), k = "doodles/" + blk, rec = { block: blk, space: "workbench view coordinates, voxels", strokes: list, at: inkAt };
      chain[k] = (chain[k] || Promise.resolve()).then(function () { return list.length ? ref.set(rec) : ref.delete(); })
        .then(function () { inkMsg(""); }, function () { inkMsg("Pencil notes could not be saved."); });
    }, 600);
  }
  function inkChanged(what) {
    if (what === "full") { inkMsg("That is a lot of notes. Clear some to draw more."); return; }
    inkButtons(); saveInk(); touch();
  }
  function saveLabels() { save("strand_labels", D.meta.block, { block: D.meta.block, scan: D.meta.scan, fibre_set: D.meta.fibre_set, turns: labels, at: Date.now() }); }

  /* What is on screen now, saved (at most every 2 s, only when it changed) to "session/now" so Claude can be asked to look at the same view. */
  var nowTimer = null, nowLast = "", nowBusy = false;
  function nowState() {
    var o = view.viewer.o, st = view.state, j = D.joins[idx], r = function (x) { return Math.round(x * 1000) / 1000; };
    return { block: D.meta.block, join: idx + 1, join_key: j.key, strand_a: j.a, strand_b: j.b, picked: picked ? picked.id : null, turn: turn,
      pencil: !!view.viewer.pencil, pencil_notes: ink ? ink.count() : 0, peel: r(st.peel), spread: st.gain, colour: st.colour, strands: st.col, scan_join: st.local, scan_across: st.p0, scan_upright: st.p1, scan_strength: st.alpha, hide_labelled: st.hideLabelled, fibre_bodies: !!st.bodies,
      camera: { theta: r(o.theta), phi: r(o.phi), dist: Math.round(o.dist), target: [Math.round(o.target.x), Math.round(o.target.y), Math.round(o.target.z)] } };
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

  function joinVerdict(j, L) {
    var a = L[j.a], b = L[j.b];
    return !a || !b ? "" : a === b ? "Labels say: same turn (" + a + ")" : "Labels say: sheet jump (turn " + a + " to " + b + ")";
  }
  function render(resetNote) {
    if (!D) return;
    var j = D.joins[idx], m = marks[j.key], L = byId();
    $("bk-title").textContent = "Join " + (idx + 1) + " of " + D.joins.length;
    $("bk-fam").textContent = j.f === "H" ? "Horizontal fibre" : "Vertical fibre";
    $("bk-fam").title = j.f === "H" ? "Runs around the roll" : "Runs along the roll";
    $("bk-gap").textContent = "Gap " + mm(j.gap) + " mm (" + Math.round(j.gap) + " voxels)";
    $("bk-dep").textContent = "Depth " + mm(Math.max(j.dep, 0)) + " mm from the outer surface";
    $("bk-ids").textContent = "Strands " + j.a + " and " + j.b;
    var lv = joinVerdict(j, L); $("bk-lab").textContent = lv; $("bk-lab").hidden = !lv;
    Array.prototype.forEach.call(document.querySelectorAll("#bk-answers .ans"), function (b) { b.setAttribute("aria-pressed", String(!!m && m.mark === b.dataset.k)); b.disabled = !ready; });
    var note = $("bk-note"); note.disabled = !ready;
    if (resetNote || document.activeElement !== note) note.value = m && m.note ? m.note : "";
    var done = 0;
    Array.prototype.forEach.call(document.querySelectorAll("#bk-grid .navb"), function (b, i) {
      var mk = marks[D.joins[i].key]; if (mk) done++;
      b.className = "navb" + (mk ? " done" : ""); b.setAttribute("aria-current", String(i === idx));
      b.title = "Join " + (i + 1) + (mk ? ": " + VALID[mk.mark].label : ": not checked");
    });
    $("bk-done").textContent = done + " of " + D.joins.length + " joins checked";
    // labels
    var nLab = Object.keys(L).length, ids = {}; D.pieces.forEach(function (p) { ids[p.id] = p.f; });
    var total = Object.keys(ids).length, same = 0, cross = 0;
    D.joins.forEach(function (q) { var a = L[q.a], b = L[q.b]; if (a && b) { if (a === b) same++; else cross++; } });
    $("bk-labsum").textContent = nLab + " of " + total + " strands labelled. Joins with both strands labelled: " + same + " stay on one turn, " + cross + " cross turns.";
    $("bk-turn").textContent = String(turn);
    var here = labels[turn] || [], h = 0, v = 0; here.forEach(function (id) { if (ids[id] === "H") h++; else v++; });
    $("bk-turninfo").textContent = here.length ? "Turn " + turn + " has " + here.length + " strands: " + h + " around the roll, " + v + " along." : "Turn " + turn + " has no strands yet.";
    var lift = view ? view.lifted().filter(function (p) { return !L[p.id]; }) : [], seen = {}, lh = 0, lv2 = 0;
    lift.forEach(function (p) { if (seen[p.id]) return; seen[p.id] = 1; if (p.f === "H") lh++; else lv2++; });
    $("bk-lifted").textContent = (lh + lv2) + " unlabelled strands lifted now (" + lh + " around, " + lv2 + " along)";
    $("bk-labelbtn").textContent = "Label lifted strands as turn " + turn; $("bk-labelbtn").disabled = !ready || !(lh + lv2);
    $("bk-pickbtn").textContent = "Set picked strand to turn " + turn; $("bk-pickbtn").disabled = !ready || !picked;
    $("bk-unpick").disabled = !ready || !picked || !L[picked.id];
    var lines = ["scan\tfibre_set\tblock\tstrand_id\tside\tturn"];
    Object.keys(labels).sort(function (a, b) { return a - b; }).forEach(function (t) { labels[t].forEach(function (id) { lines.push([D.meta.scan, D.meta.fibre_set, D.meta.block, id, ids[id] === "H" ? "around" : "along", t].join("\t")); }); });
    lines.push("", "block\tstrand_a\tend_a\tstrand_b\tend_b\tgap_mm\tmark\tnote");
    D.joins.forEach(function (q) { var mk = marks[q.key]; if (mk) lines.push([D.meta.block, q.a, q.ae ? "end" : "start", q.b, q.be ? "end" : "start", mm(q.gap), mk.mark, (mk.note || "").replace(/\s+/g, " ")].join("\t")); });
    $("bk-dump").value = lines.join("\n");
    if (hook("onRender")) hook("onRender")({ join: j, mark: m || null, marks: marks, joins: D.joins });
    touch();
  }
  function go(i, fly) {
    if (!D || i < 0 || i >= D.joins.length) return;
    setNote(); idx = i; picked = null; view.select(i, fly); lsSet(LS + "-at", String(i)); render(true);
    if (hook("onShow")) hook("onShow")(D.joins[i]);
  }
  function setMark(k) {
    if (!ready || !D) return;
    var j = D.joins[idx], cur = marks[j.key];
    marks = Object.assign({}, marks);
    if (cur && cur.mark === k) { delete marks[j.key]; view.setMarks(marks); render(true); save("block_checks", j.key, null); return; }
    var rec = { block: D.meta.block, scan: D.meta.scan, fibre_set: D.meta.fibre_set, a: j.a, ae: j.ae, b: j.b, be: j.be, mark: k, note: cur && cur.note ? cur.note : "", at: Date.now() };
    if (hook("onMark")) hook("onMark")(j, rec, cur);
    marks[j.key] = rec; view.setMarks(marks); render(false); save("block_checks", j.key, rec);
  }
  function setNote() {
    if (!ready || !D) return;
    var j = D.joins[idx], cur = marks[j.key], text = $("bk-note").value.trim().slice(0, 300);
    if (!cur || (cur.note || "") === text) return;
    marks = Object.assign({}, marks); marks[j.key] = Object.assign({}, cur, { note: text, at: Date.now() }); save("block_checks", j.key, marks[j.key]);
  }
  function setTurnOf(idsToSet, t) {       // move strands to turn t (0 removes the label)
    var want = {}; idsToSet.forEach(function (id) { want[id] = 1; });
    var next = {};
    Object.keys(labels).forEach(function (k) { var keep = labels[k].filter(function (id) { return !want[id]; }); if (keep.length) next[k] = keep; });
    if (t > 0) next[t] = (next[t] || []).concat(Object.keys(want).map(Number)).sort(function (a, b) { return a - b; });
    labels = next; view.setLabels(byId()); render(false); saveLabels();
  }
  function cleanMark(v) {
    if (!v || typeof v.mark !== "string" || !VALID[v.mark]) return null;
    return { block: String(v.block || ""), scan: String(v.scan || ""), fibre_set: String(v.fibre_set || ""), a: +v.a, ae: +v.ae, b: +v.b, be: +v.be, mark: v.mark, note: typeof v.note === "string" ? v.note.slice(0, 300) : "", at: +v.at || 0, ms: +v.ms || 0 };
  }
  function cleanLabels(v) {
    var out = {}; if (!v || typeof v.turns !== "object" || !v.turns) return out;
    Object.keys(v.turns).forEach(function (k) { var t = parseInt(k, 10); if (t >= 1 && t <= 99 && Array.isArray(v.turns[k])) { var a = v.turns[k].map(Number).filter(function (x) { return x >= 0 && isFinite(x); }); if (a.length) out[t] = a; } });
    return out;
  }
  function useLocal(msg) {
    db = null; var m = {};
    try { var raw = JSON.parse(lsGet(LS + "-block_checks") || "{}"); for (var k in raw) { var c = cleanMark(raw[k]); if (c) m[k] = c; } } catch (e) { /* empty */ }
    try { labels = cleanLabels({ turns: JSON.parse(lsGet(LS + "-strand_labels") || "{}") }); } catch (e) { labels = {}; }
    try { ink.set(JSON.parse(lsGet(LS + "-doodles") || "[]")); inkButtons(); } catch (e) { /* none */ }
    marks = m; ready = true; status(msg); view.setMarks(marks); view.setLabels(byId()); render(true);
  }
  function connect() {
    var d = window.JC && window.JC.db;
    if (!d) { useLocal("Answers are kept in this browser only"); return; }
    db = d; var got = 0;
    function first() { if (++got >= 2 && !ready) { ready = true; status("Answers are saved as you go"); } render(false); }
    d.collection("block_checks").onSnapshot(function (snap) {
      var m = {}; snap.docs.forEach(function (doc) { var c = cleanMark(doc.data()); if (c) m[doc.id] = c; });
      marks = m; view.setMarks(marks); first();
    }, function () { if (!ready) useLocal("Could not load saved answers. They stay in this browser for now."); });
    d.collection("strand_labels").onSnapshot(function (snap) {
      var l = {}; snap.docs.forEach(function (doc) { if (doc.id === D.meta.block) l = cleanLabels(doc.data()); });
      labels = l; view.setLabels(byId()); first();
    }, function () { if (!ready) useLocal("Could not load saved labels. They stay in this browser for now."); });
    d.collection("doodles").onSnapshot(function (snap) {
      var rec = null; snap.docs.forEach(function (doc) { if (doc.id === D.meta.block) rec = doc.data(); });
      if (ink.busy() || (rec && rec.at === inkAt)) return;          // mid-stroke, or our own save coming back
      ink.set(rec ? rec.strokes : []); inkButtons();
    }, function () { inkMsg("Pencil notes stay in this browser for now."); });
  }
  function start() {
    if (started) return; started = true;
    if (!window.V3D || !window.V3D.ok) { $("bk-msg").textContent = "The 3D view could not start in this browser."; return; }
    try { view = window.V3D.block($("b3"), function (t) { $("bk-msg").textContent = t; }); }
    catch (e) { $("bk-msg").textContent = "The 3D view could not start in this browser."; return; }
    ink = window.V3D.doodle(view.viewer, $("b3ink"), inkChanged);
    function pen(on) { ink.on(on); $("b3pen").setAttribute("aria-pressed", String(on)); inkMsg(on ? "Drawing. Tap Pencil again to turn the view." : ""); if (on) { $("b3ink-on").checked = true; ink.show(true); } touch(); }
    $("b3pen").addEventListener("click", function () { pen(!view.viewer.pencil); });
    $("b3undo").addEventListener("click", function () { ink.undo(); });
    $("b3wipe").addEventListener("click", function () {
      var b = $("b3wipe");
      if (b.dataset.sure) { clearTimeout(wipeTimer); delete b.dataset.sure; b.textContent = "Clear"; ink.clear(); return; }
      b.dataset.sure = "1"; b.textContent = "Tap again to clear all";
      wipeTimer = setTimeout(function () { delete b.dataset.sure; b.textContent = "Clear"; }, 3000);
    });
    $("b3ink-on").addEventListener("change", function () { ink.show($("b3ink-on").checked); if (!$("b3ink-on").checked && view.viewer.pencil) pen(false); });
    var box = $("bk-answers");
    MARKS.forEach(function (m, i) {
      var b = document.createElement("button"); b.type = "button"; b.className = "ans"; b.dataset.k = m.k; b.setAttribute("aria-pressed", "false"); b.disabled = true;
      var k = document.createElement("kbd"); k.textContent = String(i + 1); var l = document.createElement("b"); l.textContent = m.label;
      var h = document.createElement("small"); h.textContent = m.hint;
      b.appendChild(k); b.appendChild(l); b.appendChild(h); b.addEventListener("click", function () { setMark(m.k); }); box.appendChild(b);
    });
    view.onBodies(function (ok) { if (!ok) $("b3body").checked = false; });
    [["b3col", "col"], ["b3p0", "p0"], ["b3p1", "p1"], ["b3local", "local"], ["b3hide", "hideLabelled"], ["b3body", "bodies"]].forEach(function (p) {
      $(p[0]).addEventListener("change", function () { view.set(p[1], $(p[0]).checked); render(false); });
    });
    $("b3mode").addEventListener("change", function () { view.set("colour", $("b3mode").value); touch(); });
    $("b3alpha").addEventListener("input", function () { view.set("alpha", +$("b3alpha").value / 100); touch(); });
    function peel() {
      var p = +$("b3peel").value / 1000, r = view.range(); view.set("peel", p);
      $("b3peeltxt").textContent = p <= 0 ? "nothing lifted" : "lifting the outer " + mm(p * (r[1] - r[0])) + " mm";
      render(false);
    }
    $("b3peel").addEventListener("input", peel);
    $("b3gain").addEventListener("input", function () { view.set("gain", +$("b3gain").value); touch(); });
    $("b3less").addEventListener("click", function () { $("b3peel").value = Math.max(0, +$("b3peel").value - 2); peel(); });
    $("b3more").addEventListener("click", function () { $("b3peel").value = Math.min(1000, +$("b3peel").value + 2); peel(); });
    ["pointerup", "wheel", "keyup"].forEach(function (ev) { $("b3").addEventListener(ev, touch, { passive: true }); });
    $("b3in").addEventListener("click", function () { view.zoom(0.75); touch(); });
    $("b3out").addEventListener("click", function () { view.zoom(1.33); touch(); });
    Array.prototype.forEach.call(document.querySelectorAll("#blockapp .seg button[data-v]"), function (b) { b.addEventListener("click", function () { view.view(b.dataset.v); touch(); }); });
    view.onPick(function (pc) {
      picked = pc; var L = byId();
      $("bk-msg").textContent = !pc ? "" : "Picked (yellow): strand " + pc.id + (pc.f === "H" ? ", runs around the roll" : ", runs along the roll") + (L[pc.id] ? ", turn " + L[pc.id] : ", no turn yet") + ".";
      render(false);
    });
    $("bk-tminus").addEventListener("click", function () { turn = Math.max(1, turn - 1); render(false); });
    $("bk-tplus").addEventListener("click", function () { turn = Math.min(99, turn + 1); render(false); });
    $("bk-labelbtn").addEventListener("click", function () {
      var L = byId(), ids = {}; view.lifted().forEach(function (p) { if (!L[p.id]) ids[p.id] = 1; });
      setTurnOf(Object.keys(ids).map(Number), turn);
    });
    $("bk-pickbtn").addEventListener("click", function () { if (picked) setTurnOf([picked.id], turn); });
    $("bk-unpick").addEventListener("click", function () { if (picked) setTurnOf([picked.id], 0); });
    $("bk-clearturn").addEventListener("click", function () { if (labels[turn]) setTurnOf(labels[turn].slice(), 0); });
    $("bk-note").addEventListener("change", setNote);
    $("bk-prev").addEventListener("click", function () { go(idx - 1); });
    $("bk-next").addEventListener("click", function () { go(idx + 1); });
    $("bk-nextopen").addEventListener("click", function () {
      for (var s = 1; s <= D.joins.length; s++) { var i = (idx + s) % D.joins.length; if (!marks[D.joins[i].key]) { go(i); return; } }
      status("Every join in this block is checked.");
    });
    document.addEventListener("keydown", function (e) {
      if (document.body.dataset.tab !== "block" || !D || e.metaKey || e.ctrlKey || e.altKey) return;
      var tag = e.target && e.target.tagName;
      if (tag === "INPUT" && e.target.type === "text" || tag === "TEXTAREA" || tag === "SELECT") { if (e.key === "Enter") e.target.blur(); return; }
      if (e.key === "p" || e.key === "P") { if (NOPEN) return; $("b3pen").click(); e.preventDefault(); return; }
      if (e.target === $("b3") && !(e.key >= "1" && e.key <= "5")) return;      // the 3D view uses the arrows and + - itself
      if (e.key >= "1" && e.key <= "5") { setMark(MARKS[+e.key - 1].k); e.preventDefault(); }
      else if (e.key === "ArrowRight") { go(idx + 1); e.preventDefault(); }
      else if (e.key === "ArrowLeft") { go(idx - 1); e.preventDefault(); }
    });
    view.load(DIR, function (d) {
      D = d;
      if (hook("order")) hook("order")(d.joins);
      var me = d.meta, ids = {}; d.pieces.forEach(function (p) { ids[p.id] = 1; });
      $("bk-what").textContent = "Block 1 is a slab of the outer edge of PHerc. 1545: " + mm(2 * me.audit_half) + " mm along the edge, " + mm(2 * me.audit_half) + " mm high, and the outer " + mm(me.audit_depth[1]) +
        " mm of papyrus (the yellow box). It holds " + d.joins.length + " joins made by the simple rule, in order from the surface inwards. Around it, " + Object.keys(ids).length + " traced strands are shown for context.";
      var grid = $("bk-grid");
      d.joins.forEach(function (j, i) { var b = document.createElement("button"); b.type = "button"; b.className = "navb"; b.textContent = String(i + 1); b.addEventListener("click", function () { go(i); }); grid.appendChild(b); });
      var at = parseInt(lsGet(LS + "-at") || "0", 10); idx = at >= 0 && at < d.joins.length ? at : 0;
      view.select(idx, true); render(true); status("Loading saved answers…");
      if (hook("onShow")) hook("onShow")(d.joins[idx]);
      if (window.JC) connect(); else document.addEventListener("jc-db", connect, { once: true });
    });
  }
  function applyState(s) {        // put the app into a saved view (used to rebuild what someone was looking at)
    if (!D || !view || !s) return false;
    if (s.join >= 1 && s.join <= D.joins.length) go(s.join - 1, false);
    [["b3col", "strands", "col"], ["b3local", "scan_join", "local"], ["b3p0", "scan_across", "p0"], ["b3p1", "scan_upright", "p1"], ["b3hide", "hide_labelled", "hideLabelled"], ["b3body", "fibre_bodies", "bodies"]].forEach(function (p) {
      if (typeof s[p[1]] === "boolean") { $(p[0]).checked = s[p[1]]; view.set(p[2], s[p[1]]); }
    });
    if (typeof s.colour === "string") { $("b3mode").value = s.colour; view.set("colour", $("b3mode").value); }
    if (typeof s.scan_strength === "number") { $("b3alpha").value = Math.round(s.scan_strength * 100); view.set("alpha", s.scan_strength); }
    if (typeof s.spread === "number") { $("b3gain").value = s.spread; view.set("gain", s.spread); }
    if (typeof s.peel === "number") { $("b3peel").value = Math.round(s.peel * 1000); $("b3peel").dispatchEvent(new Event("input")); }
    if (Array.isArray(s.strokes)) { ink.set(s.strokes); inkButtons(); }
    var c = s.camera, o = view.viewer.o;
    if (c && c.target) { o.theta = +c.theta; o.phi = +c.phi; o.dist = +c.dist; o.target.set(+c.target[0], +c.target[1], +c.target[2]); view.viewer.draw(); }
    return true;
  }
  window.BlockApp = { start: start, apply: applyState };
})();
