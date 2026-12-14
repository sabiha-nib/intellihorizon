# NCTB dataset integration: investigation and status (14 Dec 2026)

This report covers the eight NCTB resources named in the December 2026 brief. For each one it gives what was
checked, the licence, what (if anything) IntelliHorizon now uses, and real counts. Nothing below is an estimate
presented as an import: where a number is the source's own claim, it says so.

## How this was investigated

The first pass ran with these hosts blocked: `data.mendeley.com`, `nctb.gov.bd`, `www.nctb.gov.bd`,
`nctb.cloud`, `huggingface.co`. On 14 Dec 2026 the project owner allowed them, plus `us.aws.cdn.hf.co`
(Hugging Face file storage), in the Default cloud environment, and each resource was checked again. GitHub search
(`search/repositories`, `search/code`) was used to find public repositories built on NCTB data.

What the second pass found per host:
- `data.mendeley.com`: the public API (`/public-api/datasets/<id>`) answers, giving title, description, licence,
  file list and SHA-256 of every file. **File downloads do not work from a script:** the file URLs return a
  Cloudflare "Just a moment..." challenge page (HTTP 403) instead of the file. Every download was checked against
  the published SHA-256 and rejected. No Mendeley data was imported.
- `huggingface.co`: works; NCTBench downloaded (below).
- `nctb.gov.bd` and `www.nctb.gov.bd`: the network allows them, but the server presents a certificate for
  `ndmis.gov.bd` without its intermediate certificate (`unable to verify the first certificate`). TLS
  verification was not switched off, so these pages were not read.
- `nctb.cloud`: works. It describes itself as "an independent textbook archive" of NCTB textbooks, carries
  "(c) 2026 NCTB. All rights reserved", and links PDFs hosted on an Oracle object-storage host
  (`objectstorage.ap-dcc-gazipur-1.oraclecloud15.com`). Its 2026 secondary page listed one document (an
  assessment guide), not the Class 6-10 textbooks. Nothing was downloaded.

## Status of each resource

| # | Resource | Status | Licence (as published) | Counts (from the publisher unless marked measured) |
|---|---|---|---|---|
| 1 | NCTB-SchoolText (Mendeley `f3882ccczp` v1, DOI 10.17632/f3882ccczp.1) | **Metadata only**: download blocked by Cloudflare | CC BY 4.0 for the dataset; the underlying text is NCTB textbook text, (c) NCTB | 58,872 passage chunks, 1,535 chapters, 34 subjects, Classes 1-10; Tesseract OCR; one 12.2 MB zip |
| 2 | NCTB-SchoolText-EN (Mendeley `xwr5vy66nb` v1) | **Metadata only**: download blocked; and **incompatible** (English-medium books; IntelliHorizon is Bangla-medium only) | CC BY 4.0; text (c) NCTB | 50,502 chunks, 800 chapters, 86 books, Classes 1-10; 7.7 MB zip |
| 3 | NCTB-PrimaryText (Mendeley `w3hj4m45d9` v1) | **Metadata only**; and **incompatible** (Classes 1-5; IntelliHorizon covers 6-10) | CC BY 4.0; text (c) NCTB | 1.4 MB zip; chunk count not stated |
| 4 | NCTB QA dataset 2023 ("Textbook Dataset from NCTB", Mendeley `gktc5y2sy2` v1, Sept 2023) | **Metadata only**: download blocked | CC BY 4.0; passages are NCTB textbook text | about 3,000 human-annotated QA pairs from Classes 6-10 books, passages of about 387 words; one 4.1 MB CSV |
| 5 | NCTBench / NCTB-QA (HF `ShihabReza/nctb-qa`, revision `fbef3ff`) | **Downloaded and profiled; benchmarking only, not imported** | Dataset stated CC BY 4.0, but the `evidence` and `source_text` fields are verbatim NCTB textbook text, (c) NCTB | **Measured:** train 12,203 pairs, test 200 pairs, 0 duplicate questions; Science and ICT only, Classes 6-9; Bangla: 5,812 train and 93 test pairs |
| 6 | NCTB-MCP (`Imnasir-X/nctb-mcp`, commit `5f2b12e`) | **Integrated partially (metadata only)** and **used for validation** | Metadata CC BY 4.0; code MIT; headings (c) NCTB | **Measured:** 163 matched chapters, 458 topics |
| 7 | Official NCTB resources (nctb.gov.bd) | **Unavailable**: the site's TLS certificate chain is broken | (c) NCTB, all rights reserved | The 2026 PDFs already in the library were supplied by the project owner |
| 8 | NCTB.cloud | **Inspected, not used**: an independent mirror, not an official NCTB source; no open licence | Marked (c) NCTB, all rights reserved | None |

Also found on Mendeley: **BD-SciQA-9-10** (`ktdbjc3rrd` v2, 10 Dec 2026, CC BY 4.0).
- It contains 25,555 synthetic QA pairs for Class 9-10 Physics, Chemistry and Biology (39 chapters).
- They are aligned with the **English-version** books, so they don't match IntelliHorizon's Bangla-medium scope.
- Status: metadata only, with the download blocked like the others.

### NCTBench in detail

The data came from the Hugging Face file storage in two Parquet files, train (sha256 `43f271e1e251fb30...`)
and test (`802c5f177e272f57...`). It was kept in the scratch area and is not in the repository.

It is not used in the product, for three reasons:
1. Its evidence text is copied from NCTB books.
2. Its source books are the pilot-curriculum Science and ICT books (`Science_ben_class9.pdf` and so on). Its
   Class 9 "Science" is a different book from the 2026 Physics, Chemistry and Biology books in the library.
