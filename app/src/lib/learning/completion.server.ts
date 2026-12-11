// Chapters the Chapter-completion workflow verified for this student (wf_outputs kind 'chapter_completion').
// Read-only and owner-scoped. Returns null when the workflow tables don't exist yet (before the AI-ecosystem
// migration), so callers can say "not available" instead of showing zero as if it were measured.
import type { D1Database } from "@cloudflare/workers-types";

export async function completedChapterIds(DB: D1Database, userId: string, chapterIds?: string[]): Promise<Set<string> | null> {
  if (chapterIds && chapterIds.length === 0) return new Set();
  try {
    const filter = chapterIds ? ` AND o.ref IN (${chapterIds.map(() => "?").join(",")})` : "";
    const r = await DB.prepare(`SELECT DISTINCT o.ref FROM wf_outputs o WHERE o.user_id = ? AND o.kind = 'chapter_completion'${filter}`)
      .bind(userId, ...(chapterIds ?? []))
      .all<{ ref: string }>();
    return new Set((r.results ?? []).map((x) => x.ref));
  } catch {
    return null;
  }
}
