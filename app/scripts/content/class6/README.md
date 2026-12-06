# Class 6 text pack: how it was made

The nine Class 6 NCTB PDFs (2026, Bangla Version) have no usable text layer, so their text was read by OCR.

1. `make_registry.py` wrote `src/lib/curriculum/data/grade6-books.json` from the books' printed contents pages
   (ids are uuid5, so they never change).
2. `ocr.py` renders every page at 300 dpi (poppler) and reads it with Tesseract 5.5.5 and the `tessdata_best` models:
   `ben` for the Bangla books, `ben+eng` for Mathematics, Science and ICT, `eng` for the two English papers.
   It is resumable and keeps Tesseract's word-level TSV for each page.
3. `pack.py` rebuilds each page's text from the TSV and writes `educerro-class6-text-pack.json.gz`
   (format `educerro-text-pack` v1, with each source PDF's SHA-256). In the Bangla books, words Tesseract scored
   below 30 and stray Latin-letter noise are shown as `…`, so OCR noise is never presented as the book's words.
4. `bun scripts/content/import-pack.ts <pack> <out>` checks the pack against the registry and plans the passages;
   the owner imports it in Content Studio and approves each book before students see any of it.

Paths inside the scripts point at the build machine (`/home/user/c6/...`); adjust them to rerun.

The seed migration (supabase/migrations/20261207120000_seed_grade6.sql) is written by scripts/content/gen-seed-migration.py.
