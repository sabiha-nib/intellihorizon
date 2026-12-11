# Classes 9-10 (Bangla version) books

Twelve NCTB 2026 books supplied by the owner on 8 Dec 2026. NCTB prints one edition for Classes 9 and 10, so the
books are registered once, at grade 9; the app maps Class 10 to them (`bookGrade()` in `src/lib/curriculum/registry.ts`).

| File | What it does |
|---|---|
| `reg_*.py` | Chapter titles and printed start pages, read from each book's printed contents page |
| `make_registry_910.py` | Writes `src/lib/curriculum/data/grade9-books.json` (run from this folder) |
| `seed-header.sql` | Header for `scripts/content/gen-seed-migration.py 9 …` (writes `20261209120000_seed_grade9_10.sql`) |
| `ocr.py` | Page-by-page Tesseract OCR (300 dpi, tessdata_best), resumable |
| `check_offset.py`, `check_starts.py`, `check_starts2.py` | Check the registry against the OCR text: printed page = PDF page − 5, and each chapter's heading is on its first page |
| `pack_910.py` | Builds the text pack (`educerro-text-pack` v1) for Admin → Books |

Checks run on 9 Dec 2026: the offset is 5 in every book, and every chapter start matched the OCR text except BGS
chapter 4, which starts on printed page 45 (the contents page says 46); the registry uses 45.
