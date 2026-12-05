# OCR the Class 8 PDFs page by page into /home/user/c8/pages/<key>/<page>.json ({page, text, confidence}).
# Resumable: pages already done are skipped. Stops cleanly before the time budget (seconds, argv[1]).
import json, os, subprocess, sys, time, tempfile
from concurrent.futures import ProcessPoolExecutor, as_completed
T0 = time.time(); BUDGET = float(sys.argv[1]) if len(sys.argv) > 1 else 800
BIN = "/home/user/mm/ocr/bin"; TD = "/home/user/tdbest"
SRC = "/home/user/c8/pdf"
BOOKS = {  # key: (file, tesseract languages)
  "sahittokonika": ("Secondary (BV)-2026_Class 8_Sahitto Konika_compressed.pdf", "ben"),
  "anandapath8": ("Secondary (BV)-2026_Class 8_Anondopath_compressed.pdf", "ben"),
  "bangla2-8": ("Secondary (BV)-2026_Class 8_Bangla Grammar_compressed.pdf", "ben"),
  "english1-8": ("Secondary (BV)-2026_Class 8_English For Today_compressed.pdf", "eng"),
  "english2-8": ("Secondary (BV)-2026_Class 8_English Grammar and Composition_compressed.pdf", "eng"),
  "math8": ("Secondary (BV)-2026_Class 8_Math_compressed.pdf", "ben+eng"),
  "science8": ("Secondary (BV)-2026_Class 8_Science_compressed.pdf", "ben+eng"),
  "bgs8": ("Secondary (BV)-2026_Class 8_BGS_compressed.pdf", "ben"),
  "ict8": ("Secondary (BV)-2026_Class 8_ICT_compressed (1).pdf", "ben+eng"),
}
def pages_of(pdf):
    out = subprocess.run([f"{BIN}/pdfinfo", pdf], capture_output=True, text=True).stdout
    return int([l for l in out.splitlines() if l.startswith("Pages:")][0].split()[1])
def one(key, pdf, lang, page):
    dest = f"/home/user/c8/pages/{key}/{page:04d}.json"
    with tempfile.TemporaryDirectory(dir="/home/user/c8/tmp") as d:
        subprocess.run([f"{BIN}/pdftoppm", "-r", "300", "-gray", "-png", "-f", str(page), "-l", str(page), "-singlefile", pdf, f"{d}/p"], check=True, capture_output=True)
        env = dict(os.environ, OMP_THREAD_LIMIT="1", TESSDATA_PREFIX=TD)
        subprocess.run([f"{BIN}/tesseract", f"{d}/p.png", f"{d}/o", "-l", lang, "--psm", "3", "txt", "tsv"], check=True, capture_output=True, env=env)
        text = open(f"{d}/o.txt", encoding="utf-8").read()
        tsv = open(f"{d}/o.tsv", encoding="utf-8").read()
        confs = []
        for line in open(f"{d}/o.tsv", encoding="utf-8").read().splitlines()[1:]:
            f = line.split("\t")
            if len(f) >= 12 and f[11].strip() and f[10] not in ("-1", ""):
                try: confs.append(float(f[10]))
                except ValueError: pass
    conf = round(sum(confs) / len(confs), 2) if confs else None
    tmp = dest + ".tmp"
    json.dump({"page": page, "text": text, "confidence": conf, "tsv": tsv}, open(tmp, "w", encoding="utf-8"), ensure_ascii=False)
    os.replace(tmp, dest)
    return key, page
if __name__ == "__main__":
    os.makedirs("/home/user/c8/tmp", exist_ok=True)
    todo = []
    for key, (f, lang) in BOOKS.items():
        pdf = f"{SRC}/{f}"; n = pages_of(pdf)
        os.makedirs(f"/home/user/c8/pages/{key}", exist_ok=True)
        todo += [(key, pdf, lang, p) for p in range(1, n + 1) if not os.path.exists(f"/home/user/c8/pages/{key}/{p:04d}.json")]
    workers = os.cpu_count() or 1
    print(f"{len(todo)} pages to do, {workers} workers", flush=True)
    done = 0
    with ProcessPoolExecutor(workers) as ex:
        futs = []
        it = iter(todo)
        for _ in range(workers * 2):
            nxt = next(it, None)
            if nxt: futs.append(ex.submit(one, *nxt))
        while futs:
            f = futs.pop(0); f.result(); done += 1
            if time.time() - T0 < BUDGET:
                nxt = next(it, None)
                if nxt: futs.append(ex.submit(one, *nxt))
    left = len(todo) - done
    print(f"done {done}, left {left}, {time.time()-T0:.0f}s", flush=True)
