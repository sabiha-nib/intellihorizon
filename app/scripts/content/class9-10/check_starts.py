# Chapter openers seen in the OCR text (a page whose first line is "<ordinal> অধ্যায়") against the registry's chapter start pages.
import json, sys, os, re
reg = {b["key"]: b for b in json.load(open("grade9-books.json"))}
for key in sys.argv[1:]:
    b = reg[key]
    exp = {c["printedStart"] + b["pageOffset"] for c in b["chapters"] if c["label"] and "অধ্যায়" in c["label"]}
    seen = set()
    for p in range(8, b["pdfPages"] + 1):
        f = f"pages/{key}/{p:04d}.json"
        if not os.path.exists(f): continue
        lines = [l for l in json.load(open(f))["text"].splitlines() if l.strip()]
        if any(re.search(r"অধ্যায়\s*$", l) and len(l) < 25 for l in lines[:3]): seen.add(p)
    print(key, "registry-only", sorted(exp - seen), "ocr-only", sorted(seen - exp))
