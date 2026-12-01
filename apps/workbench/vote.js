/* Community voting for the public workbench. Loaded before block.js. It does nothing inside a Claude artifact (window.claude),
   so the private workbench is unchanged.

   What it adds on the public page:
   - each visitor gets their own shuffled order of the joins (a random seed kept in their browser);
   - the time spent on a join before the first answer is kept with the answer, so the tally can drop impossibly fast answers;
   - once a visitor has answered a join, they see what other counted voters said (never before, so votes stay independent);
   - a "Send your answers" card that opens a ready-made GitHub issue, or downloads the answers as a file for a pull request.
   Nothing is sent anywhere by the page itself. Answers stay in the browser until the visitor sends them through GitHub. */
(function () {
  "use strict";
  if (window.claude) return;                              // private artifact: no community mode
  var REPO = "escargot-studio/vesuvius-unbound";
  var TALLY = "../../community/tally.json";
  var SEED_KEY = "vc-community-seed", LS = "block-check-v1";
  var LABEL = { right: "Same fibre", wrong: "Wrong fibre, same wrap", jump: "Wrap jump", notpap: "Not papyrus", unsure: "Unsure" };
  var MAX_URL = 7600;

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* blocked */ } }
  var seed = lsGet(SEED_KEY);
  if (!/^[0-9a-f]{8}$/.test(seed || "")) {
    var a = new Uint32Array(1);
    try { crypto.getRandomValues(a); } catch (e) { a[0] = Math.floor(Math.random() * 4294967295); }
    seed = ("0000000" + a[0].toString(16)).slice(-8); lsSet(SEED_KEY, seed);
  }
  function rng(s) {                                       // mulberry32
    var t = parseInt(s, 16) >>> 0;
    return function () { t = (t + 0x6D2B79F5) >>> 0; var r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
  }

  var tally = null, shownAt = {}, state = null, blockId = "";
  fetch(TALLY, { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (t) { tally = t; if (state) draw(state); }, function () { tally = null; });

  window.BlockHooks = {
    order: function (joins) {
      var R = rng(seed);
      for (var i = joins.length - 1; i > 0; i--) { var k = Math.floor(R() * (i + 1)), t = joins[i]; joins[i] = joins[k]; joins[k] = t; }
      blockId = joins.length ? joins[0].key.split("_")[0] : "";
    },
    onShow: function (j) { if (j && !shownAt[j.key]) shownAt[j.key] = Date.now(); },
    onMark: function (j, rec, prev) {
      // keep the time of the first answer on this join; changing your mind later does not reset it
      rec.ms = prev && prev.ms ? prev.ms : (shownAt[j.key] ? Date.now() - shownAt[j.key] : 0);
    },
    onRender: function (s) { state = s; draw(s); }
  };

  function el(tag, attrs, text) { var e = document.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; }
  var box = null, reveal = null, sendInfo = null;
  function build() {
    if (box) return true;
    var answers = document.getElementById("bk-answers"); if (!answers) return false;
    reveal = el("div", { "class": "reveal", role: "status", "aria-live": "polite" }); reveal.hidden = true;
    answers.parentNode.insertBefore(reveal, answers.nextSibling);

    box = el("div", { "class": "card audit-only", id: "vc-send" });
    box.appendChild(el("h2", null, "Send your answers"));
    var p = el("p", { "class": "lede" });
    p.textContent = "Your answers stay in this browser until you send them. Sending opens a GitHub issue with your answers filled in; press Submit there. " +
      "You need a GitHub account that is at least a month old. Each join is shown to many people; it only counts as checked when enough careful voters agree, and hard cases go to a person. " +
      "You can send again later: your newest answer for each join replaces the older one.";
    box.appendChild(p);
    var row = el("div", { "class": "navrow" });
    var send = el("button", { "class": "btn primary", type: "button", id: "vc-issue" }, "Send through GitHub");
    var dl = el("button", { "class": "btn", type: "button", id: "vc-file" }, "Download as a file");
    var cp = el("button", { "class": "btn", type: "button", id: "vc-copy" }, "Copy");
    row.appendChild(send); row.appendChild(dl); row.appendChild(cp); box.appendChild(row);
    sendInfo = el("p", { "class": "status", role: "status" }); box.appendChild(sendInfo);
    var how = el("p", { "class": "foot" });
    how.innerHTML = "Prefer a pull request? Download the file and add it as <code>contributions/&lt;your GitHub name&gt;/&lt;date&gt;.json</code> in " +
      "<a href=\"https://github.com/" + REPO + "\">" + REPO + "</a>. How votes are counted: <a href=\"https://github.com/" + REPO + "/blob/main/community/README.md\">community/README.md</a>.";
    box.appendChild(how);
    var anchor = document.querySelector("#blockapp .split") || document.getElementById("blockapp");
    anchor.parentNode.insertBefore(box, anchor);
    send.addEventListener("click", function () { sendIssue(); });
    dl.addEventListener("click", function () { download(); });
    cp.addEventListener("click", function () { copy(); });
    return true;
  }
  function payload(withNotes) {
    var m = [], marks = state ? state.marks : {};
    (state ? state.joins : []).forEach(function (j) {
      var r = marks[j.key]; if (!r) return;
      var row = [j.key, r.mark, Math.round(r.ms || 0)];
      if (withNotes && r.note) row.push(r.note.slice(0, 300));
      m.push(row);
    });
    return { v: 1, blk: blockId, seed: seed, sent: new Date().toISOString(), m: m };
  }
  function count() { return payload(false).m.length; }
  function issueUrl(body) {
    return "https://github.com/" + REPO + "/issues/new?template=votes.yml&title=" + encodeURIComponent("Votes: block " + blockId + ", " + body.m.length + " joins") +
      "&votes=" + encodeURIComponent(JSON.stringify(body));
  }
  function sendIssue() {
    if (!count()) { sendInfo.textContent = "Answer at least one join first."; return; }
    var body = payload(true), url = issueUrl(body);
    if (url.length > MAX_URL) { body = payload(false); url = issueUrl(body); sendInfo.textContent = "Your notes were too long to fit in the link, so they were left out. Download the file to keep them."; }
    else sendInfo.textContent = "A GitHub page opened. Press Submit new issue there to send.";
    window.open(url, "_blank", "noopener");
  }
  function download() {
    if (!count()) { sendInfo.textContent = "Answer at least one join first."; return; }
    var b = new Blob([JSON.stringify(payload(true), null, 1)], { type: "application/json" }), a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = "votes-" + blockId + "-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    sendInfo.textContent = "Downloaded. You can paste its contents into a new issue, or add it in a pull request.";
  }
  function copy() {
    if (!count()) { sendInfo.textContent = "Answer at least one join first."; return; }
    var t = JSON.stringify(payload(true));
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { sendInfo.textContent = "Copied. Paste it into a new issue at github.com/" + REPO + "."; },
      function () { sendInfo.textContent = "Copy did not work in this browser. Use Download instead."; });
  }
  function draw(s) {
    if (!build()) return;
    var n = count();
    document.getElementById("vc-issue").textContent = n ? "Send " + n + " answer" + (n === 1 ? "" : "s") + " through GitHub" : "Send through GitHub";
    // The crowd's view of a join appears only after you have answered it.
    if (!s.mark) { reveal.hidden = true; return; }
    reveal.hidden = false;
    var t = tally && tally.joins ? tally.joins[s.join.key] : null;
    if (!tally) { reveal.textContent = "Saved. Other people's answers are not available right now."; return; }
    if (!t || !t.counts) {
      reveal.textContent = "Saved. " + (t && t.received ? t.received + " people have sent answers on this join, but there are not enough counted votes to show yet." : "No one else's answers on this join have been counted yet.") +
        " The count is updated once a night.";
      return;
    }
    var total = 0, k; for (k in t.counts) total += t.counts[k];
    var mine = t.counts[s.mark.mark] || 0, parts = [];
    Object.keys(t.counts).sort(function (a, b) { return t.counts[b] - t.counts[a]; }).forEach(function (k2) { parts.push(t.counts[k2] + " " + (LABEL[k2] || k2).toLowerCase()); });
    reveal.textContent = "";
    reveal.appendChild(el("b", null, "Counted voters so far: " + total + ". "));
    reveal.appendChild(document.createTextNode(parts.join(", ") + ". "));
    var you = el("span", { "class": mine * 2 > total ? "agree" : "disagree" },
      mine ? "You agree with " + mine + " of " + total + "." : "Nobody counted so far gave your answer. That is fine: say what you see.");
    reveal.appendChild(you);
    if (t.status === "crowd-confirmed") reveal.appendChild(document.createTextNode(" This join is crowd-confirmed."));
    else if (t.status === "needs-review") reveal.appendChild(document.createTextNode(" This join is waiting for a closer look by a person."));
  }
})();
