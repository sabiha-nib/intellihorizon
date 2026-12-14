"""Cross-check BanglaEdu Bench item references against IntelliHorizon's Class 9-10 chapter index.

Usage: python3 -I scripts/nctb-crosscheck-banglaedu.py <banglaedu-bench>/data/dev src/content/nctb-structure-9-10.json

Reads only the public dev split (item metadata: class, subject, chapter number/title, topic_id). It does not copy
item text into IntelliHorizon: the items carry a do-not-train canary and are used here for validation only.
Prints counts: items per class band, items whose chapter id resolves to one of our chapters, and title agreement.
"""
import json
import pathlib
import sys
import unicodedata

dev_dir, index_path = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
index = json.loads(index_path.read_text("utf8"))
by_src = {c["src"]: (cid, c) for cid, c in index["chapters"].items()}
norm = lambda s: unicodedata.normalize("NFC", s or "").replace("‌", "").strip()

items = [json.loads(line) for f in sorted(dev_dir.glob("*.jsonl")) for line in f.read_text("utf8").splitlines() if line.strip()]
ids = {i["id"] for i in items}
nine10 = [i for i in items if set(i.get("class_level") or []) & {9, 10}]
resolved, topic_ok, unresolved = 0, 0, []
for i in nine10:
    tid = i.get("topic_id") or ""
    src = ":".join(tid.split(":")[:5])  # nctb:phy:c9-10:bn:ch01
    hit = by_src.get(src)
    if not hit:
        unresolved.append((i["id"], i.get("subject"), tid))
        continue
    resolved += 1
    t = tid.split(":")[5] if len(tid.split(":")) > 5 else ""
    if t.startswith("t") and t[1:].isdigit():
        n = f'{int(src.rsplit("ch", 1)[1])}.{int(t[1:])}'
        topic_ok += any(x["n"] == n for x in hit[1]["topics"])
print(json.dumps({
    "files": sorted(f.name for f in dev_dir.glob("*.jsonl")),
    "items": len(items), "unique_ids": len(ids), "class_9_10_items": len(nine10),
    "chapter_resolved": resolved, "topic_number_found": topic_ok,
    "unresolved": unresolved,
}, ensure_ascii=False, indent=1))
