// Turns the SSC-BanglaTutor dataset (CC BY 4.0) into draft multiple-choice questions for the Class 9-10 Physics,
// Chemistry and Biology chapters. Usage:
//   bun scripts/content/open-datasets/ssc-banglatutor.ts <out-dir> [already-downloaded dataset.zip]
// Writes <out-dir>/ssc-banglatutor.sql plus report.json. The same import runs from Content Studio (Admin -> Open
// datasets). Nothing reaches students from either: every item is a draft until reviewed and published in Admin ->
// Question review. Running it twice changes nothing new (fixed ids, ON CONFLICT DO NOTHING).
//
// Credit (required by the licence): Mendeley Data, "SSC-BanglaTutor: A Curriculum-Aligned Bengali Dataset for
// Intelligent Tutoring Systems", version 2, doi:10.17632/krn9bzypsn.2, licensed CC BY 4.0. Changes: items were
// filtered, de-duplicated, assigned to textbook chapters, and the answer options re-lettered ক-ঘ.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

import { loadDataset } from "../../../src/lib/content/open-datasets/ssc-banglatutor.fetch.server";
import { DATASET, planItems } from "../../../src/lib/content/open-datasets/ssc-banglatutor.plan";

const [outDir, localZip] = process.argv.slice(2);
if (!outDir) { console.error("usage: bun scripts/content/open-datasets/ssc-banglatutor.ts <out-dir> [already-downloaded dataset.zip]"); process.exit(2); }

const { raw, sha256, unreadable } = await loadDataset(localZip ? readFileSync(localZip) : undefined);
const plan = planItems(raw, new Date().toISOString());
mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}/ssc-banglatutor.sql`, plan.sql);
writeFileSync(`${outDir}/report.json`, JSON.stringify({ dataset: DATASET, sha256, unreadableLines: unreadable, ...plan.report }, null, 2));
console.log(JSON.stringify({ unreadableLines: unreadable, ...plan.report }, null, 2));
