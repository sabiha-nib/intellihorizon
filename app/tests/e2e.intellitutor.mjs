// IntelliTutor end-to-end: the real Class 7 Science text pack, the real retrieval and tutor pipeline, and a local
// test double for the AI provider (tests/mock-ai.mjs). Covers the original Banglish Pluto failure, Banglish, Bangla and
// English questions, follow-ups, questions the books don't cover (taught from general knowledge, labelled), declined
// non-school messages and provider outage. What the live model writes is checked separately against the live site.
const { chromium } = await import("./support/pw.mjs");
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const BASE = "http://127.0.0.1:8787";
const MOCK = "http://127.0.0.1:8790";
const PW = "monsoon river kite 7";
const results = [];
const groups = {};
let group = "";
const check = (n, ok, x = "") => { results.push(!!ok); (groups[group] ??= []).push(!!ok); console.log(ok ? "PASS" : "FAIL", `[${group}]`, n, ok ? "" : x); };
const WR = new URL("./support/d1-cli.sh", import.meta.url).pathname;
const sql = (q) => JSON.parse(execSync(`${WR} d1 execute DB --local --config local --json --command ${JSON.stringify(q)}`, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }))[0].results;
const mode = (m) => fetch(`${MOCK}/__mode`, { method: "POST", body: JSON.stringify({ mode: m }) });
const lastReq = async () => (await fetch(`${MOCK}/__last`)).json();
const lastPayload = () => JSON.parse(sql("SELECT payload FROM tutor_messages WHERE role = 'tutor' ORDER BY id DESC LIMIT 1")[0].payload);

// The real Class 7 Science pack, approved for students.
// It is textbook text, so it is not kept in the repository: point PACK_SQL_DIR at the folder holding science.sql.
const PACK = process.env.PACK_SQL_DIR || "/home/user/packsql";
if (!existsSync(`${PACK}/science.sql`)) { console.log(`SKIP needs the Class 7 Science text pack: set PACK_SQL_DIR to the folder with science.sql`); process.exit(0); }
execSync(`bun scripts/content/apply-sql-pg.ts ${PACK}/science.sql`, { stdio: "ignore", env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL || "postgres://postgres:local-test-only@127.0.0.1:54329/postgres" } });
sql("UPDATE textbooks SET status = 'indexed' WHERE book_key = 'science' AND grade = 7");
const sci7 = JSON.parse(readFileSync(new URL("../src/lib/curriculum/data/grade7-books.json", import.meta.url), "utf8")).find((b) => b.key === "science");
const CH12 = sci7.chapters.find((c) => c.position === 12);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(`${BASE}/signup`);
await page.getByLabel("Full name").fill("Rafi Test");
await page.getByLabel("Username").fill("rafi_it");
await page.getByLabel("Email", { exact: true }).fill("rafi.it@example.com");
await page.getByLabel("Password", { exact: true }).fill(PW);
await page.getByLabel("Confirm password").fill(PW);
await page.getByText("Available").waitFor({ timeout: 10000 });
await page.getByRole("button", { name: "Continue" }).click();
await page.waitForTimeout(200);
await page.getByRole("combobox").fill("Dhak");
await page.getByRole("option", { name: /^Dhaka ঢাকা/ }).click();
await page.getByRole("radio", { name: "Class 7" }).click();
await page.getByRole("radio", { name: /NCTB, Bangla Medium/ }).click();
await page.getByRole("button", { name: "Continue" }).click();
await page.getByRole("checkbox").check();
await page.getByRole("button", { name: "Create account" }).click();
await page.getByText(/^Welcome, /).waitFor({ timeout: 15000 });
await mode("ok");

const box = () => page.getByPlaceholder(/^Ask (in Bangla|a follow-up)/);
const send = async (q) => {
  sql("DELETE FROM ai_cache");
  const before = sql("SELECT COUNT(*) AS n FROM tutor_messages")[0].n;
  await box().fill(q);
  await page.getByRole("button", { name: "Send" }).click();
  for (let i = 0; i < 60 && sql("SELECT COUNT(*) AS n FROM tutor_messages")[0].n < before + 2; i++) await page.waitForTimeout(500);
  await page.waitForTimeout(600);
  return lastPayload();
};
const fresh = async (search = "") => { await page.goto(`${BASE}/tutor${search}`); await box().waitFor({ timeout: 10000 }); };
const refused = async () => (await page.getByText(/won't guess|Use the exact word your textbook uses|Choose the chapter you're studying/).count()) > 0;
const taught = (p) => p.ai?.status === "ok" && p.ai.blocks.some((b) => b.role === "direct");

