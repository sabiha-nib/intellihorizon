---
name: ih-educational-quality
description: Check IntelliHorizon learning content for educational accuracy: grade suitability, mathematics, source references and unsupported claims, before anything reaches students.
when_to_use: Use when reviewing questions, explanations, AI drafts, OCR corrections or curriculum mappings.
---

# Educational Quality

**Scope:** Content review; publishing still needs a person's approval in the admin panel.

## Inputs
- The items and their cited textbook pages.

## Procedure
1. Compare every statement with the cited passage (`passages` text and page). Mark unsupported statements.
2. Recompute every number and step exactly (`app/src/lib/learning/rules.ts`, `tutor/working.ts`).
3. Check the level: the class's own book and chapter, vocabulary a student of that class knows.
4. Check citations point to the right book, chapter and printed page.
5. Send items to the review queue; never set them to published yourself.

## Outputs
A review list: item, verdict, reason, page reference.

## Quality checks
- AI-generated items stay drafts until a reviewer publishes them.

## Safety
Never push, deploy, apply production migrations, change production configuration, delete production records or incur API charges without the owner's explicit approval in chat. Never touch `app/src/components/home/Home.tsx` (the landing page). Never reintroduce KnowledgeSpy, Blind Spot Mirror, Knowledge Autopsy or Study Momentum Engine. Never add email verification. Never invent NCTB text, questions, answers or page numbers.
