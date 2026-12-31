// End-to-end for the 8 Dec 2026 gap work, against a fresh database and the real server (no AI used): question-bank
// filters, duplicate detection and version history (G01); passage search and bulk reject that never approves (G02);
// creative questions authored, reviewed and published by staff, then sat, saved, refreshed, submitted and self-marked
// by a student, with database-level publish guards and isolation (G15). Synthetic accounts only.
const { chromium } = await import("./support/pw.mjs");
import { execSync } from "node:child_process";

const BASE = "http://127.0.0.1:8787";
const PW = "monsoon river kite 7";
const results = [];
const groups = {};
let group = "";
const check = (n, ok, x = "") => {
  results.push(!!ok);
  (groups[group] ??= []).push(!!ok);
  console.log(ok ? "PASS" : "FAIL", `[${group}]`, n, ok ? "" : x);
};
const WR = new URL("./support/d1-cli.sh", import.meta.url).pathname;
const sql = (q) => JSON.parse(execSync(`${WR} d1 execute DB --local --config local --json --command ${JSON.stringify(q)}`, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }))[0].results;
const tryExec = (q) => { try { sql(q); return null; } catch (e) { return String(e.stderr ?? e.message); } };
const CH2 = "f9c3f216-a09e-5c02-979e-497b60f8333a";
const MATH = sql("SELECT id FROM textbooks WHERE grade = 7 AND subject_key = 'mathematics' AND medium = 'bangla'")[0].id;

