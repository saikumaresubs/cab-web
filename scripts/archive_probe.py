"""Probe: can GitHub's servers read October archives of PIB, The Hindu, BusinessLine, AIR, DTE?"""
import re, html, urllib.request, urllib.parse, http.cookiejar
UA = {"User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36"}
cj = http.cookiejar.CookieJar(); op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
def get(url, data=None):
    req = urllib.request.Request(url, data=data, headers=UA)
    with op.open(req, timeout=40) as r:
        return r.status, r.read().decode("utf-8", "replace")
def show(name, url):
    try:
        s, h = get(url); print(f"== {name} {s} len={len(h)}"); return h
    except Exception as e:
        print(f"== {name} ERROR {e}"); return ""
h = show("PIB allRel", "https://pib.gov.in/allRel.aspx?reg=3&lang=1")
sel = re.findall(r'(?is)<select[^>]*name="([^"]+)"[^>]*>(.*?)</select>', h)
for n, body in sel:
    opts = re.findall(r'value="([^"]*)"[^>]*>([^<]*)<', body)
    print("SELECT", n, len(opts), opts[:3], opts[-2:])
hid = dict(re.findall(r'(?is)<input[^>]*type="hidden"[^>]*name="([^"]+)"[^>]*value="([^"]*)"', h))
print("HIDDEN", {k: len(v) for k, v in hid.items()})
print("PRIDs today", len(set(re.findall(r'PRID=(\d+)', h))))
print("postback refs", set(re.findall(r"__doPostBack\('([^']+)'", h)))
print("onchange", re.findall(r'(?is)<select[^>]*name="([^"]+)"[^>]*onchange="([^"]{0,120})', h))
names = [n for n, _ in sel]
form = dict(hid)
for n in names:
    ln = n.lower()
    if "day" in ln or "date" in ln: form[n] = "1"
    elif "month" in ln: form[n] = "10"
    elif "year" in ln: form[n] = "2026"
for t in [n for n in names if "day" in n.lower()]:
    form["__EVENTTARGET"] = t
print("FORM", {k: v for k, v in form.items() if not k.startswith("__V")})
try:
    s, h2 = get("https://pib.gov.in/allRel.aspx?reg=3&lang=1", urllib.parse.urlencode(form).encode())
    ids = sorted(set(re.findall(r'PRID=(\d+)', h2)))
    print("POSTBACK", s, len(h2), "PRIDs", len(ids), ids[:2], ids[-2:])
    m = re.findall(r'(?is)<a[^>]+PRID=\d+[^>]*>(.*?)</a>', h2)[:3]; print("TITLES", [html.unescape(re.sub('<[^>]+>', '', x)).strip()[:80] for x in m])
except Exception as e:
    print("POSTBACK ERROR", e)
for p in (2325000, 2328000, 2331000):
    hh = show(f"PIB PRID {p}", f"https://pib.gov.in/PressReleasePage.aspx?PRID={p}")
    d = re.search(r'(\d{1,2} [A-Z]{3} 20\d\d[^<]{0,20})', hh); r = re.search(r'by PIB ([A-Za-z ]+)', hh)
    print("   date", d.group(1) if d else None, "region", r.group(1).strip() if r else None)
for name, url in [("Hindu archive", "https://www.thehindu.com/archive/web/2026/10/01/"),
                  ("BL archive", "https://www.thehindubusinessline.com/archive/web/2026/10/01/"),
                  ("AIR home", "https://newsonair.gov.in/"),
                  ("AIR sitemap", "https://newsonair.gov.in/sitemap.xml"),
                  ("AIR sitemap_index", "https://newsonair.gov.in/sitemap_index.xml"),
                  ("DTE sitemap", "https://www.downtoearth.org.in/sitemap.xml"),
                  ("Mint sitemap", "https://www.livemint.com/sitemap/2026-10-01.xml")]:
    hh = show(name, url)
    links = set(re.findall(r'https?://[^"\'<> ]+?\.(?:ece|html)', hh)) | set(re.findall(r'<loc>([^<]+)</loc>', hh))
    print("   links", len(links), sorted(links)[:4])
