/**
 * Offline chapter library (G19). Chapters are saved only when the student presses "Save for offline".
 * Stored on this device in IndexedDB: curriculum content only (chapter text, outcomes, topics, formulas), never
 * anything about the student. Each pack carries the server's content version, its class/medium/curriculum version,
 * and an expiry; expired packs aren't shown for reading until they're downloaded again.
 */
import { bookGrade } from "./curriculum/registry";

export type OfflinePack = {
  chapterId: string;
  title: string;
  position: number;
  book: string;
  subject: string;
  grade: number;
  medium: string;
  language: string;
  curriculumVersion: string;
  objectives: { position: number; text: string; bloom: string | null }[];
  topics: { title: string; title_en: string | null }[];
  formulas: { name: string; expression: string; printed_page: number | null }[];
  text: { page: number; printedPage: number | null; text: string; reviewed: boolean }[];
  textIncluded: boolean;
  version: string;
};
export type SavedPack = OfflinePack & { savedAt: string; expiresAt: string; bytes: number };

export const OFFLINE_DAYS = 30;
const DB_NAME = "ih-offline";
const STORE = "chapters";

export function offlineSupported(): boolean {
  try {
    return typeof indexedDB !== "undefined";
  } catch {
    return false;
  }
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE))
        req.result.createObjectStore(STORE, { keyPath: "chapterId" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | undefined> {
  const db = await open();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      const r = fn(t.objectStore(STORE));
      t.oncomplete = () => resolve(r ? r.result : undefined);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  } finally {
    db.close();
  }
}

export function packState(p: Pick<SavedPack, "expiresAt">, now = Date.now()): "fresh" | "expired" {
  return Date.parse(p.expiresAt) > now ? "fresh" : "expired";
}

export async function savePack(pack: OfflinePack, now = new Date()): Promise<SavedPack> {
  const saved: SavedPack = {
    ...pack,
    savedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + OFFLINE_DAYS * 86_400_000).toISOString(),
    bytes: 0,
  };
  saved.bytes = new Blob([JSON.stringify(saved)]).size;
  await tx("readwrite", (s) => s.put(saved));
  return saved;
}

export async function listPacks(): Promise<SavedPack[]> {
  if (!offlineSupported()) return [];
  const all =
    (await tx<SavedPack[]>("readonly", (s) => s.getAll() as IDBRequest<SavedPack[]>)) ?? [];
  return all.sort((a, b) => a.book.localeCompare(b.book) || a.position - b.position);
}

export async function getPack(chapterId: string): Promise<SavedPack | null> {
  if (!offlineSupported()) return null;
  return (
    (await tx<SavedPack>("readonly", (s) => s.get(chapterId) as IDBRequest<SavedPack>)) ?? null
  );
}

export async function removePack(chapterId: string): Promise<void> {
  await tx("readwrite", (s) => s.delete(chapterId));
}
export async function clearPacks(): Promise<void> {
  forgetScope();
  if (offlineSupported()) await tx("readwrite", (s) => s.clear());
}

export async function storageInfo(): Promise<{ used: number | null; quota: number | null }> {
  try {
    const e = await navigator.storage?.estimate?.();
    return { used: e?.usage ?? null, quota: e?.quota ?? null };
  } catch {
    return { used: null, quota: null };
  }
}

export function formatBytes(n: number | null): string {
  if (n === null) return "unknown";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/** The student's class, medium and curriculum version, remembered while online so the library can check packs offline. */
export type OfflineScope = { grade: number; medium: string | null; version: string };
const SCOPE_KEY = "ih-offline-scope";
export function rememberScope(s: OfflineScope): void {
  try {
    localStorage.setItem(SCOPE_KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable */
  }
}
export function lastScope(): OfflineScope | null {
  try {
    const v = localStorage.getItem(SCOPE_KEY);
    return v ? (JSON.parse(v) as OfflineScope) : null;
  } catch {
    return null;
  }
}
export function forgetScope(): void {
  try {
    localStorage.removeItem(SCOPE_KEY);
  } catch {
    /* storage unavailable */
  }
}
/** Why a saved chapter doesn't match the student's current class, medium or curriculum version (empty when it does). */
export function scopeMismatch(
  p: Pick<OfflinePack, "grade" | "medium" | "curriculumVersion">,
  s: OfflineScope | null,
): ("grade" | "medium" | "version")[] {
  if (!s) return [];
  const out: ("grade" | "medium" | "version")[] = [];
  if (bookGrade(p.grade) !== bookGrade(s.grade)) out.push("grade"); // Classes 9 and 10 share one book set
  if (s.medium && p.medium !== s.medium) out.push("medium");
  if (p.curriculumVersion !== s.version) out.push("version");
  return out;
}
