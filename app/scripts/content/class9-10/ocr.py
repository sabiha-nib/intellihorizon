# OCR Class 9-10 PDFs page by page into <out>/<key>/<page>.json ({page, text, confidence, tsv}). Resumable.
# Usage: python3 ocr.py <out> <budget_s> <workers> <tessdata> key=pdf=lang [key=pdf=lang ...]
import json, os, subprocess, sys, time, tempfile
from concurrent.futures import ProcessPoolExecutor, as_completed
T0 = time.time()
OUT, BUDGET, WORKERS, TD = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
JOBS = [a.split("=", 2) for a in sys.argv[5:]]
def pages_of(pdf):
    out = subprocess.run(["pdfinfo", pdf], capture_output=True, text=True).stdout
    return int([l for l in out.splitlines() if l.startswith("Pages:")][0].split()[1])
def one(key, pdf, lang, page):
    dest = f"{OUT}/{key}/{page:04d}.json"
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(["pdftoppm", "-r", "300", "-gray", "-png", "-f", str(page), "-l", str(page), "-singlefile", pdf, f"{d}/p"], check=True, capture_output=True)
        env = dict(os.environ, OMP_THREAD_LIMIT="1", TESSDATA_PREFIX=TD)
        subprocess.run(["tesseract", f"{d}/p.png", f"{d}/o", "-l", lang, "--psm", "3", "txt", "tsv"], check=True, capture_output=True, env=env)
        text = open(f"{d}/o.txt", encoding="utf-8").read()
        tsv = open(f"{d}/o.tsv", encoding="utf-8").read()
    confs = []
    for line in tsv.splitlines()[1:]:
        f = line.split("\t")
        if len(f) >= 12 and f[11].strip() and f[10] not in ("-1", ""):
            try: confs.append(float(f[10]))
            except ValueError: pass
    conf = round(sum(confs) / len(confs), 2) if confs else None
    tmp = dest + ".tmp"
    json.dump({"page": page, "text": text, "confidence": conf, "tsv": tsv}, open(tmp, "w", encoding="utf-8"), ensure_ascii=False)
    os.replace(tmp, dest)
    return key, page
todo = []
for key, pdf, lang in JOBS:
    os.makedirs(f"{OUT}/{key}", exist_ok=True)
    for p in range(1, pages_of(pdf) + 1):
        if not os.path.exists(f"{OUT}/{key}/{p:04d}.json"): todo.append((key, pdf, lang, p))
print("todo", len(todo), flush=True)
done = 0
with ProcessPoolExecutor(WORKERS) as ex:
    futs = []
    it = iter(todo)
    for _ in range(WORKERS * 2):
        n = next(it, None)
        if n: futs.append(ex.submit(one, *n))
    while futs:
        for f in as_completed(futs):
            futs.remove(f)
            try: f.result(); done += 1
            except Exception as e: print("ERR", e, flush=True)
            if time.time() - T0 < BUDGET:
                n = next(it, None)
                if n: futs.append(ex.submit(one, *n))
            break
print("done", done, "remaining", len(todo) - done, "secs", int(time.time() - T0), flush=True)
