---
name: ih-rag-curriculum
description: Work on IntelliHorizon textbook ingestion and retrieval: registry and chapters, OCR text packs, passage visibility, retrieval quality and citation grounding for NCTB books.
when_to_use: Use for new books or classes, OCR packs, retrieval misses, wrong citations or chapter/page errors.
---

# Rag Curriculum

**Scope:** Curriculum data, import pipeline and retrieval; not answer wording.

## Inputs
- The books or questions involved; the student class and version.

## Procedure
1. Registry: `app/src/lib/curriculum/registry.ts`, `data/grade*-books.json`; Class 10 maps to the grade-9 set via `bookGrade()`.
2. Check chapter starts and page offsets against OCR text before trusting a contents page (see `app/scripts/content/class9-10/check_*.py`).
3. Packs: build with the class's pack script; validate with `bun scripts/content/import-pack.ts <pack> <out>`; the owner imports through Admin → Books and approves each book.
4. Retrieval: `retrieval.server.ts` (`STUDENT_VISIBLE`, `scopeSql`), grounding in `ai/grounding.ts`. Measure with `app/tests/retrieval-eval.ts` before and after a change.
5. Real textbook pages never go into the public repo; test packs use team-written text.

## Outputs
Registry/pack/retrieval change with before/after retrieval numbers.

## Quality checks
- Offsets verified on printed folios.
- No passage marked reviewed without a person comparing it to the page image.

## Safety
Scope is NCTB Bangla Medium, Classes 6-10; Classes 9-10 offer the Science group only. Never add English Version or Humanities/Business Studies books, offerings or selectors (`tests/curriculum-scope.unit.test.ts` guards this). The English subject stays.
Never push, deploy, apply production migrations, change production configuration, delete production records or incur API charges without the owner's explicit approval in chat. Never touch `app/src/components/home/Home.tsx` (the landing page). Never reintroduce KnowledgeSpy, Blind Spot Mirror, Knowledge Autopsy or Study Momentum Engine. Never add email verification. Never invent NCTB text, questions, answers or page numbers.
