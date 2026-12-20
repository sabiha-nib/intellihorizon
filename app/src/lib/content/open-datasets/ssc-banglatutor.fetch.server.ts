// Downloads and reads the SSC-BanglaTutor dataset (CC BY 4.0) from Mendeley Data's public API. Shared by the command-line
// script and the admin import in Content Studio. It stops if the licence on the record is no longer CC BY 4.0, and it
// accepts only the exact published file (SHA-256 checked against the record).
import { createHash } from "node:crypto";
import { inflateRawSync } from "node:zlib";

import { DATASET, type RawItem } from "./ssc-banglatutor.plan";

const API = "https://data.mendeley.com/public-api/datasets";
const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** Mendeley's API sometimes answers 502 for a moment; retry a few times with a growing pause. */
async function json<T>(url: string): Promise<T> {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { headers: { accept: "application/json" } });
    if (r.ok) return (await r.json()) as T;
    if (i >= 4 || r.status < 500) throw new Error(`${url}: ${r.status}`);
    await pause(2000 * (i + 1));
  }
}

/** Minimal zip reader for the dataset's own archive (deflate or stored entries); refuses unsafe names. */
export function unzip(buf: Buffer): Map<string, Buffer> {
  const out = new Map<string, Buffer>();
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error("not a zip file");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("bad zip directory");
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20), nameLen = buf.readUInt16LE(p + 28), extra = buf.readUInt16LE(p + 30), comment = buf.readUInt16LE(p + 32), local = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString("utf8");
    if (name.startsWith("/") || name.includes("..")) throw new Error(`unsafe name in zip: ${name}`);
    const lStart = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const data = buf.subarray(lStart, lStart + size);
    if (!name.endsWith("/")) out.set(name, method === 8 ? inflateRawSync(data) : Buffer.from(data));
    p += 46 + nameLen + extra + comment;
  }
  return out;
}

export class DatasetError extends Error {
  constructor(readonly code: "licence_changed" | "file_missing" | "no_download" | "checksum_mismatch", message: string) { super(message); }
}

/**
 * The dataset's question rows, after the licence and checksum checks. `localZip` lets the script reuse a file already
 * downloaded; it is still accepted only if it is byte-for-byte the published file.
 */
export async function loadDataset(localZip?: Buffer): Promise<{ raw: RawItem[]; sha256: string; unreadable: number }> {
  const meta = await json<{ files: { id: string; filename: string; content_details: { sha256_hash: string } }[]; data_licence?: { short_name: string } }>(`${API}/${DATASET.id}`);
  if (meta.data_licence?.short_name !== DATASET.licence) throw new DatasetError("licence_changed", `Licence is now ${meta.data_licence?.short_name ?? "unknown"}, not ${DATASET.licence}.`);
  const file = meta.files.find((f) => f.filename === "dataset.zip");
  if (!file) throw new DatasetError("file_missing", "dataset.zip not found in the dataset record");
  let zip = localZip;
  for (let i = 0; !zip && i < 5; i++) {
    const { url } = await json<{ url?: string }>(`${API}/${DATASET.id}/files/${file.id}/file_downloaded`);
    if (url) { const r = await fetch(url); if (r.ok) zip = Buffer.from(await r.arrayBuffer()); }
    if (!zip) await pause(2000 * (i + 1));
  }
  if (!zip) throw new DatasetError("no_download", "Mendeley did not give a download link; try again later");
  const sha256 = createHash("sha256").update(zip).digest("hex");
  if (sha256 !== file.content_details.sha256_hash) throw new DatasetError("checksum_mismatch", `SHA-256 mismatch: ${sha256}`);
  const raw: RawItem[] = [];
  let unreadable = 0;
  for (const [name, body] of unzip(zip)) {
    const subject = /^bio\//i.test(name) ? "biology" : /^chem\//i.test(name) ? "chemistry" : /^phy\//i.test(name) ? "physics" : null;
    if (!subject) continue;
    body.toString("utf8").split("\n").forEach((line, i) => {
      if (!line.trim()) return;
      try { raw.push({ ...(JSON.parse(line) as Record<string, unknown>), _subject: subject, _line: i + 1 } as RawItem); } catch { unreadable++; }
    });
  }
  return { raw, sha256, unreadable };
}
