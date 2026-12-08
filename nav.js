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
    nav.innerHTML = `<div class="drop"><i><b></b></i></div><div class="row">${list.map(([k, l, ic]) => `<button data-tab="${k}" aria-label="${l}">${ic}<span>${l}</span></button>`).join("")}</div>`;
    drop = nav.querySelector(".drop"); bar = drop.querySelector("b"); btns = [...nav.querySelectorAll(".row button")]; bind();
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
  addEventListener("resize", () => { if (el && cur >= 0) moveTo(cur, true); });
  let ly = scrollY, acc = 0;
  addEventListener("scroll", () => { if (!el) return; const y = scrollY, dy = y - ly; ly = y; acc = (Math.sign(dy) === Math.sign(acc) ? acc : 0) + dy;
    if (acc > 40 && y > 120) el.classList.add("mini"); else if (acc < -24 || y < 60) el.classList.remove("mini"); }, {passive: true});
})();