async function register(page, { name, username, email }) {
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
  await page.getByRole("radio", { name: "Class 7" }).click();
  await page.getByRole("radio", { name: /NCTB, Bangla Medium/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByText(/^Welcome, /).waitFor({ timeout: 15000 });
}
const browser = await chromium.launch();
const errors = [];
const A = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const pa = await A.newPage();
pa.on("pageerror", (e) => errors.push(e.message));
await register(pa, { name: "Staff Synthetic", username: "staff_gap", email: "staff.gap@example.com" });
const STAFF = sql("SELECT id FROM users WHERE email = 'staff.gap@example.com'")[0].id;
sql(`UPDATE users SET role = 'admin' WHERE id = '${STAFF}'`);
const tab = async (name) => { await pa.goto(`${BASE}/admin`); await pa.getByRole("tab", { name }).click(); await pa.waitForTimeout(800); };

// G01. Question bank
group = "G01 question bank";
await tab("Question review");
await pa.locator("[data-testid=review-total]").waitFor({ timeout: 15000 });
const allDrafts = sql("SELECT COUNT(*) AS n FROM questions WHERE review_status = 'draft'")[0].n;
check("the draft list shows the real number of drafts", (await pa.locator("[data-testid=review-total]").innerText()).startsWith(`${allDrafts} matching`), `${allDrafts}`);
await pa.getByLabel("Filter by origin").selectOption("ai");
await pa.waitForTimeout(1200);
const aiDrafts = sql(`SELECT COUNT(*) AS n FROM questions WHERE review_status = 'draft' AND provenance LIKE '%"origin":"ai-draft"%'`)[0].n;
check("filtering by origin shows only AI drafts", (await pa.locator("[data-testid=review-total]").innerText()).startsWith(`${aiDrafts} matching`), `${aiDrafts}`);
await pa.getByLabel("Search question text").fill("zzzz-no-such-question");
await pa.waitForTimeout(1200);
check("text search narrows the list", (await pa.locator("[data-testid=review-total]").innerText()).startsWith("0 matching"));
await pa.getByRole("button", { name: "Clear filters" }).click();
await pa.getByRole("tab", { name: /^Published/ }).click();
await pa.waitForTimeout(1200);
// A copy of a published question in the same chapter, saved as a draft, must be caught as a duplicate.
const src = sql(`SELECT * FROM questions WHERE review_status = 'published' AND chapter_id = '${CH2}' LIMIT 1`)[0];
const dupId = "0d0d0d0d-0000-4000-8000-000000000001";
sql(`INSERT INTO questions (id, chapter_id, type, prompt, options, answer, explanation, source, source_page, language, status, review_status, answer_kind, provenance, created_at) SELECT '${dupId}', chapter_id, type, prompt, options, answer, explanation, source, source_page, language, 'draft', 'draft', answer_kind, provenance, created_at FROM questions WHERE id = '${src.id}'`);
await pa.getByRole("tab", { name: /^Drafts/ }).click();
await pa.getByLabel("Filter by origin").selectOption("textbook");
await pa.waitForTimeout(1500);
const dupCard = pa.locator("li", { hasText: "The same question (same text and answer) already exists in this chapter." }).first();
check("an exact duplicate is flagged and can't be marked reviewed", (await dupCard.count()) === 1 && (await dupCard.getByRole("button", { name: "Mark reviewed" }).isDisabled()));
await pa.getByLabel("Filter by origin").selectOption("ai");
await pa.waitForTimeout(1500);
const first = pa.locator("li", { has: pa.getByRole("button", { name: "Mark reviewed" }) }).first();
await first.getByRole("button", { name: /History/ }).click();
await pa.waitForTimeout(800);
const reviewedId = sql(`SELECT id FROM questions WHERE review_status = 'draft' AND provenance LIKE '%"origin":"ai-draft"%' ORDER BY id LIMIT 0`).length; void reviewedId;
const enabled = pa.locator("li", { has: pa.locator("button:not([disabled])", { hasText: "Mark reviewed" }) }).first();
const before = sql("SELECT COUNT(*) AS n FROM question_versions")[0].n;
if (await enabled.count()) {
  await enabled.getByRole("button", { name: "Mark reviewed" }).click();
  await pa.getByText("Done. Recorded in the audit log.").waitFor({ timeout: 10000 });
}
check("a review action is recorded as a version, with the snapshot", sql("SELECT COUNT(*) AS n FROM question_versions WHERE action = 'mark_reviewed'")[0].n === 1 && sql("SELECT COUNT(*) AS n FROM question_versions")[0].n === before + 1);
check("AI drafts are never published automatically", sql(`SELECT COUNT(*) AS n FROM questions WHERE status = 'published' AND provenance LIKE '%"origin":"ai-draft"%'`)[0].n === 0);
check("the database still refuses to publish an unreviewed question", tryExec(`UPDATE questions SET status = 'published' WHERE id = '${dupId}'`) !== null);

// G02. Passage review
group = "G02 passage review";
sql(`INSERT INTO passages (textbook_id, page, seq, text, content_hash, provenance) VALUES ('${MATH}', 30, 991, 'ZQX noise ||| ~~ unreadable OCR fragment one', 'gapfx1', 'ocr'), ('${MATH}', 30, 992, 'ZQX noise ||| ~~ unreadable OCR fragment two', 'gapfx2', 'ocr')`);
await tab("Passage review");
await pa.getByLabel("Book", { exact: true }).selectOption(MATH);
await pa.getByLabel("Search in passages").fill("ZQX noise");
await pa.waitForTimeout(1500);
check("text search finds the passages", (await pa.getByText(/^2 passages/).count()) === 1);
const boxes = pa.getByRole("checkbox", { name: /Select passage \d+ for bulk reject/ });
await boxes.nth(0).check();
await boxes.nth(1).check();
await pa.getByLabel("Reason for rejecting").fill("OCR noise from a picture");
await pa.getByRole("button", { name: "Reject selected" }).click();
await pa.getByText(/2 passage\(s\) rejected/).waitFor({ timeout: 10000 });
const rej = sql("SELECT review_status, text FROM passages WHERE content_hash IN ('gapfx1','gapfx2')");
check("bulk reject hides them from students and keeps the original text", rej.every((r) => r.review_status === "rejected" && r.text.startsWith("ZQX noise")));
check("each rejected passage has its own history row", sql("SELECT COUNT(*) AS n FROM passage_reviews WHERE action = 'bulk_reject'")[0].n === 2);
await pa.getByLabel("Search in passages").fill("");
await pa.getByLabel("Review status").selectOption("checked");
await pa.waitForTimeout(1500);
check("checked passages can't be selected for bulk reject, and there is no bulk approve", (await boxes.first().isDisabled()) && (await pa.getByRole("button", { name: /approve selected/i }).count()) === 0);

// G15. Creative questions: author, review, publish
group = "G15 creative questions";
await tab("Creative questions");
await pa.getByLabel("Book", { exact: true }).selectOption(MATH);
await pa.waitForTimeout(800);
await pa.getByLabel("Chapter", { exact: true }).selectOption(CH2);
await pa.getByLabel("Stem").fill("একটি শ্রেণিতে ছাত্র ও ছাত্রীর অনুপাত ৩ : ৪। শ্রেণিতে মোট ২৮ জন শিক্ষার্থী।");
await pa.getByLabel("Part ka question").fill("অনুপাত কাকে বলে?");
await pa.getByLabel("Part ka model answer").fill("একই এককের দুটি রাশির তুলনাকে অনুপাত বলে।");
await pa.getByLabel("Part ka rubric").fill("1 | Defines ratio as a comparison of two quantities of the same kind");
await pa.getByLabel("Part kha question").fill("শ্রেণিতে ছাত্রী কতজন?");
await pa.getByLabel("Part kha model answer").fill("২৮ × ৪/৭ = ১৬ জন।");
await pa.getByLabel("Part kha rubric").fill("1 | Uses 4/7 of the total\n1 | Gets 16");
await pa.getByRole("button", { name: "Save as draft" }).click();
await pa.getByText(/Saved as a draft/).waitFor({ timeout: 10000 });
const item = sql("SELECT id, status, review_status FROM cq_items")[0];
check("a creative question is saved as a draft", item && item.status === "draft" && sql(`SELECT COUNT(*) AS n FROM cq_parts WHERE item_id = '${item.id}'`)[0].n === 2);
check("the database refuses a published creative question that wasn't reviewed", tryExec(`UPDATE cq_items SET status = 'published' WHERE id = '${item.id}'`) !== null && tryExec(`INSERT INTO cq_items (id, chapter_id, language, stem, source, provenance, status, review_status, created_at, updated_at) VALUES ('1e1e1e1e-0000-4000-8000-000000000001', '${CH2}', 'bn', 'A stem long enough', 'teacher_authored', '{}', 'published', 'published', 'x', 'x')`) !== null);
const B = await browser.newContext({ viewport: { width: 390, height: 844 } });
const pb = await B.newPage();
pb.on("pageerror", (e) => errors.push(e.message));
await register(pb, { name: "Nadia Synthetic", username: "nadia_gap", email: "nadia.gap@example.com" });
await pb.goto(`${BASE}/model-test`);
await pb.getByText("No reviewed creative questions yet").waitFor({ timeout: 15000 });
check("a draft is invisible to students: the model test says none is published", true);
await pa.locator("[data-testid=cq-admin-item]").first().getByRole("button", { name: "Mark reviewed" }).click();
await pa.getByText("Done. Recorded in the audit log.").waitFor({ timeout: 10000 });
await pa.getByRole("tab", { name: "Reviewed" }).click();
await pa.waitForTimeout(800);
await pa.locator("[data-testid=cq-admin-item]").first().getByRole("button", { name: "Publish to students" }).click();
await pa.getByText("Done. Recorded in the audit log.").waitFor({ timeout: 10000 });
check("reviewed then published as separate steps", sql(`SELECT status, review_status, reviewed_by, published_by FROM cq_items WHERE id = '${item.id}'`).every((r) => r.status === "published" && r.review_status === "published" && r.reviewed_by && r.published_by));

// G15. Student sits the paper
await pb.goto(`${BASE}/model-test`);
await pb.locator("[data-testid=new-paper]").waitFor({ timeout: 15000 });
check("the student sees the published question for their class and version", (await pb.getByText(/1 reviewed creative question available/).count()) === 1);
await pb.getByRole("button", { name: "Start the paper" }).click();
await pb.waitForURL(/\/model-test\/[0-9a-f-]{36}$/, { timeout: 15000 }).catch(async (e) => { console.log("DIAG alert:", await pb.getByRole("alert").allInnerTexts().catch(() => []), "url:", pb.url()); throw e; });
const examId = pb.url().split("/").pop();
await pb.locator("[data-testid=cq-item]").waitFor({ timeout: 15000 });
check("the paper is timed by the server and labelled as practice, not a board paper", (await pb.getByRole("timer").count()) === 1 && (await pb.getByText(/not an official board paper/).count()) === 1);
check("the model answer and marking scheme are hidden while the paper is open", (await pb.getByText("Model answer (reviewed)").count()) === 0 && !(await pb.content()).includes("২৮ × ৪/৭"));
const boxesB = pb.getByRole("textbox");
await boxesB.nth(0).fill("দুটি রাশির তুলনা");
await boxesB.nth(1).fill("১৬ জন");
await boxesB.nth(0).click();
await pb.waitForTimeout(1200);
await pb.reload();
await pb.locator("[data-testid=cq-item]").waitFor({ timeout: 15000 });
check("answers are saved on the server and survive a refresh", (await pb.getByRole("textbox").nth(1).inputValue()) === "১৬ জন" && sql(`SELECT COUNT(*) AS n FROM cq_responses WHERE exam_id = '${examId}' AND answer IS NOT NULL`)[0].n === 2);
const C = await browser.newContext();
const pc = await C.newPage();
await register(pc, { name: "Rafi Synthetic", username: "rafi_gap", email: "rafi.gap@example.com" });
await pc.goto(`${BASE}/model-test/${examId}`);
await pc.waitForTimeout(2500);
check("another student can't open this paper", (await pc.locator("[data-testid=cq-item]").count()) === 0);
await pb.getByRole("button", { name: "Finish and submit" }).click();
await pb.getByRole("button", { name: "Submit", exact: true }).click();
await pb.locator("[data-testid=marking-intro]").waitFor({ timeout: 15000 });
check("after submitting, the model answer and the reviewed marking scheme are shown", (await pb.getByText("Model answer (reviewed)").count()) === 2 && (await pb.locator("[data-testid=rubric]").count()) === 2);
const rub = pb.locator("[data-testid=rubric]");
await rub.nth(0).getByRole("checkbox").first().check();
await rub.nth(0).getByRole("button", { name: "Save my mark" }).click();
await pb.waitForTimeout(1200);
await pb.locator("[data-testid=rubric]").nth(1).getByRole("checkbox").nth(1).check();
await pb.locator("[data-testid=rubric]").nth(1).getByRole("button", { name: "Save my mark" }).click();
await pb.waitForTimeout(1200);
check("partial credit follows the rubric: 1 of 1 and 1 of 2", sql(`SELECT awarded FROM cq_responses WHERE exam_id = '${examId}' ORDER BY awarded DESC`).map((r) => r.awarded).join(",") === "1,1");
await pb.getByRole("button", { name: "Finish marking and see my result" }).click();
await pb.locator("[data-testid=cq-result]").waitFor({ timeout: 15000 });
const res = await pb.locator("[data-testid=cq-result]").innerText();
check("the result is 2 of 3 marks, self-marked, not an official board mark", res.includes("2 of 3 marks") && res.includes("not an official board mark"));
check("the result is stored once and marking is closed", sql(`SELECT status FROM cq_exams WHERE id = '${examId}'`)[0].status === "marked");
let fit = 1;
fit = (await pb.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)) ? 1 : 0;
check("the paper fits a 390px phone screen", fit === 1);

// G10. Prerequisites and subtopics: authored by staff with a reason, shown to students only after review.
group = "G10 curriculum links";
const T2 = "a1d7c7a0-0b1e-4c2e-9d41-2a1f00000002", T3 = "a1d7c7a0-0b1e-4c2e-9d41-2a1f00000003";
await tab("Topics");
await pa.getByLabel("Topic book").selectOption(MATH);
await pa.getByLabel("Topic chapter").selectOption(CH2);
const liOf = (title) => pa.locator("li", { has: pa.locator("b", { hasText: new RegExp(`^${title}$`) }) }).first();
await liOf("সমানুপাত").waitFor({ timeout: 15000 });
await liOf("সমানুপাত").getByLabel("Prerequisite topic").selectOption(T2);
await liOf("সমানুপাত").getByLabel("Why it is needed").fill("Proportion compares two ratios, so ratio comes first (printed page 18-19).");
await liOf("সমানুপাত").getByRole("button", { name: "Add prerequisite" }).click();
await pa.getByText("Prerequisite saved as a draft").waitFor({ timeout: 10000 });
check("a prerequisite is saved as a draft with its reason", sql(`SELECT review_status, justification FROM topic_prerequisites WHERE topic_id = '${T3}' AND requires_topic_id = '${T2}'`)[0]?.review_status === "draft");
// Student topic pages (/topics) were retired in the 13 Dec 2026 redesign, so the link's review state is checked directly.
check("an unreviewed prerequisite stays a draft", sql(`SELECT review_status FROM topic_prerequisites WHERE topic_id = '${T3}'`)[0]?.review_status === "draft");
await liOf("ধারাবাহিক অনুপাত").getByLabel("Prerequisite topic").selectOption(T3);
await liOf("ধারাবাহিক অনুপাত").getByLabel("Why it is needed").fill("Trying to make a loop between the two topics.");
await liOf("ধারাবাহিক অনুপাত").getByRole("button", { name: "Add prerequisite" }).click();
await pa.getByText("That link would make a loop of prerequisites.").waitFor({ timeout: 10000 });
check("a loop of prerequisites is refused", sql(`SELECT COUNT(*) AS n FROM topic_prerequisites WHERE topic_id = '${T2}'`)[0].n === 0);
await liOf("সমানুপাত").getByRole("button", { name: "Mark link checked" }).click();
await pa.getByText("Recorded in the audit log.").waitFor({ timeout: 10000 });
check("after review, the prerequisite is recorded as checked, with its reason", sql(`SELECT review_status, justification FROM topic_prerequisites WHERE topic_id = '${T3}'`)[0]?.review_status === "checked");
check("prerequisite review is audited", sql("SELECT COUNT(*) AS n FROM audit_log WHERE action IN ('prerequisite_created', 'prerequisite_checked')")[0].n === 2);
check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));

