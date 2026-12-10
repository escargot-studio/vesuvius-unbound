/* The whole scroll in 3D, on the Scroll Overview tab (was "Blocks"; PRIVATE for now; her ask, 2 Dec 12:09: "a 3d model like this, and then highlight
   where our blocks are in the scrolls"). Remove this file, its script tags and the "The whole scroll" card in blocks.html and
   the tab is the 2D map only, as before.

   The shape is our own: the public PHerc. 1545 scan read 32x coarser (about 0.3 mm a voxel), the scan's own outline of the
   scroll, smoothed into about 77,000 triangles (tools/scroll_shape.py writes scroll/pherc1545.json, about 900 KB). Each block
   is drawn at its true place and size (2 x 2 x 0.51 mm): solid where it pokes out of the papyrus, faint where it is buried.
   Around our blocks the surface is sharper (0.3 mm), since they sit right at the scroll's end where the coarse one is off.
   The scroll stands with the scan's first slice on top, as it did first (her 13:42: the other way looked upside down), so our
   blocks sit at the top end, at the corner where it meets the outer surface; the map's "2 mm lower" row sits just above it here.

   Drag to turn, pinch or wheel to zoom, tap a block to open it in the 3D view. "Our blocks" flies in to them; "Whole scroll"
   flies back. It draws only when something moves, to stay light on an iPad. Needs three.js r128 (THREE) and blocks.js
   (window.BlockMap, set once the list of blocks is in). */
