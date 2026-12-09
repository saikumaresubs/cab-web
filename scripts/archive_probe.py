import re, html, urllib.request, urllib.parse, http.cookiejar
UA = {"User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36"}
cj = http.cookiejar.CookieJar(); op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
def get(url, data=None, extra=None):
    h = dict(UA); h.update(extra or {})
    with op.open(urllib.request.Request(url, data=data, headers=h), timeout=40) as r:
        return r.status, r.read().decode("utf-8", "replace")
def show(name, url, n=300):
    try:
        s, h = get(url); print(f"== {name} {s} len={len(h)} :: {h[:n]!r}"); return h
    except Exception as e:
        print(f"== {name} ERROR {e}"); return ""
# PIB: the archive form on allRel.aspx (year -> month -> day)
U = "https://pib.gov.in/allRel.aspx?reg=3&lang=1"
s, h = get(U)
def formof(h):
    f = {}
    for t in re.findall(r'(?is)<input[^>]*>', h):
        n = re.search(r'name="([^"]+)"', t); v = re.search(r'value="([^"]*)"', t); ty = re.search(r'type="([^"]+)"', t)
        if n and (not ty or ty.group(1).lower() in ("hidden", "text")): f[n.group(1)] = html.unescape(v.group(1)) if v else ""
    for n, body in re.findall(r'(?is)<select[^>]*name="([^"]+)"[^>]*>(.*?)</select>', h):
        sel = re.search(r'(?is)<option[^>]*selected[^>]*value="([^"]*)"', body) or re.search(r'(?is)<option[^>]*value="([^"]*)"[^>]*selected', body)
        f[n] = sel.group(1) if sel else (re.search(r'value="([^"]*)"', body) or [None, ""])[1]
    return f
print("SELECT tags:", [t[:200] for t in re.findall(r'(?is)<select[^>]*>', h)])
P = "ctl00$ContentPlaceHolder1$"
for step, (k, v) in enumerate([("ddlYear", "2026"), ("ddlMonth", "10"), ("ddlday", "1")]):
    f = formof(h); f[P + "ddlYear"] = "2026"
    if step >= 1: f[P + "ddlMonth"] = "10"
    if step >= 2: f[P + "ddlday"] = "1"
    f["__EVENTTARGET"] = P + k; f["__EVENTARGUMENT"] = ""; f["__LASTFOCUS"] = ""
    try:
        s, h = get(U, urllib.parse.urlencode(f).encode(), {"Content-Type": "application/x-www-form-urlencoded", "Referer": U})
        ids = sorted(set(re.findall(r'PRID=(\d+)', h)))
        sel = {n.split("$")[-1]: (re.search(r'(?is)<option[^>]*selected[^>]*value="([^"]*)"', b) or [None, "?"])[1] for n, b in re.findall(r'(?is)<select[^>]*name="([^"]+)"[^>]*>(.*?)</select>', h)}
        print("STEP", k, s, len(h), "PRIDs", len(ids), ids[:1], ids[-1:], sel)
    except Exception as e:
        print("STEP", k, "ERROR", e)
t = re.findall(r'(?is)<a[^>]+PRID=\d+[^>]*>(.*?)</a>', h)[:3]; print("TITLES", [html.unescape(re.sub('<[^>]+>', '', x)).strip()[:70] for x in t])
for p in (2311000, 2312500, 2314000):
    try:
        s, hh = get(f"https://pib.gov.in/PressReleasePage.aspx?PRID={p}")
        d = re.search(r'(\d{1,2} [A-Z]{3} 20\d\d \d+:\d+[AP]M) by PIB ([A-Za-z]+)', hh); print("PRID", p, d.groups() if d else None)
    except Exception as e: print("PRID", p, "ERR", e)
# AIR: public sitemap and WordPress listing
hh = show("AIR sitemap.xml", "https://newsonair.gov.in/sitemap.xml", 500)
print("   lastmods", re.findall(r'<lastmod>([^<]+)', hh)[:2], re.findall(r'<lastmod>([^<]+)', hh)[-2:])
for u in ["https://www.newsonair.gov.in/wp-json/wp/v2/posts?after=2026-10-01T00:00:00&before=2026-10-02T00:00:00&per_page=5&_fields=date,link,title",
          "https://www.newsonair.gov.in/post-sitemap.xml", "https://www.newsonair.gov.in/2026/10/01/"]:
    show("AIR " + u.split("gov.in")[1][:60], u, 300)
hh = show("DTE daily 2026-10-01", "https://www.downtoearth.org.in/sitemap/sitemap-daily-2026-10-01.xml", 400)
print("   urls", len(re.findall(r'<loc>', hh)))
