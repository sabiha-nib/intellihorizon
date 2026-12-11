-- Scope: NCTB Bangla Medium only (Classes 6-10). English Version is out of scope; the English subject stays.
-- Humanities and Business Studies groups were never seeded for Classes 9-10, so there is nothing to remove for them.
--
-- 1. The English Version offerings were placeholders ("books_not_supplied"); no English Version textbook was ever
--    imported. Removing them leaves every Bangla Medium offering, book, chapter and passage untouched.
DELETE FROM subject_offerings WHERE medium = 'english';

-- 2. Students whose profile said "NCTB, English Version" had no books to learn from. They keep their class and are
--    moved to Bangla Medium, the only NCTB medium offered; they can change it on the Start page.
-- updated_at is TEXT in the app's ISO-8601 UTC format (new Date().toISOString()).
UPDATE profiles
SET curriculum = 'nctb-bangla', updated_at = to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
WHERE curriculum = 'nctb-english';
