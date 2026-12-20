# Open-dataset question imports

Questions here come only from datasets published under an open licence that
allows reuse with credit. Nothing leaked, scraped or paywalled is used.

## SSC-BanglaTutor (Class 9–10 Physics, Chemistry, Biology)

- Dataset: *SSC-BanglaTutor: A Curriculum-Aligned Bengali Dataset for
  Intelligent Tutoring Systems*, Mendeley Data, version 2,
  doi:10.17632/krn9bzypsn.2, https://data.mendeley.com/datasets/krn9bzypsn/2
- Licence: CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)
- Changes we make: reworded options into ক–ঘ multiple choice, shuffled the
  answer position, mapped each item to a Class 9 chapter by keyword, and held
  back items that are unclear, duplicated or damaged.
- These are **not NCTB questions**. Every imported item is a `draft` and is
  shown to students only after a teacher reviews and publishes it in
  Admin → Review. Students see a "Source: … (CC BY 4.0, adapted)" line on
  every such question.

### Running

```bash
bun scripts/content/open-datasets/ssc-banglatutor.ts <out-dir> [dataset.zip]
```

The script checks the licence on the dataset record and stops if it is not
CC BY 4.0. It checks the SHA-256 of the download (or of a zip you pass in)
against the record. It writes two files:

- `ssc-banglatutor.sql`: idempotent inserts, so re-running inserts nothing new.
- `report.json`: counts per chapter and the reason each held-back item was
  held back.

Apply the SQL with `bun scripts/content/apply-sql-pg.ts`. Applying it to
production is a data change and needs the owner's approval first.
