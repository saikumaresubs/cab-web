/* CAB tab bar v2 — "finger through water".
   A soft amber pill lives inside the bar. Its two edges are separate springs: the leading edge runs ahead,
   the trailing edge follows, so the pill stretches like a drop of water and pulls itself back together.
   Drag: the pill tracks the finger every frame (pointer capture), labels light up by distance, release snaps with the finger's speed.
   No bubble, no notch. Reduced motion = instant. */
(function () {
  "use strict";
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const css = `
  nav.tabs{position:fixed!important;left:14px!important;right:14px!important;bottom:calc(10px + env(safe-area-inset-bottom))!important;height:60px;padding:0!important;border:0!important;
    background:var(--ink)!important;border-radius:22px;box-shadow:0 10px 30px rgba(0,0,0,.22),0 1px 3px rgba(0,0,0,.2);z-index:9;display:block!important;max-width:520px;margin:0 auto;
    touch-action:none;user-select:none;-webkit-user-select:none;transition:transform .45s cubic-bezier(.32,.72,0,1)}
  nav.tabs .drop{position:absolute;top:7px;bottom:7px;left:0;width:10px;border-radius:16px;background:var(--dropbg);will-change:transform,width;transform-origin:50% 50%}
  nav.tabs .drop i{position:absolute;left:14px;right:14px;bottom:5px;height:2px;border-radius:1px;background:rgba(127,120,108,.25);overflow:hidden}
  nav.tabs .drop i b{display:block;height:100%;width:0;background:var(--amber);transition:width .6s cubic-bezier(.32,.72,0,1)}
  nav.tabs .row{position:absolute;inset:0;display:flex}
  nav.tabs .row button{flex:1;min-width:0!important;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;background:none;border:0;padding:0;
    color:var(--inkfg);font:600 11px/1 var(--sans);letter-spacing:.02em;-webkit-tap-highlight-color:transparent}
  nav.tabs .row button svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;will-change:transform}
  .cpad{position:fixed;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;z-index:99;pointer-events:none;border:2.5px solid var(--amber);background:rgba(232,163,61,.18);box-shadow:0 0 0 6px rgba(232,163,61,.12);opacity:0;transition:opacity .15s,width .12s,height .12s,margin .12s;will-change:transform}
  .cpad.on{opacity:1}.cpad.wait{animation:cpw 1.2s ease-in-out infinite}@keyframes cpw{50%{box-shadow:0 0 0 12px rgba(232,163,61,.08)}}.cpad.press{width:22px;height:22px;margin:-11px 0 0 -11px;background:rgba(232,163,61,.45)}
  .cpad-hl{outline:2px solid var(--amber)!important;outline-offset:2px;border-radius:8px}
  nav.tabs.mini{transform:translateY(14px) scale(.9)}
  :root{--ink:#1f1d19;--inkfg:#bdb5a6;--dropbg:rgba(232,163,61,.16)}
  [data-theme="light"]{--ink:#24211c;--inkfg:#c2baab;--dropbg:rgba(232,163,61,.2)}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  const N = window.NAV = {};
  let el, drop, bar, btns = [], items = [], cur = -1, raf = 0, prog = {};
  let L = 0, R = 0, vL = 0, vR = 0, tL = 0, tR = 0, dragging = false;
  const amber = [232, 163, 61], mix = (a, b, k) => Math.round(a + (b - a) * k);
  function build(nav, list) {
    el = nav; items = list;
    const half = Math.ceil(list.length / 2), tb = ([k, l, ic]) => `<button data-tab="${k}" aria-label="${l}">${ic}<span>${l}</span></button>`;
    nav.innerHTML = `<div class="drop"><i><b></b></i></div><div class="row">${list.map(tb).join("")}</div>`;
    drop = nav.querySelector(".drop"); bar = drop.querySelector("b"); btns = [...nav.querySelectorAll(".row button[data-tab]")]; bind();
  }
  const slot = i => { const r = el.getBoundingClientRect(), q = btns[i].getBoundingClientRect(), pad = 6; return [q.left - r.left + pad, q.right - r.left - pad]; };
  function paint() {
    const s = slot(Math.max(0, cur)), rest = s[1] - s[0], w = Math.max(24, R - L), stretch = Math.max(0, w / rest - 1);
    drop.style.width = w + "px"; drop.style.transform = `translate3d(${L}px,0,0) scaleY(${1 - Math.min(.22, stretch * .28)})`;
    const c = (L + R) / 2;
    btns.forEach((b, j) => { const [a, z] = slot(j), m = (a + z) / 2, k = 1 - Math.min(1, Math.abs(m - c) / ((z - a) * .9));
      b.style.color = k > .02 ? `rgb(${mix(189, amber[0], k)},${mix(181, amber[1], k)},${mix(166, amber[2], k)})` : "";
      if (b.firstElementChild) b.firstElementChild.style.transform = `translateY(${-2 * k}px) scale(${1 + .08 * k})`; });
  }
  function loop() { // leading edge stiffer than the trailing edge: stretch, then pull back together
    const dir = Math.sign((tL + tR) / 2 - (L + R) / 2), kLead = 520, kTrail = 230, dLead = 2 * Math.sqrt(kLead) * .78, dTrail = 2 * Math.sqrt(kTrail) * .82, dt = 1 / 60;
    const kl = dir < 0 ? kLead : kTrail, kr = dir > 0 ? kLead : kTrail, dl = dir < 0 ? dLead : dTrail, dr = dir > 0 ? dLead : dTrail;
    vL += (-kl * (L - tL) - dl * vL) * dt; L += vL * dt; vR += (-kr * (R - tR) - dr * vR) * dt; R += vR * dt; paint();
    if (!dragging && Math.abs(L - tL) < .3 && Math.abs(R - tR) < .3 && Math.abs(vL) + Math.abs(vR) < 6) { L = tL; R = tR; vL = vR = 0; paint(); raf = 0; return; }
    raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
  function moveTo(i, instant) { [tL, tR] = slot(i); if (instant || RM) { L = tL; R = tR; vL = vR = 0; paint(); } else kick(); ring(); }
  function ring() { const k = items[cur] && items[cur][0], p = prog[k]; bar.parentNode.style.opacity = p && p[1] ? 1 : 0; bar.style.width = (p && p[1] ? Math.min(1, p[0] / p[1]) * 100 : 0) + "%"; }

  N.render = function (nav, list, sel) {
    if (el !== nav || !btns.length || !nav.querySelector(".drop")) { build(nav, list); cur = -1; }
    const i = Math.max(0, list.findIndex(t => t[0] === sel));
    if (i === cur) { ring(); return; }
    const first = cur < 0; cur = i; moveTo(i, first);
  };
  N.go = function (key, fn) { fn(); };
  N.progress = function (p) { Object.assign(prog, p); if (bar) ring(); };
  N.pyqWeek = function () { try { const d = JSON.parse(localStorage.getItem("pyq_done") || "{}"), wk = Date.now() - 7 * 864e5; return Object.values(d).filter(t => t === 1 || t > wk).length; } catch (_) { return 0; } };

  let px0 = 0, moved = false, hist = [], hover = -1, swallow = 0;
  const nearest = c => { let b = 0, bd = 1e9; btns.forEach((_, j) => { const [a, z] = slot(j), dd = Math.abs((a + z) / 2 - c); if (dd < bd) { bd = dd; b = j; } }); return b; };
  function bind() {
    el.addEventListener("pointerdown", e => { px0 = e.clientX; moved = false; hist = [[e.timeStamp, e.clientX]]; try { el.setPointerCapture(e.pointerId); } catch (_) {} });
    el.addEventListener("pointermove", e => { if (!hist.length) return; const r = el.getBoundingClientRect(), x = e.clientX - r.left;
      if (!moved && Math.abs(e.clientX - px0) < 5) return;
      if (!moved) { moved = true; dragging = true; el.classList.remove("mini"); }
      hist.push([e.timeStamp, e.clientX]); if (hist.length > 6) hist.shift();
      const a = hist[0], b = hist[hist.length - 1], speed = (b[1] - a[1]) / Math.max(16, b[0] - a[0]);
      const s = slot(Math.max(0, cur)), half = (s[1] - s[0]) / 2, lead = Math.min(40, Math.abs(speed) * 28);
      tL = x - half - (speed < 0 ? lead : 0); tR = x + half + (speed > 0 ? lead : 0);
      const lo = slot(0)[0], hi = slot(btns.length - 1)[1]; if (tL < lo) tL = lo - (lo - tL) * .3; if (tR > hi) tR = hi + (tR - hi) * .3;
      kick();
      const h = nearest(x); if (h !== hover) { hover = h; if (navigator.vibrate) try { navigator.vibrate(3); } catch (_) {} } });
    const up = () => { if (!hist.length) return; const h = hist; hist = []; if (!moved) return; dragging = false; swallow = Date.now();
      const a = h[0], b = h[h.length - 1], speed = (b[1] - a[1]) / Math.max(16, b[0] - a[0]), r = el.getBoundingClientRect();
      const j = nearest(b[1] - r.left + speed * 110); hover = -1; vL = vR = speed * 600;
      const changed = j !== cur; cur = j; moveTo(j); if (navigator.vibrate) try { navigator.vibrate(7); } catch (_) {}
      if (changed) setTimeout(() => btns[j].click(), 60); };
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    el.addEventListener("click", e => { if (e.isTrusted && Date.now() - swallow < 300) { e.stopPropagation(); e.preventDefault(); } }, true);
  }

  /* ---------- one-hand pointer, intent-aware (nothing to remember) ----------
     OFF: hold a finger still 0.38 s anywhere → ring appears above the thumb; drag to move it.
     ON : the app reads each touch —
       • quick sideways flick = a normal card swipe (pointer steps aside and the card swipes)
       • slower drag in any direction = moves the ring (faster = farther; ring at top/bottom edge scrolls)
       • tap = opens what is under the ring (then the pointer fades)
       • hold still 0.38 s = closes the pointer · idle 5 s = fades */
  N.onContinue = null;
  let cur2 = null, hl = null;
  /* while a card / sheet / study view is open the page behind is frozen (no scroll bleed at its top or bottom) */
  (() => { let y = 0, locked = false; const SEL = ".sheet.open,.study.open,.xdk.open,.xsheet.open";
    const sync = () => { const o = !!document.querySelector(SEL); if (o === locked) return; locked = o; const b = document.body.style;
      if (o) { y = scrollY; Object.assign(b, {position: "fixed", top: -y + "px", left: "0", right: "0", width: "100%"}); }
      else { Object.assign(b, {position: "", top: "", left: "", right: "", width: ""}); scrollTo(0, y); } };
    const go = () => new MutationObserver(sync).observe(document.body, {subtree: true, attributes: true, attributeFilter: ["class"], childList: true});
    document.body ? go() : addEventListener("DOMContentLoaded", go);
    addEventListener("touchmove", e => { if (!locked || !e.cancelable) return; let n = e.target; // a touch outside any scrollable part of the open card never scrolls anything
      for (; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (/(auto|scroll)/.test(s.overflowY) && n.scrollHeight > n.clientHeight + 1) return; }
      e.preventDefault(); }, {passive: false}); })();
  const TOP = window.parent === window;
  const SKIP = "input,textarea,select,[contenteditable],nav,.wxl";
  const BUSY = "button,a,input,textarea,select,label,summary,[data-open],[data-tab],[data-xd],[data-xi],[data-q],[data-t],[data-s],[data-card],.row,.card,.chip,.topic,.subj,.opt,.xopt";
  const buzz = ms => { if (navigator.vibrate) try { navigator.vibrate(ms); } catch (_) {} };
  const clearSel = () => { try { getSelection().removeAllRanges(); } catch (_) {} };
  function gestures(api, isOn) {
    let timer = 0, x0 = 0, y0 = 0, t0 = 0, lx = 0, ly = 0, st = null, eatUntil = 0; // st: arm · point · ? · swipe · closed
    const stop = e => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); };
    const now = e => e.timeStamp || performance.now();
    addEventListener("touchstart", e => { clearTimeout(timer); st = null; if (e.touches.length !== 1) return; const t = e.touches[0]; x0 = lx = t.clientX; y0 = ly = t.clientY; t0 = now(e);
      if (isOn()) { st = "?"; timer = setTimeout(() => { if (st === "?") { st = "closed"; api.off(true); } }, 380); return; }
      if (e.target.closest && e.target.closest(SKIP)) return;
      st = "arm"; timer = setTimeout(() => { if (st !== "arm") return; st = "point"; buzz(14); clearSel(); api.start(lx, ly); }, 380); }, {passive: true, capture: true});
    addEventListener("touchmove", e => { const t = e.touches[0]; if (!t || !st) return; const X = t.clientX, Y = t.clientY, DX = X - x0, DY = Y - y0, d = Math.hypot(DX, DY);
      if (st === "arm") { if (d > 8) { clearTimeout(timer); st = null; } return; }
      if (st === "swipe") return;
      if (st === "closed") { stop(e); return; }
      if (st === "?") { if (d < 10) { stop(e); return; } clearTimeout(timer);
        const sp = d / Math.max(1, now(e) - t0);
        if (Math.abs(DX) > 1.4 * Math.abs(DY) && sp > .3) { st = "swipe"; api.off(false); return; } // a card swipe: let it through
        st = "point"; api.move(DX, DY); lx = X; ly = Y; stop(e); return; }
      stop(e); api.move(X - lx, Y - ly); lx = X; ly = Y; }, {passive: false, capture: true});
    const end = e => { clearTimeout(timer); const s = st; st = null; if (!s || s === "arm" || s === "swipe") return;
      stop(e); eatUntil = Date.now() + 600; if (s === "?" && e.type === "touchend") api.tap(); else if (s === "point") api.lift(); };
    addEventListener("touchend", end, {passive: false, capture: true}); addEventListener("touchcancel", end, {capture: true});
    addEventListener("pointermove", e => { if (e.pointerType === "touch" && st && st !== "arm" && st !== "swipe") e.stopPropagation(); }, true); // sliders stay put while pointing (pointerup still passes)
    addEventListener("click", e => { if (e.isTrusted && Date.now() < eatUntil) { e.preventDefault(); e.stopPropagation(); } }, true);
    addEventListener("contextmenu", e => { if ((st && st !== "arm" && st !== "swipe") || Date.now() < eatUntil) e.preventDefault(); }, true);
    document.addEventListener("selectionchange", () => { if (st === "point" || st === "?") clearSel(); });
  }
  if (TOP) {
    let on = false, down = false, cx = 0, cy = 0, raf = 0, idle = 0;
    let SAT = -1; const sat = () => { if (SAT < 0) { const d = document.createElement("div"); d.style.cssText = "position:fixed;top:0;padding-top:env(safe-area-inset-top);visibility:hidden"; document.documentElement.appendChild(d); SAT = parseFloat(getComputedStyle(d).paddingTop) || 0; d.remove(); } return SAT; };
    const topY = () => { let t = sat() + 10; const o = document.querySelector(".sheet.open,.xsheet.open .xbox"); if (o) t = Math.max(t, o.getBoundingClientRect().top + 8); return t; }; // ring never goes above the open card / status bar
    const clampY = y => Math.max(topY(), Math.min(innerHeight - 8, y));
    const ring = () => { if (!cur2) { cur2 = document.createElement("div"); cur2.className = "cpad"; document.body.appendChild(cur2); } return cur2; };
    const frame = () => { const f = document.getElementById("pyqf"); return f && f.style.display === "block" ? f : null; };
    const tell = v => { const f = document.getElementById("pyqf"); if (f && f.contentWindow) f.contentWindow.postMessage({cabPtrMode: v}, "*"); };
    const place = () => { ring().style.transform = `translate3d(${cx}px,${cy}px,0)`; };
    const under = () => { const f = document.getElementById("pyqf"), e = document.elementFromPoint(cx, cy); return {e, inFrame: f && e === f}; };
    const unmark = () => { if (hl) { hl.classList.remove("cpad-hl"); hl = null; } };
    const mark = () => { const u = under(); if (u.inFrame) { u.e.contentWindow.postMessage({cabPtr: {x: cx, y: cy, hover: 1}}, "*"); unmark(); return; }
      const c = u.e && u.e.closest(BUSY); if (c !== hl) { unmark(); hl = c; if (hl) { hl.classList.add("cpad-hl"); buzz(3); } } };
    const scroller = el2 => { for (let n = el2; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (/(auto|scroll)/.test(s.overflowY) && n.scrollHeight > n.clientHeight + 2) return n; } return null; };
    const tick = () => { raf = requestAnimationFrame(tick); if (!down) return; const H = innerHeight, T = topY() + 60, top = cy < T ? -(T - cy) : 0, bot = cy > H - 115 ? (cy - (H - 115)) * 1.4 : 0, d = (top + bot) * .35;
      if (d) { const u = under(); if (u.inFrame) u.e.contentWindow.postMessage({cabPtr: {x: cx, y: cy, dy: d}}, "*"); else { const sc = u.e && scroller(u.e); sc ? sc.scrollBy(0, d) : scrollBy(0, d); } mark(); } };
    const arm = () => { clearTimeout(idle); idle = setTimeout(() => api.off(false), 5000); };
    const api = {
      start(x, y) { on = true; down = true; clearTimeout(idle); tell(1); cx = Math.max(6, Math.min(innerWidth - 6, x)); cy = clampY(y - 70); place(); ring().classList.remove("wait"); ring().classList.add("on"); mark();
        cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
        try { const k = "cab.ptrTip3", n = +(localStorage.getItem(k) || 0); if (n < 3 && window.toast) { localStorage.setItem(k, n + 1); window.toast("Pointer · drag to aim · tap to open · flick to swipe cards"); } } catch (_) {} },
      move(dx, dy) { if (!on) return; down = true; clearTimeout(idle); ring().classList.remove("wait"); const sp = Math.hypot(dx, dy), gain = 1.8 + Math.min(2.4, sp * .13);
        cx = Math.max(6, Math.min(innerWidth - 6, cx + dx * gain)); cy = clampY(cy + dy * gain); place(); mark(); },
      lift() { if (!on) return; down = false; ring().classList.add("wait"); arm(); },
      tap() { if (!on) return; const r = ring(); r.classList.add("press"); setTimeout(() => { const u = under(), c = hl; api.off(false); r.classList.remove("press");
        if (u.inFrame) u.e.contentWindow.postMessage({cabPtr: {x: cx, y: cy, tap: 1}}, "*"); else if (c) c.click(); else if (u.e) u.e.click(); buzz(9); }, 110); },
      off(hold) { if (!on) return; on = false; down = false; clearTimeout(idle); cancelAnimationFrame(raf); tell(0); ring().classList.remove("on", "wait"); unmark(); if (hold) buzz([10, 40, 10]); } };
    N.pointer = api;
    gestures(api, () => on);
    addEventListener("message", e => { const d = e.data || {}, f = document.getElementById("pyqf"), r = f ? f.getBoundingClientRect() : {left: 0, top: 0};
      if (d.cabPtrStart) api.start(d.cabPtrStart.x + r.left, d.cabPtrStart.y + r.top); else if (d.cabPtrMove) api.move(d.cabPtrMove.dx, d.cabPtrMove.dy);
      else if (d.cabPtrLift) api.lift(); else if (d.cabPtrTap) api.tap(); else if (d.cabPtrOff) api.off(d.cabPtrOff === 2); });
  } else {
    let fOn = false; addEventListener("message", e => { if (e.data && e.data.cabPtrMode !== undefined) fOn = !!e.data.cabPtrMode; });
    const up = m => parent.postMessage(m, "*");
    gestures({start: (x, y) => { fOn = true; up({cabPtrStart: {x, y}}); }, move: (dx, dy) => up({cabPtrMove: {dx, dy}}), lift: () => up({cabPtrLift: 1}), tap: () => up({cabPtrTap: 1}), off: h => { fOn = false; up({cabPtrOff: h ? 2 : 1}); }}, () => fOn);
  }
  /* inside the PYQ frame: hover / tap / scroll requests from the parent's pointer */
  if (window.parent !== window) addEventListener("message", e => { const p = e.data && e.data.cabPtr; if (!p) return;
    const f = window.frameElement, r = f ? f.getBoundingClientRect() : {left: 0, top: 0}, x = p.x - r.left, y = p.y - r.top, el2 = document.elementFromPoint(x, y);
    if (p.dy) { scrollBy(0, p.dy); return; }
    if (p.tap && el2) { const c = el2.closest("button,a,[data-t],[data-s],.opt,.chip,.topic,.subj") || el2; c.click(); } });
  addEventListener("resize", () => { if (el && cur >= 0) moveTo(cur, true); });
  let ly = scrollY, acc = 0;
  addEventListener("scroll", () => { if (!el) return; const y = scrollY, dy = y - ly; ly = y; acc = (Math.sign(dy) === Math.sign(acc) ? acc : 0) + dy;
    if (acc > 40 && y > 120) el.classList.add("mini"); else if (acc < -24 || y < 60) el.classList.remove("mini"); }, {passive: true});
})();