3. It has no Class 10 items.

What it is useful for: the 93-item Bangla test split could benchmark retrieval for Classes 6-8 Science and ICT,
once those books' text is imported and if the editions match. This was **not run**: no imported text to
retrieve from for those books in this environment, and no model calls were authorised.

Related open dataset found during the search and used:

| Resource | Status | Licence | Use |
|---|---|---|---|
| BanglaEdu Bench (`Imnasir-X/banglaedu-bench`, commit `d05caff`) | **Used for validation** | Code MIT; item text CC BY 4.0; carries a do-not-train canary | Its public dev-split item references were checked against our chapter index (below). No item text is copied into the app. |

Not used: `jahin-7/PhysicsMate` and `Lut4Sayem/bangla-rag-bench` (no NCTB data of their own; the first has no
licence file, so its contents are not reusable).

## What was integrated from NCTB-MCP

NCTB-MCP publishes, per 2026 Class 9-10 book, the chapter list with printed and PDF page ranges, a topic
outline (number, Bangla heading, sometimes an English heading, printed page), and counts of objectives,
worked examples and exercise questions. It contains **no textbook body text** and marks everything
`verified=false` (machine-extracted).

`scripts/nctb-structure.py` reads the NCTB-MCP `data/*.json` files and matches each source chapter to an
IntelliHorizon chapter id from the local database. A match needs a title similarity above 0.8, and when the
similarity is below 0.95 the PDF start page must agree too. Only matched chapters are written to
`src/content/nctb-structure-9-10.json` (84 KB), together with the source, licence and the source's own SHA-256
of each book PDF, for provenance.

Real counts from that file:

| Subject | Our chapters | Source chapters | Matched | Topic headings |
|---|---|---|---|---|
| Physics | 13 | 13 | 13 | 190 |
| Chemistry | 12 | 12 | 12 | 141 |
| Biology | 14 | 14 | 14 | 127 |
| Higher Mathematics | 14 | 14 | 13 | 0 |
| Mathematics | 18 (one is the answer-key section) | 17 | 17 | 0 |
| ICT | 6 | 6 | 6 | 0 |
| Bangladesh and Global Studies | 15 | 15 | 15 | 0 |
| Bangla 2nd Paper (grammar) | 49 | 43 | 41 | 0 |
| English 1st Paper | 17 | 11 | 11 | 0 |
| English 2nd Paper | 23 | 21 | 21 | 0 |
| Bangla 1st Paper (Sahitya) | 53 | 2 | 0 | 0 |
| **Total** | | | **163 chapters** | **458 topics** |

For Physics, Chemistry and Biology every chapter title and PDF start page agrees between the two sources.
In 2 matched chapters the PDF start page differs; those keep the source's pages and carry `pdfAgrees: false`.
Topic outlines exist in the source only for the three science books, so only those chapters list topics.

### Where students see it

- `getChapter` returns `structure` for a chapter (`src/lib/curriculum/nctb-structure.ts`).
- The chapter page shows the printed page range, an "Inside this chapter" list of topic headings with page
  numbers, and the textbook's worked-example and exercise counts. It also says where the data comes from:
  "Headings and page numbers from the open nctb-mcp index (CC BY 4.0). They were extracted by machine, so
  check them against the official NCTB book. The book's text belongs to NCTB."
- A chapter with no match shows none of this. Nothing is guessed or filled in.

## Validation with BanglaEdu Bench

`scripts/nctb-crosscheck-banglaedu.py` reads the public dev split (4 files, 96 items, 96 unique ids). Of these,
28 items are for Classes 9-10. All 28 chapter references resolve to an IntelliHorizon chapter through the
index above, and all 28 topic numbers exist in that chapter's topic list. BanglaEdu Bench and NCTB-MCP come
from the same author and share a structure layer, so this checks internal consistency and our matching. It is
not an independent check of the books. The items themselves were not imported: they are benchmark data with
a do-not-train canary, and the tutor's answers were not scored against them. Scoring would need real model
calls, and this work was not authorised to make paid API calls.

## Curriculum infrastructure: what exists and what does not

What exists:
- **Hierarchy in the database:** grade → medium (Bangla only) → subject → textbook → chapter → page-level
  passages (`textbooks`, `chapters`, `passages` tables). Questions link to chapters.
- **Curriculum-locked retrieval:** the tutor only searches books whose text is imported and approved, with
  passage visibility checks.
- **Provenance:** owner-supplied PDFs are recorded per book; the structure file now records source, licence
  and source SHA-256.
- **Topic level:** for 39 science chapters, from NCTB-MCP.

What does not exist yet:
- **Section, topic and passage rows in the database.** The new topic data is a static, versioned JSON file,
  not tables.
- **A public curriculum API.** The filters live in server functions (`getCatalog`, `getSubject`, `getChapter`).
- **SHA-256 of our own PDFs.** The library database stores none, so the source's hashes could not be compared
  with our files.
- **Hash-based dedup of passages, and OCR or maths clean-up of new text.** No new body text was imported in
  this round, so there was nothing to run them on.

## To finish the job

1. **Mendeley files:** download the four datasets in a browser from their Mendeley pages. The site blocks
   scripted downloads. Check each file against the SHA-256 the Mendeley API publishes, then place them for
   import. Read the licence notes again before importing NCTB-SchoolText into the database: the CC BY licence
   covers the compilation, but the passages are NCTB's own text.
2. **nctb.gov.bd:** works only once NCTB fixes its certificate chain.
3. **Our own PDFs:** hash them and compare with NCTB-MCP's `source.sha256`.
4. **Updates:** re-run `scripts/nctb-structure.py` when NCTB-MCP publishes verified data.
