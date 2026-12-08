/* PYQ core: shared by index.html (current-affairs cards) and pyq.html (PYQ Bank).
   window.PYQ.ready -> Promise; PYQ.link(card) -> {direct:[i], related:[i], byYear:{year:i}}; PYQ.examHTML(i) -> UPSC paper layout;
   PYQ.cardsFor(i, cards) -> current-affairs cards linked to question i. Same matching idea as the night validator (cab_code.js v3.2). */
(function () {
  "use strict";
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  const STOP = new Set(("the a an of and or in on to for by with from as at is are was were be which what who whom following consider statements statement correct incorrect given above below select answer using code codes only none both many how one two three four five with reference regard regarding india indian also have been their these those other there where when whose about among under more most than such that this they them first second third day days round year years week month news recently recent new background state states centre union minister ministry january february march april may june july august september october november december rise rises rising rose falls fell decide decides decided asks asked months pleas plea seeks sought orders ordered says said will after over into its").split(" "));
  const SUF = ["ationary", "ational", "ations", "ation", "ionary", "ary", "ments", "ment", "ings", "ing", "ions", "ion", "ers", "er", "ies", "ed", "al", "s"];
  const stem = w => { for (let k = 0; k < 2; k++) { const s = SUF.find(x => w.length - x.length >= 4 && w.endsWith(x) && !w.endsWith("ss")); if (!s) break; w = w.slice(0, -s.length); } return w.slice(0, 7); };
  const ORD = {"1st": "first", "2nd": "second", "3rd": "third", "4th": "fourth", "5th": "fifth", "6th": "sixth", "7th": "seventh", "8th": "eighth", "9th": "ninth", "10th": "tenth", "11th": "eleventh", "12th": "twelfth"};
  const SYN = {cpi: "consumer price index", wpi: "wholesale price index", gdp: "gross domestic product", gst: "goods services tax", rbi: "reserve bank", mpc: "monetary policy committee", fdi: "foreign direct investment", fpi: "foreign portfolio investment", msp: "minimum support price", npa: "non performing assets", sebi: "securities exchange board", iip: "index industrial production", cad: "current account deficit", wpa: "wildlife protection act", ngt: "national green tribunal", cag: "comptroller auditor general", dpsp: "directive principles", ghg: "greenhouse gas", ndc: "nationally determined contributions", upi: "unified payments interface", nbfc: "non banking financial", crr: "cash reserve ratio", slr: "statutory liquidity ratio", omo: "open market operations", sez: "special economic zone", ev: "electric vehicle"};
  const WEAK = new Set(["price", "index", "rate", "consum", "product", "scheme", "polic", "report", "servic", "support", "market", "bank", "fund", "tax", "trade", "growth", "health", "water", "land", "energ", "power", "food", "anim", "plant", "forest", "river", "ocean", "space", "mission", "law", "court", "right", "act", "govern", "nation", "world", "public", "system", "sector"]);
  const words = s => (String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").match(/[a-z0-9]+/g) || []);
  function prep(s) { // acronyms -> UPSC words (once), ordinals -> words, markup off
    s = String(s || "").replace(/\+\+|\*\*|__|↺\d{4}|\[[KS]\]/g, " ").replace(/\b(1st|2nd|3rd|[4-9]th|1[0-2]th)\b/gi, m => ORD[m.toLowerCase()]);
    const add = []; words(s).forEach(w => { if (SYN[w] && add.indexOf(SYN[w]) < 0) add.push(SYN[w]); });
    return s.replace(/\b[A-Z]{2,5}\b/g, m => SYN[m.toLowerCase()] ? " " : m) + " . " + add.join(" . ");
  }
  const seq = s => words(prep(s)).filter(w => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w)).map(stem);
  const counts = s => { const m = new Map(); seq(s).forEach(t => m.set(t, (m.get(t) || 0) + 1)); return m; };
  const bigrams = s => { const q = seq(s), o = new Set(); for (let i = 1; i < q.length; i++) o.add(q[i - 1] + " " + q[i]); return o; };

  const P = window.PYQ = {D: [], ready: null};
  let docs = [], df = {}, N = 1;
  P.ready = fetch("data/pyq/all.json").then(r => r.json()).then(D => {
    P.D = D; N = D.length;
    docs = D.map(d => { const full = d.q + " " + d.o.join(" "); const t = new Set(counts(full).keys()); t.forEach(w => df[w] = (df[w] || 0) + 1); return [t, bigrams(full)]; });
    return P;
  });

  /* current-affairs card -> PYQs. head = headline + tag subject; body = facts + traps. */
  P.link = function (c, nDirect, nRel) {
    nDirect = nDirect || 4; nRel = nRel || 12;
    const head = String(c.headline || "") + " " + String(c.tag || "").replace(/^[^·]*·\s*/, "");
    const body = String(c.facts || "") + " " + String(c.traps || "") + " " + String(c.depth_traps || "");
    const h = counts(head), q = counts(head + " " + body), w = new Map();
    q.forEach((tf, t) => { const d = df[t]; if (d && d <= 80) w.set(t, Math.log(N / d) * (1 + Math.log(tf))); });
    const hw = [...h.keys()].filter(t => w.has(t) && df[t] <= 30), max = Math.max(0, ...hw.map(t => w.get(t)));
    const core = hw.filter(t => w.get(t) >= 0.6 * max), top = core.slice().sort((a, b) => w.get(b) - w.get(a))[0];
    const mainW = core.filter(t => w.get(t) >= 0.85 * max), qb = [...bigrams(head + " " + body)].filter(g => g.split(" ").every(t => w.has(t)));
    let res = [];
    docs.forEach(([d, db], i) => {
      const key = core.filter(t => d.has(t)); if (!key.length) return;
      let cs = 0, b = 0, ph = 0; w.forEach((x, t) => { if (d.has(t)) { if (core.indexOf(t) >= 0) cs += x; else b += x; } });
      qb.forEach(g => { if (db.has(g)) { ph++; b += g.split(" ").reduce((a, t) => a + w.get(t), 0); } });
      if (key.length < 2 && !ph && (WEAK.has(key[0]) || (key[0] !== top && mainW.indexOf(key[0]) < 0))) return;
      res.push({i: i, s: cs * 3 + b, must: key.some(t => mainW.indexOf(t) >= 0)});
    });
    res.sort((a, b) => b.s - a.s);
    const floor = res.length ? 0.3 * res[0].s : 0;
    res = res.filter(x => x.s >= floor || x.must);
    const direct = res.slice(0, nDirect).map(x => x.i), related = res.slice(nDirect, nDirect + nRel).map(x => x.i);
    // every ↺year on the card -> the best-matching question of that year (from the full ranked list)
    const byYear = {};
    (body.match(/↺((?:19|20)\d\d)/g) || []).forEach(t => { const y = +t.slice(1); if (byYear[y] != null) return; const hit = res.find(x => P.D[x.i].y === y); if (hit) byYear[y] = hit.i; });
    return {direct: direct, related: related, byYear: byYear};
  };
  /* question -> current-affairs cards that link to it (cached per card set) */
  let revCache = null, revKey = "";
  P.cardsFor = function (i, cards) {
    const key = cards.length + ":" + (cards[0] && cards[0].id);
    if (!revCache || revKey !== key) { revCache = {}; revKey = key;
      cards.forEach(c => { const L = P.link(c); L.direct.concat(L.related).forEach(j => (revCache[j] = revCache[j] || []).push(c)); }); }
    return (revCache[i] || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  };
  P.gist = i => { const d = P.D[i]; const s = d.q.split("\n")[0].replace(/^(Consider the following statements?|With reference to|In the context of)[^:,]*[:,]?\s*/i, ""); return (d.t || s).slice(0, 48); };

  /* ---------- UPSC paper layout ---------- */
  function norm(q) {
    q = String(q).replace(/\r/g, "");
    if (!q.includes("\n") && /\s1\.\s.+\s2\.\s/.test(q)) {
      q = q.replace(/\s(?=(\d{1,2})\.\s)/g, (m, n, off, str) => /:\s*$|\.\s*$|\?\s*$|\)\s*$|[a-z]$/i.test(str.slice(0, off)) ? "\n" : m);
      q = q.replace(/([.?])\s+((?:Which|Select|How many|What|Choose)\b[^\n]*)$/, "$1\n$2");
    }
    return q;
  }
  const ROW = /^([A-H]|\d{1,2}|[IVX]{1,4})\.\s+(.*)$/, SEP = /\s+—\s+|\s+:\s+|\s+\|\s+/;
  const cell = r => { const m = r.match(ROW); return [m[1] + "."].concat(m[2].replace(/\.$/, "").split(SEP)); };
  P.stemHTML = function (q) {
    const L = norm(q).split("\n").map(x => x.trim()).filter(Boolean), out = []; let i = 0;
    const pairsQ = /pairs|List[- ]?I\b|match/i.test(q), isRow = x => ROW.test(x) && (/\s\|\s/.test(x) || (SEP.test(x.replace(ROW, "$2")) && pairsQ));
    while (i < L.length) {
      const l = L[i];
      if ((/ — | \| /.test(l) && !ROW.test(l) && i + 1 < L.length && isRow(L[i + 1])) || isRow(l)) {
        let hd = null;
        if (!ROW.test(l)) { hd = l.split(/\s+—\s+|\s+\|\s+/); i++; } else { const m = L[0].match(/\(([^():]+)\s:\s([^()]+)\)/); if (m) hd = [m[1], m[2]]; }
        const rows = []; while (i < L.length && isRow(L[i])) { rows.push(cell(L[i])); i++; }
        const wd = Math.max(...rows.map(r => r.length));
        out.push("<table>" + (hd ? "<tr><th></th>" + hd.map(x => "<th>" + esc(x) + "</th>").join("") + "</tr>" : "") + rows.map(r => "<tr>" + r.concat(Array(wd - r.length).fill("")).map((c, k) => "<td" + (k ? "" : ' class="n"') + ">" + esc(c) + "</td>").join("") + "</tr>").join("") + "</table>");
        continue;
      }
      const m = l.match(ROW);
      if (m && /^(\d{1,2}|[IVX]{1,4})$/.test(m[1])) { out.push('<div class="st"><span>' + m[1] + ".</span><div>" + esc(m[2]) + "</div></div>"); i++; continue; }
      out.push("<p>" + esc(l) + "</p>"); i++;
    }
    return out.join("");
  };
  P.examHTML = function (i) {
    const d = P.D[i];
    return `<div class="xq" data-xq="${i}"><div class="xmeta"><span class="xyr">UPSC CSE <b>${d.y}</b></span><span>${esc(d.t)}</span>${d.p ? '<span class="xpara">paraphrased</span>' : ""}</div>
      <div class="xstem"><div class="xqn">Q.${d.n}</div><div class="xqb">${P.stemHTML(d.q)}</div></div>
      ${d.o.map((o, k) => `<button class="xopt" data-xo="${i}:${k}"><i>(${"abcd"[k]})</i><span>${esc(o)}</span></button>`).join("")}
      <div class="xans"><b>Answer: (${"abcd"[d.a] || "?"})</b> ${esc(d.o[d.a] || "")}
        ${d.f.length ? `<h4>Correct facts</h4><ul>${d.f.map(f => "<li>" + esc(f) + "</li>").join("")}</ul>` : ""}
        ${d.w.length ? `<h4 class="w">Wrong statements, corrected</h4><ul>${d.w.map(f => "<li>" + esc(f) + "</li>").join("")}</ul>` : ""}</div>
      <button class="xshow" data-xs="${i}">Show answer</button></div>`;
  };
  /* bottom sheet for one or more questions (used by the cards app) */
  const css = `.xsheet{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.55);display:none}.xsheet.open{display:block}
  .xbox{position:absolute;left:0;right:0;bottom:0;max-height:92vh;overflow:auto;background:var(--bg,#121110);border-radius:18px 18px 0 0;padding:10px 16px calc(24px + env(safe-area-inset-bottom));border-top:.5px solid var(--line,#2C2A26)}
  .xbar{display:flex;align-items:center;gap:10px;position:sticky;top:-10px;background:var(--bg,#121110);padding:8px 0 10px;z-index:1}.xbar b{flex:1;font-size:15px}.xbar button{font-size:15px;color:var(--amber,#E8A33D);background:none;border:0}
  .xq{background:var(--card,#1B1A18);border:.5px solid var(--line,#2C2A26);border-radius:14px;padding:14px 16px;margin-bottom:14px;color:var(--t1,#F2EDE4)}
  .xmeta{display:flex;gap:8px;flex-wrap:wrap;font-size:12.5px;color:var(--t3,#6E685F);margin-bottom:8px}.xyr{border:.5px solid var(--line,#2C2A26);border-radius:8px;padding:1px 8px;color:var(--t2,#A39C90)}.xyr b{color:#8fb4e8}.xpara{font-style:italic}
  .xstem{display:flex;gap:8px;font-family:var(--serif,Georgia,serif);font-size:16.5px;line-height:1.6}.xqn{font-weight:600;color:var(--t2,#A39C90);flex:none}.xqb{flex:1;min-width:0}.xqb p{margin:0 0 8px}
  .xqb .st{display:flex;gap:8px;margin:0 0 6px;padding-left:4px}.xqb .st>span{flex:none;min-width:22px}
  .xqb table{border-collapse:collapse;width:100%;margin:6px 0 10px;font-size:15px}.xqb td,.xqb th{border:.5px solid var(--line,#2C2A26);padding:7px 9px;text-align:left;vertical-align:top}.xqb th{color:var(--t2,#A39C90);background:var(--raised,#222019)}.xqb td.n{width:34px;color:var(--t2,#A39C90)}
  .xopt{display:flex;gap:12px;width:100%;text-align:left;border:.5px solid var(--line,#2C2A26);border-radius:10px;padding:10px 12px;margin-top:8px;font-family:var(--serif,Georgia,serif);font-size:15.5px;color:var(--t1,#F2EDE4);background:none}
  .xopt i{font-style:normal;min-width:26px;color:var(--t2,#A39C90)}.xopt.ok{border-color:var(--green,#5FB38A);background:#16241c}.xopt.ok i{color:var(--green,#5FB38A);font-weight:700}.xopt.bad{border-color:var(--red,#E8615A);background:#2a1716}
  .xans{display:none;margin-top:12px;border-top:.5px solid var(--line,#2C2A26);padding-top:10px;font-size:14.5px}.xq.rev .xans{display:block}.xans>b{color:var(--green,#5FB38A)}
  .xans h4{margin:8px 0 4px;font-size:12.5px;letter-spacing:.06em;color:var(--green,#5FB38A);text-transform:uppercase}.xans h4.w{color:var(--red,#E8615A)}.xans ul{margin:0;padding-left:18px}
  .xshow{margin-top:10px;color:var(--t2,#A39C90);font-size:13.5px;background:none;border:0}
  .pyqs{margin:6px 0 4px}.pyqs .lab2{font-size:12px;color:var(--t3,#6E685F);margin:8px 0 4px;letter-spacing:.04em}.pyqs .chips2{display:flex;flex-wrap:wrap;gap:6px}
  .pchip{border:.5px solid var(--line,#2C2A26);background:var(--card,#1B1A18);color:var(--t2,#A39C90);border-radius:14px;padding:5px 10px;font-size:13px;text-align:left}.pchip b{color:#8fb4e8;font-weight:600;margin-right:4px}.pchip.d{border-color:var(--amber,#E8A33D);color:var(--t1,#F2EDE4)}
  .rv[data-xi]{cursor:pointer;text-decoration:underline dotted}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  let sheet = null;
  P.open = function (ids, title) {
    if (!sheet) { sheet = document.createElement("div"); sheet.className = "xsheet"; sheet.innerHTML = '<div class="xbox"><div class="xbar"><b></b><button data-xclose>Close</button></div><div class="xlist"></div></div>'; document.body.appendChild(sheet);
      sheet.addEventListener("click", e => { if (e.target === sheet || e.target.closest("[data-xclose]")) { sheet.classList.remove("open"); return; } P.handle(e); }); }
    sheet.querySelector(".xbar b").textContent = title || "PYQ";
    sheet.querySelector(".xlist").innerHTML = ids.map(P.examHTML).join("");
    sheet.querySelector(".xbox").scrollTop = 0; sheet.classList.add("open");
  };
  P.handle = function (e) {
    const t = e.target.closest("[data-xo],[data-xs]"); if (!t) return false;
    const box = t.closest(".xq"), i = +box.dataset.xq, d = P.D[i];
    if (t.dataset.xo) { const k = +t.dataset.xo.split(":")[1]; box.classList.add("rev"); box.querySelectorAll(".xopt").forEach((b, j) => { b.classList.toggle("ok", j === d.a); b.classList.toggle("bad", j === k && k !== d.a); }); box.querySelector(".xshow").textContent = "Hide answer"; }
    else { const on = box.classList.toggle("rev"); const b = box.querySelectorAll(".xopt")[d.a]; if (b) b.classList.toggle("ok", on); t.textContent = on ? "Hide answer" : "Show answer"; }
    return true;
  };

  /* ---------- slide deck: Closest → transition card → Related. Drag with the finger, rubber-band at the ends, velocity-aware snap ---------- */
  const css2 = `.xdk{position:fixed;inset:0;z-index:70;background:rgba(8,7,6,.0);pointer-events:none;transition:background .32s ease}
  .xdk.open{background:rgba(8,7,6,.62);pointer-events:auto}
  .xdkin{position:absolute;inset:0;display:flex;flex-direction:column;transform:translateY(100%);transition:transform .42s cubic-bezier(.2,.9,.25,1)}
  .xdk.open .xdkin{transform:none}
  .xdkh{display:flex;align-items:center;gap:10px;padding:calc(12px + env(safe-area-inset-top)) 18px 8px;color:var(--t2,#A39C90);font-size:13.5px}
  .xdkh b{color:var(--t1,#F2EDE4);font-weight:600}.xdkh .sp{flex:1}.xdkh button{color:var(--amber,#E8A33D);font-size:15px;background:none;border:0}
  .xdots{display:flex;gap:4px;justify-content:center;padding:0 0 8px}.xdots i{width:5px;height:5px;border-radius:3px;background:#3a3732;transition:all .3s cubic-bezier(.2,.9,.25,1)}.xdots i.on{width:16px;background:var(--dc,#8fb4e8)}.xdots i.r{background:#4a3c22}.xdots i.r.on{background:var(--amber,#E8A33D)}.xdots i.gap{width:2px;background:transparent}
  .xvp{flex:1;position:relative;overflow:hidden;touch-action:pan-y}
  .xtr{position:absolute;inset:0;display:flex;will-change:transform}
  .xsl{flex:0 0 100%;height:100%;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:4px 14px 40px;box-sizing:border-box;will-change:transform,opacity;transform-origin:50% 40%}
  .xsl .xq{margin:0;box-shadow:inset 3px 0 0 var(--edge),0 10px 30px rgba(0,0,0,.35);background:linear-gradient(90deg,color-mix(in srgb,var(--edge) 9%,var(--card,#1B1A18)) 0,var(--card,#1B1A18) 26%)}
  .xsl.c{--edge:#8fb4e8}.xsl.r{--edge:var(--amber,#E8A33D)}
  .xkind{font-size:11.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--edge);margin:2px 2px 8px}
  .xtrans{height:100%;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:24px;gap:14px}
  .xtrans .ring{width:86px;height:86px;border-radius:50%;display:grid;place-items:center;font-family:var(--serif,Georgia,serif);font-size:26px;color:var(--t1,#F2EDE4);background:conic-gradient(#8fb4e8 calc(var(--p)*1%),#2c2a26 0);position:relative}
  .xtrans .ring::after{content:"";position:absolute;inset:7px;border-radius:50%;background:var(--bg,#121110)}.xtrans .ring span{position:relative;z-index:1}
  .xtrans h3{font-family:var(--serif,Georgia,serif);font-size:22px;margin:4px 0 0;color:var(--t1,#F2EDE4)}.xtrans p{margin:0;color:var(--t2,#A39C90);font-size:14.5px;max-width:300px}
  .xtrans button{margin-top:8px;border:.5px solid var(--amber,#E8A33D);color:var(--amber,#E8A33D);background:#2a2114;border-radius:22px;padding:10px 20px;font-size:15px}
  .xtrans .sw{font-size:12.5px;color:var(--t3,#6E685F);animation:xnudge 1.8s ease-in-out infinite}
  @keyframes xnudge{0%,100%{transform:translateX(0)}50%{transform:translateX(-8px)}}`;
  const st2 = document.createElement("style"); st2.textContent = css2; document.head.appendChild(st2);
  let dk = null;
  P.deck = function (L, startIdx) { // startIdx = index of the tapped question in L.direct.concat(L.related)
    const items = L.direct.map(i => ({i: i, kind: "c"})).concat(L.related.length ? [{t: 1}] : [], L.related.map(i => ({i: i, kind: "r"})));
    let k = startIdx < L.direct.length ? startIdx : startIdx + 1; // skip over the transition slot
    const score = {}; // closest: i -> right/wrong
    if (!dk) { dk = document.createElement("div"); dk.className = "xdk"; document.body.appendChild(dk); }
    const cl = L.direct.length, rl = L.related.length;
    const transHTML = () => { const done = Object.keys(score).length, ok = Object.values(score).filter(Boolean).length, pct = cl ? Math.round(100 * done / cl) : 100;
      return `<div class="xtrans"><div class="ring" style="--p:${pct}"><span>${done ? ok + "/" + done : "✓"}</span></div><h3>Closest PYQs done</h3>
      <p>${done ? `You got ${ok} of ${done} attempted. ` : ""}Now the related PYQs: ${rl} more questions UPSC asked around this news.</p><button data-xgo="1">Now related PYQs ›</button><div class="sw">or swipe ←</div></div>`; };
    const slide = (it, n) => it.t ? `<div class="xsl t" data-n="${n}">${transHTML()}</div>` :
      `<div class="xsl ${it.kind}" data-n="${n}"><div class="xkind">${it.kind === "c" ? "Closest PYQ · " + (L.direct.indexOf(it.i) + 1) + " of " + cl : "Related PYQ · " + (L.related.indexOf(it.i) + 1) + " of " + rl}</div>${P.examHTML(it.i)}</div>`;
    dk.innerHTML = `<div class="xdkin"><div class="xdkh"><span class="lbl"></span><span class="sp"></span><button data-xclose>Done</button></div><div class="xdots"></div><div class="xvp"><div class="xtr">${items.map(slide).join("")}</div></div></div>`;
    const vp = dk.querySelector(".xvp"), tr = dk.querySelector(".xtr"), sl = [...tr.children], dots = dk.querySelector(".xdots"), lbl = dk.querySelector(".lbl");
    dots.innerHTML = items.map(it => it.t ? '<i class="gap"></i>' : `<i class="${it.kind === "r" ? "r" : ""}"></i>`).join("");
    const di = [...dots.children];
    let W = vp.clientWidth || innerWidth, x = -k * W, anim = null;
    const paint = () => { // card depth: neighbours sit slightly smaller and dimmer; follows the finger continuously
      tr.style.transform = `translate3d(${x}px,0,0)`;
      const p = -x / W;
      sl.forEach((e, n) => { const d = Math.min(1, Math.abs(n - p)); e.style.transform = `scale(${1 - .05 * d}) rotate(${(n - p) * 1.2}deg)`; e.style.opacity = 1 - .45 * d; });
    };
    const label = () => { const it = items[k]; lbl.innerHTML = it.t ? "<b>Closest PYQs done</b>" : it.kind === "c" ? `<b>Closest PYQs</b> · ${L.direct.indexOf(it.i) + 1}/${cl}` : `<b>Related PYQs</b> · ${L.related.indexOf(it.i) + 1}/${rl}`;
      di.forEach((e, n) => e.classList.toggle("on", n === k)); if (it.t) sl[k].innerHTML = transHTML(); };
    const to = (n, v) => { // spring-like settle: duration from distance and release speed
      n = Math.max(0, Math.min(items.length - 1, n)); const tx = -n * W, dist = Math.abs(tx - x);
      const dur = Math.max(170, Math.min(420, dist / Math.max(.9, Math.abs(v || 0)) * 1.1));
      const x0 = x, t0 = performance.now(); cancelAnimationFrame(anim);
      const ease = t => 1 - Math.pow(1 - t, 3) * (1 - 0.6 * t * (1 - t)); // ease-out with a soft landing
      const step = now => { const t = Math.min(1, (now - t0) / dur); x = x0 + (tx - x0) * ease(t); paint(); if (t < 1) anim = requestAnimationFrame(step); else { x = tx; paint(); } };
      if (k !== n) { k = n; label(); sl[k].scrollTop = 0; }
      anim = requestAnimationFrame(step);
    };
    let sx = 0, sy = 0, sxv = 0, lock = 0, hist = [];
    vp.onpointerdown = e => { if (e.pointerType === "mouse" && e.button) return; sx = e.clientX; sy = e.clientY; sxv = x; lock = 0; hist = [[e.timeStamp, e.clientX]]; cancelAnimationFrame(anim); };
    vp.onpointermove = e => { if (!hist.length) return; const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!lock) { if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) { lock = 1; try { vp.setPointerCapture(e.pointerId); } catch (_) {} } else if (Math.abs(dy) > 8) { lock = -1; } }
      if (lock !== 1) return; e.preventDefault();
      let nx = sxv + dx; const min = -(items.length - 1) * W; if (nx > 0) nx = nx * .32; if (nx < min) nx = min + (nx - min) * .32; // rubber band
      x = nx; paint(); hist.push([e.timeStamp, e.clientX]); if (hist.length > 6) hist.shift(); };
    let dragAt = 0;
    const up = e => { if (!hist.length) return; const h = hist; hist = []; if (lock !== 1) return; dragAt = Date.now();
      const a = h[0], b = h[h.length - 1], v = (b[1] - a[1]) / Math.max(16, b[0] - a[0]); // px per ms
      const p = -x / W, base = Math.round(p); let n = base;
      if (v < -.35) n = Math.floor(p) + 1; else if (v > .35) n = Math.ceil(p) - 1;
      to(n, v); };
    vp.onpointerup = up; vp.onpointercancel = up;
    dk.onclick = e => { const t = e.target.closest("[data-xclose],[data-xgo],[data-xo],[data-xs]"); if (!t || Date.now() - dragAt < 350) return;
      if (t.dataset.xclose !== undefined) { close(); return; }
      if (t.dataset.xgo) { to(k + 1, -1); return; }
      const box = t.closest(".xq"), i = +box.dataset.xq;
      if (t.dataset.xo && L.direct.indexOf(i) >= 0 && score[i] === undefined) score[i] = +t.dataset.xo.split(":")[1] === P.D[i].a;
      P.handle(e); };
    const close = () => { dk.classList.remove("open"); removeEventListener("resize", rs); if (history.state && history.state.xdk) { P._skipPop = 1; history.back(); } };
    const rs = () => { W = vp.clientWidth; x = -k * W; paint(); };
    addEventListener("resize", rs);
    onpopstate_ = () => { if (dk.classList.contains("open")) { P._skipPop = 1; dk.classList.remove("open"); removeEventListener("resize", rs); } };
    try { history.pushState({xdk: 1}, ""); } catch (_) {}
    label(); paint(); void dk.offsetHeight; requestAnimationFrame(() => { W = vp.clientWidth || W; x = -k * W; paint(); dk.classList.add("open"); });
  };
  let onpopstate_ = null; addEventListener("popstate", () => { if (onpopstate_) onpopstate_(); });
  /* fill a current-affairs card pane: ↺year badges become tappable, and a "PYQs on this" strip is added */
  P.decorate = function (pane, c) {
    P.ready.then(() => {
      const L = P.link(c);
      pane.querySelectorAll(".rv").forEach(s => { const y = +(s.textContent.match(/\d{4}/) || [0])[0]; if (L.byYear[y] != null) s.dataset.xi = L.byYear[y]; });
      const box = pane.querySelector(".pyqs[data-card]"); if (!box) return;
      if (!L.direct.length) { box.innerHTML = ""; return; }
      const chip = (i, cls, n) => `<button class="pchip ${cls}" data-xd="${n}"><b>${P.D[i].y}</b>${esc(P.gist(i))}</button>`;
      box.innerHTML = `<div class="lab2">CLOSEST PYQs · tap to attempt</div><div class="chips2">${L.direct.map((i, n) => chip(i, "d", n)).join("")}</div>` +
        (L.related.length ? `<div class="lab2">RELATED PYQs</div><div class="chips2">${L.related.map((i, n) => chip(i, "", L.direct.length + n)).join("")}</div>` : "") +
        `<div class="lab2"><button class="pchip" data-xall="${esc(c.id)}">Attempt all ${L.direct.length + L.related.length} in exam layout ›</button></div>`;
      box._link = L;
    });
  };
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-xi],[data-xall],[data-xd]"); if (!t || (sheet && sheet.contains(t)) || (dk && dk.contains(t))) return;
    e.stopPropagation(); e.preventDefault();
    P.ready.then(() => {
      if (t.dataset.xd !== undefined) { P.deck(t.closest(".pyqs")._link, +t.dataset.xd); return; }
      if (t.dataset.xall) { const L = t.closest(".pyqs")._link; P.open(L.direct.concat(L.related), "PYQs on this card"); }
      else P.open([+t.dataset.xi], "UPSC CSE " + P.D[+t.dataset.xi].y);
    });
  }, true);
})();
