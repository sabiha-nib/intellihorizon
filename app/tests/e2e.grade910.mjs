// End-to-end tests for Classes 9-10 (Bangla version): one book set stored at grade 9 and shared by Class 9 and Class 10.
// Needs the Node server on :8787 with a fresh database (all supabase/migrations applied; see /tmp/pcycle.sh).
// By default the text pack below is written by the IntelliHorizon team for testing; it is not NCTB text (the repository
// holds no textbook pages). FIXTURE_910=<pack.json.gz> runs the same test on a pack of real OCR pages instead
// (three pages of the Physics book, PDF pages 37-39, were run this way on 9 Dec 2026; that file is kept outside the repo).
import { chromium } from "/usr/local/lib/node_modules/playwright/index.mjs";
import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const BASE = "http://127.0.0.1:8787";
const PW = "monsoon river kite 9";
const results = [];
const check = (n, ok, x = "") => { results.push(!!ok); console.log(ok ? "PASS" : "FAIL", n, ok ? "" : x); };
const sql = (q) => JSON.parse(execSync(`/home/user/website-17609620527ef5f4f428f302/app/tests/support/d1-cli.sh d1 execute DB --local --config /tmp/wr/wrangler.jsonc --json --command ${JSON.stringify(q)}`, { cwd: "/tmp/wr", encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }))[0].results;
const PHYSICS = "d6367e1c-fd8a-5189-b8f0-563bd1244d92";
const T = "পরীক্ষার লেখা, ইন্টেলিহরাইজনের লেখা, এনসিটিবির নয়। ";
const TEST_PACK = {
  format: "educerro-text-pack", version: 1, createdAt: "2026-12-09T00:00:00Z", engine: "test fixture",
  books: [{ bookId: PHYSICS, key: "physics-910", sourceFile: "test.pdf", sourceSha256: "d".repeat(64), pdfPages: 366, pages: [
    { page: 37, confidence: 93, text: T + "গতি অধ্যায়ের শুরু। চারপাশে নানা ধরনের গতি দেখা যায়: সাইকেল চলে, পৃথিবী সূর্যের চারদিকে ঘোরে, ঝুলন্ত বাতি দোলে। এই পরীক্ষার পাতায় অল্প কয়েকটি রাশি দিয়ে গতির বর্ণনা করার কথা লেখা আছে।" },
    { page: 38, confidence: 91, text: T + "এই অধ্যায় শেষে শিক্ষার্থীরা স্থিতি ও গতি ব্যাখ্যা করতে পারবে, বিভিন্ন প্রকার গতির পার্থক্য করতে পারবে এবং গতি-সম্পর্কিত রাশির সম্পর্ক বিশ্লেষণ করতে পারবে।" },
    { page: 39, confidence: 94, text: T + "স্থিতি এবং গতি। সময়ের সাথে কোনো বস্তুর অবস্থানের পরিবর্তন না হলে বস্তুটি স্থির, আর অবস্থানের পরিবর্তন হলে বস্তুটি গতিশীল। পদার্থবিজ্ঞানের ভাষায় অবস্থান বলতে বোঝায় একটি নির্দিষ্ট প্রসঙ্গ বিন্দু থেকে কোন দিকে কত দূরে বস্তুটি আছে। শুধু দূরত্ব বললে অবস্থান জানা যায় না, দিকও বলতে হয়।" },
  ] }],
};
const FIXTURE = process.env.FIXTURE_910 ?? "/tmp/pack910.json.gz";
if (!process.env.FIXTURE_910) writeFileSync(FIXTURE, gzipSync(JSON.stringify(TEST_PACK)));
const SECONDARY = ["bangla-1st", "bangla-2nd", "english-1st", "english-2nd", "mathematics", "higher-math", "physics", "chemistry", "biology", "bgs", "ict"];
const Q = "পদার্থবিজ্ঞানের ভাষায় অবস্থান বলতে কী বোঝায়?";

