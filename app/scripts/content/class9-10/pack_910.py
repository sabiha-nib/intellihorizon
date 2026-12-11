# Build educerro-text-pack v1 for the Class 9-10 (Bangla version) books from per-page OCR JSON (ocr.py output).
# Same rules as the Class 7 and Class 8 packs: text is rebuilt from Tesseract's TSV (block / paragraph / line order);
# in Bangla-language books, words Tesseract itself scored below MASK_CONF are replaced by "…" (runs merged), so
# unreadable OCR noise is never shown to students as if it were the book's words. English papers are kept as read.
# Usage: python3 pack_910.py <pages-dir> <pdf-dir> <grade9-books.json> <out.json.gz> [key,...]
# Refuses to pack a book whose page files are missing or whose PDF page count differs from the registry.
import json, gzip, hashlib, os, sys, re, datetime, subprocess
PAGES, PDFDIR, REGFILE, OUT = sys.argv[1:5]
ONLY = set(sys.argv[5].split(",")) if len(sys.argv) > 5 else None
MASK_CONF = float(os.environ.get("MASK_CONF", "30"))
LATIN = re.compile(r"[A-Za-z@#$&*{}\[\]<>~^=+]")
FILES = {  # key -> (source PDF as supplied, OCR languages)
    "sahitto-910": ("Secondary__BV_-2026_Class_9-10_Bangla_Sahitto_compressed_3.pdf", "ben"),
    "sohopath-910": ("Secondary__BV_-2026_Class_9-10_Bangla_Sohopath_compressed_2.pdf", "ben"),
    "bangla2-910": ("Secondary__BV_-2026_Class_9-10_Bangla_Grammar_compressed_1.pdf", "ben"),
    "english1-910": ("Secondary__BV_-2026_Class_9-10_English_For_Today_compressed_1.pdf", "eng"),
    "english2-910": ("Secondary__BV_-2026_Class_9-10_English_Grammar_and_Composition_compressed_1.pdf", "eng"),
    "math-910": ("Secondary__BV_-2026_Class_9-10_Math_compressed_2.pdf", "ben+eng"),
    "highermath-910": ("Secondary__BV_-2026_Class_9-10_Higher_Math_compressed_1.pdf", "ben+eng"),
    "physics-910": ("Secondary__BV_-2026_Class_9-10_Physics_compressed_1.pdf", "ben+eng"),
    "chemistry-910": ("Secondary__BV_-2026_Class_9-10_Chemistry_compressed_3.pdf", "ben+eng"),
    "biology-910": ("Secondary__BV_-2026_Class_9-10_Biology_compressed_3.pdf", "ben+eng"),
    "bgs-910": ("Secondary__BV_-2026_Class_9-10_BGS_compressed_1.pdf", "ben"),
    "ict-910": ("Secondary__BV_-2026_Class_9-10_ICT_compressed__1__2.pdf", "ben+eng"),
}
REG = {b["key"]: b for b in json.load(open(REGFILE, encoding="utf-8"))}

def pages_of(pdf):
    out = subprocess.run(["pdfinfo", pdf], capture_output=True, text=True).stdout
    return int([l for l in out.splitlines() if l.startswith("Pages:")][0].split()[1])

def rebuild(tsv, mask, lang):
    out, buf_par, buf_line = [], [], []
    masked = total = 0
    last_par = last_line = None
    def flush_line():
        nonlocal buf_line
        if buf_line: buf_par.append(" ".join(buf_line))
        buf_line = []
    def flush_par():
        nonlocal buf_par
        flush_line()
        if buf_par: out.append("\n".join(buf_par))
        buf_par = []
    for line in tsv.splitlines()[1:]:
        f = line.split("\t")
        if len(f) < 12 or f[0] != "5": continue
        w = f[11].strip()
        if not w: continue
        par = (f[2], f[3]); ln = (f[2], f[3], f[4])
        if par != last_par: flush_par(); last_par = par; last_line = ln
        elif ln != last_line: flush_line(); last_line = ln
        total += 1
        c = float(f[10])
        if mask: w = w.replace("|", "।").replace("_", "")
        if not w: continue
        junk_latin = mask and LATIN.search(w) and (lang == "ben" or c < 60)
        if mask and (junk_latin or (c < MASK_CONF and not re.fullmatch(r"[০-৯0-9.,;:।!?()\-–—'\"‘’“”%/]+", w))):
            masked += 1
            if buf_line and buf_line[-1] == "…": continue
            w = "…"
        buf_line.append(w)
    flush_par()
    return "\n\n".join(out), masked, total

books, stats = [], []
for key, (fname, lang) in FILES.items():
    if ONLY and key not in ONLY: continue
    reg = REG[key]; pdf = f"{PDFDIR}/{fname}"
    n = pages_of(pdf); assert n == reg["pdfPages"], (key, n, reg["pdfPages"])
    missing = [p for p in range(1, n + 1) if not os.path.exists(f"{PAGES}/{key}/{p:04d}.json")]
    assert not missing, (key, "missing OCR pages", missing[:10], len(missing))
    sha = hashlib.sha256(open(pdf, "rb").read()).hexdigest()
    pages = []; m = t = 0
    for p in range(1, n + 1):
        d = json.load(open(f"{PAGES}/{key}/{p:04d}.json", encoding="utf-8"))
        assert d["page"] == p, (key, p)
        text, mm, tt = rebuild(d["tsv"], reg["language"] == "bn", lang); m += mm; t += tt
        pages.append({"page": p, "text": text, "confidence": d["confidence"]})
    books.append({"bookId": reg["id"], "key": key, "sourceFile": fname, "sourceSha256": sha, "pdfPages": n, "pages": pages})
    stats.append((key, n, t, m, round(100 * m / max(t, 1), 2)))
pack = {"format": "educerro-text-pack", "version": 1, "createdAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "engine": "Tesseract 5.3.4, tessdata_best (ben; ben+eng for Mathematics, Higher Mathematics, Physics, Chemistry, Biology and ICT; eng for English papers), 300 dpi", "books": books}
with gzip.open(OUT, "wt", encoding="utf-8") as fh: json.dump(pack, fh, ensure_ascii=False)
print("key pages words masked masked%")
for s in stats: print(*s)
print(OUT, os.path.getsize(OUT))
