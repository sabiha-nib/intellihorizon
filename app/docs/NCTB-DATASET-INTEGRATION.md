# NCTB dataset integration: investigation and status (14 Dec 2026)

This report covers the eight NCTB resources named in the December 2026 brief. For each one it gives what was
checked, the licence, what (if anything) IntelliHorizon now uses, and real counts. Nothing below is an estimate
presented as an import: where a number is the source's own claim, it says so.

## How this was investigated

The work ran in a cloud container whose network allows GitHub and package registries but refuses these hosts
(the proxy answered `403 connect_rejected`): `data.mendeley.com`, `nctb.gov.bd`, `www.nctb.gov.bd`,
`nctb.cloud`, `huggingface.co`. Resources served only from those hosts could not be
downloaded or inspected here. GitHub search (`search/repositories`, `search/code`) was used to find every
public repository that mirrors or builds on an NCTB dataset.

## Status of each resource

| # | Resource | Status | Licence | What IntelliHorizon uses |
|---|---|---|---|---|
| 1 | NCTB-SchoolText (Mendeley Data) | **Unavailable** from this environment | Not verifiable here (Mendeley page blocked) | Nothing |
| 2 | NCTB-SchoolText-EN | **Unavailable** from this environment | Not verifiable here | Nothing |
| 3 | NCTB-PrimaryText | **Unavailable** from this environment | Not verifiable here | Nothing (IntelliHorizon covers Classes 6-10 only) |
| 4 | NCTB QA dataset 2023 | **Unavailable** from this environment | Not verifiable here | Nothing |
| 5 | NCTBench / NCTB-QA (`ShihabRezaAdit/nctb-bench-rag-benchmark`, HF `ShihabReza/nctb-qa`) | **Unavailable** (data on Hugging Face, blocked); code inspected | Code MIT; dataset stated CC BY 4.0, but it contains verbatim NCTB textbook sentences (`evidence` field), which remain (c) NCTB | Nothing |
| 6 | NCTB-MCP (`Imnasir-X/nctb-mcp`, commit `5f2b12e`, dataset_version 0.1.0) | **Integrated partially (metadata only)** and **used for validation** | Metadata compilation CC BY 4.0; code MIT; textbook headings (c) NCTB | Chapter page ranges, topic headings, exercise counts for Class 9-10 |
| 7 | Official NCTB resources (nctb.gov.bd e-books) | **Unavailable** from this environment; **already the source of the books** | (c) NCTB, all rights reserved | The 2026 PDFs already in the library were supplied by the project owner; the app links students to the official book |
| 8 | NCTB.cloud | **Unavailable** from this environment | Not verifiable here | Nothing |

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

1. Allow these hosts for a session (environment network settings): `data.mendeley.com`, `huggingface.co`,
   `nctb.gov.bd`, `nctb.cloud`. Then read each Mendeley dataset's licence page before downloading anything.
2. Fetch NCTBench (`ShihabReza/nctb-qa`). Use it for benchmarking retrieval only, and do not ship its
   `evidence` text in the product.
3. Hash our own PDFs and compare them with NCTB-MCP's `source.sha256` to confirm both describe the same files.
4. Re-run `scripts/nctb-structure.py` when NCTB-MCP publishes verified data.
