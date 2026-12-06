# Build educerro-text-pack v1 for Class 8 from per-page OCR JSON.
# Text is rebuilt from Tesseract's TSV (block / paragraph / line order). In Bangla-language books, words Tesseract
# itself scored below MASK_CONF are replaced by "…" (runs merged), as in the Class 7 pack, so unreadable OCR noise is
# never shown to students as if it were the book's words. English papers are kept as read (as for Class 7).
import json, gzip, hashlib, os, sys, re, datetime
sys.path.insert(0, "/home/user/c6"); import ocr
MASK_CONF = float(os.environ.get("MASK_CONF", "30"))
LATIN = re.compile(r"[A-Za-z@#$&*{}\[\]<>~^=+]")
REG = {b["key"]: b for b in json.load(open("/home/user/ih/app/src/lib/curriculum/data/grade6-books.json", encoding="utf-8"))}
def rebuild(tsv, mask, lang="ben"):
    rows = [l.split("\t") for l in tsv.splitlines()[1:]]
    paras, cur_key, line_key, lines, words = [], None, None, [], []
    out = []; masked = total = 0
    last_par = None; last_line = None; buf_line = []; buf_par = []
    def flush_line():
        nonlocal buf_line
        if buf_line: buf_par.append(" ".join(buf_line))
        buf_line = []
    def flush_par():
        nonlocal buf_par
        flush_line()
        if buf_par: out.append("\n".join(buf_par))
        buf_par = []
    for f in rows:
        if len(f) < 12 or f[0] != "5": continue
        w = f[11].strip()
        if not w: continue
        par = (f[2], f[3]); line = (f[2], f[3], f[4])
        if par != last_par: flush_par(); last_par = par; last_line = line
        elif line != last_line: flush_line(); last_line = line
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
if __name__ == "__main__":
    books = []; stats = []
    for key, (fname, lang) in ocr.BOOKS.items():
        reg = REG[key]; pdf = f"{ocr.SRC}/{fname}"
        n = ocr.pages_of(pdf); assert n == reg["pdfPages"], (key, n, reg["pdfPages"])
        sha = hashlib.sha256(open(pdf, "rb").read()).hexdigest()
        pages = []; m = t = 0
        for p in range(1, n + 1):
            d = json.load(open(f"/home/user/c6/pages/{key}/{p:04d}.json", encoding="utf-8"))
            text, mm, tt = rebuild(d["tsv"], reg["language"] == "bn", lang); m += mm; t += tt
            pages.append({"page": p, "text": text, "confidence": d["confidence"]})
        books.append({"bookId": reg["id"], "key": key, "sourceFile": fname, "sourceSha256": sha, "pdfPages": n, "pages": pages})
        stats.append((key, n, t, m, round(100 * m / max(t, 1), 2)))
    pack = {"format": "educerro-text-pack", "version": 1, "createdAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "engine": "Tesseract 5.5.5, tessdata_best (ben; ben+eng for Mathematics, Science and ICT; eng for English papers), 300 dpi", "books": books}
    out = "/home/user/c6/educerro-class6-text-pack.json.gz"
    with gzip.open(out, "wt", encoding="utf-8") as fh: json.dump(pack, fh, ensure_ascii=False)
    for s in stats: print(*s)
    print(out, os.path.getsize(out))
