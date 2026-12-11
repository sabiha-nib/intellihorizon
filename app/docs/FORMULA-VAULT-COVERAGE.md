# FormulaVault coverage (11 Dec 2026, for the 13 Dec 2026 release)

FormulaVault (`/formulas`) shows two kinds of entry, and it labels which is which on every card.

| Kind | Where it lives | Label on the card | Page number |
|---|---|---|---|
| **Verified against the book** | Database table `formulas`, entered and reviewed in admin Content Studio against an OCR passage | "Checked against the book" or "Teacher reviewed", with book, chapter, printed page and the passage | yes |
| **Curated, chapter-mapped** | `src/content/formulas.ts` (in code, reviewed like code) | "Chapter-mapped · page not yet verified" | no, on purpose |

## What "chapter-mapped" means, exactly

- The **chapter is real**: each entry points at a chapter id and title from the seed migrations (the registry
  imported from the owner-supplied NCTB PDFs). `tests/release-1213.unit.test.ts` checks every id and title against
  `supabase/migrations/*.sql` and checks that none is an answer-key chapter.
- The **formula is a standard, textbook-level statement** written by IntelliHorizon. Its form was checked by hand;
  the algebraic and trigonometric identities are also checked numerically in the unit test.
- It was **not matched to the printed page**. No textbook text is in this repository, so no page number is claimed.
  A book may use a different letter for the same quantity (for example `s` or `c` for specific heat).
- The markup is checked by the unit test: balanced `$` and braces, and only commands the in-app renderer supports.
- Nothing was generated in bulk. 103 entries is deliberately modest; every one was written and checked individually.

## Inventory

**Curated: 103 formulas across 38 chapters. Page-verified: 0.**
**Database, verified against the book (local test database, Class 7): 2** (`সমানুপাত`, continued ratio; printed
pages 18–19). Production holds whatever reviewers have approved there; this release does not change that table.

| Class | Subject | Formulas | Chapters |
|---|---|---:|---|
| 6 | Mathematics | 2 | অনুপাত ও শতকরা |
| 6 | Science | 1 | গতি |
| 7 | Mathematics | 10 | সমানুপাত ও লাভ-ক্ষতি (3), পরিমাপ (2), বীজগণিতীয় সূত্রাবলি ও প্রয়োগ (4), তথ্য ও উপাত্ত (1) |
| 7 | Science | 1 | তাপ ও তাপমাত্রা |
| 8 | Mathematics | 8 | মুনাফা (3), বীজগণিতীয় সূত্রাবলি ও প্রয়োগ (4), পিথাগোরাসের উপপাদ্য (1) |
| 8 | Science | 3 | পৃথিবী ও মহাকর্ষ (2), বর্তনী ও চলবিদ্যুৎ (1) |
| 9–10 | Mathematics | 31 | বীজগাণিতিক রাশি (3), সূচক ও লগারিদম (8), ত্রিকোণমিতিক অনুপাত (4), দূরত্ব ও উচ্চতা (1), সসীম ধারা (6), পরিমিতি (7), পরিসংখ্যান (2) |
| 9–10 | Higher Mathematics | 10 | সমীকরণ (1), অসীম ধারা (1), ত্রিকোণমিতি (1), দ্বিপদী বিস্তৃতি (2), স্থানাঙ্ক জ্যামিতি (4), সম্ভাবনা (1) |
| 9–10 | Physics | 31 | গতি (5), বল (3), কাজ, ক্ষমতা ও শক্তি (5), পদার্থের অবস্থা ও চাপ (3), বস্তুর ওপর তাপের প্রভাব (2), তরঙ্গ ও শব্দ (2), আলোর প্রতিফলন (3), আলোর প্রতিসরণ (2), স্থির বিদ্যুৎ (1), চল বিদ্যুৎ (5) |
| 9–10 | Chemistry | 6 | পদার্থের গঠন (1), মোলের ধারণা ও রাসায়নিক গণনা (4), এসিড-ক্ষারক সমতা (1) |
| 9–10 | Biology | 0 | the imported chapters contain no quantitative formulas |

## Known gaps

- **Classes 6–8 Science is thin** (5 formulas). The 2026 NCTB Classes 6–8 science books are activity-based and
  introduce few formulas; more can be added only after reading the chapters, not by guessing.
- **Classes 6–8 Mathematics** covers ratio, percentage, profit, algebraic identities, measurement and Pythagoras.
  Geometry chapters (angles, area of shapes) are not yet listed.
- **Class 9–10 Higher Mathematics** is partial (vectors, solid geometry, calculus-adjacent chapters are not listed).
- **No entry has a page number.** To promote one: open the chapter's OCR text in admin Content Studio, find the
  formula, create a database formula linked to the passage, and mark it reviewed. It then appears under
  "Verified against your book" with the page. The curated entry can then be removed in code.
- OCR of mathematics in the imported text is unreliable for Higher Mathematics, Physics and Chemistry; those
  passages stay on `math_unverified` hold until a reviewer corrects them, so they cannot back a verified formula yet.

## How to change it

Edit `src/content/formulas.ts`; add the chapter to `FORMULA_CHAPTERS` using the exact id and title from the seed
migration; then run `bun test tests/release-1213.unit.test.ts`.
