"""October 2026 backfill fetcher. Usage: archive_fetch.py pib <start> <end> | air | dte   -> out/*.jsonl"""
import sys, re, html, json, time, datetime, urllib.request, urllib.parse, os
from concurrent.futures import ThreadPoolExecutor
UA = {"User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36"}
Y, M = 2026, 10
os.makedirs("out", exist_ok=True)
def get(url, tries=3):
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                return r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code in (404, 410): return ""
            time.sleep(2 + 3 * k)
        except Exception:
            time.sleep(2 + 3 * k)
    return None
def text(h):
    h = re.sub(r"(?is)<(script|style)[^>]*>.*?</\1>", " ", h)
    h = re.sub(r"(?i)<br\s*/?>|</p>|</li>|</h\d>|</div>", "\n", h)
    h = html.unescape(re.sub(r"<[^>]+>", " ", h))
    return re.sub(r"[ \t\r\f\v]+", " ", re.sub(r"\n\s*\n+", "\n", h)).strip()
MON = {m: i for i, m in enumerate("JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(), 1)}
HEADS = re.compile(r"^(Ministry|Department|Prime Minister|President|Vice President|Cabinet|NITI|Election Commission|PIB|Comptroller|Lok Sabha|Rajya Sabha|Office of|National|Special Service)", re.I)
def pib_one(prid):
    h = None
    for u in (f"https://pib.gov.in/PressReleaseIframePage.aspx?PRID={prid}", f"https://pib.gov.in/PressReleasePage.aspx?PRID={prid}"):
        h = get(u)
        if h: break
    if not h: return {"prid": prid, "miss": h is None}
    m = re.search(r"(\d{1,2}) ([A-Z]{3}) (20\d\d) (\d+:\d+ ?[AP]M) by PIB ([A-Za-z ]+?)(?:\s|<|$)", h)
    if not m: return {"prid": prid, "nodate": True}
    d = datetime.date(int(m.group(3)), MON.get(m.group(2), 1), int(m.group(1)))
    item = {"prid": prid, "date": d.isoformat(), "time": m.group(4), "region": m.group(5).strip()}
    if d.year != Y or d.month != M or item["region"] != "Delhi": return item
    hs = [text(x) for x in re.findall(r"(?is)<h2[^>]*>(.*?)</h2>", h)]
    hs = [x for x in hs if len(x) > 15]
    body = text(h)
    title = hs[0] if hs else ""
    if not title:
        t = re.search(r"(?is)<title>(.*?)</title>", h); title = text(t.group(1)) if t else ""
    asc = sum(c.isascii() for c in title) / max(1, len(title))
    if asc < 0.8: item["lang"] = "other"; return item
    lines = [l.strip() for l in body.split("\n") if l.strip()]
    ministry = next((l for l in lines[:60] if HEADS.match(l) and len(l) < 90 and l != title), "")
    i = body.find(title[:40]) if title else -1
    item.update(title=title, ministry=ministry, url=f"https://pib.gov.in/PressReleasePage.aspx?PRID={prid}",
                text=(body[i:] if i >= 0 else body)[:2500], keep=True)
    return item
def pib(a, b):
    with ThreadPoolExecutor(6) as ex, open(f"out/pib_{a}.jsonl", "w") as f:
        n = k = 0
        for it in ex.map(pib_one, range(a, b)):
            f.write(json.dumps(it, ensure_ascii=False) + "\n"); n += 1; k += bool(it.get("keep"))
            if n % 500 == 0: print(n, "scanned,", k, "kept", flush=True)
    print("PIB", a, b, "scanned", n, "kept", k)
def air():
    out, day = [], datetime.date(Y, M, 1)
    while day.month == M:
        nxt = day + datetime.timedelta(days=1); page = 1
        while True:
            q = urllib.parse.urlencode({"after": f"{day}T00:00:00", "before": f"{nxt}T00:00:00", "per_page": 100, "page": page,
                                        "_fields": "date,link,title,excerpt,categories"})
            h = get("https://www.newsonair.gov.in/wp-json/wp/v2/posts?" + q)
            try: rows = json.loads(h) if h else []
            except Exception: rows = []
            if not isinstance(rows, list): rows = []
            for r in rows:
                out.append({"date": r["date"], "url": r["link"], "title": text(r["title"]["rendered"]),
                            "summary": text((r.get("excerpt") or {}).get("rendered", ""))[:600], "cats": r.get("categories", [])})
            if len(rows) < 100: break
            page += 1
        day = nxt
    with open("out/air.jsonl", "w") as f:
        for r in out: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print("AIR", len(out))
def dte():
    out, day = [], datetime.date(Y, M, 1)
    while day.month == M:
        h = get(f"https://www.downtoearth.org.in/sitemap/sitemap-daily-{day}.xml") or ""
        for u in re.findall(r"<loc>(https://www\.downtoearth\.org\.in/[^<]+)</loc>", h):
            parts = u.split("/")[3:]
            if len(parts) < 2: continue
            out.append({"date": day.isoformat(), "url": u, "section": parts[0], "title": parts[-1].replace("-", " ").capitalize()})
        day += datetime.timedelta(days=1)
    with open("out/dte.jsonl", "w") as f:
        for r in out: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print("DTE", len(out))
if __name__ == "__main__":
    if sys.argv[1] == "pib": pib(int(sys.argv[2]), int(sys.argv[3]))
    elif sys.argv[1] == "air": air()
    else: dte()
