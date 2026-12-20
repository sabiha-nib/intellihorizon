import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { currentUser, rateLimit, sameOrigin } from "../auth/session.server";
import { bindings } from "../bindings.server";
import { retrieve, type Scope } from "../curriculum/retrieval.server";
import { catalog, studentContext } from "../curriculum/student.server";
import { SUBJECT_IDS, SUBJECTS, isSubjectId, offeringFor, stripScopeNames, subjectsForGrade } from "../curriculum/registry";
import { resolveQuestionScope, validateSubjectContext } from "../curriculum/subject-scope.server";
import { detectIntent, evalArithmetic, isArithmetic, keyTerms, queryTerms, stem, toAsciiDigits, wordCoverage } from "../curriculum/text";
import type { ThreadSummary, TutorMessage, TutorPayload } from "../tutor/types";
import { PERSONA_IDS, STYLE_AID, STYLE_IDS, STYLE_PROMPT, guideQuestions, styleTerms, teachingMode } from "../tutor/teach";
import { LESSONS as CHAPTER_LESSONS } from "../learning/lessons";
import { learnerContext } from "../learning/context.server";
import { type Understood, explain, explainGeneral, understandQuery } from "../ai/explain.server";
import { webResearch, webResearchEnabled } from "../ai/web-research.server";
import { banglishTerms } from "../tutor/banglish";
import { embedConfig, rrf } from "../ai/provider";
import { semanticSearch } from "../curriculum/semantic.server";
import { buildExcerpts, visibleById } from "../curriculum/retrieval.server";
import { rewriteToBangla, rewriteToEnglish } from "../curriculum/glossary";
import { MAX_EXCERPTS } from "../curriculum/config";
import { LANG_MODES, detectLanguage, explanationLanguage } from "../tutor/language";
import { checkWorking, looksLikeWorking } from "../tutor/working";
import { buildRegistry } from "../agents/agents";
import { runAndStore } from "../agents/store.server";
import type { D1Database } from "@cloudflare/workers-types";

type Fail = { ok: false; code: string };
const fail = (code: string): Fail => ({ ok: false, code });
const now = () => new Date().toISOString();

async function guard() {
  const { DB } = bindings();
  if (!DB) return { error: fail("unavailable_now") } as const;
  if (!sameOrigin()) return { error: fail("bad_origin") } as const;
  const me = await currentUser();
  if (!me) return { error: fail("signed_out") } as const;
  return { DB, me, error: null } as const;
}


const CONFUSED = /(বুঝিনি|বুঝতে পারছি না|বুঝলাম না|বুঝি নাই|আবার বলো|সহজ করে|don'?t understand|do not understand|confus|not clear|still lost|simpler|explain again)/i;

function parsePayload(s: string | null): TutorPayload | null {
  if (!s) return null;
  try { return JSON.parse(s) as TutorPayload; } catch { return null; }
}

/* ─────────── Scope for the context picker ─────────── */

/** Subjects with at least one passage that contains most of the question's words as words. */
function strongSubjects(excerpts: { text: string; source: { subjectKey: string; subjectName: string } }[], terms: string[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const e of excerpts) if (!m.has(e.source.subjectKey) && wordCoverage(e.text, terms) >= 0.6) m.set(e.source.subjectKey, e.source.subjectName);
  return m;
}

export const tutorScope = createServerFn({ method: "GET" }).handler(async () => {
  const { DB } = bindings();
  const me = await currentUser();
  if (!DB || !me) return { ok: false as const, code: "signed_out" };
  const ctx = await studentContext(DB, me.id);
  const offering = offeringFor(ctx.grade, ctx.medium);
  const books = ctx.grade !== null && ctx.medium !== null ? await catalog(DB, ctx.grade, ctx.medium) : [];
  const ready = books.filter((b) => b.status === "indexed");
  const chapters = ready.length
    ? (await DB.prepare(`SELECT id, textbook_id, position, label, title FROM chapters WHERE textbook_id IN (${ready.map(() => "?").join(",")}) ORDER BY position`).bind(...ready.map((b) => b.id)).all<{ id: string; textbook_id: string; position: number; label: string | null; title: string }>()).results ?? []
    : [];
  // Every subject of the student's class is always listed; each says which of its books the tutor can search right now.
  const subjects = subjectsForGrade(ctx.grade).map((s) => ({ id: s.id, label: s.label, short: s.short, hue: s.hue, books: books.filter((b) => b.subject_key === s.id).map((b) => ({ id: b.id, title: b.title, language: b.language, status: b.status })) }));
  return { ok: true as const, ctx, offering, subjects, books: ready, chapters };
});

/* ─────────── Threads ─────────── */

export const listThreads = createServerFn({ method: "POST" })
  .inputValidator(z.object({ search: z.string().max(100).default(""), subjectId: z.enum(SUBJECT_IDS).nullable().default(null) }))
  .handler(async ({ data }) => {
    const g = await guard();
    if (g.error) return g.error;
    const q = data.search.trim();
    const like = `%${q.replace(/[%_\\]/g, (c) => "\\" + c)}%`;
    const where = ["th.user_id = ?"];
    const args: string[] = [g.me.id];
    if (q) { where.push("(th.title LIKE ? ESCAPE '\\' OR EXISTS (SELECT 1 FROM tutor_messages m WHERE m.thread_id = th.id AND m.role = 'student' AND m.text LIKE ? ESCAPE '\\'))"); args.push(like, like); }
    if (data.subjectId) { where.push("COALESCE(th.subject_key, t.subject_key) = ?"); args.push(data.subjectId); }
    const rows = await g.DB.prepare(
      `SELECT th.id, th.title, th.updated_at, th.textbook_id, th.chapter_id, COALESCE(th.subject_key, t.subject_key) AS subject_key,
              COALESCE(c.title, t.title) AS context_label
         FROM tutor_threads th LEFT JOIN textbooks t ON t.id = th.textbook_id LEFT JOIN chapters c ON c.id = th.chapter_id
        WHERE ${where.join(" AND ")}
        ORDER BY th.updated_at DESC LIMIT 50`,
    ).bind(...args).all<{ id: string; title: string; updated_at: string; textbook_id: string | null; chapter_id: string | null; subject_key: string | null; context_label: string | null }>();
    const threads: ThreadSummary[] = (rows.results ?? []).map((r) => ({ id: r.id, title: r.title, updatedAt: r.updated_at, textbookId: r.textbook_id, chapterId: r.chapter_id, contextLabel: r.context_label, subjectKey: r.subject_key }));
    return { ok: true as const, threads };
  });

export const getThread = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const g = await guard();
    if (g.error) return g.error;
    const th = await g.DB.prepare(
      `SELECT th.id, th.title, th.textbook_id, th.chapter_id, COALESCE(th.subject_key, t.subject_key) AS subject_key, t.title AS book_title, c.title AS chapter_title, c.position AS chapter_position
         FROM tutor_threads th LEFT JOIN textbooks t ON t.id = th.textbook_id LEFT JOIN chapters c ON c.id = th.chapter_id
        WHERE th.id = ? AND th.user_id = ?`,
    ).bind(data.id, g.me.id).first<{ id: string; title: string; textbook_id: string | null; chapter_id: string | null; subject_key: string | null; book_title: string | null; chapter_title: string | null; chapter_position: number | null }>();
    if (!th) return fail("not_found");
    const rows = await g.DB.prepare("SELECT id, role, text, payload, feedback, created_at FROM (SELECT * FROM tutor_messages WHERE thread_id = ? ORDER BY id DESC LIMIT 200) ORDER BY id")
      .bind(th.id).all<{ id: number; role: "student" | "tutor"; text: string; payload: string | null; feedback: number | null; created_at: string }>();
    const messages: TutorMessage[] = (rows.results ?? []).map((m) => ({ id: m.id, role: m.role, text: m.text, payload: parsePayload(m.payload), feedback: m.feedback, createdAt: m.created_at }));
    return { ok: true as const, thread: th, messages };
  });

