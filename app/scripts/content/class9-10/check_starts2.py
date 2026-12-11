# Chapter openers seen in the OCR text for books whose chapters are not labelled "<ordinal> অধ্যায়":
# Bangla grammar ("পরিচ্ছেদ N"), English For Today ("Unit One"), English Grammar ("01 The Noun"), Sahitya and Sahapath (title lines).
import json, os, re, difflib
BN = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")
WORDS = "One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen".split()
reg = {b["key"]: b for b in json.load(open("grade9-books.json"))}
def lines(k, p, n=4):
    f = f"pages/{k}/{p:04d}.json"
    return [l.strip() for l in json.load(open(f))["text"].splitlines() if l.strip()][:n] if os.path.exists(f) else []
def report(k, seen):
    b = reg[k]
    exp = {c["position"]: c["printedStart"] + 5 for c in b["chapters"]}
    bad = [(n, exp.get(n), p) for n, p in sorted(seen.items()) if exp.get(n) != p]
    missing = [n for n in exp if n not in seen]
    print(k, "checked", len(seen), "mismatched (chapter, registry pdf page, seen pdf page):", bad, "not detected:", missing)
def scan(k, rx, conv):
    seen = {}
    for p in range(8, reg[k]["pdfPages"] + 1):
        for l in lines(k, p):
            m = re.match(rx, l.translate(BN))
            if m:
                n = conv(m.group(1))
                if n and n not in seen: seen[n] = p
                break
    return seen
report("bangla2-910", scan("bangla2-910", r"^পরিচ্ছেদ\s*([0-9]{1,2})\s*$", int))
report("english1-910", scan("english1-910", r"^Unit\s+([A-Z][a-z]+)\s*$", lambda w: WORDS.index(w) + 1 if w in WORDS else None))
report("english2-910", scan("english2-910", r"^([0-2][0-9])\s+[A-Z]", lambda d: int(d) if 1 <= int(d) <= 21 else None))
for k in ("sahitto-910", "sohopath-910"):
    b = reg[k]; seen = {}
    for c in b["chapters"]:
        t = c["title"].split(" (")[0]
        best = max(range(c["printedStart"] + 5 - 3, c["printedStart"] + 5 + 4), key=lambda p: max([difflib.SequenceMatcher(None, t, l).ratio() for l in lines(k, p, 2)] or [0]))
        seen[c["position"]] = best
    report(k, seen)
