/* Left navigation panel shared by the workbench and the how-to page. Collapsible; the choice is remembered in this browser.
   Wide screens: the panel sits beside the page and pushes it right. Narrow screens: it opens over the page and starts closed. */
(function () {
  "use strict";
  var KEY = "vc-nav-open", REPO = "https://github.com/escargot-studio/vesuvius-unbound";
  var here = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  var onHowto = here.indexOf("howto") === 0, onBlocks = here.indexOf("blocks") === 0, onCommunity = here.indexOf("community") === 0, onGilman = here.indexOf("gilman") === 0, onHx = here.indexOf("herculex") === 0, onCut = here.indexOf("cutplan") === 0, onCount = here.indexOf("count") === 0;   // community.html: links to community works (private)     // blocks.html: the map of blocks (private)
  var pub = !window.claude;
  /* Two modes of the same page. The default is Explore (view only); ?mode=audit audits joins.
     Explore hides everything marked .audit-only, switches off the answer keys so nothing can be marked by accident,
     shows every display option, and opens on a set look: fibre bodies, one colour per piece, both scan cuts, the whole block seen from above the corner of the cuts. */
  // The public copy (html[data-public]) has the Audit joins tab as a mock (a preview of a planned feature; answers stay in the browser) and no voting links.
  var publicCopy = document.documentElement.hasAttribute("data-public");
  var params = new URLSearchParams(location.search), viewMode = !onHowto && !onBlocks && !onCommunity && !onGilman && !onHx && !onCut && !onCount && params.get("mode") !== "audit";
  /* A third tab: "Slice viewer" (was "Scan textures") (?mode=scan), public since 2 Dec. View-only like Explore, but
     the right panel holds only the scan card and scan3d.js opens the scan itself. */
  var hasScan = !onHowto && !onBlocks && !onCommunity && !onGilman && !onHx && !onCut && !onCount, scanMode = viewMode && hasScan && params.get("mode") === "scan";
  if (scanMode) viewMode = false;
  if (viewMode || scanMode) {
    document.documentElement.setAttribute("data-mode", scanMode ? "scan" : "view");
    window.addEventListener("keydown", function (e) {
      var t = e.target && e.target.tagName;
      if (t === "INPUT" || t === "TEXTAREA" || t === "SELECT") return;
      if ((e.key >= "1" && e.key <= "5") || ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !(e.target && e.target.id === "b3"))) e.stopImmediatePropagation();
    }, true);
    var H = window.BlockHooks = window.BlockHooks || {}, prev = H.onRender, firstLook = false;
    H.onRender = function (st) {
      if (prev) prev(st);
      if (firstLook || !window.BlockApp || !window.BlockApp.apply) return;
      firstLook = true;
      if (scanMode) { setTimeout(function () { window.BlockApp.apply({ join_marks: false }); }, 0); return; }      // no join dots on the scan; scan3d.js does the rest
      var k = window.BlockSource && window.BlockSource.box ? 3.3 : 1;      // a 10 mm box (blocks.js) is 3.3 times a small block: the same look from further back
      setTimeout(function () {
        window.BlockApp.apply({ join_marks: false, fibre_bodies: !!(window.BlockSource && window.BlockSource.box), colour: "piece", strands: true, scan_join: false, scan_across: true, scan_upright: true, peel: 0,
          camera: { theta: -2.5, phi: 1.1, dist: 700 * k, target: [0, -40 * k, 0] } });     // looking into the corner of the two scan cuts, outer surface at the back
      }, 0);
    };
  }
  var links = [
    { href: "index.html", label: "Explore (View only)", icon: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z", cur: viewMode },
    { href: "index.html?mode=audit", label: publicCopy ? "Audit joins (Mock)" : "Audit joins", icon: "M9 11l3 3 8-8M20 12v7a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h9", cur: !onHowto && !onBlocks && !onCommunity && !onGilman && !onHx && !onCut && !onCount && !viewMode && !scanMode },
    { href: "index.html?mode=scan", label: "Slice viewer", icon: "M12 2l10 5-10 5L2 7l10-5zM2 12l10 5 10-5M2 17l10 5 10-5", cur: scanMode },
    { href: "blocks.html", label: "Scroll Overview", icon: "M19 17V5a2 2 0 0 0-2-2H4M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3", cur: onBlocks },
    publicCopy ? null : { href: "cutplan.html", label: "Cut plan", icon: "M12 2a10 10 0 1 0 10 10H12V2zM12 12l7-7M12 12v10", cur: onCut },   // cutplan.html: 3D model of the cake-slice cut (private)
    publicCopy ? null : { href: "count.html", label: "Count the layers", icon: "M4 6h16M4 12h16M4 18h16M8 4v16M14 9l2 2 3-4", cur: onCount },   // count.html: private (tools/count_page_into_workbench.py)
    publicCopy ? null : { href: "https://claude.ai/artifact/1TA9DYoApK8zd7xSs4Xq6W", label: "Ink viewer (two scans) ↗", icon: "M4 4h7v16H4zM13 4h7v16h-7M6.5 9l2 2M15.5 13l2 2", cur: false },   // standalone private page (apps/ink-viewer): golden ink tiles at two resolutions; too many files to live inside this artifact
    publicCopy ? null : { href: "community.html", label: "Community works", icon: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75", cur: onCommunity },
    { href: "herculex.html", label: "HerculeX whole sheet", sub: !publicCopy, icon: "M3 6c3-2 6 2 9 0s6-2 9 0M3 12c3-2 6 2 9 0s6-2 9 0M3 18c3-2 6 2 9 0s6-2 9 0", cur: onHx },
    publicCopy ? null : { href: "gilman.html", label: "120 wrap surfaces", sub: true, icon: "M12 12a1 1 0 1 0 2 0 3 3 0 1 0-6 0 5 5 0 1 0 10 0 7 7 0 1 0-14 0 9 9 0 1 0 18 0", cur: onGilman },
    { href: "howto.html", label: "How to use it", icon: "M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9a2.5 2.5 0 114 2c-1 .7-1.5 1.2-1.5 2.5M12 17h.01", cur: onHowto }
  ].filter(Boolean);
  // blocks.js may open another block (?block=...): the tabs stay on it
  var BS = window.BlockSource;
  if (BS && BS.id && BS.id !== "b0") links.forEach(function (l) { if (l.href.indexOf("index.html") === 0 || l.href === "blocks.html") l.href += (l.href.indexOf("?") < 0 ? "?" : "&") + "block=" + encodeURIComponent(BS.id); });
  if (pub && !publicCopy) links.push({ href: REPO + "/blob/main/community/README.md", label: "How votes count", icon: "M5 13l4 4L19 7", ext: true });
  if (pub) links.push({ href: REPO, label: "Code on GitHub", icon: "M8 9l-4 3 4 3M16 9l4 3-4 3M14 5l-4 14", ext: true });

  var css = document.createElement("style");
  css.textContent =
    ":root{--nav-w:264px;--nav-rail:52px}" +
    ".vnav{position:fixed;z-index:50;left:0;top:0;bottom:0;width:var(--nav-rail);background:var(--surface,#fff);border-right:1px solid var(--line,#ddd);" +
    "display:flex;flex-direction:column;gap:4px;padding:10px 8px;padding-top:max(10px,env(safe-area-inset-top,0px));padding-left:max(8px,env(safe-area-inset-left,0px));transition:width .18s ease;overflow:hidden;font:15px/1.3 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}" +
    ".vnav.open{width:var(--nav-w);box-shadow:0 0 0 100vmax transparent}" +
    ".vnav .hdr{display:flex;align-items:center;justify-content:space-between;height:40px;gap:8px}" +
    ".vnav .ttl{font-weight:700;padding-left:9px;white-space:nowrap;overflow:hidden}.vnav:not(.open) .ttl{display:none}" +
    ".vnav button.tog{all:unset;box-sizing:border-box;flex:none;display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:8px;cursor:pointer;color:var(--ink,#111)}" +
    ".vnav a{display:flex;align-items:center;gap:12px;height:40px;padding:0 9px;border-radius:8px;color:var(--ink,#111);text-decoration:none;white-space:nowrap}" +
    ".vnav a:hover,.vnav button.tog:hover{background:var(--soft,#eee)}" +
    ".vnav a[aria-current=page]{background:var(--accent-soft,#e3ecfb);color:var(--ink,#111);font-weight:650}" +
    ".vnav a:focus-visible,.vnav button.tog:focus-visible{outline:2px solid var(--accent,#1b5fc4);outline-offset:-2px}" +
    ".vnav svg{flex:none;width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}" +
    ".vnav .lbl{opacity:0;transition:opacity .12s}.vnav.open .lbl{opacity:1}" +
    ".vnav a.sub{height:34px;padding-left:22px;font-size:.9em}.vnav a.sub svg{width:15px;height:15px}.vnav:not(.open) a.sub{padding-left:9px}" +
    ".vnav hr{border:0;border-top:1px solid var(--line,#ddd);margin:6px 4px;width:auto}" +
    ".vnav .ext{font-size:.8em;color:var(--muted,#666)}" +
    "html[data-mode=view] .audit-only,html[data-mode=view] .judges,html[data-mode=view] #b3more-opts>summary{display:none!important}" +
    "html[data-mode=scan] .audit-only,html[data-mode=scan] #bk-insp>.card:not(#bk-s3),html:not([data-mode=scan]) #bk-s3{display:none!important}" +
    "body.has-vnav{padding-left:var(--nav-rail);transition:padding-left .18s ease}" +
    "@media (min-width:1000px){body.has-vnav.vnav-open{padding-left:var(--nav-w)}}" +
    "@media (max-width:999px){.vnav.open{box-shadow:4px 0 24px rgba(0,0,0,.25)}}" +
    "@media (max-width:560px){body.has-vnav{padding-left:0}.vnav:not(.open){bottom:auto;height:auto;border:1px solid var(--line,#ddd);border-left:0;border-radius:0 10px 10px 0;padding:6px}.vnav:not(.open) a,.vnav:not(.open) hr{display:none}}";
  document.head.appendChild(css);

  function icon(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; }
  var nav = document.createElement("nav");
  nav.className = "vnav"; nav.setAttribute("aria-label", "Pages"); nav.setAttribute("data-ship", "public");
  var OPEN_ICON = "M4 6h16M4 12h16M4 18h16", HIDE_ICON = "M15 6l-6 6 6 6";
  var html = '<div class="hdr"><span class="ttl">3D Workbench</span><button type="button" class="tog" aria-expanded="false" aria-controls="vnav-links">' + icon(OPEN_ICON) + '</button></div><hr><div id="vnav-links" style="display:flex;flex-direction:column;gap:4px">';
  links.forEach(function (l, i) {
    if (l.ext && !links[i - 1].ext) html += "<hr>";
    html += '<a href="' + l.href + '"' + (l.sub ? ' class="sub"' : "") + (l.cur ? ' aria-current="page"' : "") + (l.ext ? ' target="_blank" rel="noopener"' : "") + ' title="' + l.label + '">' + icon(l.icon) +
      '<span class="lbl">' + l.label + (l.ext ? ' <span class="ext">↗</span>' : "") + "</span></a>";
  });
  nav.innerHTML = html + "</div>";
  /* blocks.js swapped another block in place (Next / Previous block, no page load): the tab links follow it. */
  document.addEventListener("block-change", function (e) {
    var bid = e.detail && e.detail.id; if (!bid) return;
    [].forEach.call(nav.querySelectorAll("a[href]"), function (a) {
      var h = a.getAttribute("href"); if (!/^(index|blocks)\.html/.test(h)) return;
      var q = h.indexOf("?"), p = new URLSearchParams(q < 0 ? "" : h.slice(q + 1));
      if (bid === "b0") p.delete("block"); else p.set("block", bid);
      var t = p.toString(); a.setAttribute("href", (q < 0 ? h : h.slice(0, q)) + (t ? "?" + t : ""));
    });
  });

  function wide() { return window.matchMedia("(min-width:1000px)").matches; }
  var saved = null; try { saved = localStorage.getItem(KEY); } catch (e) { /* blocked */ }
  var open = saved === null ? wide() : saved === "1";
  if (!wide()) open = false;                       // on small screens start closed, so the page is not covered
  function set(o, remember) {
    open = o; nav.classList.toggle("open", o); document.body.classList.toggle("vnav-open", o);
    nav.querySelector(".tog").setAttribute("aria-expanded", String(o));
    nav.querySelector(".tog").setAttribute("aria-label", o ? "Hide the panel" : "Show the panel");
    nav.querySelector(".tog").setAttribute("title", o ? "Hide the panel" : "Show the panel");
    nav.querySelector(".tog").innerHTML = icon(o ? HIDE_ICON : OPEN_ICON);
    if (remember && wide()) { try { localStorage.setItem(KEY, o ? "1" : "0"); } catch (e) { /* blocked */ } }
    setTimeout(function () { window.dispatchEvent(new Event("resize")); }, 200);   // let the 3D view refit
  }
  function mount() {
    document.body.classList.add("has-vnav"); document.body.insertBefore(nav, document.body.firstChild); set(open, false);
    nav.querySelector(".tog").addEventListener("click", function () { set(!open, true); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && open && !wide()) set(false, false); });
    document.addEventListener("click", function (e) { if (open && !wide() && !nav.contains(e.target)) set(false, false); });
  }
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
})();