export const renameThread = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid(), title: z.string().min(1).max(80) }))
  .handler(async ({ data }) => {
    const g = await guard();
    if (g.error) return g.error;
    const r = await g.DB.prepare("UPDATE tutor_threads SET title = ? WHERE id = ? AND user_id = ?").bind(data.title.trim(), data.id, g.me.id).run();
    return (r.meta?.changes ?? 0) > 0 ? { ok: true as const } : fail("not_found");
  });

export const deleteThread = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const g = await guard();
    if (g.error) return g.error;
    const owned = await g.DB.prepare("SELECT id FROM tutor_threads WHERE id = ? AND user_id = ?").bind(data.id, g.me.id).first();
    if (!owned) return fail("not_found");
    await g.DB.batch([g.DB.prepare("DELETE FROM tutor_messages WHERE thread_id = ?").bind(data.id), g.DB.prepare("DELETE FROM tutor_threads WHERE id = ?").bind(data.id)]);
    return { ok: true as const };
  });

/* ─────────── Asking ─────────── */

export const ask = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    threadId: z.string().uuid().nullable(),
    question: z.string().min(1).max(1000),
    // Only the eight registry subject ids are accepted; anything else is rejected by the validator.
    subjectId: z.enum(SUBJECT_IDS).nullable().default(null),
    textbookId: z.string().uuid().nullable().default(null),
    chapterId: z.string().uuid().nullable().default(null),
    /** true: the subject/book/chapter fields are the student's current choice (null = all subjects). false: reuse the thread's. */
    scopeExplicit: z.boolean().default(false),
    /** Teaching approach. It changes presentation and follow-ups only; retrieval rules stay the same. */
    persona: z.enum(PERSONA_IDS).default("mentor"),
    style: z.enum(STYLE_IDS).nullable().default(null),
    /** Explanation language: auto (follow the question), Bangla, English or mixed. Remembered on the profile. */
    langMode: z.enum(LANG_MODES as [string, ...string[]]).default("auto"),
  }))
  .handler(async ({ data }) => {
    // The whole answer must fit well inside the 60-second function limit and the page's wait, AI included.
    const deadlineAt = Date.now() + 44000;
    const g = await guard();
    if (g.error) return g.error;
    const question = data.question.normalize("NFC").trim();
    if (!question) return fail("empty_question");
    if (!(await rateLimit(`ask:${g.me.id}`, 40, 600))) return fail("rate_limited");

    const student = await studentContext(g.DB, g.me.id);
    let threadId = data.threadId;
    let requested = { subjectId: data.subjectId as string | null, textbookId: data.textbookId, chapterId: data.chapterId };
    if (threadId) {
      const th = await g.DB.prepare("SELECT id, subject_key, textbook_id, chapter_id FROM tutor_threads WHERE id = ? AND user_id = ?").bind(threadId, g.me.id)
        .first<{ id: string; subject_key: string | null; textbook_id: string | null; chapter_id: string | null }>();
      if (!th) return fail("not_found");
      if (!data.scopeExplicit && !data.subjectId && !data.textbookId && !data.chapterId)
        requested = { subjectId: th.subject_key && isSubjectId(th.subject_key) ? th.subject_key : null, textbookId: th.textbook_id, chapterId: th.chapter_id };
    }
    // Learning memory for this conversation: only the previous turn (never the whole history), plus confusion signals.
    let prev: { question: string; payload: TutorPayload | null } | null = null;
    let confusion = 0;
    if (threadId) {
      const recent = (await g.DB.prepare("SELECT role, text, payload FROM tutor_messages WHERE thread_id = ? ORDER BY id DESC LIMIT 8").bind(threadId).all<{ role: string; text: string; payload: string | null }>()).results ?? [];
      const lastTutor = recent.find((m) => m.role === "tutor");
      const lastStudent = recent.find((m) => m.role === "student");
      if (lastStudent) prev = { question: lastStudent.text, payload: parsePayload(lastTutor?.payload ?? null) };
      confusion = recent.filter((m) => m.role === "student" && CONFUSED.test(m.text)).length;
    }
    if (CONFUSED.test(question)) confusion++;
    if (data.style === "beginner") confusion++;
    if (data.langMode !== "auto") await g.DB.prepare("UPDATE profiles SET tutor_lang = ? WHERE user_id = ?").bind(data.langMode, g.me.id).run().catch(() => undefined);
    const checked = await validateSubjectContext(g.DB, student, requested);
    if (!checked.ok) return fail(checked.code);
    const selected = checked.ctx;

    const offering = offeringFor(student.grade, student.medium);
    const resolved = resolveQuestionScope(question, student, selected);
    // A book or subject named in the question decides where to search; its name is not itself a search word.
    let terms = queryTerms(resolved.kind === "scope" ? stripScopeNames(question, { bookId: resolved.book?.id, subjectId: resolved.from === "question" ? resolved.ctx.subjectId : null }) : question);
    const base: TutorPayload = {
      status: "needs_context", intent: detectIntent(question), terms, excerpts: [], keyTerms: [],
      scope: { grade: student.grade, medium: student.medium, textbookId: selected.textbookId, chapterId: selected.chapterId, booksInScope: 0, subjectKey: selected.subjectId },
      subject: { subjectId: selected.subjectId, from: selected.subjectId ? "selected" : null, book: null },
      offering: offering ? { grade: offering.grade, medium: offering.medium, status: offering.status } : null,
      practice: null, lesson: null,
    };
    const langInfo = detectLanguage(question);
    const teachMode = teachingMode(data.persona, data.style);
    const explainLang = explanationLanguage(question, data.langMode as "auto", teachMode.lang);
    base.language = { question: langInfo.primary, mixed: langInfo.mixed, explanation: explainLang };
    // A follow-up with few words of its own ("why?", "explain more simply") continues the previous topic.
    let followUp = false;
    // So does a short question that points back ("why does it need sunlight?", "eta keno hoy?", "এটা কেন হয়?").
    const refersBack = /\b(it|this|that|they|them|its|these|those)\b|\b(eta|eti|seta|ota|oita|eita)\b|এটা|এটি|ওটা|সেটা|এর\s/i.test(question) && question.split(/\s+/).length <= 10;
    if (prev?.payload?.terms?.length && (terms.length < 2 || refersBack) && !isArithmetic(question)) {
      terms = [...new Set([...prev.payload.terms, ...terms])].slice(0, 12);
      followUp = true;
      base.terms = terms;
    }
    let payload: TutorPayload;
    if (looksLikeWorking(question)) {
      // Worked steps: checked line by line with exact arithmetic; the first step that doesn't hold is shown.
      payload = { ...base, status: "working_check", working: checkWorking(question), lesson: null };
    } else if (isArithmetic(question)) {
      try {
        const r = evalArithmetic(question);
        payload = { ...base, status: "calculation", calc: { expression: question.replace(/[=?]\s*$/, "").trim(), decimal: r.decimal, fraction: r.fraction } };
      } catch (e) {
        payload = { ...base, status: "calculation", calc: { expression: question, error: (e as Error).message } };
      }
    } else if (resolved.kind === "unsupported") {
      payload = { ...base, status: "unsupported_subject", unsupported: resolved.label, lesson: null };
    } else if (resolved.kind === "conflict") {
      payload = { ...base, status: "subject_conflict", conflict: { selected: resolved.selected, named: resolved.named, bookId: resolved.bookId }, lesson: null };
    } else if (!terms.length) {
      payload = base;
    } else {
      const ctx = resolved.ctx;
      const scope: Scope = { grade: student.grade, medium: student.medium, subjectKey: ctx.subjectId, textbookId: ctx.textbookId, chapterId: ctx.chapterId };
      const mode = teachMode;
      let r = await retrieve(g.DB, scope, terms);
      let understood: Understood | null = null;
      let rewrite: TutorPayload["rewrite"] = null;
      // Banglish (Bangla in Latin letters): the curriculum words, in Bangla script, are what the Bangla-medium books contain.
      if (langInfo.banglish) {
        const bt = banglishTerms(question);
        const gl = rewriteToBangla(bt.unknown.join(" "));
        const t2 = [...new Set([...bt.bangla, ...gl.terms].flatMap((x) => queryTerms(x)))];
        if (t2.length) {
          const r2 = await retrieve(g.DB, scope, t2);
          if (r2.excerpts.length && (!r.excerpts.length || r2.bestCoverage >= r.bestCoverage)) { r = r2; terms = t2; rewrite = { from: "banglish", matched: [], searched: [...bt.bangla, ...gl.terms] }; }
        }
      }
      // An English question from a Bangla-medium student about a curriculum concept ("Explain photosynthesis"): the
      // English-language books may use the word in passing, but the subject book teaches it in Bangla. When the glossary
      // knows the concept and the Bangla search finds a content subject that uses those words, prefer it.
      if (!langInfo.banglish && langInfo.primary === "en" && !ctx.subjectId && !ctx.textbookId && r.excerpts.length && r.excerpts[0].source.subjectKey.startsWith("english")) {
        const rw = rewriteToBangla(question);
        if (rw.terms.length) {
          const t2 = [...new Set(rw.terms.flatMap((x) => queryTerms(x)))];
          const r2 = await retrieve(g.DB, scope, t2);
          const strong2 = [...strongSubjects(r2.excerpts, t2).keys()].filter((k) => !k.startsWith("english"));
          if (strong2.length) { r = { ...r2, excerpts: r2.excerpts.filter((e) => e.source.subjectKey === strong2[0]) }; terms = t2; rewrite = { from: "en", matched: rw.matched, searched: rw.terms }; }
        }
      }
      // A chosen chapter is a preference, not a wall: if it has nothing on this, look in the rest of the subject.
      let broadened = false;
      if (!r.excerpts.length && scope.chapterId) {
        const r2 = await retrieve(g.DB, { ...scope, chapterId: null }, terms);
        if (r2.excerpts.length) { r = r2; broadened = true; }
      }
      // Cross-language retrieval: an English (or mixed) question about Bangla-medium text is rewritten into the book's
      // own terms with the curriculum glossary, and the rewrite is reported to the student. No match, no rewrite.
      if (!r.excerpts.length && r.booksInScope > 0) {
        const rw = langInfo.primary === "en" || langInfo.mixed ? rewriteToBangla(question) : rewriteToEnglish(question);
        if (rw.terms.length) {
          const t2 = [...new Set(rw.terms.flatMap((x) => queryTerms(x)))];
          const r2 = await retrieve(g.DB, scope, t2);
          if (r2.excerpts.length) { r = r2; terms = t2; rewrite = { from: langInfo.primary, matched: rw.matched, searched: rw.terms }; }
        }
      }
      // Still nothing: let the model read what the student means (Banglish, spelling, informal wording) and search again
      // with the textbook terms it gives, in the whole subject.
      if (!r.excerpts.length && r.booksInScope > 0) {
        understood = await understandQuery(g.DB, bindings() as unknown as Record<string, string | undefined>, { userId: g.me.id, question, grade: student.grade ?? 7, subject: ctx.subjectId, previous: prev?.question ?? null, deadlineAt });
        if (understood) {
          const kw = [...understood.keywordsBn, ...understood.keywordsEn];
          const t3 = [...new Set(kw.flatMap((x) => queryTerms(x)))].slice(0, 12);
          if (t3.length) {
            const r3 = await retrieve(g.DB, { ...scope, chapterId: null }, t3);
            if (r3.excerpts.length) { r = r3; terms = t3; broadened = broadened || !!scope.chapterId; rewrite = { from: "understood", matched: [], searched: kw }; }
          }
        }
      }
      // Weak match: the words found only part of the question. Search by meaning: let the model say what the student is
      // asking about in textbook terms, then search the whole subject with those terms and keep whichever covers more.
      if (r.excerpts.length && r.bestCoverage < 0.6 && r.booksInScope > 0 && !understood) {
        understood = await understandQuery(g.DB, bindings() as unknown as Record<string, string | undefined>, { userId: g.me.id, question, grade: student.grade ?? 7, subject: ctx.subjectId, previous: prev?.question ?? null, deadlineAt });
        if (understood) {
          const kw = [...understood.keywordsBn, ...understood.keywordsEn];
          const t4 = [...new Set(kw.flatMap((x) => queryTerms(x)))].slice(0, 12);
          if (t4.length) {
            const r4 = await retrieve(g.DB, { ...scope, chapterId: null }, t4);
            if (r4.excerpts.length && r4.bestCoverage > r.bestCoverage) { r = r4; terms = t4; broadened = broadened || !!scope.chapterId; rewrite = { from: "understood", matched: [], searched: kw }; }
          }
        }
      }
      base.broadened = broadened;
      // Remember the words that actually found the passages (after Banglish or cross-language rewriting) for follow-ups.
      if (r.excerpts.length) base.terms = terms;
      // Hybrid retrieval: when an embedding provider is configured and passages are indexed, semantic matches are fused
      // with keyword matches (reciprocal-rank fusion). Same trust rule and scope; otherwise keyword-only, said plainly.
      const ecfg = embedConfig(bindings() as unknown as Record<string, string | undefined>);
      const sem = await semanticSearch(g.DB, ecfg, scope, rewrite ? `${question} ${rewrite.searched.join(" ")}` : question);
      let topSim: number | null = null;
      // Fail closed: when keyword search found nothing, a meaning-only match is used only if it is strong (>= 0.6),
      // and even then the answer is marked partial, never fully grounded.
      const semUsable = sem.active && sem.hits.length > 0 && (r.excerpts.length > 0 || sem.hits[0].sim >= 0.6);
      if (sem.active && sem.hits.length) topSim = sem.hits[0].sim;
      if (semUsable) {
        const lexIds = r.excerpts.map((e) => e.source.passageId);
        const order = rrf([lexIds, sem.hits.map((h) => h.id)]).slice(0, MAX_EXCERPTS);
        const missing = order.filter((id) => !lexIds.includes(id));
        const extra = await buildExcerpts(g.DB, await visibleById(g.DB, scope, missing), terms);
        const all = [...r.excerpts, ...extra];
        const semanticOnly = !r.excerpts.length;
        r = { ...r, excerpts: order.map((id) => all.find((e) => e.source.passageId === id)).filter((e): e is NonNullable<typeof e> => !!e), topChapter: r.topChapter ?? extra[0]?.source.chapter ?? null };
        if (semanticOnly) r.bestCoverage = 0.4;
      }
      base.retrieval = { mode: sem.active ? "hybrid" : "lexical", semantic: sem.active, reason: sem.active ? null : sem.reason ?? null, topSim, indexed: sem.indexed };
      base.rewrite = rewrite;
      base.followUp = followUp;
      // "Example" and "steps" put passages that contain worked examples or solutions first. Coverage is still judged on the question's own words.
      const prefer = styleTerms(data.style);
      if (prefer.length) r.excerpts = [...r.excerpts].sort((a, b) => Number(prefer.some((w) => b.text.includes(w))) - Number(prefer.some((w) => a.text.includes(w))));
      // Simplifying means less at once: the shortest matching passage first, and only that one.
      if (mode.simplify && r.excerpts.length > 1) r.excerpts = [...r.excerpts].sort((a, b) => a.text.length - b.text.length).slice(0, 1);
      let status: TutorPayload["status"] = r.booksInScope === 0 ? "no_books" : r.excerpts.length === 0 ? "not_found" : r.bestCoverage >= 0.6 || (terms.length <= 2 && r.bestCoverage === 1) ? "grounded" : "partial";
      // With no subject chosen, if the two best matches come from different subjects, ask which one is meant instead of guessing.
      let choices: TutorPayload["choices"];
      // When most of the best matches come from one subject, that is the subject: answer from it instead of asking.
      if ((status === "grounded" || status === "partial") && !ctx.subjectId && !ctx.textbookId && r.excerpts.length >= 2) {
        const top = r.excerpts.slice(0, 4);
        const lead = top[0].source.subjectKey;
        if (top.filter((e) => e.source.subjectKey === lead).length >= Math.max(2, Math.ceil(top.length / 2))) r.excerpts = r.excerpts.filter((e) => e.source.subjectKey === lead);
      }
      if ((status === "grounded" || status === "partial") && !ctx.subjectId && !ctx.textbookId && r.excerpts.length >= 2 && r.excerpts[0].source.subjectKey !== r.excerpts[1].source.subjectKey) {
        // Ask which subject only when the question is genuinely about something two subjects both teach: each has a
        // passage that contains the question's own words as words. Scattered weak matches ("ভর" inside "ভরপেট", "earth"
        // in a story) are not ambiguity; they mean the books may not teach this.
        const strong = strongSubjects(r.excerpts, terms);
        if (strong.size === 1) {
          const key = [...strong.keys()][0];
          r.excerpts = r.excerpts.filter((e) => e.source.subjectKey === key);
        } else if (strong.size >= 2) {
          const seen = new Map<string, string>();
          for (const e of r.excerpts) if (!seen.has(e.source.subjectKey)) seen.set(e.source.subjectKey, e.source.subjectName);
          choices = [...seen].map(([subjectId, name]) => ({ subjectId, name }));
          status = "ambiguous";
        } else {
          // Weak matches only: read what the student means and search once more with the textbook terms it gives.
          understood = understood ?? await understandQuery(g.DB, bindings() as unknown as Record<string, string | undefined>, { userId: g.me.id, question, grade: student.grade ?? 7, subject: ctx.subjectId, previous: prev?.question ?? null, deadlineAt });
          if (!understood) {
            // The model is unavailable: fall back to asking which subject (Case D) rather than guessing.
            const seen = new Map<string, string>();
            for (const e of r.excerpts) if (!seen.has(e.source.subjectKey)) seen.set(e.source.subjectKey, e.source.subjectName);
            choices = [...seen].map(([subjectId, name]) => ({ subjectId, name }));
            status = "ambiguous";
          } else {
            const kw = [...understood.keywordsBn, ...understood.keywordsEn];
            const t3 = [...new Set(kw.flatMap((x) => queryTerms(x)))].slice(0, 12);
            const r3 = t3.length ? await retrieve(g.DB, { ...scope, chapterId: null }, t3) : null;
            const s3 = r3 ? strongSubjects(r3.excerpts, t3) : new Map<string, string>();
            if (r3 && s3.size === 1) {
              const key = [...s3.keys()][0];
              r = { ...r3, excerpts: r3.excerpts.filter((e) => e.source.subjectKey === key) };
              terms = t3; base.terms = t3;
              rewrite = { from: "understood", matched: [], searched: kw }; base.rewrite = rewrite;
              status = r.bestCoverage >= 0.6 ? "grounded" : "partial";
            } else {
              r = { ...r, excerpts: [], topChapter: null };
              status = "not_found";
            }
          }
        }
      }
      const chapterId = scope.chapterId ?? r.topChapter?.id ?? null;
      let practice: TutorPayload["practice"] = null;
      if (chapterId && (status === "grounded" || status === "partial")) {
        const q = await g.DB.prepare("SELECT c.title, (SELECT COUNT(*) FROM questions q WHERE q.chapter_id = c.id AND q.status = 'published') AS n FROM chapters c WHERE c.id = ?").bind(chapterId).first<{ title: string; n: number }>();
        if (q && q.n > 0) practice = { chapterId, chapterTitle: q.title, count: q.n };
      }
      const found = status === "grounded" || status === "partial";
      const kt = r.excerpts.length ? keyTerms(r.excerpts[0].text.replace(/…/g, ""), terms) : [];
      const teach: NonNullable<TutorPayload["teach"]> = { persona: data.persona, style: data.style, lang: mode.lang };
      if (found && mode.guide) teach.guide = guideQuestions(kt);
      if (chapterId && mode.steps) {
        const l = CHAPTER_LESSONS[chapterId];
        teach.steps = l ? { pages: l.pages, steps: l.steps, chapterId } : null;
      }
      if (chapterId && mode.challenge) {
        const c = await g.DB.prepare("SELECT COUNT(*) AS n FROM questions q WHERE q.chapter_id = ? AND q.status = 'published' AND q.difficulty >= 2 AND NOT EXISTS (SELECT 1 FROM attempts a WHERE a.user_id = ? AND a.question_id = q.id AND a.correct = 1)").bind(chapterId, g.me.id).first<{ n: number }>();
        teach.challenge = c && c.n > 0 ? { chapterId, count: c.n } : null;
      }
      if (chapterId && mode.exam) {
        const [obj, ex] = await Promise.all([
          g.DB.prepare("SELECT o.text, o.source_page, t.page_offset FROM objectives o JOIN chapters c ON c.id = o.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE o.chapter_id = ? ORDER BY o.position LIMIT 8").bind(chapterId).all<{ text: string; source_page: number | null; page_offset: number | null }>(),
          g.DB.prepare("SELECT COUNT(*) AS n FROM questions WHERE chapter_id = ? AND status = 'published' AND source = 'textbook_exercise'").bind(chapterId).first<{ n: number }>(),
        ]);
        teach.exam = { chapterId, objectives: (obj.results ?? []).map((o) => ({ text: o.text, printedPage: o.source_page !== null && o.page_offset !== null ? o.source_page - o.page_offset : null })), exercises: ex?.n ?? 0 };
      }
      // AI explanation: only when approved text was found, and only from that text. Without configuration or on failure
      // the student still gets the retrieved passages; nothing is generated without sources.
      let ai: TutorPayload["ai"];
      if (found && status !== "ambiguous") {
        const env = bindings() as unknown as Record<string, string | undefined>;
        const [learner, research] = await Promise.all([
          learnerContext(g.DB, g.me.id, { chapterId, grade: student.grade, medium: student.medium, lang: explainLang === "en" ? "en" : "bn" }),
          webResearchEnabled(env) ? webResearch(env, { question: understood?.english || question, grade: student.grade ?? 7, lang: explainLang, deadlineAt }).catch(() => null) : Promise.resolve(null),
        ]);
        const pa = prev?.payload?.ai;
        const previous = prev ? { question: prev.question, tutorSaid: pa?.blocks.find((b) => b.role === "direct")?.text ?? null, tutorAsked: pa?.blocks.find((b) => b.role === "check")?.text ?? null } : null;
        ai = await explain(g.DB, bindings() as unknown as Record<string, string | undefined>, {
          userId: g.me.id, question, persona: data.persona, lang: explainLang, excerpts: r.excerpts, learner, evidence: status === "partial" ? "partial" : "sufficient",
          style: data.style ? STYLE_PROMPT[data.style] : null, aids: data.style && STYLE_AID[data.style] ? [STYLE_AID[data.style]!] : [], socratic: (data.persona === "socratic" && data.style !== "direct") || data.style === "questions", previous, subjectKey: ctx.subjectId,
          deadlineAt, understood: understood ? (explainLang === "en" ? understood.english : understood.bangla) : null, research,
        });
        // The passages found don't answer it (e.g. they only mention the topic): teach from general knowledge, labelled.
        if (ai.status === "insufficient") ai = await explainGeneral(g.DB, bindings() as unknown as Record<string, string | undefined>, {
          userId: g.me.id, question, persona: data.persona, lang: explainLang, learner, style: data.style ? STYLE_PROMPT[data.style] : null, previous, subjectKey: ctx.subjectId, deadlineAt,
          understood: understood ? (explainLang === "en" ? understood.english : understood.bangla) : null, research,
        });
      } else if ((status === "not_found" || status === "no_books") && (!understood || understood.academic)) {
        // Case C: nothing in the books (or no books for this class/version yet), but an academic question: teach it from
        // general knowledge, clearly labelled, never presented as textbook content. Retrieval is evidence, not a gate.
        const env = bindings() as unknown as Record<string, string | undefined>;
        const [learner, research] = await Promise.all([
          learnerContext(g.DB, g.me.id, { chapterId, grade: student.grade, medium: student.medium, lang: explainLang === "en" ? "en" : "bn" }),
          webResearchEnabled(env) ? webResearch(env, { question: understood?.english || question, grade: student.grade ?? 7, lang: explainLang, deadlineAt }).catch(() => null) : Promise.resolve(null),
        ]);
        const pa = prev?.payload?.ai;
        const previous = prev ? { question: prev.question, tutorSaid: pa?.blocks.find((b) => b.role === "direct")?.text ?? null, tutorAsked: pa?.blocks.find((b) => b.role === "check")?.text ?? null } : null;
        ai = await explainGeneral(g.DB, bindings() as unknown as Record<string, string | undefined>, {
          userId: g.me.id, question, persona: data.persona, lang: explainLang, learner, style: data.style ? STYLE_PROMPT[data.style] : null, previous, subjectKey: ctx.subjectId, deadlineAt,
          understood: understood ? (explainLang === "en" ? understood.english : understood.bangla) : null, research,
        });
      }
      payload = {
        ...base, status, excerpts: status === "ambiguous" ? [] : r.excerpts, practice: status === "ambiguous" ? null : practice, teach, choices, ai,
        keyTerms: kt,
        scope: { ...base.scope, subjectKey: ctx.subjectId, textbookId: ctx.textbookId, chapterId: ctx.chapterId, booksInScope: r.booksInScope },
        subject: { subjectId: ctx.subjectId, from: resolved.from, book: resolved.book },
        ...(resolved.mentioned ? { conflict: { selected: ctx.subjectId ?? "", named: resolved.mentioned, bookId: null } } : {}),
      };
    }

    // Agent check on the live answer: the intent agent classifies the question independently, and the quality agent
    // checks every citation against the passages actually shown and every arithmetic claim. A rejected explanation
    // is withheld (the student still gets the passages). The trace is stored; failures here never block the answer.
    payload = await checkWithAgents(g.DB, g.me.id, question, student, prev?.question ?? null, payload);
    // DoubtDetector: repeated "I don't understand" / "simpler" requests in this conversation. The tutor offers help; it
    // never guesses how the student feels.
    if (confusion >= 2 && payload.status !== "working_check") payload.doubt = { signals: confusion };
    const ts = now();
    const keep = payload.subject?.subjectId ?? selected.subjectId;
    if (!threadId) {
      threadId = crypto.randomUUID();
      const title = [...question].slice(0, 60).join("") + ([...question].length > 60 ? "…" : "");
      await g.DB.prepare("INSERT INTO tutor_threads (id, user_id, title, subject_key, textbook_id, chapter_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(threadId, g.me.id, title, keep, selected.textbookId, selected.chapterId, ts, ts).run();
    } else if (data.scopeExplicit || data.subjectId || data.textbookId || data.chapterId) {
      await g.DB.prepare("UPDATE tutor_threads SET subject_key = ?, textbook_id = ?, chapter_id = ? WHERE id = ? AND user_id = ?").bind(selected.subjectId, selected.textbookId, selected.chapterId, threadId, g.me.id).run();
    }
    const res = await g.DB.batch([
      g.DB.prepare("INSERT INTO tutor_messages (thread_id, role, text, payload, created_at) VALUES (?, 'student', ?, NULL, ?)").bind(threadId, question, ts),
      g.DB.prepare("INSERT INTO tutor_messages (thread_id, role, text, payload, created_at) VALUES (?, 'tutor', '', ?, ?)").bind(threadId, JSON.stringify(payload), ts),
      g.DB.prepare("UPDATE tutor_threads SET updated_at = ? WHERE id = ?").bind(ts, threadId),
    ]);
    const sid = Number(res[0].meta?.last_row_id ?? 0);
    const tid = Number(res[1].meta?.last_row_id ?? 0);
    const messages: TutorMessage[] = [
      { id: sid, role: "student", text: question, payload: null, feedback: null, createdAt: ts },
      { id: tid, role: "tutor", text: "", payload, feedback: null, createdAt: ts },
    ];
    return { ok: true as const, threadId, messages };
  });

/** Deterministic explain-back check: which of the textbook's key words appear in the student's own explanation. */
export const explainBack = createServerFn({ method: "POST" })
  .inputValidator(z.object({ messageId: z.number().int().positive(), text: z.string().min(1).max(1500) }))
  .handler(async ({ data }) => {
    const g = await guard();
    if (g.error) return g.error;
    const m = await g.DB.prepare("SELECT m.id, m.thread_id, m.payload FROM tutor_messages m JOIN tutor_threads th ON th.id = m.thread_id WHERE m.id = ? AND m.role = 'tutor' AND th.user_id = ?")
      .bind(data.messageId, g.me.id).first<{ id: number; thread_id: string; payload: string | null }>();
    const p = m ? parsePayload(m.payload) : null;
    if (!m || !p || !p.keyTerms.length) return fail("not_found");
    const words = new Set(toAsciiDigits(data.text.normalize("NFC").toLowerCase()).replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean).map(stem));
    const joined = [...words].join(" ");
    const covered = p.keyTerms.filter((k) => words.has(k) || joined.includes(k));
    const missing = p.keyTerms.filter((k) => !covered.includes(k));
    const check: TutorPayload = { ...p, status: "explain_check", excerpts: [], practice: null, lesson: null, check: { covered, missing, forMessageId: m.id } };
    const ts = now();
    const res = await g.DB.batch([
      g.DB.prepare("INSERT INTO tutor_messages (thread_id, role, text, payload, created_at) VALUES (?, 'student', ?, NULL, ?)").bind(m.thread_id, data.text.trim(), ts),
      g.DB.prepare("INSERT INTO tutor_messages (thread_id, role, text, payload, created_at) VALUES (?, 'tutor', '', ?, ?)").bind(m.thread_id, JSON.stringify(check), ts),
      g.DB.prepare("UPDATE tutor_threads SET updated_at = ? WHERE id = ?").bind(ts, m.thread_id),
    ]);
    return {
      ok: true as const,
      messages: [
        { id: Number(res[0].meta?.last_row_id ?? 0), role: "student", text: data.text.trim(), payload: null, feedback: null, createdAt: ts },
        { id: Number(res[1].meta?.last_row_id ?? 0), role: "tutor", text: "", payload: check, feedback: null, createdAt: ts },
      ] as TutorMessage[],
    };
  });