window.SV_PILOTS = function () {      // the earlier pilots view (tip blocks, curved test slices), drawn only when asked for (3 Dec)
  "use strict";
  if (window.SV_PILOTS.done) return; window.SV_PILOTS.done = true;
  var host = document.getElementById("sv-view");
  if (!host) return;
  var pickLine = document.getElementById("sv-pick"), sw = document.getElementById("sv-sw");
  function msg(t) { host.innerHTML = '<p class="bmmsg">' + t + "</p>"; }
  if (!window.THREE) { msg("The 3D scroll could not load here. The map below still works."); return; }

  function b64(s, T) {             // base64 text to a little-endian typed array
    var bin = atob(s), u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new T(u.buffer);
  }
  function css(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  var shapeP = fetch("scroll/pherc1545.json").then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); });
  var mapP = new Promise(function (ok) { if (window.BlockMap) ok(window.BlockMap); else document.addEventListener("blockmap", function () { ok(window.BlockMap); }, { once: true }); });

  /* the real cut pieces ("cake slices", tools/band_overview.py writes them into the cut plan file); the page works without them */
  var cutsP = fetch("scroll/cut-pherc1545.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { return d && d.cuts; }, function () { return null; });

  Promise.all([shapeP, mapP, cutsP]).then(function (x) { start(x[0], x[1], x[2]); }, function () {
    msg("The 3D scroll could not be loaded. The map below still works.");
  });

  function start(shape, M, cuts) {
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { msg("This device cannot draw 3D here. The map below still works."); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.innerHTML = ""; host.appendChild(renderer.domElement);
    var cv = renderer.domElement; cv.setAttribute("aria-label", "The whole scroll in 3D with our blocks marked"); cv.setAttribute("role", "img");
    var scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.5, 4000);
    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    var sun = new THREE.DirectionalLight(0xffffff, 0.75); scene.add(sun); scene.add(sun.target);

    /* scan (x, y, z) in mm to the scene: x stays, the scan's z runs downwards (first slice on top), y comes towards you */
    function W(x, y, z) { return new THREE.Vector3(x, -z, y); }
    var q = b64(shape.verts, Uint16Array), tri = b64(shape.tris, Uint16Array), n = q.length / 3, pos = new Float32Array(q.length);
    var lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (var i = 0; i < n; i++) {
      var v = W(q[i * 3] / 100, q[i * 3 + 1] / 100, q[i * 3 + 2] / 100);
      pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
      lo[0] = Math.min(lo[0], v.x); lo[1] = Math.min(lo[1], v.y); lo[2] = Math.min(lo[2], v.z);
      hi[0] = Math.max(hi[0], v.x); hi[1] = Math.max(hi[1], v.y); hi[2] = Math.max(hi[2], v.z);
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setIndex(new THREE.BufferAttribute(tri, 1)); geo.computeVertexNormals();
    var skin = new THREE.MeshLambertMaterial({ color: 0x9c7b5b, side: THREE.DoubleSide });
    var scroll = new THREE.Mesh(geo, skin); scroll.renderOrder = 0; scene.add(scroll);
    var mid = new THREE.Vector3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2), tall = hi[1] - lo[1];

    /* the blocks: boxes at their true place. The scroll writes no depth and is drawn first, so the blocks always show over it
       and still hide each other the right way round. */
    var maxS = 1; M.list.forEach(function (b) { maxS = Math.max(maxS, b.strands || 0); });
    var marks = [], sumC = new THREE.Vector3(), sumN = new THREE.Vector3(), cnt = 0;
    M.list.forEach(function (b) {
      var g = shape.blocks[b.block]; if (!g) return;
      var c = W(g.c[0], g.c[1], g.c[2]), t = W(g.t[0], g.t[1], g.t[2]).normalize(), up = W(g.z[0], g.z[1], g.z[2]).normalize(), nn = W(g.n[0], g.n[1], g.n[2]).normalize();
      var bg = new THREE.BoxGeometry(g.w * 0.92, g.w * 0.92, Math.max(g.d * 0.92, 0.3)), at = new THREE.Matrix4().makeBasis(t, up, nn).setPosition(c);
      var box = new THREE.Mesh(bg, new THREE.MeshBasicMaterial());              // solid where it is out of the papyrus or cut open
      var ghost = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3, depthTest: false, depthWrite: false }));   // faint where buried
      [box, ghost].forEach(function (x) { x.matrixAutoUpdate = false; x.matrix.copy(at); scene.add(x); });
      ghost.renderOrder = 10 + (M.big(b) ? 0 : 1);
      box.userData = { b: b, c: c, ghost: ghost, f: Math.max(0.15, Math.min(1, (b.strands || 0) / maxS)) };
      marks.push(box);
      if (!M.big(b)) { sumC.add(c); sumN.add(nn); cnt++; }
    });
    var home = cnt ? sumC.divideScalar(cnt) : mid.clone(), face = cnt ? sumN.normalize() : new THREE.Vector3(0, 0, 1);
    face.y = 0; if (face.lengthSq() < 1e-6) face.set(0, 0, 1); face.normalize();

    /* the cake pieces: each real cut piece (10 x 10 mm on the sheet, 2 mm deep) at its true place, bent round the scroll's
       centre at its own radius so it looks like the curved slice it is. Green: a band that is fully cut; amber: a band
       still being cut; violet: the five test slices. Like the blocks, solid where it is in front and faint where buried. */
    var cakes = [], bandC = new THREE.Vector3(), bandN = 0;
    function cake(p, kind, band) {
      var c = W(p.c[0], p.c[1], p.c[2]), t = W(p.t[0], p.t[1], p.t[2]).normalize(), nn = W(p.n[0], p.n[1], p.n[2]).normalize(), up = W(p.z[0], p.z[1], p.z[2]).normalize();
      var r = Math.max(p.r || 50, 2), NU = 10, H = 5 * 0.94, D = 0.9, pos = [], idx = [], i;
      for (i = 0; i <= NU; i++) {
        var f = Math.min(5 / r, 1.4) * (i / NU * 2 - 1) * 0.96;           // angle round the centre of the bend, r behind the sheet
        [[D, H], [-D, H], [D, -H], [-D, -H]].forEach(function (q) {       // outer top, inner top, outer bottom, inner bottom
          var rr = r + q[0], v = c.clone().addScaledVector(t, rr * Math.sin(f)).addScaledVector(nn, rr * Math.cos(f) - r).addScaledVector(up, q[1]);
          pos.push(v.x, v.y, v.z);
        });
        if (i < NU) {
          var b = i * 4, d = b + 4;
          idx.push(b, d, b + 1, b + 1, d, d + 1, b + 2, b + 3, d + 2, b + 3, d + 3, d + 2, b, b + 2, d, b + 2, d + 2, d, b + 1, d + 1, b + 3, b + 3, d + 1, d + 3);
        }
      }
      var e = NU * 4; idx.push(0, 1, 2, 1, 3, 2, e, e + 2, e + 1, e + 1, e + 2, e + 3);
      var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      var solid = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }));
      var ghost = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.28, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
      ghost.renderOrder = 9; scene.add(solid); scene.add(ghost);
      solid.userData = { cake: p, kind: kind, band: band, c: c, ghost: ghost };
      cakes.push(solid);
      if (kind !== "test") { bandC.add(c); bandN++; }
    }
    if (cuts) {
      (cuts.bands || []).forEach(function (bd) { bd.pieces.forEach(function (p) { cake(p, bd.state === "done" ? "done" : "cutting", bd); }); });
      (cuts.tests || []).forEach(function (p) { cake(p, "test", null); });
    }
    var cakeHome = bandN ? bandC.divideScalar(bandN) : null;

    /* a ring around our blocks, so they can be found from far away */
    var rc = document.createElement("canvas"); rc.width = rc.height = 128;
    var rx = rc.getContext("2d"); rx.lineWidth = 7; rx.strokeStyle = "#fff"; rx.beginPath(); rx.arc(64, 64, 54, 0, Math.PI * 2); rx.stroke();
    var ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(rc), depthTest: false, transparent: true }));
    ring.position.copy(home); ring.renderOrder = 20; scene.add(ring);

    var hover = null, pickedCake = null;
    function paint() {
      var acc = new THREE.Color(css("--accent") || "#2563EB"), base = new THREE.Color(css("--surface") || "#ffffff"), pick = new THREE.Color(css("--pick") || "#C2410C");
      marks.forEach(function (m) {
        var d = m.userData, col = d.b.block === M.id ? pick : base.clone().lerp(acc, d.f);
        if (m === hover) col = col.clone().lerp(new THREE.Color(css("--ink") || "#0F172A"), 0.35);
        m.material.color.copy(col); d.ghost.material.color.copy(col);
      });
      var kc = { done: new THREE.Color(css("--done") || "#16A34A"), cutting: new THREE.Color(css("--cutting") || "#D97706"), test: new THREE.Color(css("--test") || "#7C3AED") };
      cakes.forEach(function (m) {
        var d = m.userData, col = d.cake.id === pickedCake ? pick : kc[d.kind];
        if (m === hover) col = col.clone().lerp(new THREE.Color(css("--ink") || "#0F172A"), 0.35);
        m.material.color.copy(col); d.ghost.material.color.copy(col);
      });
      ring.material.color.copy(pick);
      var dark = document.documentElement.style.colorScheme === "dark" || getComputedStyle(document.documentElement).colorScheme === "dark";
      skin.color.set(dark ? 0xb08f6a : 0x9c7b5b);
    }

    /* the camera turns around a target: yaw, pitch, distance */
    var view = { tx: mid.x, ty: mid.y, tz: mid.z, yaw: Math.atan2(face.x, face.z), pitch: 0.18, dist: tall * 2.1 };
    var WHOLE = function () { return { tx: mid.x, ty: mid.y, tz: mid.z, yaw: Math.atan2(face.x, face.z), pitch: 0.18, dist: tall * 2.1 }; };
    var NEAR = function () { return { tx: home.x, ty: home.y, tz: home.z, yaw: Math.atan2(face.x, face.z) + 0.55, pitch: 0.42, dist: 58 }; };   // a three-quarter look from above, so the end and the rows going deeper show
    function place() {
      var cp = Math.cos(view.pitch), tgt = new THREE.Vector3(view.tx, view.ty, view.tz);
      cam.position.set(tgt.x + view.dist * cp * Math.sin(view.yaw), tgt.y + view.dist * Math.sin(view.pitch), tgt.z + view.dist * cp * Math.cos(view.yaw));
      cam.lookAt(tgt); cam.near = Math.max(0.2, view.dist / 200); cam.far = view.dist + tall * 2; cam.updateProjectionMatrix();
      sun.position.copy(cam.position).add(new THREE.Vector3(0, view.dist * 0.5, 0)); sun.target.position.copy(tgt);   // a headlight, a little above the eye
      var s = Math.max(4, view.dist * 0.09); ring.scale.set(s, s, 1);
      ring.visible = view.dist > 90;
    }
    var queued = false;
    function draw() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; place(); renderer.render(scene, cam); }); }
    function size() {
      var w = host.clientWidth || 300, h = Math.round(Math.min(Math.max(w * 0.75, 300), window.innerHeight * 0.62, 520));
      renderer.setSize(w, h); cam.aspect = w / h; draw();
    }
    var fly = null;
    function go(to, which) {
      [].forEach.call(sw.querySelectorAll("button[data-v]"), function (b) { b.setAttribute("aria-pressed", String(b.dataset.v === which)); });
      if (reduce) { view = to; draw(); return; }
      var from = JSON.parse(JSON.stringify(view)), t0 = performance.now(), dy = to.yaw - from.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy)); to.yaw = from.yaw + dy;
      fly = function (now) {
        var k = Math.min(1, (now - t0) / 700), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        Object.keys(to).forEach(function (key) { view[key] = key === "dist" ? Math.exp(Math.log(from[key]) + (Math.log(to[key]) - Math.log(from[key])) * e) : from[key] + (to[key] - from[key]) * e; });
        place(); renderer.render(scene, cam);
        if (k < 1 && fly) requestAnimationFrame(fly); else fly = null;
      };
      requestAnimationFrame(fly);
    }
    sw.hidden = false;
    var CAKE = function () { return { tx: cakeHome.x, ty: cakeHome.y, tz: cakeHome.z, yaw: view.yaw, pitch: 0.75, dist: 125 }; };   // the band from above, at a slant
    sw.innerHTML = '<button type="button" data-v="whole" aria-pressed="true">Whole scroll</button><button type="button" data-v="near" aria-pressed="false">Our blocks</button>' +
      (cakeHome ? '<button type="button" data-v="cake" aria-pressed="false">Cake pieces</button><button type="button" data-t="see" aria-pressed="false" title="Make the scroll see-through">See inside</button>' : "");
    sw.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.t === "see") {                    // the skin goes see-through, so the buried pieces show solid
        var on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", String(on));
        skin.transparent = on; skin.opacity = on ? 0.18 : 1; skin.depthWrite = !on; skin.needsUpdate = true;
        cakes.forEach(function (m) { m.userData.ghost.visible = !on; });
        draw(); return;
      }
      go(b.dataset.v === "near" ? NEAR() : b.dataset.v === "cake" ? CAKE() : WHOLE(), b.dataset.v); });
    var key = document.getElementById("sv-key");
    if (key && cakes.length) {
      var have = {}; cakes.forEach(function (m) { have[m.userData.kind] = (have[m.userData.kind] || 0) + 1; });
      var lab = { done: "band cut, done", cutting: "band being cut", test: "test slices" };
      key.innerHTML = ["done", "cutting", "test"].filter(function (k) { return have[k]; }).map(function (k) {
        return '<span class="kk"><i class="sw sw-' + k + '"></i>' + lab[k] + " (" + have[k] + ")</span>";
      }).join("") + '<span class="kk"><i class="sw sw-blk"></i>2 mm blocks</span>';
      key.hidden = false;
    }

    /* which block is under a point on the screen: the nearest centre within a finger's reach */
    function under(px, py, reach) {
      var r = cv.getBoundingClientRect(), best = null, bd = reach * reach;
      marks.concat(cakes).forEach(function (m) {
        var p = m.userData.c.clone().project(cam), sx = (p.x + 1) / 2 * r.width + r.left, sy = (1 - p.y) / 2 * r.height + r.top;
        var d = (sx - px) * (sx - px) + (sy - py) * (sy - py);
        if (p.z < 1 && d < bd) { bd = d; best = m; }
      });
      return best;
    }
    function pieceName(p) { var n = /^slab(\d+)$/.exec(p.id); return n ? "Curved test slice " + n[1] : "Cake piece " + p.id.replace(/^slab/, ""); }
    function tell(m) {
      var b = m && m.userData.b;
      pickLine.innerHTML = "";
      if (m && m.userData.cake) {
        var p = m.userData.cake, bd = m.userData.band, s0 = document.createElement("b"); s0.textContent = pieceName(p); pickLine.appendChild(s0);
        pickLine.appendChild(document.createTextNode(": " + (bd ? bd.name + " (" + (bd.state === "done" ? "done" : "still being cut") + "), " : "") +
          "10 \u00d7 10 mm on the sheet, 2 mm deep, " + p.r.toFixed(1) + " mm from the scroll\u2019s centre, " + p.c[2].toFixed(1) + " mm down the scan. " +
          p.s.toLocaleString() + " strands, " + p.j + " joins" + (p.tilt != null ? ", layers tilt " + p.tilt + "\u00b0" : "") + "."));
        return;
      }
      if (!b) { pickLine.textContent = "Drag to turn, pinch or scroll to zoom. Tap a block to open it in 3D."; return; }
      var s = document.createElement("b"); s.textContent = M.name(b); pickLine.appendChild(s);
      pickLine.appendChild(document.createTextNode(": " + M.where(b) + ". " + (b.strands || 0) + " strands, " + (b.joins || 0) + " joins."));
    }
    function setHover(m) { if (m === hover) return; hover = m; cv.style.cursor = m ? "pointer" : "grab"; paint(); tell(m || null); draw(); }

    var pts = {}, moved = 0, pinch0 = 0;
    cv.style.touchAction = "none"; cv.style.cursor = "grab";
    cv.addEventListener("pointerdown", function (e) { cv.setPointerCapture(e.pointerId); pts[e.pointerId] = [e.clientX, e.clientY]; moved = 0; fly = null; pinch0 = 0; });
    cv.addEventListener("pointermove", function (e) {
      var p = pts[e.pointerId];
      if (!p) { if (e.pointerType === "mouse") setHover(under(e.clientX, e.clientY, 14)); return; }
      var ids = Object.keys(pts), dx = e.clientX - p[0], dy = e.clientY - p[1];
      pts[e.pointerId] = [e.clientX, e.clientY];
      if (ids.length === 2) {
        var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch0) zoom(pinch0 / d); pinch0 = d; moved += 10; return;
      }
      moved += Math.abs(dx) + Math.abs(dy);
      view.yaw -= dx * 0.008; view.pitch = Math.max(-1.45, Math.min(1.45, view.pitch + dy * 0.008)); draw();
    });
    function end(e) {
      var was = pts[e.pointerId]; delete pts[e.pointerId]; pinch0 = 0;
      if (was && moved < 8 && e.type === "pointerup") {
        var m = under(e.clientX, e.clientY, e.pointerType === "mouse" ? 14 : 24), cb = m && m.userData.cake && M.list.filter(function (x) { return x.block === m.userData.cake.id; })[0];
        if (cb && M.canOpen(cb)) location.href = M.view(cb.block);
        else if (m && m.userData.cake) { pickedCake = m.userData.cake.id; paint(); tell(m); draw(); }
        else if (m && M.canOpen(m.userData.b)) location.href = M.view(m.userData.b.block);
        else if (m) { setHover(m); }
      }
    }
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    cv.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse" && !pts[e.pointerId]) setHover(null); });
    function zoom(f) { view.dist = Math.max(6, Math.min(tall * 4, view.dist * f)); draw(); }
    cv.addEventListener("wheel", function (e) { e.preventDefault(); fly = null; zoom(Math.exp(e.deltaY * 0.0015)); }, { passive: false });

    paint(); tell(null); size();
    if (window.ResizeObserver) new ResizeObserver(size).observe(host); else window.addEventListener("resize", size);
    if (window.matchMedia) matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () { paint(); draw(); });
    new MutationObserver(function () { paint(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  }
};

/* The Bands view of the whole scroll (her ask, 3 Dec 22:44: the Cut plan's "Real band" look on the Scroll Overview, pick a band,
   pick a block). The scroll is faint outlines, one per height band (scroll/cut-pherc1545.json, the plan's 10 mm layers). A band
   laid out by the fibre-flow method (skill cut-scroll-blocks) is drawn as its real blocks (the Cut plan's meshes, asset store)
   and stands in for the plan layer it overlaps. Choosing a band turns it blue and fades the rest; choosing a block (tap, or
   type its id) turns it orange and fades the rest of its band. Cut blocks (blk/big.json, kind "flow") are green and open in 3D.
   The choice lives in the address: ?band=z5700-6700&block=68. Data only from files the page already has. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var host = $("svb-view"); if (!host) return;
  var modeSw = $("sv-mode");
  function mode(m) {
    [].forEach.call(modeSw.querySelectorAll("button"), function (b) { b.setAttribute("aria-pressed", String(b.dataset.sv === m)); });
    $("svb-box").hidden = m !== "bands"; $("sv-pilots").hidden = m !== "pilots";
    if (m === "pilots" && window.SV_PILOTS) window.SV_PILOTS();
    window.dispatchEvent(new Event("resize"));
  }
  modeSw.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) mode(b.dataset.sv); });
  if (!window.THREE) { host.innerHTML = '<p class="bmmsg">The 3D scroll could not load here.</p>'; return; }

  var UM = 9.362e-3;                      // mm per scan voxel
  var LAID = [{ id: "z5700-6700", z: [5700, 6700], urls: ["/_blob/2166846ad38900995c7c33a2aba0dd64", "scroll/band-flow-z5700.json"] }];   // bands laid out so far: the claude.ai asset store, then the file the public copy ships (export_public.py, from <data_dir>)
  if (!window.claude) LAID.forEach(function (b) { b.urls.reverse(); });      // off claude.ai the shipped file first
  var params = new URLSearchParams(location.search);
  function json(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); }); }
  function first(urls, i) { i = i || 0; return json(urls[i]).catch(function (e) { if (i + 1 < urls.length) return first(urls, i + 1); throw e; }); }
  Promise.all([
    json("scroll/cut-pherc1545.json"),
    Promise.all(LAID.map(function (b) { return first(b.urls).catch(function () { return null; }); })),
    json("blk/big.json").catch(function () { return null; })
  ]).then(function (a) { start(a[0], a[1], a[2]); }, function () { host.innerHTML = '<p class="bmmsg">The scroll could not be loaded.</p>'; });

  function css(n, d) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim() || d; }
  function vox(mm) { return Math.round(mm / UM / 100) * 100; }

  function start(plan, laid, big) {
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { host.innerHTML = '<p class="bmmsg">This device cannot draw 3D here.</p>'; return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.innerHTML = ""; host.appendChild(renderer.domElement);
    var cv = renderer.domElement; cv.setAttribute("role", "img"); cv.setAttribute("aria-label", "The whole scroll as height bands, with the laid-out band's blocks");
    var scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.5, 5000);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 0.95));
    var sun = new THREE.DirectionalLight(0xffffff, 0.55); sun.position.set(1, 2, 1.5); scene.add(sun);

    // which blocks are cut (in the workbench): kind "flow" in blk/big.json, keyed by layout block id
    var cut = {}; ((big && big.blocks) || []).forEach(function (b) { if (b.kind === "flow" && b.layout_block != null) cut[b.layout_block] = b; });

    // ----- bands: the plan's layers, with laid-out bands standing in for the layer they overlap most
    var L = plan.layers, NA = plan.angles, a0 = plan.first_angle_deg * Math.PI / 180, da = 2 * Math.PI / NA;
    var bands = L.map(function (l, i) { return { id: "z" + vox(l.z[0]) + "-" + vox(l.z[1]), z: [l.z[0], l.z[1]], layer: l, n: i + 1 }; });
    LAID.forEach(function (lb, k) {
      var z0 = lb.z[0] * UM, z1 = lb.z[1] * UM, best = -1, ov = 0;
      bands.forEach(function (b, i) { var o = Math.min(z1, b.z[1]) - Math.max(z0, b.z[0]); if (o > ov) { ov = o; best = i; } });
      if (best >= 0) { var b = bands[best]; b.id = lb.id; b.z = [z0, z1]; b.data = laid[k]; b.laid = true; }
    });
    function layerAt(zmm) { var best = L[0]; L.forEach(function (l) { if (Math.abs((l.z[0] + l.z[1]) / 2 - zmm) < Math.abs((best.z[0] + best.z[1]) / 2 - zmm)) best = l; }); return best; }
    function loop(l, zmm) {
      var pts = []; for (var t = 0; t <= NA; t++) { var a = a0 + (t % NA) * da; pts.push(new THREE.Vector3(l.c[0] + l.r[t % NA] * Math.cos(a), -zmm, l.c[1] + l.r[t % NA] * Math.sin(a))); }
      return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ transparent: true }));
    }
    var sTop = L[0].z[0], sBot = L[L.length - 1].z[1], cx = 0, cz = 0;
    L.forEach(function (l) { cx += l.c[0] / L.length; cz += l.c[1] / L.length; });
    bands.forEach(function (b) {
      b.lines = [loop(layerAt(b.z[0]), b.z[0]), loop(layerAt(b.z[1]), b.z[1])];
      b.lines.forEach(function (ln) { ln.userData.band = b; scene.add(ln); });
      b.c = new THREE.Vector3(layerAt((b.z[0] + b.z[1]) / 2).c[0], -(b.z[0] + b.z[1]) / 2, layerAt((b.z[0] + b.z[1]) / 2).c[1]);
    });

    // ----- the laid-out bands' blocks (same meshes as the Cut plan's "Real band" view)
    var meshes = [];
    function b64(s) { var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
    bands.forEach(function (bd) {
      var d = bd.data; if (!d) return;
      var Q = new Uint16Array(b64(d.pos)), I = new Uint32Array(b64(d.idx)), P = new Float32Array(Q.length);
      for (var i = 0; i < Q.length; i += 3) { P[i] = d.lo[0] + Q[i] / 65535 * d.span; P[i + 1] = -(d.lo[2] + Q[i + 2] / 65535 * d.span); P[i + 2] = d.lo[1] + Q[i + 1] / 65535 * d.span; }
      bd.nr = d.summary.R; bd.blocks = d.blocks; var seed = 11; function rnd() { return (seed = seed * 16807 % 2147483647) / 2147483647; }
      d.blocks.forEach(function (b) {
        var idx = I.slice(b.i0, b.i0 + b.ni), mn = Infinity, mx = -1, j;
        for (j = 0; j < idx.length; j++) { if (idx[j] < mn) mn = idx[j]; if (idx[j] > mx) mx = idx[j]; }
        for (j = 0; j < idx.length; j++) idx[j] -= mn;
        var geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(P.slice(mn * 3, (mx + 1) * 3), 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeVertexNormals();
        var m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, transparent: true }));
        m.userData = { b: b, band: bd, sand: new THREE.Color().setHSL(0.09 + 0.04 * rnd(), 0.35 + 0.25 * rnd(), 0.55 + 0.2 * rnd()), s: 0.82 + 0.3 * rnd(), c: new THREE.Vector3(b.centre[0], -b.centre[2], b.centre[1]) };
        meshes.push(m); scene.add(m);
      });
    });

    // ----- state, colours
    var band = null, block = null, see = false, cmode = "pap";
    var RING = [0x6fa8dc, 0x7fc79a, 0xe6c35c, 0xe08e79, 0xb393d9, 0x7fc9c9, 0x5b84b8, 0xc9a36b];          // same colours as the Cut plan view
    var TAGC = { corner: 0x00b7ff, crumpled: 0xd9534f, packed: 0x8a5fbf, lean: 0xc77d4a, wave: 0xf2c230 }, ORDER = ["corner", "crumpled", "packed", "lean", "wave"];
    function colourOf(m, done) {
      var u = m.userData, b = u.b, s = u.s || 1;
      if (cmode === "ring") return new THREE.Color(RING[b.ring % RING.length]).multiplyScalar(s);
      if (cmode === "tag") { for (var q = 0; q < ORDER.length; q++) if (b.tags.indexOf(ORDER[q]) >= 0) return new THREE.Color(TAGC[ORDER[q]]); return new THREE.Color(0xdcd3c0).multiplyScalar(s); }
      if (cmode === "cut") return cut[b.id] ? done : new THREE.Color(0xc9ced6);
      return b.kind === "corner" ? new THREE.Color(0x00b7ff) : u.sand;
    }
    function paint() {
      var acc = new THREE.Color(css("--accent", "#2563EB")), grey = new THREE.Color(0x8a94a6), pick = new THREE.Color(css("--pick", "#C2410C")), done = new THREE.Color(css("--done", "#16A34A"));
      bands.forEach(function (b) { b.lines.forEach(function (ln) { var on = b === band; ln.material.color.copy(on ? acc : grey); ln.material.opacity = on ? 1 : band ? 0.22 : 0.55; }); });
      meshes.forEach(function (m) {
        var u = m.userData, b = u.b, inBand = u.band === band, isCut = !!cut[b.id];
        m.material.color.copy(block === m ? pick : colourOf(m, done));
        m.material.opacity = !band ? 0.9 : !inBand ? 0.08 : block && block !== m ? 0.25 : 1;
        m.material.depthWrite = m.material.opacity > 0.5;
        m.visible = !(see && block && inBand && b.ring < block.userData.b.ring);      // "See inside": rings outside the chosen block are hidden
      });
      draw();
    }
    function chip() {
      $("svb-sel").value = band ? band.id : "";
      $("svb-id").disabled = !(band && band.blocks); $("svb-see").disabled = !block;
    }
    function setUrl() {
      var p = new URLSearchParams(location.search);
      if (band) p.set("band", band.id); else p.delete("band");
      if (block) p.set("block", String(block.userData.b.id)); else p.delete("block");
      var q = p.toString(); try { history.replaceState(null, "", location.pathname + (q ? "?" + q : "") + location.hash); } catch (e) { /* sandboxed */ }
    }
    function card() {
      var el = $("svb-card"), h;
      if (!band) { el.innerHTML = "Pick a band in the list above or tap its outline. Drag to turn, pinch or scroll to zoom."; return; }
      var bz = "<b>Band " + band.id + "</b> (" + band.z[0].toFixed(1) + " to " + band.z[1].toFixed(1) + " mm down the scan)";
      if (!band.blocks) { el.innerHTML = bz + ": not laid out yet."; return; }
      var nCut = band.blocks.filter(function (b) { return cut[b.id]; }).length;
      if (!block) { el.innerHTML = bz + ": laid out by fibre flow, <b>" + band.blocks.length + "</b> blocks in <b>" + band.nr + "</b> rings" + (big ? ", <b>" + nCut + "</b> cut so far" : "") + ". Tap a block or type its id."; return; }
      var b = block.userData.b, c = cut[b.id];
      h = bz + ", <b>block " + b.id + "</b>: " + (b.kind === "corner" ? "a corner block" : "a piece") + " in ring " + (b.ring + 1) + " of " + band.nr + " (1 = outside). " +
        Math.round(b.vol) + " mm³, about " + b.thick.toFixed(1) + " mm thick across the layers" + (b.layers ? ", roughly " + Math.round(b.layers) + " layers" : "") + ". " +
        (b.tags.length ? "Tags: " + b.tags.join(", ") + ". " : "") + (big ? "Status: <b>" + (c ? "cut, sheets done, in the workbench" : "laid out") + "</b>" : "") +
        (c ? " (" + c.strands + " strands, " + c.joins + " joins" + (c.review && c.review.high != null ? ", " + c.review.high + " strands flagged" : "") + ")." : big ? "." : "");
      el.innerHTML = h;
      if (c) { var a = document.createElement("a"); a.className = "open"; a.href = "index.html?block=" + encodeURIComponent(c.block); a.textContent = "Open in 3D"; el.appendChild(document.createElement("br")); el.appendChild(a); }
    }
    function pickBand(b, flyTo) {
      band = b; block = null; see = false; $("svb-see").setAttribute("aria-pressed", "false"); $("svb-id").value = "";
      var dl = $("svb-ids"); dl.innerHTML = "";
      if (b && b.blocks) b.blocks.slice().sort(function (p, q) { return p.id - q.id; }).forEach(function (q) {
        var o = document.createElement("option"); o.value = String(q.id);
        o.label = "ring " + (q.ring + 1) + (q.kind === "corner" ? ", corner" : "") + (cut[q.id] ? ", cut" : ""); o.textContent = o.label; dl.appendChild(o);
      });
      chip(); card(); key(); paint(); setUrl();
      if (b && flyTo !== false) go({ t: b.c.clone(), dist: b.blocks ? 125 : 160, el: 0.5 });
    }
    function pickBlock(m, flyTo) {
      block = m; if (m) { band = m.userData.band; $("svb-id").value = m.userData.b.id; }
      chip(); card(); paint(); setUrl();
      if (m && flyTo !== false) go({ t: m.userData.c.clone(), dist: 70 });
    }
    var sel = $("svb-sel"), o0 = document.createElement("option"); o0.value = ""; o0.textContent = "No band (whole scroll)"; sel.appendChild(o0);
    bands.forEach(function (b) {
      var x = document.createElement("option"), nc = b.blocks ? b.blocks.filter(function (q) { return cut[q.id]; }).length : 0;
      x.value = b.id; x.textContent = b.id + (b.laid ? " \u00b7 laid out" + (nc ? " \u00b7 " + nc + " cut" : "") : "");
      sel.appendChild(x);
    });
    sel.addEventListener("change", function () { pickBand(bands.filter(function (b) { return b.id === sel.value; })[0] || null); });
    [].forEach.call($("svb-col").querySelectorAll("button"), function (x) {
      x.addEventListener("click", function () { cmode = x.dataset.c; [].forEach.call($("svb-col").querySelectorAll("button"), function (y) { y.setAttribute("aria-pressed", String(y === x)); }); key(); paint(); });
    });
    function byId(v) { var n = parseInt(v, 10); return meshes.filter(function (q) { return q.userData.band === band && q.userData.b.id === n; })[0]; }
    $("svb-id").addEventListener("input", function (e) {           // picking from the list (or typing a whole id) goes straight there
      if (e.inputType && e.inputType !== "insertReplacementText") return;
      var m = byId(this.value); if (m && m !== block) pickBlock(m);
    });
    $("svb-id").addEventListener("change", function () { var m = byId(this.value); if (m && m !== block) pickBlock(m); });
    $("svb-id").addEventListener("keydown", function (e) {
      e.stopPropagation(); if (e.key !== "Enter") return;
      var n = parseInt(this.value, 10), m = byId(this.value);
      if (m) pickBlock(m); else $("svb-card").innerHTML = "No block " + (isNaN(n) ? "" : n) + " in band " + (band ? band.id : "") + ". Ids run 1 to " + (band && band.blocks ? band.blocks.length : "?") + ".";
    });
    $("svb-see").addEventListener("click", function () { see = !see; this.setAttribute("aria-pressed", String(see)); paint(); });
    $("svb-band").addEventListener("click", function () { if (band) go({ t: band.c.clone(), dist: 125, el: 0.5 }); });
    $("svb-whole").addEventListener("click", function () { go({ t: new THREE.Vector3(cx, -(sTop + sBot) / 2, cz), dist: (sBot - sTop) * 2.3, el: 0.12 }); });
    var hx = function (n) { return "#" + n.getHexString(); };
    function key() {
      var C = function (n) { return new THREE.Color(n); }, k = [[new THREE.Color(css("--accent", "#2563EB")), "chosen band"]], nr = band && band.nr || 7, r;
      if (cmode === "pap") k.push([C(0xd9b77f), "block"], [C(0x00b7ff), "corner block"]);
      else if (cmode === "ring") for (r = 0; r < nr; r++) k.push([C(RING[r % RING.length]), r === 0 ? "ring 1 (outside)" : r === nr - 1 ? "ring " + (r + 1) + " (core)" : "ring " + (r + 1)]);
      else if (cmode === "tag") { ORDER.forEach(function (t) { k.push([C(TAGC[t]), t]); }); k.push([C(0xdcd3c0), "none of these"]); }
      else k.push([new THREE.Color(css("--done", "#16A34A")), "cut, in the workbench"], [C(0xc9ced6), "not cut yet"]);
      k.push([new THREE.Color(css("--pick", "#C2410C")), "chosen block"]);
      $("svb-key").innerHTML = k.map(function (q) { return '<span class="kk"><i style="background:' + hx(q[0]) + '"></i>' + q[1] + "</span>"; }).join("");
    }
    key();

    // ----- camera (turn round a target)
    var view = { t: new THREE.Vector3(cx, -(sTop + sBot) / 2, cz), dist: (sBot - sTop) * 2.3, az: 0.7, el: 0.12 }, queued = false, fly = null;
    var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    function place() { view.el = Math.max(-1.5, Math.min(1.5, view.el)); var ce = Math.cos(view.el);
      cam.position.set(view.t.x + view.dist * ce * Math.sin(view.az), view.t.y + view.dist * Math.sin(view.el), view.t.z + view.dist * ce * Math.cos(view.az)); cam.lookAt(view.t); }
    function draw() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; place(); renderer.render(scene, cam); }); }
    function go(to) {
      var from = { t: view.t.clone(), dist: view.dist, el: view.el }, t0 = performance.now(); to.el = to.el == null ? view.el : to.el;
      if (reduce) { view.t.copy(to.t); view.dist = to.dist; view.el = to.el; draw(); return; }
      fly = function (now) { var k = Math.min(1, (now - t0) / 700), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        view.t.lerpVectors(from.t, to.t, e); view.dist = Math.exp(Math.log(from.dist) + (Math.log(to.dist) - Math.log(from.dist)) * e); view.el = from.el + (to.el - from.el) * e;
        place(); renderer.render(scene, cam); if (k < 1 && fly) requestAnimationFrame(fly); else fly = null; };
      requestAnimationFrame(fly);
    }
    function size() { var w = host.clientWidth || 300, h = Math.round(Math.min(Math.max(w * 0.75, 320), window.innerHeight * 0.65, 560)); renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); draw(); }
    if (window.ResizeObserver) new ResizeObserver(size).observe(host); window.addEventListener("resize", size);

    // ----- pointer: drag to turn, pinch or wheel to zoom, tap to pick a block (in the chosen band) or a band (its outline)
    var pts = {}, moved = 0, pinch0 = 0, ray = new THREE.Raycaster(); ray.params.Line = { threshold: 1.2 };
    cv.style.touchAction = "none"; cv.style.cursor = "grab";
    cv.addEventListener("pointerdown", function (e) { cv.setPointerCapture(e.pointerId); pts[e.pointerId] = [e.clientX, e.clientY]; moved = 0; pinch0 = 0; fly = null; });
    cv.addEventListener("pointermove", function (e) {
      var p = pts[e.pointerId]; if (!p) return; var ids = Object.keys(pts), dx = e.clientX - p[0], dy = e.clientY - p[1]; pts[e.pointerId] = [e.clientX, e.clientY];
      if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch0) view.dist = Math.max(8, Math.min(2000, view.dist * pinch0 / d)); pinch0 = d; moved += 10; draw(); return; }
      moved += Math.abs(dx) + Math.abs(dy); view.az -= dx * 0.007; view.el += dy * 0.007; draw();
    });
    function tap(e) {
      var r = cv.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), cam);
      var cand = meshes.filter(function (m) { return m.visible && (!band || m.userData.band === band); });
      var hit = ray.intersectObjects(cand, false)[0];
      if (hit) { if (band !== hit.object.userData.band) pickBand(hit.object.userData.band, false); pickBlock(block === hit.object ? null : hit.object, false); return; }
      var lh = ray.intersectObjects([].concat.apply([], bands.map(function (b) { return b.lines; })), false)[0];
      if (lh) pickBand(lh.object.userData.band);
    }
    function end(e) { var was = pts[e.pointerId]; delete pts[e.pointerId]; pinch0 = 0; if (was && moved < 8 && e.type === "pointerup") tap(e); }
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    cv.addEventListener("wheel", function (e) { e.preventDefault(); fly = null; view.dist = Math.max(8, Math.min(2000, view.dist * Math.exp(e.deltaY * 0.0015))); draw(); }, { passive: false });
    new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    // ----- start: from the address, else the first laid-out band
    size();
    var want = params.get("band"), wb = bands.filter(function (b) { return b.id === want; })[0] || bands.filter(function (b) { return b.laid; })[0] || null;
    pickBand(wb, false); if (wb) { view.t.copy(wb.c); view.dist = 125; view.el = 0.5; }
    var wk = parseInt(params.get("block"), 10);
    if (wb && !isNaN(wk)) { var m0 = meshes.filter(function (q) { return q.userData.band === wb && q.userData.b.id === wk; })[0]; if (m0) { pickBlock(m0, false); view.t.copy(m0.userData.c); view.dist = 70; } }
    draw();
    window.SvBands = { bands: bands, pickBand: pickBand, pickBlock: pickBlock, meshes: meshes };
  }
})();