// A. The original failure
group = "A original Pluto failure";
await fresh(`?subject=science&chapter=${CH12.id}`);
let p = await send("Pluto ke keno ekhon ar sourojogoter sodossho dhora hoy na?");
check("G11: the answer says its textbook text is unreviewed OCR, not checked text", (await page.locator("[data-testid=source-quality]").count()) >= 1 && (await page.locator("[data-testid=source-quality]").first().getAttribute("data-quality")) === "all_unreviewed" && (await page.getByText(/haven't been reviewed by a person/).count()) >= 1);
check("Banglish is recognised and the answer is in Bangla", p.language?.explanation === "bn", JSON.stringify(p.language));
check("it searched the book in Bangla script for the Solar System", p.rewrite?.searched?.includes("সৌরজগৎ"), JSON.stringify(p.rewrite));
check("it found the Solar System chapter of Class 7 Science", p.excerpts.length > 0 && p.excerpts.every((e) => e.source.subjectKey === "science") && p.excerpts.some((e) => e.source.chapter?.position === 12), p.status + " " + p.excerpts.map((e) => e.source.chapter?.title).join("|"));
check("it teaches instead of refusing", taught(p) && !(await refused()), p.status + " " + p.ai?.status);
check("every cited source is a passage that was actually retrieved", (p.ai?.blocks ?? []).every((b) => b.cites.every((c) => p.excerpts.some((e) => e.source.passageId === c))));

// B. Banglish
group = "B Banglish";
for (const q of ["Photosynthesis ki?", "Goti ar beg er moddhe difference ki?", "Poromanur gothon explain koro."]) {
  await fresh();
  p = await send(q);
  check(`"${q}" finds the Science book and is answered in Bangla`, p.excerpts.length > 0 && p.excerpts[0].source.subjectKey === "science" && taught(p) && p.language.explanation === "bn", `${p.status} ${p.excerpts[0]?.source.title ?? "-"} ${p.language?.explanation}`);
}
for (const q of ["Newton er third law ta bujhao.", "Ei equation ta step by step solve koro."]) {
  await fresh();
  p = await send(q);
  check(`"${q}" is answered (from the book or, labelled, from general knowledge), never refused`, (taught(p) || p.status === "ambiguous" || p.status === "needs_context") && !(await refused()), `${p.status} ${p.ai?.status}`);
}

// C. Bangla
group = "C Bangla";
for (const [q, ch] of [["সৌরজগৎ কী?", 12], ["সালোকসংশ্লেষণ কীভাবে ঘটে?", null]]) {
  await fresh();
  p = await send(q);
  check(`"${q}" is grounded in Class 7 Science${ch ? ` chapter ${ch}` : ""}`, p.excerpts.length > 0 && p.excerpts[0].source.subjectKey === "science" && (!ch || p.excerpts.some((e) => e.source.chapter?.position === ch)) && taught(p), p.status);
}
await fresh();
p = await send("ভর ও ওজনের পার্থক্য কী?");
check(`"ভর ও ওজনের পার্থক্য কী?" is answered, never refused`, taught(p) && !(await refused()), `${p.status} ${p.ai?.status}`);

// D. English
group = "D English";
await fresh();
p = await send("Explain photosynthesis in simple terms.");
check("an English question about Bangla-medium text finds the Bangla passage and answers in English", p.excerpts.length > 0 && taught(p) && p.language.explanation === "en", `${p.status} ${p.language?.explanation}`);
await fresh();
p = await send("Why does the Moon not fall onto Earth?");
check("an English question is answered, never refused", taught(p) && p.language.explanation === "en" && !(await refused()), `${p.status} ${p.ai?.status}`);

// E. Follow-up
group = "E follow-up";
await fresh();
p = await send("What is photosynthesis?");
p = await send("Why does it need sunlight?");
const req = await lastReq();
check("the follow-up continues the topic without asking again", taught(p) && (p.followUp === true || p.excerpts.length > 0), `${p.status} ${p.followUp}`);
check("the model is given the previous question as context", JSON.stringify(req).includes("What is photosynthesis?"));

// F. When the books don't have it, or something fails
group = "F failures";
await fresh(`?subject=science&chapter=${CH12.id}`);
p = await send("Explain the causes of the French Revolution");
check("no passage found: taught from general knowledge, labelled, nothing cited", p.status === "not_found" && taught(p) && p.ai.general === true && p.excerpts.length === 0 && p.ai.blocks.every((b) => b.cites.length === 0 && b.basis !== "textbook" && b.basis !== "derived"), `${p.status} ${p.ai?.status}`);
check("the screen says plainly it is not from the textbook", (await page.getByText("AI explanation from general knowledge, not from your textbook").count()) === 1 && !(await refused()));
await fresh();
p = await send("Tell me the latest cricket score");
check("a message that isn't about school learning gets no generated answer", !p.ai || p.ai.status !== "ok", `${p.status} ${p.ai?.status}`);
await mode("fail");
await fresh();
p = await send("Explain the causes of the French Revolution");
check("provider outage: said honestly, nothing generated, nothing cited", (!p.ai || p.ai.status === "unavailable") && p.excerpts.length === 0 && (await page.getByText(/MOCK-/).count()) === 0, `${p.status} ${p.ai?.status}`);
await fresh();
p = await send("সৌরজগৎ কী?");
check("provider outage with textbook evidence: the passages are still shown", p.excerpts.length > 0 && p.ai?.status === "unavailable");
await mode("ok");

// S. Permanent launch regression (the seven cases in the 9 Dec launch brief), through the real app workflow.
group = "S launch regression";
await fresh(`?subject=science&chapter=${CH12.id}`);
p = await send("Pluto ke keno ekhon ar sourojogoter sodossho dhora hoy na?");
const plutoReq = JSON.stringify(await lastReq());
check("1 Pluto: answered in Bangla from Chapter 12 evidence, not refused", taught(p) && p.language?.explanation === "bn" && p.excerpts.some((e) => e.source.chapter?.position === 12) && !(await refused()), `${p.status} ${p.ai?.status}`);
check("1 Pluto: the model is told the student's class, to correct the wrong idea first and to give the real criterion (orbital neighbourhood)", plutoReq.includes("Class 7") && plutoReq.includes("rests on a wrong idea") && plutoReq.includes("orbital neighbourhood"));
check("1 Pluto: no invented textbook source (every cite is a retrieved passage)", (p.ai?.blocks ?? []).every((b) => b.cites.every((c) => p.excerpts.some((e) => e.source.passageId === c))));
await fresh();
p = await send("Newton er third law ta easy kore bujhao.");
check("2 Banglish 'Newton er third law ta easy kore bujhao.' is taught, never refused", taught(p) && !(await refused()) && p.language?.explanation === "bn", `${p.status} ${p.ai?.status} ${p.language?.explanation}`);
await fresh();
p = await send("সালোকসংশ্লেষণ কীভাবে ঘটে?");
check("3 Bangla 'সালোকসংশ্লেষণ কীভাবে ঘটে?' is grounded in Science and taught", taught(p) && p.excerpts.length > 0 && p.excerpts[0].source.subjectKey === "science", p.status);
const firstTerms = p.terms ?? [];
p = await send("Accha, tahole eta keno hoy?");
const fuReq = JSON.stringify(await lastReq());
check("5 follow-up 'Accha, tahole eta keno hoy?' continues the photosynthesis topic", taught(p) && p.followUp === true && firstTerms.some((t) => (p.terms ?? []).includes(t)), `${p.status} ${p.followUp} ${JSON.stringify(p.terms)}`);
check("5 follow-up: the model is given the previous question", fuReq.includes("সালোকসংশ্লেষণ কীভাবে ঘটে?"));
await fresh();
p = await send("Why does the Moon not fall onto Earth?");
check("4 English 'Why does the Moon not fall onto Earth?' is taught in English, never refused", taught(p) && p.language?.explanation === "en" && !(await refused()), `${p.status} ${p.ai?.status}`);
// 6. Textbook evidence unavailable: the Science book is taken out of the student's catalogue for this check.
sql("UPDATE textbooks SET status = 'discovered' WHERE book_key = 'science' AND grade = 7");
await fresh();
p = await send("Pluto ke keno ekhon ar sourojogoter sodossho dhora hoy na?");
check("6 no textbook evidence: still taught, from general knowledge", taught(p) && p.ai.general === true && !(await refused()), `${p.status} ${p.ai?.status}`);
check("6 no textbook evidence: no source, page, chapter or textbook basis is claimed", p.excerpts.length === 0 && p.ai.blocks.every((b) => b.cites.length === 0 && b.basis !== "textbook") && (await page.getByText(/isn't from (your book|any textbook)/).count()) >= 1);
sql("UPDATE textbooks SET status = 'indexed' WHERE book_key = 'science' AND grade = 7");

// H. Workflow
group = "H workflow";
check("no page errors in the tutor", errors.length === 0, errors.slice(0, 2).join(" | "));
check("the tutor fits a phone screen (no horizontal scroll)", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));

await browser.close();
for (const [g, r] of Object.entries(groups)) console.log(`GROUP ${g}: ${r.filter(Boolean).length}/${r.length}`);
const passed = results.filter(Boolean).length;
console.log(`SUMMARY ${passed}/${results.length}`);
process.exit(passed === results.length ? 0 : 1);