export const setFeedback = createServerFn({ method: "POST" })
  .inputValidator(z.object({ messageId: z.number().int().positive(), value: z.union([z.literal(1), z.literal(-1), z.literal(0)]) }))
  .handler(async ({ data }) => {
    const g = await guard();
    if (g.error) return g.error;
    const r = await g.DB.prepare("UPDATE tutor_messages SET feedback = ? WHERE id = ? AND role = 'tutor' AND thread_id IN (SELECT id FROM tutor_threads WHERE user_id = ?)")
      .bind(data.value === 0 ? null : data.value, data.messageId, g.me.id).run();
    return (r.meta?.changes ?? 0) > 0 ? { ok: true as const } : fail("not_found");
  });

/* ─────────── Saved excerpts ─────────── */

export const saveExcerpt = createServerFn({ method: "POST" })
  .inputValidator(z.object({ messageId: z.number().int().positive(), index: z.number().int().min(0).max(5) }))
  .handler(async ({ data }) => {
    const g = await guard();
    if (g.error) return g.error;
    const m = await g.DB.prepare("SELECT m.payload FROM tutor_messages m JOIN tutor_threads th ON th.id = m.thread_id WHERE m.id = ? AND th.user_id = ?").bind(data.messageId, g.me.id).first<{ payload: string | null }>();
    const ex = parsePayload(m?.payload ?? null)?.excerpts[data.index];
    if (!ex) return fail("not_found");
    const dup = await g.DB.prepare("SELECT id FROM saved_items WHERE user_id = ? AND kind = 'excerpt' AND passage_id = ?").bind(g.me.id, ex.source.passageId).first<{ id: string }>();
    if (dup) return { ok: true as const, id: dup.id, already: true };
    const id = crypto.randomUUID();
    const subjectKey = isSubjectId(ex.source.subjectKey) ? ex.source.subjectKey : null;
    await g.DB.prepare("INSERT INTO saved_items (id, user_id, kind, passage_id, excerpt, source, subject_key, textbook_id, created_at) VALUES (?, ?, 'excerpt', ?, ?, ?, ?, ?, ?)")
      .bind(id, g.me.id, ex.source.passageId, ex.text, JSON.stringify(ex.source), subjectKey, ex.source.textbookId, now()).run();
    return { ok: true as const, id, already: false };
  });