// G07 and G06: correlation ids, a browser error recorded (redacted) and shown to staff with model health.
group = "G07 monitoring";
const h1 = await fetch(`${BASE}/help`);
const h2 = await fetch(`${BASE}/help`, { headers: { "x-request-id": "trace-abcdef12" } });
check("every response carries a request id, and a well-formed incoming one is kept", /^[0-9a-f-]{36}$/.test(h1.headers.get("x-request-id") ?? "") && h2.headers.get("x-request-id") === "trace-abcdef12");
const before07 = sql("SELECT COUNT(*) AS n FROM app_errors WHERE source = 'client'")[0].n;
await pb.evaluate(() => { setTimeout(() => { throw new Error("gap-monitor-probe contact me at probe.person@example.com"); }, 0); });
await pb.waitForTimeout(2500);
const ce = sql("SELECT message, fingerprint FROM app_errors WHERE source = 'client' ORDER BY id DESC LIMIT 1");
check("an uncaught browser error is recorded in app_errors", sql("SELECT COUNT(*) AS n FROM app_errors WHERE source = 'client'")[0].n === before07 + 1 && ce[0]?.message.includes("gap-monitor-probe"));
check("the recorded message is redacted (no email address)", !!ce[0] && !ce[0].message.includes("probe.person@example.com"), ce[0]?.message);
await tab("AI providers");
await pa.locator("[data-testid=monitoring]").waitFor({ timeout: 15000 });
const mon = await pa.locator("[data-testid=monitoring]").innerText();
check("staff see model health and the recorded error grouped", mon.includes("Model health") && mon.includes("gap-monitor-probe"), mon.slice(0, 300));
await pa.getByRole("button", { name: "Send a test alert" }).click();
await pa.locator("[data-testid=test-alert]").filter({ hasText: /webhook/ }).waitFor({ timeout: 10000 }).catch(() => undefined);
check("the test-alert button says honestly that no webhook is set (nothing sent)", /No alert webhook is set/.test(await pa.locator("[data-testid=test-alert]").innerText().catch(() => "")));
await browser.close();
for (const [k, v] of Object.entries(groups)) console.log(`GROUP ${k}: ${v.filter(Boolean).length}/${v.length}`);
console.log(`SUMMARY ${results.filter(Boolean).length}/${results.length}`);
process.exit(results.every(Boolean) ? 0 : 1);
