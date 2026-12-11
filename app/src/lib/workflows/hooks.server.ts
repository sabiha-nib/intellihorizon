// Where the app hands student activity to the workflow engine. Called after recordAttempt succeeds; the dedup key is
// the attempt row, so a retried request or an offline answer sent twice starts Workflow A once.
import type { D1Database } from "@cloudflare/workers-types";

import type { WorkflowEngine } from "./engine";

export async function afterAttempt(DB: D1Database, e: WorkflowEngine, userId: string, a: { questionId: string; clientEventId: string | null }) {
  const row = await DB.prepare(`SELECT id, chapter_id FROM attempts WHERE user_id = ? AND question_id = ? ${a.clientEventId ? "AND client_event_id = ?" : ""} ORDER BY id DESC LIMIT 1`)
    .bind(...[userId, a.questionId, ...(a.clientEventId ? [a.clientEventId] : [])]).first<{ id: number; chapter_id: string }>();
  if (!row) return { duplicate: true, runs: [] as string[] };
  return e.emit(DB, "assessment_submitted", `attempt:${row.id}`, userId, { attemptId: Number(row.id), questionId: a.questionId, chapterId: row.chapter_id });
}

import { workflowEngine } from "./definitions";
import { postAlert } from "../monitor.server";
import { bindings } from "../bindings.server";

let shared: WorkflowEngine | null = null;
/** One engine per server instance; dead-lettered runs are reported through the existing alert hook. */
export function appEngine(): WorkflowEngine {
  shared = shared ?? workflowEngine({ notify: async (m) => { const url = (bindings() as unknown as Record<string, string | undefined>).ALERT_WEBHOOK_URL ?? ""; await postAlert(url, `[IntelliHorizon] ${m}`).catch(() => undefined); } });
  return shared;
}

/**
 * Called after a graded answer. Never fails the student's request: the answer is already saved by recordAttempt.
 * Also advances this student's due workflow runs (bounded), since there is no background worker.
 */
export async function afterAnswer(DB: D1Database, userId: string, questionId: string, clientEventId: string | null, result: { ok: boolean; duplicate?: boolean }) {
  if (!result.ok || result.duplicate) return;
  try {
    const e = appEngine();
    await afterAttempt(DB, e, userId, { questionId, clientEventId });
    await e.tick(DB, { userId, limit: 3 });
  } catch (err) {
    console.error("[workflow] after-answer failed", (err as Error).message);
  }
}
