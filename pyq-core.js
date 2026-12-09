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
  const AMBIG = new Set(["craft", "sampl", "support", "hit", "crew", "case", "rise", "round", "seven", "day"]); // words with a different everyday sense in PYQs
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
  P._counts = s => counts(s);
  const VK = "pyq.veto2"; let VETO = {}; try { localStorage.removeItem("pyq.veto"); VETO = JSON.parse(localStorage.getItem(VK) || "{}"); } catch (_) {} // old long-press removals wiped 9 Dec; removal now = "Remove" button inside the PYQ
  const vetoOf = id => VETO[id] || [];
  P.unveto = function (cardId, qid) { VETO[cardId] = (VETO[cardId] || []).filter(x => x !== qid); try { localStorage.setItem(VK, JSON.stringify(VETO)); } catch (_) {} revCache = null; };
  P.veto = function (cardId, qid) { (VETO[cardId] = VETO[cardId] || []).push(qid); try { localStorage.setItem(VK, JSON.stringify(VETO)); } catch (_) {} revCache = null; };
  let docs = [], df = {}, N = 1, bdf = {}, avgLen = 1;
  P.ready = fetch("data/pyq/all.json").then(r => r.json()).then(D => {
    P.D = D; N = D.length;
    docs = D.map(d => { const full = d.q + " " + d.o.join(" "); const t = new Set(counts(full).keys()); t.forEach(w => df[w] = (df[w] || 0) + 1);
      const m = counts(full); counts(d.f.concat(d.w).join(" ")).forEach((n, w) => m.set(w, (m.get(w) || 0) + n * .7)); // answer facts enrich the question
      let len = 0; m.forEach(v => len += v); return [t, bigrams(full), m, len]; });
    docs.forEach(x => x[2].forEach((_, w) => bdf[w] = (bdf[w] || 0) + 1)); avgLen = docs.reduce((a, x) => a + x[3], 0) / N;
    return P;
  });

  /* current-affairs card -> PYQs. head = headline + tag subject; body = facts + traps. */
  let ID2I = null;
  P.link = function (c, nDirect, nRel) {
    nDirect = nDirect || 4; nRel = nRel || 12;
    if (/^none$/i.test(String(c.links || '').trim())) return {direct: [], related: [], byYear: {}, checked: true};
    if (c.links && /FQ-/.test(c.links)) { // checked by the night writer + verifier (Cards column "links")
      if (!ID2I) { ID2I = {}; P.D.forEach((d, i) => ID2I[d.id] = i); }
      const veto = vetoOf(c.id), pick = k => ((String(c.links).match(new RegExp(k + ":([^|]*)")) || [0, ""])[1].match(/FQ-\d{4}-\d{3}/g) || []).filter(id => ID2I[id] != null && veto.indexOf(id) < 0).map(id => ID2I[id]);
      const d = pick("D"), r = pick("R"), byYear = {}; d.concat(r).forEach(i => { if (byYear[P.D[i].y] == null) byYear[P.D[i].y] = i; });
      return {direct: d, related: r, byYear: byYear, checked: true};
    }
    const head = String(c.headline || "") + " " + String(c.tag || "").replace(/^[^·]*·\s*/, "");
    const body = String(c.facts || "") + " " + String(c.traps || "") + " " + String(c.depth_traps || "");
    // BM25 over question + options + answer facts. Query = headline/tag x3, the card's ++key terms++ x2, all card text x1; rare headline words count double
    const h = counts(head), keyT = counts((body.match(/\+\+([^+]+)\+\+/g) || []).join(" ").replace(/\+/g, " ")), q = new Map();
    const add = (m, wt) => m.forEach((n, t) => q.set(t, (q.get(t) || 0) + n * wt));
    add(h, 3); add(keyT, 2); add(counts(body), 1);
    const idf = t => Math.log(1 + (N - bdf[t] + .5) / (bdf[t] + .5));
    let res = docs.map(([, , m, len], i) => { let sc = 0;
      q.forEach((qw, t) => { const f = m.get(t); if (!f || !bdf[t]) return; const boost = h.has(t) && bdf[t] <= 5 ? 2 : 1;
        sc += Math.min(qw, 4) * boost * idf(t) * f * 2.2 / (f + 1.2 * (.25 + .75 * len / avgLen)); });
      return {i: i, s: sc}; }).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
    const top0 = res.length ? res[0].s : 0;
    res.forEach(x => x.must = x.s >= .55 * top0);
    if (top0 < 45) res = []; // nothing in UPSC's papers really matches this card
    const phr = (body.match(/\+\+([^+]+)\+\+/g) || []).map(x => x.replace(/\+/g, "").toLowerCase().trim()).filter(x => x.length >= 4 && !/^\d/.test(x));
    const rareH = [...h.keys()].filter(t => bdf[t] && bdf[t] <= 3);
    const bw = [...counts(body).entries()].filter(([t, n]) => n >= 2 && bdf[t] && bdf[t] <= 3 && !AMBIG.has(t)).map(e => e[0]);
    const kw = [...keyT.keys()].filter(t => bdf[t] && bdf[t] <= 8 && !WEAK.has(t) && !AMBIG.has(t)), hw = [...h.keys()].filter(t => bdf[t] && bdf[t] <= 25 && !WEAK.has(t) && !AMBIG.has(t) && (q.get(t) || 0) >= 6);
    const sure = i => { const d = P.D[i], txt = (d.q + " " + d.o.join(" ") + " " + d.f.join(" ")).toLowerCase(), m = docs[i][2];
      return phr.some(p => txt.includes(p)) || rareH.some(t => m.has(t) && !AMBIG.has(t)) || kw.some(t => m.has(t)) || hw.some(t => m.has(t)) || bw.some(t => m.has(t)); };
    const veto = vetoOf(c.id), ok = i => veto.indexOf(P.D[i].id) < 0 && sure(i);
    const dres = res.filter(x => ok(x.i) && x.s >= .55 * top0).slice(0, nDirect), direct = dres.map(x => x.i);
    // RELATED = other PYQs in the micro-topics of the strong closest PYQs (teacher-level grouping), plus word matches on the card's MAIN word
    const T = {}, topS = dres.length ? dres[0].s : 0;
    const ALLY = {"Environment": ["Environment", "Geography", "Agriculture", "Science & Tech"], "Geography": ["Geography", "Environment", "Agriculture"], "Agriculture": ["Agriculture", "Economy", "Geography", "Environment"],
      "Economy": ["Economy", "Agriculture"], "Polity": ["Polity", "Society & Security"], "History & Culture": ["History & Culture"], "Science & Tech": ["Science & Tech", "Environment", "Society & Security"],
      "International Relations": ["International Relations", "Economy", "Society & Security"], "Society & Security": ["Society & Security", "Polity", "Science & Tech", "International Relations"]};
    const cs0 = String(c.subject || ""), csub = /Environment/.test(cs0) ? "Environment" : /Polity/.test(cs0) ? "Polity" : /Society|Security/.test(cs0) ? "Society & Security" : cs0;
    const allow = ALLY[csub]; // a topic counts only if its question sits in the card's subject family (Diving Support Craft must not pull Swadeshi crafts)
    dres.forEach((x, r) => { if (x.s >= 0.6 * topS && (!allow || allow.indexOf(P.D[x.i].s) >= 0)) (P.D[x.i].tt || []).forEach(t => T[t] = (T[t] || 0) + (nDirect - r)); });
    const cand = new Map();
    const bs = new Map(res.map(x => [x.i, x.s]));
    const okV = i => veto.indexOf(P.D[i].id) < 0 && direct.length > 0;
    P.D.forEach((d, i) => { if (direct.indexOf(i) >= 0 || !okV(i) || (bs.get(i) || 0) < .1 * top0) return; let s = 0; (d.tt || []).forEach(t => { if (T[t]) s += T[t]; }); if (s) cand.set(i, s * 10 + 10 * (bs.get(i) || 0) / (top0 || 1)); }); // same topic AND shares words with this card
    res.forEach(x => { if (direct.length && x.s >= .4 * top0 && direct.indexOf(x.i) < 0 && ok(x.i)) cand.set(x.i, (cand.get(x.i) || 0) + 8 + 10 * x.s / (top0 || 1)); });
    const related = [...cand.entries()].sort((a, b) => b[1] - a[1] || P.D[b[0]].y - P.D[a[0]].y).slice(0, nRel).map(e => e[0]);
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
    return `<div class="xq" data-xq="${i}"><div class="xmeta"><span class="xyr">UPSC CSE <b>${d.y}</b></span><span>·</span><span class="xtp">${esc(d.t)}</span>${d.p ? '<span class="xpara">paraphrased</span>' : ""}</div>
      <div class="xstem"><div class="xqn">Q.${d.n}</div><div class="xqb">${P.stemHTML(d.q)}</div></div>
      ${d.o.map((o, k) => `<button class="xopt" data-xo="${i}:${k}"><i>(${"abcd"[k]})</i><span>${esc(o)}</span></button>`).join("")}
      <div class="xans"><b>Answer: (${"abcd"[d.a] || "?"})</b> ${esc(d.o[d.a] || "")}
        ${d.f.length ? `<h4>Correct facts</h4><ul>${d.f.map(f => "<li>" + esc(f) + "</li>").join("")}</ul>` : ""}
        ${d.w.length ? `<h4 class="w">Wrong statements, corrected</h4><ul>${d.w.map(f => "<li>" + esc(f) + "</li>").join("")}</ul>` : ""}</div>
      <button class="xshow" data-xs="${i}">Show answer</button></div>`;
  };
  /* bottom sheet for one or more questions (used by the cards app) */
  const css = `.xsheet{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.55);display:none}.xsheet.open{display:block}
  .xrm{display:block;margin:22px auto 6px;background:none;border:.5px solid var(--line,#2C2A26);border-radius:14px;padding:8px 14px;font-size:13px;color:var(--t3,#6E685F)}.xrm b{color:var(--red,#E8615A);font-weight:600;margin-left:4px}
  .xbox{position:absolute;left:0;right:0;bottom:0;max-height:92vh;overflow:auto;background:var(--bg);border-radius:18px 18px 0 0;padding:10px 16px calc(24px + env(safe-area-inset-bottom));border-top:.5px solid var(--line,#2C2A26)}
  .xbar{display:flex;align-items:center;gap:10px;position:sticky;top:-10px;background:var(--bg,#121110);padding:8px 0 10px;z-index:1}.xbar b{flex:1;font-size:15px}.xbar button{font-size:15px;color:var(--amber,#E8A33D);background:none;border:0}
  .xq{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px 16px 14px;margin-bottom:14px;color:var(--t1)}
  .xmeta{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--t3);margin-bottom:10px;white-space:nowrap;overflow:hidden}
  .xyr{font-weight:600;color:var(--t2);letter-spacing:.02em}.xyr b{color:var(--t1);font-weight:700}.xtp{overflow:hidden;text-overflow:ellipsis;min-width:0}.xpara{flex:none;font-size:11px;border:1px solid var(--line);border-radius:6px;padding:0 5px;color:var(--t3)}
  .xstem{display:flex;gap:8px;font-family:var(--serif,Georgia,serif);font-size:16.5px;line-height:1.6}.xqn{font-weight:700;color:var(--t2);flex:none}.xqb{flex:1;min-width:0}.xqb p{margin:0 0 8px}
  .xqb .st{display:flex;gap:8px;margin:0 0 6px;padding-left:2px}.xqb .st>span{flex:none;min-width:22px;color:var(--t2)}
  .xqb table{border-collapse:collapse;width:100%;margin:6px 0 10px;font-size:15px}.xqb td,.xqb th{border:1px solid var(--line);padding:7px 9px;text-align:left;vertical-align:top}.xqb th{color:var(--t2);background:var(--raised)}.xqb td.n{width:34px;color:var(--t2)}
  .xopt{display:flex;gap:12px;width:100%;text-align:left;border:1px solid var(--line);border-radius:12px;padding:11px 12px;margin-top:8px;font-family:var(--serif,Georgia,serif);font-size:15.5px;color:var(--t1);background:var(--card);transition:background .2s,border-color .2s}
  .xopt i{font-style:normal;min-width:26px;color:var(--t2)}.xopt.ok{border-color:var(--green);background:var(--greenbg,rgba(95,179,138,.14))}.xopt.ok i{color:var(--green);font-weight:700}.xopt.bad{border-color:var(--red);background:var(--bannerbg,rgba(232,97,90,.12))}
  .xans{display:none;margin-top:12px;border-top:1px solid var(--line);padding-top:10px;font-size:14.5px;line-height:1.5}.xq.rev .xans{display:block}.xans>b{color:var(--green)}
  .xans h4{margin:10px 0 4px;font-size:11.5px;letter-spacing:.08em;color:var(--green);text-transform:uppercase}.xans h4.w{color:var(--red)}.xans ul{margin:0;padding-left:18px}.xans li{margin:3px 0}
  .xshow{margin-top:10px;color:var(--t2,#A39C90);font-size:13.5px;background:none;border:0}
  .pyqs{margin:6px 0 4px}.pyqs .lab2{font-size:12px;color:var(--t3,#6E685F);margin:8px 0 4px;letter-spacing:.04em}.pyqs .chips2{display:flex;flex-wrap:wrap;gap:6px}
  .pchip{border:.5px solid var(--line,#2C2A26);background:var(--card,#1B1A18);color:var(--t2,#A39C90);border-radius:14px;padding:5px 10px;font-size:13px;text-align:left}.pchip b{color:var(--t1);font-weight:700;margin-right:5px}  .pchip.veto{border-color:var(--red);color:var(--red)}.pchip{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
  .pchip.d{border-color:var(--amber,#E8A33D);color:var(--t1,#F2EDE4)}
  .rv[data-xi]{cursor:pointer;text-decoration:underline dotted}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  let sheet = null;
  P.open = function (ids, title) {
    if (!sheet) { sheet = document.createElement("div"); sheet.className = "xsheet"; sheet.innerHTML = '<div class="xbox"><div class="xbar"><b></b><button data-xclose>Close</button></div><div class="xlist"></div></div>'; document.body.appendChild(sheet);
      sheet.addEventListener("click", e => { if (e.target === sheet || e.target.closest("[data-xclose]")) { sheet.classList.remove("open"); P._sheetOpen = 0; if (history.state && history.state.xsh) { P._skipPop = 1; history.back(); } return; } P.handle(e); }); }
    sheet.querySelector(".xbar b").textContent = title || "PYQ";
    sheet.querySelector(".xlist").innerHTML = ids.map(P.examHTML).join("");
    sheet.querySelector(".xbox").scrollTop = 0; sheet.classList.add("open"); P._sheetOpen = 1; try { history.pushState({xsh: 1}, ""); } catch (_) {}
  };
  P.handle = function (e) {
    const t = e.target.closest("[data-xo],[data-xs]"); if (!t) return false;
    const box = t.closest(".xq"), i = +box.dataset.xq, d = P.D[i];
    if (t.dataset.xo) { const k = +t.dataset.xo.split(":")[1]; box.classList.add("rev"); box.querySelectorAll(".xopt").forEach((b, j) => { b.classList.toggle("ok", j === d.a); b.classList.toggle("bad", j === k && k !== d.a); }); box.querySelector(".xshow").textContent = "Hide answer"; }
    else { const on = box.classList.toggle("rev"); const b = box.querySelectorAll(".xopt")[d.a]; if (b) b.classList.toggle("ok", on); t.textContent = on ? "Hide answer" : "Show answer"; }
    return true;
  };

  /* ---------- slide deck: Closest → summary → Related. Opaque full screen; the track only translates (GPU); release snaps with a CSS spring curve ---------- */
  const css2 = `.xdk{position:fixed;inset:0;z-index:70;background:var(--bg);display:flex;flex-direction:column;transform:translate3d(0,100%,0);transition:transform .38s cubic-bezier(.32,.72,0,1);visibility:hidden}
  .xdk.open{transform:none;visibility:visible}
  .xdkh{display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top)) 18px 6px;font-size:13.5px;color:var(--t2);border-bottom:1px solid var(--line);background:var(--bg)}
  .xdkh .lbl{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.xdkh .lbl b{color:var(--t1);font-weight:600}
  .xdkh button{color:var(--amber);font-size:15px;background:none;border:0;padding:6px 0 6px 10px}
  .xbar2{height:3px;background:var(--line);border-radius:2px;margin:8px 18px 0;overflow:hidden}.xbar2 i{display:block;height:100%;background:var(--t2);border-radius:2px;transition:width .35s cubic-bezier(.32,.72,0,1)}
  .xvp{flex:1;position:relative;overflow:hidden}
  .xtr{position:absolute;top:0;bottom:0;left:0;display:flex;will-change:transform;backface-visibility:hidden}
  .xsl{height:100%;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:14px 16px calc(28px + env(safe-area-inset-bottom));box-sizing:border-box}
  .xsl .xq{margin:0;box-shadow:0 1px 2px var(--shadow,rgba(0,0,0,.25))}
  .xkind{font-size:11.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--t3);margin:0 2px 10px}
  .xsum{min-height:100%;display:flex;flex-direction:column;justify-content:center;padding:0 10px}
  .xsum .k{font-size:11.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--t3)}
  .xsum .big{font-family:var(--serif,Georgia,serif);font-size:44px;line-height:1.1;color:var(--t1);margin:10px 0 4px}.xsum .big small{font-size:18px;color:var(--t2)}
  .xsum .sub{color:var(--t2);font-size:15px;margin-bottom:28px}
  .xsum .nx{border:1px solid var(--line);background:var(--card);border-radius:16px;padding:16px;text-align:left;width:100%;color:var(--t1)}
  .xsum .nx b{display:block;font-family:var(--serif,Georgia,serif);font-size:19px;margin-bottom:4px}.xsum .nx span{color:var(--t2);font-size:14px}.xsum .nx em{float:right;font-style:normal;color:var(--amber);font-size:22px;line-height:1}`;
  const st2 = document.createElement("style"); st2.textContent = css2; document.head.appendChild(st2);
  let dk = null;
  P.deck = function (L, startIdx) {
    const items = L.direct.map(i => ({i: i, kind: "c"})).concat(L.related.length ? [{t: 1}] : [], L.related.map(i => ({i: i, kind: "r"})));
    let k = startIdx < L.direct.length ? startIdx : startIdx + 1;
    const score = {}, cl = L.direct.length, rl = L.related.length;
    if (!dk) { dk = document.createElement("div"); dk.className = "xdk"; document.body.appendChild(dk); }
    const sumHTML = () => { const done = Object.keys(score).length, ok = Object.values(score).filter(Boolean).length;
      return `<div class="xsum"><div class="k">Closest PYQs · complete</div>
        <div class="big">${done ? ok + `<small> / ${done} correct</small>` : cl + `<small> questions seen</small>`}</div>
        <div class="sub">${done < cl ? (cl - done) + " not attempted · swipe back to try" : "All attempted"}</div>
        <button class="nx" data-xgo="1"><em>›</em><b>Related PYQs</b><span>${rl} more questions UPSC asked around this topic</span></button></div>`; };
    const slide = (it, n) => `<div class="xsl" data-n="${n}">` + (it.t ? sumHTML() :
      `<div class="xkind">${it.kind === "c" ? "Closest PYQ · " + (L.direct.indexOf(it.i) + 1) + " of " + cl : "Related PYQ · " + (L.related.indexOf(it.i) + 1) + " of " + rl}</div>${P.examHTML(it.i)}` + (L._card ? `<button class="xrm" data-xrm="${it.i}">Not related to this card? <b>Remove</b></button>` : "")) + `</div>`;
    dk.innerHTML = `<div class="xdkh"><span class="lbl"></span><button data-xclose>Done</button></div><div class="xbar2"><i></i></div><div class="xvp"><div class="xtr">${items.map(slide).join("")}</div></div>`;
    const vp = dk.querySelector(".xvp"), tr = dk.querySelector(".xtr"), sl = [...tr.children], lbl = dk.querySelector(".lbl"), bar = dk.querySelector(".xbar2 i");
    const GAP = 12; let W = 0, x = 0;
    const size = () => { W = vp.clientWidth || innerWidth; tr.style.width = (items.length * (W + GAP)) + "px"; sl.forEach(e => { e.style.width = W + "px"; e.style.marginRight = GAP + "px"; }); };
    const set = (px, ms) => { x = px; tr.style.transition = ms ? `transform ${ms}ms cubic-bezier(.25,1,.5,1)` : "none"; tr.style.transform = `translate3d(${px}px,0,0)`; };
    const label = () => { const it = items[k];
      lbl.innerHTML = it.t ? "<b>Closest PYQs</b> · complete" : it.kind === "c" ? `<b>Closest PYQs</b> · ${L.direct.indexOf(it.i) + 1} of ${cl}` : `<b>Related PYQs</b> · ${L.related.indexOf(it.i) + 1} of ${rl}`;
      bar.style.width = ((k + 1) / items.length * 100) + "%"; if (it.t) sl[k].innerHTML = sumHTML(); };
    const to = (n, v) => { n = Math.max(0, Math.min(items.length - 1, n)); const tx = -n * (W + GAP);
      const ms = Math.round(Math.max(220, Math.min(460, Math.abs(tx - x) / Math.max(1.1, Math.abs(v || 0)) * 1.15)));
      if (n !== k) { k = n; label(); } set(tx, ms); };
    // gestures: decide direction once, then the page follows the finger 1:1 (rubber band at the ends)
    let sx = 0, sy = 0, x0 = 0, lock = 0, hist = [], dragAt = 0, down = false;
    vp.addEventListener("touchstart", e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; x0 = x; lock = 0; down = true; hist = [[e.timeStamp, t.clientX]]; }, {passive: true});
    vp.addEventListener("touchmove", e => { if (!down) return; const t = e.touches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (!lock) { if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) lock = 1; else if (Math.abs(dy) > 6) lock = -1; }
      if (lock !== 1) return; e.preventDefault();
      let nx = x0 + dx; const min = -(items.length - 1) * (W + GAP); if (nx > 0) nx *= .3; else if (nx < min) nx = min + (nx - min) * .3;
      set(nx, 0); hist.push([e.timeStamp, t.clientX]); if (hist.length > 5) hist.shift(); }, {passive: false});
    const end = () => { if (!down) return; down = false; if (lock !== 1) return; dragAt = Date.now();
      const a = hist[0], b = hist[hist.length - 1], v = (b[1] - a[1]) / Math.max(12, b[0] - a[0]);
      const p = -x / (W + GAP); let n = Math.round(p); if (v < -.3) n = Math.ceil(p - .05); else if (v > .3) n = Math.floor(p + .05);
      n = Math.max(k - 1, Math.min(k + 1, n)); to(n, v); };
    vp.addEventListener("touchend", end, {passive: true}); vp.addEventListener("touchcancel", end, {passive: true});
    dk.onclick = e => { const t = e.target.closest("[data-xclose],[data-xgo],[data-xo],[data-xs],[data-xrm]"); if (!t || Date.now() - dragAt < 300) return;
      if (t.dataset.xrm) { const qid = P.D[+t.dataset.xrm].id, box = L._box; P.veto(L._card, qid); if (navigator.vibrate) try { navigator.vibrate(12); } catch (_) {} close(); if (box) { P.redecorate(box); undoToast(box, L._card, qid); } return; }
      if (t.dataset.xclose !== undefined) { close(); return; }
      if (t.dataset.xgo) { to(k + 1, -1.5); return; }
      const box = t.closest(".xq"), i = +box.dataset.xq;
      if (t.dataset.xo && L.direct.indexOf(i) >= 0 && score[i] === undefined) score[i] = +t.dataset.xo.split(":")[1] === P.D[i].a;
      P.handle(e); };
    const hide = () => { dk.classList.remove("open"); P._deckOpen = 0; removeEventListener("resize", rs); };
    const close = () => { hide(); if (history.state && history.state.xdk) { P._skipPop = 1; history.back(); } };
    const rs = () => { size(); set(-k * (W + GAP), 0); };
    addEventListener("resize", rs);
    onpopstate_ = () => { if (P._deckOpen) { P._popAt = Date.now(); hide(); } };
    try { history.pushState({xdk: 1}, ""); } catch (_) {}
    P._deckOpen = 1; size(); label(); set(-k * (W + GAP), 0);
    void dk.offsetHeight; requestAnimationFrame(() => dk.classList.add("open"));
  };
  let onpopstate_ = null; addEventListener("popstate", () => { if (P._deckOpen && onpopstate_) onpopstate_(); else if (P._sheetOpen && sheet) { P._popAt = Date.now(); P._sheetOpen = 0; sheet.classList.remove("open"); } });
  /* fill a current-affairs card pane: ↺year badges become tappable, and a "PYQs on this" strip is added */
  P.redecorate = function (box) { if (box._cardObj) P.decorate(box.closest('.pane') || document, box._cardObj); };
  P.decorate = function (pane, c) {
    P.ready.then(() => {
      const L = P.link(c);
      // every "PYQ <year>" badge -> the question of that year that best matches the bullet it ends (its own sentence decides)
      pane.querySelectorAll(".rv").forEach(sp => { const y = +(sp.textContent.match(/\d{4}/) || [0])[0]; const li = sp.closest("li") || sp.parentNode;
        const q = counts((li ? li.textContent : "") + " " + (c.headline || "")); let best = -1, bs = 0;
        P.D.forEach((d, i) => { if (d.y !== y) return; let sc = 0; q.forEach((tf, t) => { if (docs[i][0].has(t) && df[t] <= 120) sc += Math.log(N / df[t]); }); if (sc > bs) { bs = sc; best = i; } });
        if (best < 0 && L.byYear[y] != null) best = L.byYear[y];
        if (best >= 0) sp.dataset.xi = best; });
      const box = pane.querySelector(".pyqs[data-card]"); if (!box) return;
      if (!L.direct.length) { box.innerHTML = '<div class="lab2">' + (L.checked ? "No past UPSC question on this topic (checked)" : "No PYQ closely matches this news yet") + '</div>'; return; }
      const chip = (i, cls, n) => `<button class="pchip ${cls}" data-xd="${n}" data-q="${P.D[i].id}"><b>${P.D[i].y}</b>${esc(P.gist(i))}</button>`;
      box.innerHTML = `<div class="lab2">CLOSEST PYQs${L.checked ? " · checked" : ""} · tap to attempt</div><div class="chips2">${L.direct.map((i, n) => chip(i, "d", n)).join("")}</div>` +
        (L.related.length ? `<div class="lab2">RELATED PYQs</div><div class="chips2">${L.related.map((i, n) => chip(i, "", L.direct.length + n)).join("")}</div>` : "") +
        `<div class="lab2"><button class="pchip" data-xall="${esc(c.id)}">Attempt all ${L.direct.length + L.related.length} in exam layout ›</button></div>`;
      box._link = L; box._card = c.id; box._cardObj = c; L._card = c.id; L._box = box;
    });
  };
  /* (long-press removal retired; long-press = one-hand pointer everywhere) */
  let lpT = null, lpFired = 0, toast = null;
  const undoToast = (box, cardId, qid) => {
    if (!toast) { toast = document.createElement("div"); toast.style.cssText = "position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:80;background:var(--toastbg,#2e2b25);color:#F5F1E8;border-radius:22px;padding:10px 16px;font-size:14px;display:flex;gap:16px;align-items:center;box-shadow:0 6px 24px rgba(0,0,0,.3);transition:opacity .2s"; document.body.appendChild(toast); }
    toast.innerHTML = 'Removed from this card <button style="color:#E8A33D;background:none;border:0;font-size:14px;font-weight:600">Undo</button>'; toast.style.opacity = 1; toast.style.display = "flex";
    toast.querySelector("button").onclick = () => { P.unveto(cardId, qid); toast.style.display = "none"; P.redecorate(box); };
    clearTimeout(toast._t); toast._t = setTimeout(() => { toast.style.opacity = 0; setTimeout(() => toast.style.display = "none", 200); }, 4000);
  };
  document.addEventListener("contextmenu", e => { if (e.target.closest(".pyqs .pchip")) e.preventDefault(); }, true);
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-xi],[data-xall],[data-xd]"); if (!t || (sheet && sheet.contains(t)) || (dk && dk.contains(t))) return;
    e.stopPropagation(); e.preventDefault();
    if (Date.now() - lpFired < 700) return; // the release of a long-press is not a tap // the release of the long-press itself
    P.ready.then(() => {
      if (t.dataset.xd !== undefined) { P.deck(t.closest(".pyqs")._link, +t.dataset.xd); return; }
      if (t.dataset.xall) { const L = t.closest(".pyqs")._link; P.open(L.direct.concat(L.related), "PYQs on this card"); }
      else P.open([+t.dataset.xi], "UPSC CSE " + P.D[+t.dataset.xi].y);
    });
  }, true);
})();
