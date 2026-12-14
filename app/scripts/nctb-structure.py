# Regenerates src/content/nctb-structure-9-10.json from a local checkout of github.com/Imnasir-X/nctb-mcp (data/*.json)
# and the local Postgres registry. Usage: python3 -I scripts/nctb-structure.py <nctb-mcp>/data src/content/nctb-structure-9-10.json
import json, subprocess, sys, unicodedata, difflib, hashlib
D, OUT = sys.argv[1], sys.argv[2]
MAP = {"physics":"physics-9-10-bn","chemistry":"chemistry-9-10-bn","biology":"biology-9-10-bn","higher-math":"hmath-9-10-bn",
       "mathematics":"mathematics-9-10-bn","ict":"ict-9-10-bn","bgs":"bgs-9-10-bn","bangla-2nd":"bangla-byakaron-9-10-bn",
       "english-1st":"english-for-today-9-10-en","english-2nd":"english-grammar-9-10-en","bangla-1st":"bangla-sahitya-9-10-bn"}
def q(sql):
    return [r.split("|") for r in subprocess.run(["psql","-h","127.0.0.1","-p","54329","-U","postgres","-d","wftest","-Atc",sql],capture_output=True,text=True).stdout.strip().splitlines()]
n = lambda s: unicodedata.normalize("NFC", s or "").replace(" ","").replace("‌","").lower()
chapters, report = {}, {}
for key, f in MAP.items():
    d = json.load(open(f"{D}/{f}.json"))
    ours = q(f"select c.id,c.position,c.title,c.start_page from chapters c join textbooks t on t.id=c.textbook_id where t.grade=9 and t.subject_key='{key}' and t.title not like '%সহপাঠ%' order by c.position")
    topics = {}
    for t in d["topics"]:
        topics.setdefault(t["chapter_id"], []).append({"n": t["number"], "t": t["title"], "en": t.get("title_alt"), "p": t["page"]["printed"], "lv": t["level"]})
    matched = 0
    for o in ours:
        best = max(d["chapters"], key=lambda c: difflib.SequenceMatcher(None, n(o[2]), n(c["title"])).ratio())
        r = difflib.SequenceMatcher(None, n(o[2]), n(best["title"])).ratio()
        if r < 0.8: continue
        same_page = bool(o[3]) and int(o[3]) == best["pages"]["start"]["pdf"]
        if not same_page and r < 0.95: continue
        matched += 1
        chapters[o[0]] = {"src": best["id"], "printed": [best["pages"]["start"]["printed"], best["pages"]["end"]["printed"]],
                          "pdf": [best["pages"]["start"]["pdf"], best["pages"]["end"]["pdf"]], "pdfAgrees": same_page,
                          "counts": {k: v for k, v in best.get("counts", {}).items() if v}, "topics": topics.get(best["id"], [])}
    report[key] = {"book": d["book"]["id"], "edition": d["book"]["edition"], "ours": len(ours), "source": len(d["chapters"]), "matched": matched,
                   "topics": sum(len(topics.get(c["id"], [])) for c in d["chapters"]), "sha256": d["book"].get("source", {}).get("sha256")}
meta = {"source": "nctb-mcp (github.com/Imnasir-X/nctb-mcp), data/*.json, dataset_version " + json.load(open(f"{D}/physics-9-10-bn.json"))["dataset_version"],
        "license": "Metadata compilation CC BY 4.0 (c) Nasir Khan / nctb-mcp; code MIT. Textbook headings (c) NCTB, all rights reserved; used to point students to the official page.",
        "verified": "Machine-extracted (OCR) by the source; verified=false there. IntelliHorizon matched each chapter by title and by PDF start page against its own registry.",
        "books": report}
json.dump({"meta": meta, "chapters": chapters}, open(OUT, "w"), ensure_ascii=False, separators=(",", ":"))
print(json.dumps(report, indent=0)); print(len(chapters), "chapters,", sum(len(c["topics"]) for c in chapters.values()), "topics")
