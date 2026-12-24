// End-to-end: Question Bank, mock exam builder (count/time/strict), auto-submit on time-up, answer review,
// retry-the-wrong-ones, Mistake Book history and status, reveal refused inside an unfinished exam, student isolation,
// and screenshots at desktop / tablet / mobile in light and dark. Runs against the local stack (no production).
// DATABASE_URL=postgres://postgres@127.0.0.1:54329/wftest node tests/e2e.chorcha.mjs
const { chromium } = await import(process.env.PLAYWRIGHT ?? "playwright");
import { execSync } from "node:child_process";
import { mkdirSync } from "node:fs";
// The streak pop-up is a real modal: when it covers something a test clicks, close it the way a student would.
const calm = (pg) => {
  pg.addLocatorHandler(pg.getByTestId("streak-pop"), async () => { await pg.getByTestId("streak-pop-close").click(); });
  pg.addLocatorHandler(pg.getByTestId("freeze-pop"), async () => { await pg.getByTestId("freeze-pop-close").click(); });
  pg.addLocatorHandler(pg.getByTestId("reward-pop"), async () => { await pg.getByTestId("reward-pop-close").click(); }, { times: 20 });
  return pg;
};


const BASE = process.env.BASE ?? "http://127.0.0.1:3311", PW = "monsoon river kite 7";
const SHOTS = process.env.SHOTS ?? "/tmp/ih-shots-chorcha";
mkdirSync(SHOTS, { recursive: true });
const sql = (q) => execSync(`psql "${process.env.DATABASE_URL}" -tAc ${JSON.stringify(q)}`).toString().trim();
const out = []; const check = (n, ok, x = "") => { out.push(!!ok); console.log(ok ? "PASS" : "FAIL", n, ok ? "" : x); };
sql("DELETE FROM rate_events");
const b = await chromium.launch();
const errs = [];
async function ctx(opts = {}) { const c = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1, ...opts }); const p = calm(await c.newPage()); p.on("pageerror", (e) => errs.push(String(e))); return { c, p }; }
async function register(p, grade = "Class 7") {
  const u = "ch" + Date.now().toString().slice(-7) + Math.floor(Math.random() * 90 + 10);
  await p.goto(`${BASE}/signup`);
  await p.getByLabel("Full name").fill("Chorcha Check");
  await p.getByLabel("Username").fill(u);
  await p.getByLabel("Email", { exact: true }).fill(`${u}@example.test`);
  await p.getByLabel("Password", { exact: true }).fill(PW);
  await p.getByLabel("Confirm password").fill(PW);
  await p.getByText("Available").waitFor({ timeout: 10000 });
  await p.getByRole("button", { name: "Continue" }).click();
  await p.waitForTimeout(300);
  await p.getByRole("combobox").fill("Dhak");
  await p.getByRole("option", { name: /^Dhaka ঢাকা/ }).click();
  await p.getByRole("radio", { name: grade }).click();
  await p.getByRole("radio", { name: /NCTB, Bangla Medium/ }).click();
  await p.getByRole("button", { name: "Continue" }).click();
  await p.getByRole("checkbox").check();
  await p.getByRole("button", { name: "Create account" }).click();
  await p.getByText(/^Welcome, /).waitFor({ timeout: 15000 });
  return sql(`SELECT user_id FROM profiles WHERE username = '${u}'`);
}
const published = Number(sql("SELECT count(*) FROM questions q JOIN chapters c ON c.id=q.chapter_id JOIN textbooks t ON t.id=c.textbook_id WHERE q.status='published' AND t.grade=7"));
const qinfo = (id) => JSON.parse(sql(`SELECT row_to_json(x) FROM (SELECT id, type, answer, options FROM questions WHERE id = '${id}') x`));
// Answer the current question wrongly in the player.
async function answerWrong(p, q) {
  if (q.type === "mcq") { const o = JSON.parse(q.options); await p.getByRole("radio").nth(o.findIndex((x) => x.id !== q.answer)).click(); }
  else {
    // A wrong answer the checker can read: an unreadable one (words for a ratio) is sent back, not marked wrong.
    const wrong = q.type === "numeric" ? "999999" : /[:：]/.test(q.answer) ? (q.answer.trim() === "1:2:3" ? "3:2:1" : "1:2:3") : "একটি ভুল উত্তর";
    const box = p.getByLabel("Your answer"); await box.fill(wrong); await box.blur();
  }
  await p.waitForTimeout(500);
}
const setOf = (url) => url.split("/quiz/")[1];