export const listSaved = createServerFn({ method: "POST" })
  .inputValidator(z.object({ subjectId: z.enum(SUBJECT_IDS).nullable().default(null) }))
  .handler(async ({ data }) => {
    const { DB } = bindings();
    const me = await currentUser();
    if (!DB || !me) return { ok: false as const, code: "signed_out" };
    const r = await DB.prepare(`SELECT id, kind, excerpt, source, note, subject_key, textbook_id, created_at FROM saved_items WHERE user_id = ? ${data.subjectId ? "AND subject_key = ?" : ""} ORDER BY created_at DESC LIMIT 200`)
      .bind(...(data.subjectId ? [me.id, data.subjectId] : [me.id]))
      .all<{ id: string; kind: string; excerpt: string | null; source: string | null; note: string | null; subject_key: string | null; textbook_id: string | null; created_at: string }>();
    return { ok: true as const, items: r.results ?? [] };
  });

export const deleteSaved = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const g = await guard();
    if (g.error) return g.error;
    const r = await g.DB.prepare("DELETE FROM saved_items WHERE id = ? AND user_id = ?").bind(data.id, g.me.id).run();
    return (r.meta?.changes ?? 0) > 0 ? { ok: true as const } : fail("not_found");
  });

/** Runs the intent and quality agents (in parallel, both deterministic) on a finished tutor answer. */
async function checkWithAgents(DB: D1Database, userId: string, question: string, student: { grade: number | null; medium: "bangla" | null }, previous: string | null, payload: TutorPayload): Promise<TutorPayload> {
  try {
    const ai = payload.ai;
    const excerpts = payload.excerpts.map((e) => ({ passageId: e.source.passageId, text: e.text, subjectKey: e.source.subjectKey, page: e.source.printedPage ?? null, chapterId: e.source.chapter?.id ?? null }));
    const teach = ai && ai.blocks.length ? { status: ai.status, general: !!ai.general, provider: ai.provider ?? null, blocks: ai.blocks.map((b) => ({ role: b.role, text: b.text, citations: b.cites.map(String) })) } : null;
    const r = await runAndStore(DB, buildRegistry(), { taskType: "tutor_answer_check", steps: [
      { id: "intent", agent: "intent", input: () => ({ question, grade: student.grade, medium: student.medium, selectedSubject: null, previousQuestion: previous }) },
      { id: "quality", agent: "quality", when: () => !!teach, input: () => ({ teach, excerpts }) },
    ] }, {}, { userId, budgets: { maxDurationMs: 4000 } });
    const q = r.state.out.quality as { decision: "pass" | "flag" | "reject"; issues: string[] } | undefined;
    const out: TutorPayload = { ...payload, agentTrace: { taskId: r.trace.taskId, agents: r.trace.steps.filter((s) => s.status === "ok").map((s) => s.agent), ms: r.trace.ms, quality: q?.decision ?? null } };
    if (q?.decision === "reject" && out.ai) out.ai = { ...out.ai, status: "rejected", blocks: [], quotes: [], aids: [] };
    return out;
  } catch (e) {
    console.error("[agents] answer check failed", (e as Error).message);
    return payload;
  }
}
