"""Fetch the day's PIB (Delhi, English) release list and each release's text; write data/pib/latest.json."""
import json, re, html, datetime, urllib.request, time, os
UA = {"User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36"}
def get(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=40) as r:
        return r.read().decode("utf-8", "replace")
def text(h):
    h = re.sub(r"(?is)<(script|style)[^>]*>.*?</\1>", " ", h)
    h = re.sub(r"(?i)<br\s*/?>|</p>|</li>|</h\d>", "\n", h)
    h = html.unescape(re.sub(r"<[^>]+>", " ", h))
    return re.sub(r"[ \t\r\f\v]+", " ", re.sub(r"\n\s*\n+", "\n", h)).strip()
ist = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=5, minutes=30)
page = get("https://pib.gov.in/allRel.aspx?reg=3&lang=1")
items, ministry = [], ""
# ministry headings are <h3 class="font104">...</h3>; releases are <a ... PRID=NNN ...>title</a>
for m in re.finditer(r'(?is)<h3[^>]*>(.*?)</h3>|<a[^>]+PRID=(\d+)[^>]*>(.*?)</a>', page):
    if m.group(1) is not None:
        ministry = text(m.group(1))
    else:
        t = text(m.group(3))
        if t and not any(i["prid"] == m.group(2) for i in items):
            items.append({"prid": m.group(2), "ministry": ministry, "title": t})
for it in items:
    for u in (f"https://pib.gov.in/PressReleaseIframePage.aspx?PRID={it['prid']}",
              f"https://pib.gov.in/PressReleasePage.aspx?PRID={it['prid']}"):
        try:
            body = text(get(u))
            i = body.find(it["title"][:40])
            it["text"] = (body[i:] if i >= 0 else body)[:2500]
            it["url"] = f"https://pib.gov.in/PressReleasePage.aspx?PRID={it['prid']}"
            break
        except Exception as e:
            it["error"] = str(e)[:120]
    time.sleep(0.5)
out = {"date": ist.strftime("%Y-%m-%d"), "fetched_ist": ist.strftime("%Y-%m-%d %H:%M"), "count": len(items), "items": items}
os.makedirs("data/pib", exist_ok=True)
json.dump(out, open("data/pib/latest.json", "w"), ensure_ascii=False, indent=1)
json.dump(out, open(f"data/pib/{out['date']}.json", "w"), ensure_ascii=False, indent=1)
print(out["count"], "items;", sum(1 for i in items if i.get("text")), "with text")
