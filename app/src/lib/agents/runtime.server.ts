// Server runtime for the agents: the registry wired to the real services (database, provider orchestrator).
// LLM work goes through explain.server.ts / orchestrator.server.ts, so per-student limits, spending caps, provider
// fallback, grounding validation and ai_requests logging are the same as everywhere else in the app.
import type { D1Database } from "@cloudflare/workers-types";

import { buildRegistry, type ExcerptT } from "./agents";
import { planFor, type TaskType } from "./supervisor";
import { runAndStore } from "./store.server";
import { explain, explainGeneral } from "../ai/explain.server";
import { generate } from "../ai/orchestrator.server";
import { learnerContext } from "../learning/context.server";
import type { Excerpt } from "../tutor/types";

type Env = Record<string, string | undefined>;

const parseJson = (t: string): Record<string, unknown> | null => { try { const m = t.match(/\{[\s\S]*\}/); return m ? (JSON.parse(m[0]) as Record<string, unknown>) : null; } catch { return null; } };

export function liveRegistry(DB: D1Database, env: Env, userId: string) {
  return buildRegistry({
    teach: async (i, ctx) => {
      const learner = await learnerContext(DB, userId, { chapterId: i.excerpts[0]?.chapterId ?? null, grade: i.grade, medium: "bangla", lang: i.lang === "en" ? "en" : "bn" });
      // The agent's excerpts carry ids; the explain step needs the full source records, which it re-reads by id.
      const full = (ctx.services.fullExcerpts as Excerpt[] | undefined) ?? [];
      const ex = full.filter((e) => i.excerpts.some((x) => String(x.passageId) === String(e.source.passageId)));
      const base = { userId, question: i.question, persona: "mentor", lang: i.lang, learner, deadlineAt: ctx.deadlineAt };
      let ai = ex.length && (i.evidence === "sufficient" || i.evidence === "partial")
        ? await explain(DB, env, { ...base, excerpts: ex, evidence: i.evidence === "partial" ? "partial" : "sufficient" })
        : await explainGeneral(DB, env, base);
      if (ai.status === "insufficient") ai = await explainGeneral(DB, env, base);
      return { status: ai.status, general: !!ai.general, provider: ai.provider ?? null, blocks: ai.blocks.map((b) => ({ role: b.role, text: b.text, citations: b.cites.map(String) })) };
    },
    readImage: async (img, ctx) => {
      const res = await generate({ DB, env, userId, purpose: "image_read", deadlineAt: ctx.deadlineAt }, "image_homework", {
        system: 'You read photos of handwritten mathematics for a secondary-school student. Transcribe every line exactly as written, one line per step, using = for equals. Do not solve, correct or explain anything. Where a symbol or number is unclear, write [?] in its place and list it in "uncertain". Reply as JSON: {"readable": true|false, "text": "...", "uncertain": ["..."]}',
        user: "Transcribe the working in this photo, line by line.", image: { mime: img.mime, base64: img.base64 },
      }, { maxTokens: 800, json: true, accept: (t) => parseJson(t) !== null });
      if (!res.ok) return null;
      const j = parseJson(res.text);
      if (j?.readable !== true || typeof j.text !== "string") return null;
      return { text: j.text.normalize("NFC").slice(0, 4000), uncertain: Array.isArray(j.uncertain) ? j.uncertain.filter((x): x is string => typeof x === "string").slice(0, 12) : [] };
    },
  });
}

export async function runTask(task: TaskType, input: Record<string, unknown>, o: { DB: D1Database; env: Env; userId: string; idemKey?: string | null; services?: Record<string, unknown>; budgets?: Record<string, number> }) {
  const reg = liveRegistry(o.DB, o.env, o.userId);
  return runAndStore(o.DB, reg, planFor(task), input, { userId: o.userId, idemKey: o.idemKey ?? null, services: { DB: o.DB, env: o.env, userId: o.userId, ...(o.services ?? {}) }, budgets: o.budgets });
}

export type { ExcerptT };
