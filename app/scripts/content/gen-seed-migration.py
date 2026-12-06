# Writes the additive seed migration for one class from src/lib/curriculum/data/grade<N>-books.json.
import json, sys
G = int(sys.argv[1]); out = sys.argv[2]; header = sys.argv[3] if len(sys.argv) > 3 else None
APP = "/home/user/ih/app"
books = json.load(open(f"{APP}/src/lib/curriculum/data/grade{G}-books.json", encoding="utf-8"))
SUBJ = [("bangla-1st","Bangla 1st Paper"),("bangla-2nd","Bangla 2nd Paper"),("english-1st","English 1st Paper"),("english-2nd","English 2nd Paper"),("mathematics","Mathematics"),("science","Science"),("bgs","Bangladesh and Global Studies"),("ict","Information and Communication Technology")]
q = lambda v: "NULL" if v is None else (str(v) if isinstance(v, int) else "'" + str(v).replace("'", "''") + "'")
TS = f"'2026-12-0{'5' if G == 8 else '7'}T00:00:00Z'"
L = [] if header is None else open(header, encoding="utf-8").read().rstrip("\n").split("\n")
for m, st in (("bangla","books_supplied"),("english","books_not_supplied")):
    for s, _ in SUBJ: L.append(f"INSERT INTO subject_offerings (grade, medium, subject_id, status) VALUES ({G}, '{m}', '{s}', '{st}') ON CONFLICT DO NOTHING;")
name = dict(SUBJ)
for b in books:
    v = [b["id"], "nctb-2026", G, "bangla", b["subjectId"], name[b["subjectId"]], b["key"], b["title"], b["language"], "National Curriculum and Textbook Board (NCTB)", b["edition"], None, "permission_pending",
         "PDF supplied by the site owner. Students see short excerpts with citations only; NCTB permission pending.", None, b["pdfPages"], b["pageOffset"], "discovered", None, None]
    L.append("INSERT INTO textbooks (id, version_id, grade, medium, subject_key, subject_name, paper, title, language, publisher, edition, official_url, license_status, license_note, file_sha256, page_count, page_offset, status, approved_by, created_by, created_at, updated_at, book_key, extraction_method) VALUES ("
             + ", ".join(q(x) for x in v) + f", {TS}, {TS}, {q(b['key'])}, NULL) ON CONFLICT DO NOTHING;")
for b in books:
    for c in b["chapters"]:
        L.append("INSERT INTO chapters (id, textbook_id, position, label, title, start_page, end_page, created_at, updated_at) VALUES ("
                 + ", ".join([q(c["id"]), q(b["id"]), str(c["position"]), q(c["label"]), q(c["title"]), str(c["printedStart"] + b["pageOffset"]), str(c["printedEnd"] + b["pageOffset"])]) + f", {TS}, {TS}) ON CONFLICT DO NOTHING;")
open(out, "w", encoding="utf-8").write("\n".join(L) + "\n"); print(out, len(L))
