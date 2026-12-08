/* CAB living tab bar (shared by index.html and pyq.html).
   Floating ink bar with a circular notch; the selected tab rises into a bubble that glides with a spring.
   The bubble carries a progress ring (Today: revised/total · PYQ: attempted this week / 70).
   Scrolling down shrinks the bar to a slim pill; scrolling up restores it. Respects reduced motion. */
(function () {
  "use strict";
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const css = `
  nav.tabs{position:fixed!important;left:12px!important;right:12px!important;bottom:calc(10px + env(safe-area-inset-bottom))!important;height:62px;padding:0!important;border:0!important;background:none!important;z-index:9;display:block!important;max-width:520px;margin:0 auto;transition:transform .42s cubic-bezier(.32,.72,0,1),opacity .3s}
  nav.tabs .nb{position:absolute;inset:0;border-radius:22px;background:var(--ink,#1d1b17);box-shadow:0 10px 30px rgba(0,0,0,.28),0 2px 6px rgba(0,0,0,.18);
    -webkit-mask:radial-gradient(circle 35px at var(--x,50%) -6px,transparent 34px,#000 35.5px);mask:radial-gradient(circle 35px at var(--x,50%) -6px,transparent 34px,#000 35.5px)}
  nav.tabs .row{position:absolute;inset:0;display:flex}
  nav.tabs .row button{flex:1;min-width:0!important;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;color:var(--inkfg,#d9d2c4);font:500 11.5px/1 var(--sans);background:none;border:0;padding:0;-webkit-tap-highlight-color:transparent;transition:color .25s}
  nav.tabs .row button svg{width:22px;height:22px;transition:transform .35s cubic-bezier(.32,.72,0,1),opacity .2s}
  nav.tabs .row button.sel svg{transform:translateY(-6px) scale(.6);opacity:0}
  nav.tabs .row button.sel span{color:var(--amber);font-weight:700;transform:translateY(9px)}
  nav.tabs .row button span{transition:transform .35s cubic-bezier(.32,.72,0,1),color .25s}
  nav.tabs .bub{position:absolute;top:-27px;left:0;width:54px;height:54px;margin-left:-27px;border-radius:50%;background:var(--amber);color:var(--ink,#1d1b17);display:grid;place-items:center;
    box-shadow:0 8px 18px rgba(0,0,0,.25);will-change:transform;pointer-events:none}
  nav.tabs .bub svg.ic{width:24px;height:24px;transition:transform .3s cubic-bezier(.34,1.56,.64,1)}
  nav.tabs .bub.pop svg.ic{transform:scale(.4)}
  nav.tabs .bub .ring{position:absolute;inset:-6px;width:66px;height:66px;transform:rotate(-90deg)}
  nav.tabs .bub .ring circle{fill:none;stroke-width:3;stroke-linecap:round}
  nav.tabs .bub .ring .bg{stroke:rgba(127,120,108,.28)}
  nav.tabs .bub .ring .fg{stroke:var(--green);transition:stroke-dashoffset .6s cubic-bezier(.32,.72,0,1)}
  nav.tabs.mini{transform:translateY(18px) scale(.86);opacity:.96}
  nav.tabs.mini .row button span{opacity:0}
  :root{--ink:#1d1b17;--inkfg:#d9d2c4}
  [data-theme="dark"]{--ink:#2b2823;--inkfg:#cfc8ba}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  const N = window.NAV = {};
  let el, bub, btns = [], items = [], cur = -1, x = 0, v = 0, target = 0, raf = 0, prog = {};
  const C = 2 * Math.PI * 30;
  function build(nav, list) {
    el = nav; items = list;
    nav.innerHTML = `<div class="nb"></div><div class="row">${list.map(([k, l, ic]) => `<button data-tab="${k}" aria-label="${l}">${ic}<span>${l}</span></button>`).join("")}</div>
      <div class="bub"><svg class="ring" viewBox="0 0 66 66"><circle class="bg" cx="33" cy="33" r="30"/><circle class="fg" cx="33" cy="33" r="30" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg><span class="ico"></span></div>`;
    bub = nav.querySelector(".bub"); btns = [...nav.querySelectorAll(".row button")];
  }
  const centre = i => { const b = btns[i], r = el.getBoundingClientRect(), q = b.getBoundingClientRect(); return q.left - r.left + q.width / 2; };
  function paint() { el.style.setProperty("--x", x + "px"); bub.style.transform = `translate3d(${x}px,0,0)`; }
  function step() { // critically-damped-ish spring: slight overshoot, settles ~0.35 s
    const k = 340, d = 26, dt = 1 / 60; const a = -k * (x - target) - d * v; v += a * dt; x += v * dt; paint();
    if (Math.abs(x - target) < .3 && Math.abs(v) < 4) { x = target; v = 0; paint(); raf = 0; land(); return; } raf = requestAnimationFrame(step);
  }
  function land() { if (navigator.vibrate) try { navigator.vibrate(6); } catch (_) {} bub.classList.remove("pop"); }
  function setIcon(i) { const s = btns[i].querySelector("svg"); bub.querySelector(".ico").innerHTML = s ? s.outerHTML.replace("<svg", '<svg class="ic"') : ""; ring(); }
  function ring() { const k = items[cur] && items[cur][0], p = prog[k]; const fg = bub.querySelector(".fg"); const f = p && p[1] ? Math.min(1, p[0] / p[1]) : 0;
    fg.style.strokeDashoffset = C * (1 - f); bub.querySelector(".ring").style.opacity = p && p[1] ? 1 : 0; }
  /* render(navEl, [[key,label,iconSVG]…], selectedKey) — idempotent; animates when the selection changes */
  N.render = function (nav, list, sel) {
    if (el !== nav || !btns.length || nav.childElementCount === 0) { build(nav, list); cur = -1; }
    const i = Math.max(0, list.findIndex(t => t[0] === sel));
    btns.forEach((b, j) => b.classList.toggle("sel", j === i));
    if (i === cur) { ring(); return; }
    const first = cur < 0; cur = i; target = centre(i);
    if (first || RM) { x = target; v = 0; paint(); setIcon(i); return; }
    bub.classList.add("pop"); setTimeout(() => setIcon(i), 120);
    if (!raf) raf = requestAnimationFrame(step);
  };
  /* glide to a tab, then run fn (used before leaving the page) */
  N.go = function (key, fn) { const i = items.findIndex(t => t[0] === key); if (i < 0 || RM) { fn(); return; } N.render(el, items, key); setTimeout(fn, 300); };
  N.progress = function (p) { prog = Object.assign(prog, p); if (bub) ring(); };
  addEventListener("resize", () => { if (el && cur >= 0) { target = x = centre(cur); paint(); } });
  // shrink while reading down a list, restore when scrolling up
  let ly = scrollY, acc = 0;
  addEventListener("scroll", () => { if (!el) return; const y = scrollY, dy = y - ly; ly = y; acc = (Math.sign(dy) === Math.sign(acc) ? acc : 0) + dy;
    if (acc > 40 && y > 120) el.classList.add("mini"); else if (acc < -24 || y < 60) el.classList.remove("mini"); }, {passive: true});
  // weekly PYQ attempts for the ring (pyq_done holds timestamps; old "1" values count as this week once)
  N.pyqWeek = function () { try { const d = JSON.parse(localStorage.getItem("pyq_done") || "{}"), wk = Date.now() - 7 * 864e5; return Object.values(d).filter(t => t === 1 || t > wk).length; } catch (_) { return 0; } };
})();
