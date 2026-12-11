# Adding books: Classes 9–10 and English Version (G08, G09)

Status on 9 Dec 2026:

- **Classes 9–10, Bangla Version: registered** (branch `feature/class-9-10`, not in the 9 Dec release). The owner
  supplied twelve books on 8 Dec 2026: বাংলা সাহিত্য, বাংলা সহপাঠ, বাংলা ভাষার ব্যাকরণ ও নির্মিতি, English For Today,
  English Grammar and Composition, গণিত, উচ্চতর গণিত, পদার্থবিজ্ঞান, রসায়ন, জীববিজ্ঞান, বাংলাদেশ ও বিশ্বপরিচয়,
  তথ্য ও যোগাযোগ প্রযুক্তি. NCTB prints one 9–10 edition, so the books are stored once at grade 9 and Class 10 reads
  them (`bookGrade()` in the registry; the student's own class is kept everywhere else). New subjects: Higher
  Mathematics, Physics, Chemistry, Biology. Chapters come from each book's printed contents page and were checked
  against the OCR text (chapter heading on the registry's first page; printed page = PDF page − 5 in every book).
  One correction from that check: BGS chapter 4 starts on printed page 45, not 46 as the contents page prints.
  Generator and sources: `scripts/content/class9-10/`; seed: `20261209120000_seed_grade9_10.sql`.
  Not supplied, so not offered: the Class 9–10 general Science book (for non-science groups), the Business Studies and
  Humanities group books, religion and the other optional subjects. Every Class 9–10 student currently sees all eleven
  supplied subjects; offering subjects by group needs the group decision below.
  Book text: an OCR text pack of all twelve books (`educerro-class9-10-text-pack.json.gz`) was produced off-line and
  handed to the owner. It is imported through Admin → Books after the seed migration and this code are deployed;
  every imported book waits for approval.
- **English Version: blocked by missing data.** No English Version books have been supplied, so none are in the
  product, and nothing was generated in their place. The registry says so to students (`OFFERINGS` in
  `src/lib/curriculum/registry.ts`: English Version rows are `books_not_supplied`).

## What is needed from the owner

For each class and version:
1. The official NCTB PDFs for every subject (2026 edition), as files, not links.
2. Which edition/year each PDF is, and the official download URL (for the "read it in the official book" link).
3. Any written NCTB permission (sets `license_status = 'permitted'`; without it students get excerpts, not whole
   chapters, and offline packs carry no book text).
4. For Classes 9–10: the group structure to offer (Science / Business Studies / Humanities) and which optional
   subjects; this decides the subject list and can't be guessed.

## The pipeline that already exists (used for Classes 6, 7 and 8)

1. `scripts/content/classN/make_registry.py` writes `src/lib/curriculum/data/gradeN-books.json` from each book's
   printed contents page (stable uuid5 ids).
2. `ocr.py` renders each page at 300 dpi and reads it with Tesseract 5 (`tessdata_best`): `ben` for Bangla books,
   `ben+eng` for Mathematics, Science and ICT, `eng` for English. English Version books would use `eng` throughout
   (plus `ben` for Bangla-language papers).
3. `pack.py` builds an `educerro-text-pack` v1 file with each PDF's SHA-256; low-confidence words are shown as `…`.
4. `bun scripts/content/import-pack.ts <pack> <out>` validates the pack against the registry and plans passages; the
   owner imports it in Admin → Books and approves each book before students see it.
5. Add the offering to `OFFERINGS` with status `books_supplied`, and add the grade to the grade-N data import.

The Class 6 and 8 scripts contain build-machine paths (`/home/user/c8/...`); copy the folder to `classN` and adjust.

## Checks before release
- `bun scripts/content/retrieval-check.ts` on the new books.
- Spot-check OCR on 10 random pages per book in Admin → OCR quality.
- No passage is marked reviewed until a person compares it with the page image.
