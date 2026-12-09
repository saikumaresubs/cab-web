/* Live weather background — subtle (5–8%), behind the lists only.
   Source: Open-Meteo (no key). Location: phone location if allowed, else Hyderabad. Refresh 30 min.
   Off inside cards, PYQ, revision, when the app is hidden; still image with reduce-motion.
   Tap the weather line under a page title = details; long-press = background on/off. */
(function () {
  "use strict";
  const KEY = "cab.wx", OFF = "cab.wxoff", HYD = {lat: 17.385, lon: 78.4867, name: "Hyderabad"};
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let orb = null, sunSprite = null, sky = null, shoot = null, nextShoot = 0, wx = null, cv, ctx, W = 0, H = 0, dpr = 1, t0 = performance.now(), raf = 0, drops = [], clouds = [], stars = [], flash = 0, last = 0;
  const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const off = () => !!get(OFF);
  const DESC = c => c === 0 ? "Clear" : c <= 2 ? "Partly cloudy" : c === 3 ? "Cloudy" : c <= 48 ? "Fog" : c <= 57 ? "Drizzle" : c <= 67 ? "Rain" : c <= 77 ? "Snow" : c <= 82 ? "Showers" : c <= 86 ? "Snow showers" : "Thunderstorm";

  function where() {
    return new Promise(res => { const c = get(KEY + ".loc"); if (c && Date.now() - c.t < 6 * 3600e3) return res(c);
      if (!navigator.geolocation) return res(HYD);
      let done = false; const fin = v => { if (done) return; done = true; res(v); };
      setTimeout(() => fin(c || HYD), 5000);
      navigator.geolocation.getCurrentPosition(p => { const v = {lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3), name: "", t: Date.now()}; put(KEY + ".loc", v); fin(v); },
        () => fin(c || HYD), {maximumAge: 3600e3, timeout: 4500, enableHighAccuracy: false}); });
  }
  async function load() {
    const c = get(KEY); if (c && Date.now() - c.t < 30 * 60e3) { wx = c; return; }
    try {
      const L = await where();
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${L.lat}&longitude=${L.lon}&current=temperature_2m,weather_code,cloud_cover,precipitation,is_day,wind_speed_10m,relative_humidity_2m&daily=sunrise,sunset&timezone=auto&forecast_days=1`;
      const a = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${L.lat}&longitude=${L.lon}&current=us_aqi`;
      const [r, q] = await Promise.all([fetch(u).then(x => x.json()), fetch(a).then(x => x.json()).catch(() => null)]);
      const cur = r.current || {};
      wx = {t: Date.now(), code: cur.weather_code, temp: cur.temperature_2m, cloud: cur.cloud_cover, rain: cur.precipitation, day: cur.is_day, wind: cur.wind_speed_10m, hum: cur.relative_humidity_2m,
        rise: r.daily && r.daily.sunrise && r.daily.sunrise[0], set: r.daily && r.daily.sunset && r.daily.sunset[0], aqi: q && q.current && q.current.us_aqi, name: L.name || ""};
      put(KEY, wx);
    } catch (_) { wx = c || null; }
  }
  function setup() {
    cv = document.createElement("canvas"); cv.id = "wxbg";
    cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;opacity:0;transition:opacity 1.2s ease";
    document.body.prepend(cv); ctx = cv.getContext("2d");
    const app = document.getElementById("app") || document.querySelector("main"); if (app) { app.style.position = "relative"; app.style.zIndex = "1"; }
    size(); addEventListener("resize", size);
  }
  function size() { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); seed(); }
  function seed() {
    const c = wx ? wx.code : 0, heavy = wx ? Math.min(1, (wx.rain || 0) / 4) : 0, rainy = c >= 51 && c <= 67 || c >= 80;
    drops = rainy ? Array.from({length: Math.round(40 + 110 * heavy)}, () => ({x: Math.random() * W, y: Math.random() * H, l: 10 + Math.random() * 18, v: 380 + Math.random() * 260 + 300 * heavy})) : [];
    const nc = wx ? Math.round((wx.cloud || 0) / 18) : 0;
    clouds = Array.from({length: nc}, () => ({x: Math.random() * W * 1.4 - W * .2, y: Math.random() * H * .7, r: 120 + Math.random() * 180, v: 4 + Math.random() * 8}));
    stars = Array.from({length: 70}, () => { const m = Math.pow(Math.random(), 3); // few bright, many faint (like a real sky)
      const tint = [[225, 233, 255], [255, 255, 255], [255, 255, 255], [255, 247, 234], [255, 236, 214]][Math.floor(Math.random() * 5)];
      return {x: Math.random() * W, y: Math.random() * H * .8, m: m, r: .5 + m * 1.5, c: tint, p: Math.random() * 6.3, f: .6 + Math.random() * 1.2}; });
    sky = null; shoot = null; nextShoot = performance.now() + 30000 + Math.random() * 40000;
  }
  function bakeSky(Lt) { const o = document.createElement("canvas"); o.width = W; o.height = H; const g = o.getContext("2d");
    const gr = g.createLinearGradient(0, 0, 0, H); if (Lt) { gr.addColorStop(0, "rgba(40,50,90,.28)"); gr.addColorStop(.6, "rgba(40,50,90,.06)"); gr.addColorStop(1, "rgba(40,50,90,0)"); }
    else { gr.addColorStop(0, "#000"); gr.addColorStop(.6, "#000"); gr.addColorStop(1, "rgba(18,17,16,0)"); } g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.save(); g.translate(W * .5, H * .35); g.rotate(-.55); // Milky Way band: glow + dust of tiny stars
    const band = g.createLinearGradient(0, -H * .14, 0, H * .14); band.addColorStop(0, "rgba(180,190,230,0)"); band.addColorStop(.5, Lt ? "rgba(60,60,70,.03)" : "rgba(215,212,205,.025)"); band.addColorStop(1, "rgba(180,190,230,0)");
    g.fillStyle = band; g.fillRect(-W, -H * .14, W * 2, H * .28);
    for (let i = 0; i < 900; i++) { const u = (Math.random() - .5) * W * 2, v = (Math.random() + Math.random() + Math.random() - 1.5) * H * .09, a = Math.random() * .35;
      g.fillStyle = Lt ? `rgba(50,60,100,${a * .5})` : `rgba(240,238,232,${a})`; g.fillRect(u, v, Math.random() < .9 ? .7 : 1.2, Math.random() < .9 ? .7 : 1.2); }
    g.restore(); for (let i = 0; i < 260; i++) { g.fillStyle = Lt ? `rgba(50,60,100,${Math.random() * .3})` : `rgba(255,255,255,${Math.random() * .45})`; g.fillRect(Math.random() * W, Math.random() * H * .85, .8, .8); } // faint background stars
    return o; }
  function bakeSun(col, vis, key) { // one-time render of a physically-styled sun (exp falloff approximated with many stops)
    const R = 260, o = document.createElement("canvas"); o.width = o.height = R * 2 * dpr; const g = o.getContext("2d"); g.scale(dpr, dpr);
    const bloom = g.createRadialGradient(R, R, 0, R, R, R);
    for (let i = 0; i <= 24; i++) { const t = i / 24, a = (Math.exp(-t * 5.5) - Math.exp(-5.5)) / (1 - Math.exp(-5.5)) * .55 * vis; bloom.addColorStop(t, `rgba(${col},${a.toFixed(4)})`); }
    g.fillStyle = bloom; g.fillRect(0, 0, R * 2, R * 2);
    const glow = g.createRadialGradient(R, R, 0, R, R, 60); /* every layer ends at exactly 0 alpha: no visible edge */ for (let i = 0; i <= 12; i++) { const t = i / 12; glow.addColorStop(t, `rgba(255,${Math.round(250 - 20 * t)},${Math.round(235 - 60 * t)},${((Math.exp(-t * 3.2) - Math.exp(-3.2)) / (1 - Math.exp(-3.2)) * .85 * vis).toFixed(4)})`); }
    g.fillStyle = glow; g.fillRect(R - 60, R - 60, 120, 120);
    const disc = g.createRadialGradient(R, R, 0, R, R, 17); disc.addColorStop(0, `rgba(255,255,252,${vis})`); disc.addColorStop(.8, `rgba(255,252,240,${vis})`); disc.addColorStop(.92, `rgba(255,240,205,${.9 * vis})`); disc.addColorStop(1, `rgba(255,230,190,0)`);
    g.fillStyle = disc; g.beginPath(); g.arc(R, R, 17, 0, 7); g.fill();
    return {c: o, k: key}; }
  const light = () => document.documentElement.dataset.theme === "light";
  const moonPhase = () => { const d = (Date.now() / 864e5 - 10957.7) % 29.530588853; return (d < 0 ? d + 29.53 : d) / 29.53; }; // 0 new … .5 full
  function sunProgress() { if (!wx || !wx.rise || !wx.set) return .5; const n = Date.now(), a = Date.parse(wx.rise), b = Date.parse(wx.set); return Math.max(0, Math.min(1, (n - a) / (b - a))); }
  /* where the sun/moon sits: between the page title and the buttons/count on its right (main app headers scroll, PYQ Bank's is sticky) */
  function anchor() {
    const hd = document.querySelector("#app header.top") || document.querySelector("body>header"), h1 = hd && hd.querySelector("h1"), hb = hd && hd.querySelector(".hbtns,.cnt");
    if (!h1 || !hb) return {x: W * .6, y: H * .1};
    if (hd._st === undefined) hd._st = getComputedStyle(hd).position === "sticky";
    let a1 = h1.getBoundingClientRect(); if (hd._st) { const r = document.createRange(); r.selectNodeContents(h1); a1 = r.getBoundingClientRect(); }
    const b1 = hb.getBoundingClientRect(), fix = hd._st ? 0 : (window.scrollY || 0);
    return {x: (a1.right + b1.left) / 2, y: a1.top + fix + a1.height * .55};
  }
  function draw(now) {
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; const T = (now - t0) / 1000, Lt = light();
    ctx.clearRect(0, 0, W, H); if (!wx) return;
    const c = wx.code, day = wx.day === 1;
    if (day) { // daytime sky + a real sun (hidden behind thick cloud / rain)
      const g0 = ctx.createLinearGradient(0, 0, 0, H * .7); if (Lt) { g0.addColorStop(0, "rgba(150,200,245,.35)"); g0.addColorStop(1, "rgba(150,200,245,0)"); } else { g0.addColorStop(0, "rgba(40,80,130,.55)"); g0.addColorStop(1, "rgba(40,80,130,0)"); }
      ctx.fillStyle = g0; ctx.fillRect(0, 0, W, H);
      const A = anchor(), sx = A.x, sy = A.y;
      const p = sunProgress(), low = 1 - Math.sin(Math.PI * p); // warmer & redder near sunrise/sunset
      const vis = c <= 1 ? 1 : c === 2 ? .8 : c === 3 ? .35 : c <= 48 ? .3 : .12; // how much cloud hides it
      const col = [255, Math.round(236 - 70 * low), Math.round(170 - 110 * low)];
      // photographic sun: overexposed white core, smooth exponential bloom, faint atmospheric scatter, soft lens ghosts. No drawn rays.
      const key = col.join(",") + "|" + Math.round(vis * 20); if (!sunSprite || sunSprite.k !== key) sunSprite = bakeSun(col, vis, key);
      orb = {x: sx, y: sy};
      const br = 1 + (RM ? 0 : .015 * Math.sin(T * .5)); const S = sunSprite.c, sz = S.width / dpr * br;
      ctx.drawImage(S, sx - sz / 2, sy - sz / 2, sz, sz);
      if (vis > .6 && !RM) { const cx2 = W / 2, cy2 = H * .55, dx = cx2 - sx, dy = cy2 - sy; // lens ghosts along the sun–centre line
        [[.55, 16, .05], [.8, 7, .07], [1.25, 30, .035], [1.5, 11, .05]].forEach(([f, r, al]) => { const gx = sx + dx * f, gy = sy + dy * f, gg = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
          gg.addColorStop(0, `rgba(${col},${al * vis})`); gg.addColorStop(.7, `rgba(${col},${al * .6 * vis})`); gg.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(gx, gy, r, 0, 7); ctx.fill(); }); }
    }
    if (!day && c <= 3) { // real night sky: deep gradient, Milky Way, scintillating stars, shooting stars, real moon phase
      if (!sky || sky.lt !== Lt) { sky = bakeSky(Lt); sky.lt = Lt; }
      ctx.drawImage(sky, 0, 0, W, H);
      const clear = c <= 1 ? 1 : c === 2 ? .6 : .25;
      stars.forEach(s2 => { const tw = .88 + .12 * Math.sin(T * s2.f * .35 + s2.p); const a = Math.min(1, (.35 + s2.m) * tw) * clear;
        const [r, g, b] = s2.c, R2 = s2.r;
        if (s2.m > .5) { const h = ctx.createRadialGradient(s2.x, s2.y, 0, s2.x, s2.y, R2 * 2.6); h.addColorStop(0, `rgba(${r},${g},${b},${a * .3})`); h.addColorStop(1, `rgba(${r},${g},${b},0)`); ctx.fillStyle = h; ctx.fillRect(s2.x - R2 * 2.6, s2.y - R2 * 2.6, R2 * 5.2, R2 * 5.2); }
        ctx.fillStyle = `rgba(${r},${g},${b},${a})`; ctx.beginPath(); ctx.arc(s2.x, s2.y, R2, 0, 7); ctx.fill(); });
      if (!RM && clear > .5) { if (!shoot && performance.now() > nextShoot) shoot = {x: W * (.2 + Math.random() * .7), y: H * (.05 + Math.random() * .3), vx: -(420 + Math.random() * 260), vy: 160 + Math.random() * 120, life: 1};
        if (shoot) { const s3 = shoot, x2 = s3.x - s3.vx * .09, y2 = s3.y - s3.vy * .09, g = ctx.createLinearGradient(s3.x, s3.y, x2, y2);
          g.addColorStop(0, `rgba(255,255,255,${s3.life})`); g.addColorStop(1, "rgba(255,255,255,0)"); ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(s3.x, s3.y); ctx.lineTo(x2, y2); ctx.stroke();
          s3.x += s3.vx * dt; s3.y += s3.vy * dt; s3.life -= dt * 1.1; if (s3.life <= 0) { shoot = null; nextShoot = performance.now() + 60000 + Math.random() * 60000; } } }
      const A = anchor(), mx = A.x, my = A.y; orb = {x: mx, y: my};
      const mr = 20, ph = moonPhase(), lit = .5 - .5 * Math.cos(ph * 2 * Math.PI);
      const mg = ctx.createRadialGradient(mx, my, mr, mx, my, mr * 2.4); mg.addColorStop(0, `rgba(255,250,235,${.1 * lit + .02})`); mg.addColorStop(1, "rgba(255,248,225,0)"); ctx.fillStyle = mg; ctx.fillRect(mx - mr * 2.4, my - mr * 2.4, mr * 4.8, mr * 4.8);
      ctx.save(); ctx.beginPath(); ctx.arc(mx, my, mr, 0, 7); ctx.clip();
      ctx.fillStyle = "rgba(48,47,44,.6)"; ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2); // earthshine on the dark side
      ctx.fillStyle = "#e9e6df"; ctx.beginPath(); // lit part (natural grey-white): terminator ellipse
      const k = Math.cos(ph * 2 * Math.PI) * mr, waxing = ph < .5;
      ctx.ellipse(mx, my, mr, mr, 0, waxing ? -Math.PI / 2 : Math.PI / 2, waxing ? Math.PI / 2 : -Math.PI / 2); ctx.ellipse(mx, my, Math.abs(k), mr, 0, waxing ? Math.PI / 2 : -Math.PI / 2, waxing ? -Math.PI / 2 : Math.PI / 2, k > 0); ctx.fill();
      ctx.fillStyle = "rgba(120,118,112,.22)"; [[-.3, -.2, .22], [.25, .1, .16], [-.05, .4, .12], [.35, -.35, .1]].forEach(([u, v, w2]) => { ctx.beginPath(); ctx.arc(mx + u * mr, my + v * mr, w2 * mr, 0, 7); ctx.fill(); }); // maria
      ctx.restore();
    }
    clouds.forEach(k => { k.x += k.v * dt * (1 + (wx.wind || 0) / 20); if (k.x - k.r > W) k.x = -k.r * 1.5;
      const g = ctx.createRadialGradient(k.x, k.y, 0, k.x, k.y, k.r); g.addColorStop(0, Lt ? "rgba(120,125,135,.22)" : "rgba(210,215,225,.12)"); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.fillRect(k.x - k.r, k.y - k.r, k.r * 2, k.r * 2); });
    if (c === 45 || c === 48 || (wx.aqi || 0) > 150) { ctx.fillStyle = Lt ? "rgba(120,110,95,.18)" : "rgba(200,195,185,.12)"; ctx.fillRect(0, 0, W, H); } // fog / haze veil
    if (drops.length) { ctx.strokeStyle = Lt ? "rgba(60,80,110,.55)" : "rgba(170,195,230,.5)"; ctx.lineWidth = 1; ctx.beginPath(); const sl = .18 + (wx.wind || 0) / 120;
      drops.forEach(d => { d.y += d.v * dt; d.x += d.v * dt * sl; if (d.y > H) { d.y = -d.l; d.x = Math.random() * W; } if (d.x > W) d.x -= W; ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - d.l * sl, d.y - d.l); }); ctx.stroke(); }
    if (c >= 95) { if (Math.random() < .002) flash = 1; if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash * .35})`; ctx.fillRect(0, 0, W, H); flash -= dt * 3; } }
  }
  const hiddenFrame = () => { try { return !!window.frameElement && window.frameElement.style.display !== "block"; } catch (_) { return false; } };
  const quiet = () => document.hidden || off() || hiddenFrame() || document.querySelector("#sheet.open,.xdk.open,.xsheet.open,#study.open,#lb.open") || (document.getElementById("pyqf") && document.getElementById("pyqf").style.display === "block");
  function loop(now) { raf = requestAnimationFrame(loop); if (now - (loop.p || 0) < 33) return; loop.p = now; // ~30 fps is enough for weather
    const q = quiet(); cv.style.opacity = q ? 0 : (wx && (wx.day === 1 || wx.code <= 3) ? 1 : (light() ? .3 : .34)); if (q) return; draw(now); }
  /* the weather line under each page title */
  function chip() { if (!wx) return; const sub = document.querySelector("#app header.top .sub"); if (!sub || sub.querySelector(".wxl")) return;
    const s = document.createElement("span"); s.className = "wxl"; s.textContent = ` · ${Math.round(wx.temp)}° ${DESC(wx.code).toLowerCase()}${off() ? " · bg off" : ""}`; s.style.cursor = "pointer"; sub.appendChild(s);
    let lp = 0; s.addEventListener("pointerdown", () => { lp = setTimeout(() => { lp = -1; put(OFF, !off()); if (navigator.vibrate) try { navigator.vibrate(10); } catch (_) {} s.remove(); chip(); }, 600); });
    s.addEventListener("pointerup", () => { if (lp === -1) return; clearTimeout(lp); const m = `${DESC(wx.code)} · ${Math.round(wx.temp)}°C · humidity ${wx.hum}% · wind ${Math.round(wx.wind)} km/h${wx.rain ? ` · rain ${wx.rain} mm` : ""}${wx.aqi != null ? ` · AQI ${wx.aqi}` : ""}`; (window.toast || alert)(m); }); }
  document.addEventListener("click", e => { if (!orb || quiet() || e.target.closest("button,a,input,.row,.card,.qc,.chip")) return;
    if (Math.hypot(e.clientX - orb.x, e.clientY - orb.y) > 44) return; flip(); if (navigator.vibrate) try { navigator.vibrate(8); } catch (_) {} }, true);
  function flip() { const m = document.querySelector("[data-mode]"); if (m) return m.click(); // pages without the app's switch (PYQ Bank) flip the shared theme themselves
    const t = document.documentElement.dataset.theme === "light" ? "dark" : "light"; document.documentElement.dataset.theme = t; put("cab.theme", t);
    const mt = document.querySelector("meta[name=theme-color]"); if (mt) mt.content = t === "light" ? "#F5F1E8" : "#121110"; }
  const hideSw = document.createElement("style"); hideSw.textContent = "#app [data-mode]{display:none!important}"; document.head.appendChild(hideSw);
  async function start() { setup(); await load(); seed(); if (RM) { draw(performance.now()); cv.style.opacity = .22; } else raf = requestAnimationFrame(loop); chip();
    new MutationObserver(chip).observe(document.getElementById("app") || document.body, {childList: true, subtree: false});
    setInterval(async () => { await load(); seed(); chip(); }, 30 * 60e3); }
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", start); else start();
})();