/* ── Student A ── */
const A = await ctx();
const a = A.p;
const uidA = await register(a);
check("local data has published Class 7 questions", published > 0, published);

// Question Bank
await a.goto(`${BASE}/quiz/bank`);
await a.getByTestId("bank-count").waitFor({ timeout: 15000 });
check("bank counts every Class 7 question", (await a.getByTestId("bank-count").innerText()).includes(`${published} of ${published}`), await a.getByTestId("bank-count").innerText());
const cards = a.getByTestId("question-card");
check("bank lists question cards (max 30 a page)", (await cards.count()) === Math.min(30, published), await cards.count());
check("every card states its origin", (await a.locator("[data-testid=question-card] p").first().innerText()).match(/Textbook exercise|IntelliHorizon question|AI-drafted/) !== null);
check("no answer is shown before asking", (await a.getByTestId("revealed-answer").count()) === 0);
await cards.first().getByTestId("reveal").click();
check("Show answer reveals the answer", await a.getByTestId("revealed-answer").first().waitFor({ timeout: 8000 }).then(() => true, () => false));
check("revealing records no attempt", sql(`SELECT count(*) FROM attempts WHERE user_id='${uidA}'`) === "0");
await cards.nth(1).getByTestId("bookmark").click();
await a.waitForTimeout(600);
check("Save writes one saved question", sql(`SELECT count(*) FROM saved_items WHERE user_id='${uidA}' AND kind='question'`) === "1");
await a.getByRole("button", { name: "Last answer wrong" }).click();
check("status filter with nothing to show has an empty state", await a.getByText("No question matches these filters").waitFor({ timeout: 8000 }).then(() => true, () => false));
await a.getByRole("button", { name: "Clear filters" }).click();
await a.getByTestId("bank-search").fill("zzzz-nothing");
check("search with no match has an empty state", await a.getByText("No question matches these filters").waitFor({ timeout: 8000 }).then(() => true, () => false));
await a.getByTestId("bank-search").fill("");
await cards.first().waitFor();
await a.screenshot({ path: `${SHOTS}/bank-desktop-dark.png`, fullPage: false });
// Practise selected
await cards.nth(0).getByRole("checkbox").check();
await cards.nth(2).getByRole("checkbox").check();
await a.getByTestId("practise-these").click();
await a.waitForURL(/\/quiz\/[0-9a-f-]{36}$/, { timeout: 15000 });
const qsSel = JSON.parse(sql(`SELECT question_ids FROM quiz_sets WHERE id='${setOf(a.url())}'`));
check("Practise selected starts a set of exactly those 2", qsSel.length === 2, qsSel.length);

// Mock exam builder
await a.goto(`${BASE}/quiz?mode=exam`);
await a.getByTestId("mock-builder").waitFor({ timeout: 15000 });
await a.getByTestId("mock-count").selectOption("50");
check("builder caps the exam at what fits", (await a.getByTestId("mock-fits").innerText()).includes(`Only ${published} checked`), await a.getByTestId("mock-fits").innerText());
check("start button states the real size", (await a.getByTestId("start-quiz").innerText()).includes(`${published}-question`), await a.getByTestId("start-quiz").innerText());
await a.getByTestId("mock-count").selectOption("5");
await a.getByRole("button", { name: /More options/ }).click();
await a.getByTestId("mock-minutes").selectOption("10");
check("start button shows the chosen time", (await a.getByTestId("start-quiz").innerText()).includes("5-question exam · 10 min"), await a.getByTestId("start-quiz").innerText());
await a.screenshot({ path: `${SHOTS}/builder-desktop-dark.png`, fullPage: true });
await a.getByTestId("start-quiz").click();
await a.waitForURL(/\/quiz\/[0-9a-f-]{36}$/, { timeout: 15000 });
const exam1 = setOf(a.url());
const row = sql(`SELECT mode || '|' || time_limit_sec || '|' || feedback FROM quiz_sets WHERE id='${exam1}'`);
check("mock exam stored: exam, 600 s, deferred feedback", row === "exam|600|deferred", row);
const ids1 = JSON.parse(sql(`SELECT question_ids FROM quiz_sets WHERE id='${exam1}'`));
check("mock exam has 5 questions", ids1.length === 5, ids1.length);

