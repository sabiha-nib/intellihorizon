// Turns the SSC-BanglaTutor dataset (CC BY 4.0) into draft multiple-choice questions for the Class 9-10 Physics,
// Chemistry and Biology chapters. Usage:
//   bun scripts/content/open-datasets/ssc-banglatutor.ts <out-dir>
// Downloads the published zip through Mendeley Data's public API, checks its SHA-256 against the repository record,
// and writes <out-dir>/ssc-banglatutor.sql plus report.json. Nothing reaches students from this script: every item is
// inserted as a draft and must be reviewed and published in Admin -> Review. Running it twice changes nothing new
// (fixed ids, ON CONFLICT DO NOTHING), and a question an admin has already edited is never overwritten.
//
// Credit (required by the licence): Mendeley Data, "SSC-BanglaTutor: A Curriculum-Aligned Bengali Dataset for
// Intelligent Tutoring Systems", version 2, doi:10.17632/krn9bzypsn.2, licensed CC BY 4.0. Changes: items were
// filtered, de-duplicated, assigned to textbook chapters, and the answer options re-lettered ক-ঘ.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";

import { DATASET, type RawItem, planItems } from "./ssc-banglatutor.plan";

const [outDir, localZip] = process.argv.slice(2);
if (!outDir) { console.error("usage: bun scripts/content/open-datasets/ssc-banglatutor.ts <out-dir> [already-downloaded dataset.zip]"); process.exit(2); }

/** Mendeley's API sometimes answers 502 for a moment; retry a few times with a growing pause. */
async function json<T>(url: string): Promise<T> {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { headers: { accept: "application/json" } });
    if (r.ok) return (await r.json()) as T;
    if (i >= 4 || r.status < 500) throw new Error(`${url}: ${r.status}`);
    await new Promise((ok) => setTimeout(ok, 2000 * (i + 1)));
  }
}

/** Minimal zip reader for the dataset's own archive (deflate or stored entries); refuses unsafe names. */
function unzip(buf: Buffer): Map<string, Buffer> {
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

const meta = await json<{ version: number; files: { id: string; filename: string; content_details: { sha256_hash: string } }[]; data_licence?: { short_name: string } }>(`https://data.mendeley.com/public-api/datasets/${DATASET.id}`);
if (meta.data_licence?.short_name !== "CC BY 4.0") { console.error(`Licence is now ${meta.data_licence?.short_name ?? "unknown"}, not CC BY 4.0. Stopping.`); process.exit(1); }
const file = meta.files.find((f) => f.filename === "dataset.zip");
if (!file) { console.error("dataset.zip not found in the dataset record"); process.exit(1); }
async function download(): Promise<Buffer> {
  for (let i = 0; i < 5; i++) {
    const { url } = await json<{ url?: string }>(`https://data.mendeley.com/public-api/datasets/${DATASET.id}/files/${file!.id}/file_downloaded`);
    if (url) { const r = await fetch(url); if (r.ok) return Buffer.from(await r.arrayBuffer()); }
    await new Promise((ok) => setTimeout(ok, 2000 * (i + 1)));
  }
  throw new Error("Mendeley did not give a download link; try again later, or pass an already-downloaded dataset.zip");
}
// A local copy is accepted only if it is byte-for-byte the published file (checked below).
const zip = localZip ? readFileSync(localZip) : await download();
const sha = createHash("sha256").update(zip).digest("hex");
if (sha !== file.content_details.sha256_hash) { console.error(`SHA-256 mismatch: ${sha}`); process.exit(1); }

const files = unzip(zip);
const raw: RawItem[] = [];
let unreadable = 0;
for (const [name, body] of files) {
  const subject = /^bio\//i.test(name) ? "biology" : /^chem\//i.test(name) ? "chemistry" : /^phy\//i.test(name) ? "physics" : null;
  if (!subject) continue;
  body.toString("utf8").split("\n").forEach((line, i) => {
    if (!line.trim()) return;
    try { raw.push({ ...(JSON.parse(line) as Record<string, unknown>), _subject: subject, _line: i + 1 } as RawItem); } catch { unreadable++; }
  });
}

const plan = planItems(raw, new Date().toISOString());
mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}/ssc-banglatutor.sql`, plan.sql);
writeFileSync(`${outDir}/report.json`, JSON.stringify({ dataset: DATASET, sha256: sha, unreadableLines: unreadable, ...plan.report }, null, 2));
console.log(JSON.stringify({ unreadableLines: unreadable, ...plan.report }, null, 2));
