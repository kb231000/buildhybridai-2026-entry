"""Extract deadline + criteria text from the fetched rules page. Read-only check."""
import re
import html

raw = open('C:/Users/kb130/AppData/Local/Temp/rules.html', encoding='utf-8', errors='ignore').read()

dates = []
for m in re.finditer(r'[Nn]ov[ember]*[^"<>]{0,70}2026', raw):
    s = m.group(0)
    if s not in dates:
        dates.append(s)
print("DATE mentions:")
for d in dates[:8]:
    print("  ", d[:120])

m = re.search(r'"deadline[^}]{0,200}', raw)
print("deadline JSON:", m.group(0)[:220] if m else "n/a")

text = re.sub(r'<script[^>]*>.*?</script>', ' ', raw, flags=re.S)
text = html.unescape(re.sub(r'<[^>]+>', ' ', text))
text = re.sub(r'\s+', ' ', text)
for kw in ['deadline', 'Gemini Nano 4', 'App Check', 'free tier', '3 minutes', 'Apache']:
    hits = [m.start() for m in re.finditer(re.escape(kw), text, re.I)][:2]
    for h in hits:
        print(f"[{kw}] ...{text[max(0, h-100):h+220]}...")