// Reveal is refused while the exam is unfinished
const B2 = calm(await A.c.newPage());
await B2.goto(`${BASE}/quiz/bank`);
await B2.getByTestId("question-card").first().waitFor({ timeout: 15000 });
// Find that exact question: search for its opening words, then pick its card by id (two questions can start alike).
const prompt0 = sql(`SELECT left(prompt, 40) FROM questions WHERE id='${ids1[0]}'`);
await B2.getByTestId("bank-search").fill(prompt0.split("\n")[0].slice(0, 25).trim());
const card0 = B2.locator(`[data-testid=question-card][data-question-id="${ids1[0]}"]`);
await card0.waitFor({ timeout: 15000 });
await card0.getByTestId("reveal").click();
check("bank refuses to reveal a question in an unfinished exam", await B2.getByText(/in a mock exam you haven't finished/).waitFor({ timeout: 8000 }).then(() => true, () => false));
await B2.close();

// Answer two wrong, then submit
await answerWrong(a, qinfo(ids1[0]));
await a.getByRole("button", { name: "Next" }).click();
await answerWrong(a, qinfo(ids1[1]));
await a.screenshot({ path: `${SHOTS}/exam-desktop-dark.png` });
await a.getByRole("button", { name: "Finish and submit" }).click();
await a.getByRole("button", { name: "Submit", exact: true }).click();
await a.getByTestId("answer-review").waitFor({ timeout: 15000 });
check("submit is recorded once", sql(`SELECT status FROM quiz_sets WHERE id='${exam1}'`) === "submitted");
await a.getByRole("button", { name: /^All/ }).first().click().catch(() => {});
check("answer review lists every question", (await a.getByTestId("review-item").count()) === 5, await a.getByTestId("review-item").count());
check("review offers Explain in IntelliTutor", (await a.getByTestId("explain-in-tutor").count()) > 0);
const href = await a.getByTestId("explain-in-tutor").first().getAttribute("href");
check("explain link carries the question to the tutor", /\/tutor\?q=/.test(href ?? ""), href);
await a.screenshot({ path: `${SHOTS}/results-desktop-dark.png`, fullPage: true });
check("retry-the-wrong-ones button is offered", await a.getByTestId("retry-wrong").isVisible());
await a.getByTestId("retry-wrong").click();
await a.waitForURL((u) => /\/quiz\/[0-9a-f-]{36}$/.test(u.pathname) && !u.pathname.endsWith(exam1), { timeout: 15000 });
const retry = JSON.parse(sql(`SELECT row_to_json(x) FROM (SELECT mode, question_ids FROM quiz_sets WHERE id='${setOf(a.url())}') x`));
check("retry set holds only that exam's wrong or skipped questions", retry.mode === "mistakes" && JSON.parse(retry.question_ids).every((id) => ids1.includes(id)), JSON.stringify(retry));

// Auto-submit on time-up
await a.goto(`${BASE}/quiz?mode=exam`);
await a.getByTestId("mock-builder").waitFor({ timeout: 15000 });
await a.getByTestId("mock-count").selectOption("5");
await a.getByTestId("start-quiz").click();
await a.waitForURL(/\/quiz\/[0-9a-f-]{36}$/, { timeout: 15000 });
const exam2 = setOf(a.url());
sql(`UPDATE quiz_sets SET started_at = '${new Date(Date.now() - 448_000).toISOString()}' WHERE id='${exam2}'`);
await a.reload();
check("timer reaching zero submits by itself", await a.getByTestId("answer-review").waitFor({ timeout: 20000 }).then(() => true, () => false));
check("auto-submitted set is submitted once", sql(`SELECT status FROM quiz_sets WHERE id='${exam2}'`) === "submitted");

// Mistake Book
await a.goto(`${BASE}/quiz/mistake-book`);
await a.getByTestId("mb-list").waitFor({ timeout: 15000 });
await a.getByTestId("question-card").nth(1).waitFor({ timeout: 10000 }).catch(() => {});
const mbItems = await a.getByTestId("question-card").count();
check("Mistake Book shows the wrong answers", mbItems >= 2, mbItems);
check("each shows its attempt history", (await a.getByTestId("mb-history").count()) >= 2);
check("status is 'Still wrong' after a wrong answer", (await a.getByTestId("mb-status").first().innerText()).includes("Still wrong"));
await a.screenshot({ path: `${SHOTS}/mistake-book-desktop-dark.png`, fullPage: true });
await a.getByRole("button", { name: /^Saved \(\d+\)/ }).click();
check("Saved view lists the bookmarked question", (await a.getByTestId("question-card").count()) >= 1);
await a.getByRole("button", { name: /^Still wrong/ }).click();
await a.getByTestId("mb-practise").click();
await a.waitForURL(/\/quiz\/[0-9a-f-]{36}$/, { timeout: 15000 });
check("Practise from the Mistake Book starts a set", sql(`SELECT mode FROM quiz_sets WHERE id='${setOf(a.url())}'`) === "quick");

/* ── Student B: isolation and empty states ── */
const B = await ctx({ viewport: { width: 390, height: 844 }, colorScheme: "light" });
const pb = B.p;
await register(pb);
await pb.goto(`${BASE}/quiz/mistake-book`);
check("another student's Mistake Book starts empty", await pb.getByRole("heading", { name: "Nothing here yet" }).waitFor({ timeout: 15000 }).then(() => true, () => false));
await pb.screenshot({ path: `${SHOTS}/mistake-book-empty-mobile-light.png`, fullPage: true });
await pb.goto(`${BASE}/quiz/${exam1}`);
await pb.waitForTimeout(2500);
check("B cannot open A's exam", (await pb.getByTestId("answer-review").count()) === 0 && (await pb.getByTestId("review-item").count()) === 0);

/* ── Screens: tablet and mobile, light and dark ── */
for (const [name, vp] of [["tablet", { width: 820, height: 1180 }], ["mobile", { width: 390, height: 844 }]]) {
  for (const scheme of ["light", "dark"]) {
    const s = await A.c.browser().newContext({ viewport: vp, colorScheme: scheme, storageState: await A.c.storageState() });
    const p = calm(await s.newPage());
    p.on("pageerror", (e) => errs.push(String(e)));
    for (const [path, wait, file] of [["/quiz/bank", "bank-list", "bank"], ["/quiz?mode=exam", "mock-builder", "builder"], ["/quiz/mistake-book", "mb-list", "mistake-book"], [`/quiz/${exam1}`, "answer-review", "results"]]) {
      await p.goto(`${BASE}${path}`);
      await p.getByTestId(wait).waitFor({ timeout: 15000 });
      await p.evaluate((sch) => { localStorage.setItem("ih-theme", sch); document.documentElement.setAttribute("data-appearance", sch); }, scheme);
      await p.waitForTimeout(300);
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(`${file} ${name} ${scheme}: no horizontal overflow`, overflow <= 1, overflow);
      await p.screenshot({ path: `${SHOTS}/${file}-${name}-${scheme}.png`, fullPage: false });
    }
    await s.close();
  }
}

// Open-dataset questions (Class 9 science) carry their source credit
{
  const n9 = Number(sql("SELECT count(*) FROM questions WHERE status='published' AND provenance LIKE '%open-dataset%'"));
  if (n9 > 0) {
    const N = await ctx(); const np = N.p;
    await register(np, "Class 9");
    await np.goto(`${BASE}/quiz/bank`);
    await np.getByTestId("question-card").first().waitFor({ timeout: 15000 });
    await np.getByRole("button", { name: /More filters/ }).click();
    await np.getByRole("button", { name: /Open datasets/ }).click();
    await np.waitForTimeout(800);
    const card = np.getByTestId("question-card").first();
    check("open-dataset filter lists credited questions", (await np.getByTestId("question-credit").count()) > 0, await np.getByTestId("question-credit").count());
    const credit = await np.getByTestId("question-credit").first().innerText().catch(() => "");
    check("credit names the dataset and licence", /SSC-BanglaTutor/.test(credit) && /CC BY 4\.0/.test(credit), credit);
    check("open-dataset card says it is not an NCTB question", /not an NCTB question/.test(await card.innerText()), "");
    check("credit link opens the dataset record", ((await np.getByTestId("question-credit").first().locator("a").getAttribute("href")) || "").includes("krn9bzypsn"));
    await np.screenshot({ path: `${SHOTS}/bank-open-dataset.png`, fullPage: false });
    await N.c.close();
  }
}

check("no page errors", errs.length === 0, errs.slice(0, 3).join(" | "));
await b.close();
const passed = out.filter(Boolean).length;
console.log(`\n${passed}/${out.length} passed`);
process.exit(passed === out.length ? 0 : 1);