async function register(page, { name, username, email, grade }) {
  await page.goto(`${BASE}/signup`);
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PW);
  await page.getByLabel("Confirm password").fill(PW);
  await page.getByText("Available").waitFor({ timeout: 10000 });
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForTimeout(200);
  await page.getByRole("combobox").fill("Dhak");
  await page.getByRole("option", { name: /^Dhaka ঢাকা/ }).click();
  await page.getByRole("radio", { name: `Class ${grade}` }).click();
  await page.getByRole("radio", { name: /NCTB, Bangla Medium/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByText(/^Welcome, /).waitFor({ timeout: 15000 });
}
const subjectHrefs = (p) => p.locator("main ul > li a[href^='/subjects/']").evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href").split("?")[0].replace("/subjects/", "")))]);
async function ask(p, q) {
  const n = sql("SELECT COUNT(*) AS n FROM tutor_messages WHERE role = 'tutor'")[0].n;
  await p.goto(`${BASE}/tutor`);
  const box = p.getByPlaceholder(/Ask a question/);
  await box.waitFor({ timeout: 10000 });
  await box.fill(q);
  await p.getByRole("button", { name: "Send" }).click();
  for (let i = 0; i < 60; i++) { await p.waitForTimeout(500); if (sql("SELECT COUNT(*) AS n FROM tutor_messages WHERE role = 'tutor'")[0].n > n) break; }
  return JSON.parse(sql("SELECT payload FROM tutor_messages WHERE role = 'tutor' ORDER BY id DESC LIMIT 1")[0].payload);
}

// 0. The Class 9-10 seed: four new subjects, offerings for Class 9 and Class 10, twelve books at grade 9 only
const c = sql("SELECT (SELECT COUNT(*) FROM subjects) s, (SELECT COUNT(*) FROM subject_offerings WHERE grade IN (9, 10)) o, (SELECT COUNT(*) FROM subject_offerings WHERE medium <> 'bangla') oe, (SELECT COUNT(*) FROM textbooks WHERE grade = 9) b9, (SELECT COUNT(*) FROM textbooks WHERE grade = 10) b10, (SELECT COUNT(*) FROM chapters ch JOIN textbooks t ON t.id = ch.textbook_id WHERE t.grade = 9) ch")[0];
check("seed: 12 subjects, 22 Class 9/10 offerings (Bangla Medium only; English Version removed), 12 books stored once at grade 9, 236 chapters", c.s === 12 && c.o === 22 && c.oe === 0 && c.b9 === 12 && c.b10 === 0 && c.ch === 236, JSON.stringify(c));
check("Science is not offered for Classes 9-10 (its book was not supplied)", sql("SELECT COUNT(*) AS n FROM subject_offerings WHERE grade IN (9, 10) AND subject_id = 'science'")[0].n === 0);
let blocked = false;
try { sql("INSERT INTO textbooks (id, version_id, grade, medium, subject_key, subject_name, title, language, created_at, updated_at) VALUES ('y', 'nctb-2026', 7, 'bangla', 'physics', 'P', 'P', 'bn', 't', 't')"); } catch { blocked = true; }
check("database refuses a Physics book for Class 7", blocked);

const browser = await chromium.launch();
const ctx = async () => { const x = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const p = await x.newPage(); p.on("pageerror", (e) => console.log("PAGEERROR", e.message)); p.on("dialog", (d) => void d.dismiss()); return p; };

// 1. Admin imports the real Physics pages through the admin pack importer and approves the book
const pa = await ctx();
await register(pa, { name: "Admin Person", username: "edu_admin910", email: "admin910@example.com", grade: 9 });
await pa.goto(`${BASE}/admin`);
await pa.getByLabel("Owner code or admin token").fill("local-test-admin-token-0123456789abcdef");
await pa.getByRole("button", { name: "Unlock admin for this account" }).click();
await pa.getByRole("heading", { name: "Import an OCR text pack (Class 6 to 10)" }).waitFor({ timeout: 10000 });
await pa.getByLabel("Text pack file").setInputFiles(FIXTURE);
await pa.getByText(/3\/366 pages/).waitFor({ timeout: 10000 });
await pa.getByRole("button", { name: "Import selected books" }).click();
await pa.getByText(/^Padarthabigyan: import/).waitFor({ timeout: 60000 });
check("the pack importer accepts the Class 9-10 Physics pages", sql(`SELECT COUNT(*) AS n FROM passages WHERE textbook_id = '${PHYSICS}'`)[0].n > 0);
await pa.getByRole("button", { name: /Physics \(physics-910\)/ }).click();
await pa.getByRole("button", { name: "Approve for the tutor" }).click();
await pa.waitForTimeout(1500);
check("admin approved the Physics book", sql(`SELECT status FROM textbooks WHERE id = '${PHYSICS}'`)[0].status === "indexed");

// 2. Class 9 and Class 10 students see the same eleven subjects and the same books
const p9 = await ctx(); await register(p9, { name: "Nine Student", username: "nine_student", email: "nine@example.com", grade: 9 });
const p10 = await ctx(); await register(p10, { name: "Ten Student", username: "ten_student", email: "ten@example.com", grade: 10 });
const p7 = await ctx(); await register(p7, { name: "Seven Student", username: "seven_student", email: "seven@example.com", grade: 7 });
const lists = {};
for (const [g, p] of [[9, p9], [10, p10], [7, p7]]) { await p.goto(`${BASE}/learn`); await p.getByText("Bangla 1st Paper").first().waitFor({ timeout: 10000 }); lists[g] = await subjectHrefs(p); }
await p10.screenshot({ path: "/tmp/g10-learn.png", fullPage: true });
check("Class 9 sees the eleven Class 9-10 subjects", JSON.stringify([...lists[9]].sort()) === JSON.stringify([...SECONDARY].sort()), JSON.stringify(lists[9]));
check("Class 10 sees exactly what Class 9 sees", JSON.stringify(lists[10]) === JSON.stringify(lists[9]), JSON.stringify(lists[10]));
check("Class 7 still sees its eight subjects and no Physics", lists[7].length === 8 && !lists[7].includes("physics") && lists[7].includes("science"), JSON.stringify(lists[7]));
check("the profile keeps the student's own class", sql("SELECT grade FROM profiles WHERE username = 'ten_student'")[0].grade === 10);
await p10.goto(`${BASE}/subjects/physics`);
await p10.getByRole("heading", { name: "পদার্থবিজ্ঞান" }).waitFor({ timeout: 10000 });
check("Class 10 subject page lists the thirteen Physics chapters", (await p10.locator("a[href^='/chapters/']").count()) === 13);
await p10.goto(`${BASE}/subjects/bangla-1st`);
await p10.getByRole("heading", { name: "বাংলা সহপাঠ" }).waitFor({ timeout: 10000 });
check("Class 10 Bangla 1st Paper holds Bangla Sahitya and Bangla Sahapath", (await p10.getByRole("heading", { name: "বাংলা সাহিত্য" }).count()) === 1);

// 3. Tutor: both classes are answered from the Class 9-10 Physics book; Class 7 is not
const a9 = await ask(p9, Q);
check("Class 9: grounded answer from the Physics book", a9.status === "grounded" && a9.excerpts.length > 0 && a9.excerpts.every((e) => e.source.textbookId === PHYSICS) && a9.scope.subjectKey === "physics", JSON.stringify({ s: a9.status, sc: a9.scope }));
const a10 = await ask(p10, Q);
check("Class 10: grounded answer from the same Physics book", a10.status === "grounded" && a10.excerpts[0]?.source.textbookId === PHYSICS && a10.scope.grade === 10, JSON.stringify({ s: a10.status, sc: a10.scope }));
check("the cited page is PDF page 39 (printed page 34)", a10.excerpts.some((e) => e.source.pdfPage === 39));
const a7 = await ask(p7, Q);
check("Class 7: no Class 9-10 text is served", a7.excerpts.every((e) => e.source.textbookId !== PHYSICS), JSON.stringify(a7.excerpts.map((e) => e.source.textbookId)));
check("Class 7: 'Physics' is read as Class 7 Science", a7.scope.subjectKey === "science", JSON.stringify(a7.scope));
const h7 = await ask(p7, "উচ্চতর গণিতে সম্ভাবনা কী?");
check("Class 7: Higher Mathematics is declined politely as outside the class", h7.status === "unsupported_subject" && h7.excerpts.length === 0, h7.status);

console.log(`SUMMARY ${results.filter(Boolean).length}/${results.length}`);
await browser.close();
