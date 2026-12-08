/* Live weather background — subtle (5–8%), behind the lists only.
   Source: Open-Meteo (no key). Location: phone location if allowed, else Hyderabad. Refresh 30 min.
   Off inside cards, PYQ, revision, when the app is hidden; still image with reduce-motion.
   Tap the weather line under a page title = details; long-press = background on/off. */
(function () {
  "use strict";
  const KEY = "cab.wx", OFF = "cab.wxoff", HYD = {lat: 17.385, lon: 78.4867, name: "Hyderabad"};
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let wx = null, cv, ctx, W = 0, H = 0, dpr = 1, t0 = performance.now(), raf = 0, drops = [], clouds = [], stars = [], flash = 0, last = 0;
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
    const app = document.getElementById("app"); if (app) { app.style.position = "relative"; app.style.zIndex = "1"; }
    size(); addEventListener("resize", size);
  }
  function size() { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); seed(); }
  function seed() {
    const c = wx ? wx.code : 0, heavy = wx ? Math.min(1, (wx.rain || 0) / 4) : 0, rainy = c >= 51 && c <= 67 || c >= 80;
    drops = rainy ? Array.from({length: Math.round(40 + 110 * heavy)}, () => ({x: Math.random() * W, y: Math.random() * H, l: 10 + Math.random() * 18, v: 380 + Math.random() * 260 + 300 * heavy})) : [];
    const nc = wx ? Math.round((wx.cloud || 0) / 18) : 0;
    clouds = Array.from({length: nc}, () => ({x: Math.random() * W * 1.4 - W * .2, y: Math.random() * H * .7, r: 120 + Math.random() * 180, v: 4 + Math.random() * 8}));
    stars = Array.from({length: 55}, () => ({x: Math.random() * W, y: Math.random() * H * .6, r: Math.random() * 1.2 + .3, p: Math.random() * 6.3}));
  }
  const light = () => document.documentElement.dataset.theme === "light";
  const moonPhase = () => { const d = (Date.now() / 864e5 - 10957.7) % 29.530588853; return (d < 0 ? d + 29.53 : d) / 29.53; }; // 0 new … .5 full
  function sunProgress() { if (!wx || !wx.rise || !wx.set) return .5; const n = Date.now(), a = Date.parse(wx.rise), b = Date.parse(wx.set); return Math.max(0, Math.min(1, (n - a) / (b - a))); }
  function draw(now) {
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; const T = (now - t0) / 1000, Lt = light();
    ctx.clearRect(0, 0, W, H); if (!wx) return;
    const c = wx.code, day = wx.day === 1;
    if (day && c <= 2) { // sun glow, position follows the real sun
      const p = sunProgress(), gx = W * (1.05 - p * 1.1), gy = H * (.02 + Math.sin(Math.PI * p) * -.0) + 10;
      const g = ctx.createRadialGradient(gx, gy, 10, gx, gy, Math.max(W, H) * .75); g.addColorStop(0, Lt ? "rgba(255,190,90,.55)" : "rgba(255,180,80,.45)"); g.addColorStop(1, "rgba(255,180,80,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    if (!day && c <= 2) { // stars + real moon phase
      stars.forEach(s => { ctx.globalAlpha = .35 + .35 * Math.sin(T * .8 + s.p); ctx.fillStyle = Lt ? "#5a5040" : "#fff6e0"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); });
      ctx.globalAlpha = .9; const mx = W * .8, my = H * .12, mr = 22, ph = moonPhase();
      ctx.fillStyle = Lt ? "#6e6450" : "#f5ecd6"; ctx.beginPath(); ctx.arc(mx, my, mr, 0, 7); ctx.fill();
      ctx.globalCompositeOperation = "destination-out"; const dx = ph <= .5 ? 4 * mr * ph : -4 * mr * (1 - ph); ctx.beginPath(); ctx.arc(mx + dx, my, mr, 0, 7); ctx.fill();
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    }
    clouds.forEach(k => { k.x += k.v * dt * (1 + (wx.wind || 0) / 20); if (k.x - k.r > W) k.x = -k.r * 1.5;
      const g = ctx.createRadialGradient(k.x, k.y, 0, k.x, k.y, k.r); g.addColorStop(0, Lt ? "rgba(90,85,75,.30)" : "rgba(210,205,195,.22)"); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.fillRect(k.x - k.r, k.y - k.r, k.r * 2, k.r * 2); });
    if (c === 45 || c === 48 || (wx.aqi || 0) > 150) { ctx.fillStyle = Lt ? "rgba(120,110,95,.18)" : "rgba(200,195,185,.12)"; ctx.fillRect(0, 0, W, H); } // fog / haze veil
    if (drops.length) { ctx.strokeStyle = Lt ? "rgba(60,80,110,.55)" : "rgba(170,195,230,.5)"; ctx.lineWidth = 1; ctx.beginPath(); const sl = .18 + (wx.wind || 0) / 120;
      drops.forEach(d => { d.y += d.v * dt; d.x += d.v * dt * sl; if (d.y > H) { d.y = -d.l; d.x = Math.random() * W; } if (d.x > W) d.x -= W; ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - d.l * sl, d.y - d.l); }); ctx.stroke(); }
    if (c >= 95) { if (Math.random() < .002) flash = 1; if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash * .35})`; ctx.fillRect(0, 0, W, H); flash -= dt * 3; } }
  }
  const quiet = () => document.hidden || off() || document.querySelector("#sheet.open,.xdk.open,#study.open,#lb.open") || (document.getElementById("pyqf") && document.getElementById("pyqf").style.display === "block");
  function loop(now) { raf = requestAnimationFrame(loop); if (now - (loop.p || 0) < 33) return; loop.p = now; // ~30 fps is enough for weather
    const q = quiet(); cv.style.opacity = q ? 0 : (light() ? .09 : .08); if (q) return; draw(now); }
  /* the weather line under each page title */
  function chip() { if (!wx) return; const sub = document.querySelector("#app header.top .sub"); if (!sub || sub.querySelector(".wxl")) return;
    const s = document.createElement("span"); s.className = "wxl"; s.textContent = ` · ${Math.round(wx.temp)}° ${DESC(wx.code).toLowerCase()}${off() ? " · bg off" : ""}`; s.style.cursor = "pointer"; sub.appendChild(s);
    let lp = 0; s.addEventListener("pointerdown", () => { lp = setTimeout(() => { lp = -1; put(OFF, !off()); if (navigator.vibrate) try { navigator.vibrate(10); } catch (_) {} s.remove(); chip(); }, 600); });
    s.addEventListener("pointerup", () => { if (lp === -1) return; clearTimeout(lp); const m = `${DESC(wx.code)} · ${Math.round(wx.temp)}°C · humidity ${wx.hum}% · wind ${Math.round(wx.wind)} km/h${wx.rain ? ` · rain ${wx.rain} mm` : ""}${wx.aqi != null ? ` · AQI ${wx.aqi}` : ""}`; (window.toast || alert)(m); }); }
  async function start() { setup(); await load(); seed(); if (RM) { draw(performance.now()); cv.style.opacity = .08; } else raf = requestAnimationFrame(loop); chip();
    new MutationObserver(chip).observe(document.getElementById("app") || document.body, {childList: true, subtree: false});
    setInterval(async () => { await load(); seed(); chip(); }, 30 * 60e3); }
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", start); else start();
})();
