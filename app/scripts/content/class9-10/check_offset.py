# Printed page numbers (folios) seen in the OCR text against PDF page numbers: the registry assumes printed = PDF - 5.
import json, os, re, sys, collections
BN = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")
reg = {b["key"]: b for b in json.load(open("grade9-books.json"))}
for key in sys.argv[1:]:
    b = reg[key]; diffs = collections.Counter(); n = 0
    for p in range(10, b["pdfPages"] + 1):
        f = f"pages/{key}/{p:04d}.json"
        if not os.path.exists(f): continue
        lines = [l.strip() for l in json.load(open(f))["text"].splitlines() if l.strip()]
        if not lines: continue
        for l in (lines[0], lines[-1]):
            m = re.match(r"^([০-৯0-9]{1,3})\b", l.translate(BN)) or re.search(r"\b([0-9]{1,3})$", l.translate(BN))
            if m:
                v = int(m.group(1))
                if 0 < v < p: diffs[p - v] += 1; n += 1; break
    top = diffs.most_common(3)
    print(f"{key}: folios read on {n} pages; PDF minus printed: {top}")
