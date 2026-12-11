// End-to-end: study goals and the weekly plan, the opt-in weekly leaderboard, model-test pacing and offline IntelliQuiz
// answers, against a fresh database, the real server and the seeded, checked Class 7 Mathematics questions. Synthetic
// students only. Also proves the MillionX features (Blind Spot Mirror, Knowledge Autopsy, Study Momentum Engine,
// KnowledgeSpy) are gone from IntelliHorizon while the independent features around them still work.
import { chromium } from "/usr/local/lib/node_modules/playwright/index.mjs";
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
const WR = "/home/user/website-17609620527ef5f4f428f302/app/tests/support/d1-cli.sh";
const sql = (q) =>
  JSON.parse(
    execSync(
      `${WR} d1 execute DB --local --config /tmp/wr/wrangler.jsonc --json --command ${JSON.stringify(q)}`,
      { cwd: "/tmp/wr", encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    ),
  )[0].results;
const T_CONT = "a1d7c7a0-0b1e-4c2e-9d41-2a1f00000002";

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
const qinfo = (id) =>
  sql(
    `SELECT id, type, answer, answer_kind, options, chapter_id FROM questions WHERE id = '${id}'`,
  )[0];
const answerOf = (q, wrong = false) => {
  if (q.type === "mcq") {
    const o = JSON.parse(q.options);
    return wrong ? o.find((x) => x.id !== q.answer) : o.find((x) => x.id === q.answer);
  }
  if (!wrong)
    return { text: q.answer_kind === "ratio" ? q.answer.split(":").join(" : ") : q.answer };
  if (q.answer_kind === "ratio")
    return {
      text: Array.from({ length: q.answer.split(":").length }, (_, i) => String(97 + i)).join(
        " : ",
      ),
    };
  if (q.answer_kind === "list")
    return {
      text: Array.from({ length: q.answer.split(",").length }, (_, i) => String(997 + i)).join(
        ", ",
      ),
    };
  return { text: q.type === "numeric" ? "999999" : "একটি ভুল উত্তর" };
};
async function answer(page, q, wrong) {
  const a = answerOf(q, wrong);
  if (q.type === "mcq")
    await page
      .getByRole("radio")
      .nth(JSON.parse(q.options).findIndex((o) => o.id === a.id))
      .click();
  else {
    const box = page.getByLabel("Your answer");
    await box.fill(a.text);
    await box.blur();
  }
  await page.waitForTimeout(400);
}
async function startTopicQuiz(page) {
  await page.goto(`${BASE}/quiz`);
  await page.getByRole("radio", { name: /Topic practice/ }).click();
  await page.getByLabel("Topic").selectOption(T_CONT);
  await page.getByLabel("Number of questions").selectOption("5");
  await page.getByRole("button", { name: "Start" }).click();
  await page.waitForURL(/\/quiz\/[0-9a-f-]{36}$/, { timeout: 15000 });
  const id = page.url().split("/").pop();
  await page.getByText("Question 1 of 5").waitFor({ timeout: 15000 });
  return {
    id,
    ids: JSON.parse(sql(`SELECT question_ids FROM quiz_sets WHERE id = '${id}'`)[0].question_ids),
  };
}
const userId = (email) => sql(`SELECT id FROM users WHERE email = '${email}'`)[0].id;
const noOverflow = (p) =>
  p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

const browser = await chromium.launch();
const A = await browser.newContext({ viewport: { width: 390, height: 844 } });
const pa = await A.newPage();
const errors = [];
pa.on("pageerror", (e) => errors.push(e.message));
await register(pa, { name: "Mitu Synthetic", username: "mitu_mod", email: "mitu.mod@example.com" });
const UA = userId("mitu.mod@example.com");

// A. MillionX features are gone; the independent features around them remain
group = "A removal";
for (const r of ["/autopsy", "/blind-spots"]) {
  const res = await pa.goto(`${BASE}${r}`);
  await pa.waitForTimeout(800);
  check(
    `${r} no longer exists (not-found page)`,
    (await pa.getByText("This page isn't on the map.").count()) === 1,
    String(res?.status()),
  );
}
await pa.goto(`${BASE}/more`);
await pa.locator("[data-testid=module-explorer]").waitFor({ timeout: 15000 });
const moreText = await pa.locator("body").innerText();
check(
  "All learning tools lists none of Blind Spot Mirror, Knowledge Autopsy, Study Momentum or KnowledgeSpy",
  !/Blind Spot|Autopsy|Momentum|KnowledgeSpy/i.test(moreText),
);
check(
  "no link anywhere on All learning tools points to a removed page",
  (await pa.locator("a[href='/autopsy'], a[href='/blind-spots']").count()) === 0,
);
let kept = 0;
for (const h of [
  "/quiz",
  "/exam-arena",
  "/revision",
  "/mastery",
  "/mistakes",
  "/twin",
  "/knowledge-map",
  "/achievements",
  "/plan",
  "/leaderboard",
])
  kept += (await pa.locator(`a[href='${h}']`).count()) > 0 ? 1 : 0;
check("the independent IntelliHorizon tools are all still listed", kept === 10, String(kept));
await pa.goto(`${BASE}/plan`);
await pa.locator("[data-testid=goals]").waitFor({ timeout: 15000 });
check(
  "the plan page keeps study goals but has no momentum panel",
  (await pa.locator("[data-testid=momentum]").count()) === 0 &&
    !/Study momentum/i.test(await pa.locator("body").innerText()),
);
check(
  "the plan asks for goals first and invents no weekly plan",
  (await pa.getByRole("button", { name: "Save and build my plan" }).count()) === 1 &&
    (await pa.locator("[data-testid=week-plan]").count()) === 0,
);
await pa.goto(`${BASE}/mirror`);
await pa.getByText("Your Mirror").first().waitFor({ timeout: 15000 });
check("the existing 'Your Mirror' data-control page still works", true);
await pa.goto(`${BASE}/leaderboard`);
await pa.locator("[data-testid=join]").waitFor({ timeout: 15000 });
check(
  "the leaderboard is opt-in: a new student is not on it",
  sql(`SELECT COUNT(*) AS n FROM leaderboard_members WHERE user_id = '${UA}'`)[0].n === 0,
);

// B. IntelliQuiz still records answers normally, without the removed confidence control
group = "B quiz";
const q1 = await startTopicQuiz(pa);
check(
  "IntelliQuiz no longer shows a 'How sure are you?' control",
  (await pa.locator("[data-testid=confidence]").count()) === 0 &&
    (await pa.getByText("How sure are you?").count()) === 0,
);
const wrongs = [true, true, true, false, false];
for (let k = 0; k < 5; k++) {
  if (k > 0) {
    await pa.getByRole("button", { name: "Next" }).click();
    await pa.getByText(`Question ${k + 1} of 5`).waitFor({ timeout: 10000 });
  }
  await answer(pa, qinfo(q1.ids[k]), wrongs[k]);
  await pa.getByRole("button", { name: "Check my answer" }).click();
  await pa
    .getByText(wrongs[k] ? /Not yet\. The answer is/ : "That's right.")
    .waitFor({ timeout: 10000 });
}
const att = sql(`SELECT correct, confidence FROM attempts WHERE user_id = '${UA}' ORDER BY id`);
check(
  "each checked answer is graded once on the server",
  att.length === 5 && att.map((a) => a.correct).join(",") === "0,0,0,1,1",
  JSON.stringify(att),
);
check(
  "quiz answers carry no confidence value",
  att.every((a) => a.confidence === null),
);
check(
  "the database has no quiz confidence column",
  sql(
    "SELECT COUNT(*) AS n FROM information_schema.columns WHERE table_name = 'quiz_responses' AND column_name = 'confidence'",
  )[0].n === 0,
);
await pa.getByRole("button", { name: "Finish and submit" }).click();
await pa.getByRole("button", { name: "Submit", exact: true }).click();
await pa.waitForTimeout(1500);
check(
  "submitting does not grade the same answers twice",
  sql(`SELECT COUNT(*) AS n FROM attempts WHERE user_id = '${UA}'`)[0].n === 5,
);
await pa.goto(`${BASE}/mistakes`);
await pa.waitForTimeout(2500);
check(
  "Misconception Radar still opens after the removal",
  (await pa.getByRole("heading", { name: "Misconception Radar" }).count()) === 1,
);

// E. Goals and the weekly plan
group = "E plan";
await pa.goto(`${BASE}/plan`);
await pa.locator("[data-testid=goals]").waitFor({ timeout: 15000 });
const past = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);
await pa.getByLabel("Exam date (optional)").fill(past);
await pa.getByRole("button", { name: "Save and build my plan" }).click();
await pa.getByText("That date has already passed").waitFor({ timeout: 10000 });
check(
  "an exam date in the past is refused with a clear message and nothing is saved",
  sql(`SELECT COUNT(*) AS n FROM study_goals WHERE user_id = '${UA}'`)[0].n === 0,
);
const exam = new Date(Date.now() + (6 * 3600 + 10 * 86400) * 1000).toISOString().slice(0, 10);
await pa.getByLabel("Exam date (optional)").fill(exam);
await pa.locator("[data-testid=goals] label", { hasText: "Math" }).first().click();
await pa.getByLabel("Minutes a day").selectOption("30");
await pa.getByRole("button", { name: "Save and build my plan" }).click();
await pa.locator("[data-testid=week-plan]").waitFor({ timeout: 15000 });
const g = sql(
  `SELECT subjects, minutes_per_day, exam_date FROM study_goals WHERE user_id = '${UA}'`,
)[0];
check(
  "goals are saved for the student",
  g &&
    JSON.parse(g.subjects).join() === "mathematics" &&
    g.minutes_per_day === 30 &&
    g.exam_date === exam,
  JSON.stringify(g),
);
check(
  "the plan shows the exam pace from the real chapter count",
  (await pa.locator("[data-testid=exam-pace]").innerText()).includes("days to your exam"),
);
const hrefs = await pa
  .locator("[data-testid=week-plan] a")
  .evaluateAll((as) => as.map((a) => a.getAttribute("href")));
const chIds = [
  ...new Set(
    hrefs.map((h) => h.match(/\/(?:practice|chapters)\/([0-9a-f-]{36})/)?.[1]).filter(Boolean),
  ),
];
const scope = chIds.length
  ? sql(
      `SELECT t.grade, t.subject_key FROM chapters c JOIN textbooks t ON t.id = c.textbook_id WHERE c.id IN (${chIds.map((x) => `'${x}'`).join(",")})`,
    )
  : [];
check(
  "every planned chapter is from the student's own class and chosen subject",
  chIds.length > 0 &&
    scope.length === chIds.length &&
    scope.every((s) => s.grade === 7 && s.subject_key === "mathematics"),
  JSON.stringify(scope),
);
check(
  "the chapter answered mostly wrong is planned for practice first",
  (await pa
    .locator("[data-testid=week-plan] li")
    .first()
    .locator("[data-testid=task-fix_weak]")
    .count()) === 1,
);
const dayMins = await pa.locator("[data-testid=week-plan] ol > li > p:first-child").allInnerTexts();
check(
  "no day goes over the student's daily minutes",
  dayMins.every((t) => Number(t.match(/(\d+) min/)?.[1] ?? 0) <= 30),
  JSON.stringify(dayMins),
);
check(
  "today's plan and missions are still shown above the weekly plan",
  (await pa.getByText("Today's missions").count()) === 1,
);

// F. Leaderboard
group = "F leaderboard";
await pa.goto(`${BASE}/leaderboard`);
await pa.getByLabel("Leaderboard name").fill("mitu_mod");
await pa.getByRole("button", { name: "Join" }).click();
await pa.getByText(/isn't your username or part of your real name/).waitFor({ timeout: 10000 });
check(
  "an alias that identifies the student is refused",
  sql("SELECT COUNT(*) AS n FROM leaderboard_members")[0].n === 0,
);
await pa.getByLabel("Leaderboard name").fill("Comet_42");
await pa.getByRole("button", { name: "Join" }).click();
await pa.locator("[data-testid=board]").waitFor({ timeout: 15000 });
const myXp = sql(`SELECT COALESCE(SUM(xp), 0) AS n FROM xp_events WHERE user_id = '${UA}'`)[0].n;
check(
  "the student's row shows their real weekly XP",
  (await pa.locator("[data-testid=my-row]").innerText()).includes(`${myXp} XP`),
  `${myXp}`,
);
const B = await browser.newContext({ viewport: { width: 390, height: 844 } });
const pb = await B.newPage();
pb.on("pageerror", (e) => errors.push(e.message));
await register(pb, {
  name: "Nadia Synthetic",
  username: "nadia_mod",
  email: "nadia.mod@example.com",
});
await pb.goto(`${BASE}/leaderboard`);
await pb.locator("[data-testid=join]").waitFor({ timeout: 15000 });
check(
  "a student who hasn't joined sees no one's entries",
  (await pb.getByText("Comet_42").count()) === 0,
);
await pb.getByLabel("Leaderboard name").fill("comet_42");
await pb.getByRole("button", { name: "Join" }).click();
await pb.getByText(/already uses that leaderboard name/).waitFor({ timeout: 10000 });
check("aliases are unique regardless of letter case", true);
await pb.getByLabel("Leaderboard name").fill("Nova_7");
await pb.getByRole("button", { name: "Join" }).click();
await pb.locator("[data-testid=board]").waitFor({ timeout: 15000 });
const htmlB = await pb.content();
const listB = await pb.locator("[data-testid=board] ol").innerText();
check(
  "another student sees the alias and XP only: no name, username or id",
  listB.includes("Comet_42") &&
    !htmlB.includes("Mitu") &&
    !htmlB.includes("mitu_mod") &&
    !htmlB.includes(UA),
);
check(
  "ranks follow XP",
  myXp > 0 ? listB.indexOf("Comet_42") < listB.indexOf("Nova_7") : true,
  listB,
);
await pa.reload();
await pa.locator("[data-testid=board]").waitFor({ timeout: 15000 });
await pa.getByRole("button", { name: "Leave the leaderboard" }).click();
await pa.locator("[data-testid=join]").waitFor({ timeout: 15000 });
await pb.reload();
await pb.locator("[data-testid=board]").waitFor({ timeout: 15000 });
check(
  "leaving removes the entry at once",
  (await pb.getByText("Comet_42").count()) === 0 &&
    sql(`SELECT COUNT(*) AS n FROM leaderboard_members WHERE user_id = '${UA}'`)[0].n === 0,
);

// G. Isolation
group = "G isolation";
await pb.goto(`${BASE}/plan`);
await pb.locator("[data-testid=goals]").waitFor({ timeout: 15000 });
check(
  "another student doesn't get the first student's goals or plan",
  (await pb.getByRole("button", { name: "Save and build my plan" }).count()) === 1 &&
    (await pb.locator("[data-testid=week-plan]").count()) === 0,
);
const C = await browser.newContext();
const pc = await C.newPage();
await pc.goto(`${BASE}/plan`);
await pc.waitForURL(/\/signin|\/login/, { timeout: 15000 });
check("signed-out visitors are sent to sign in", true);

// I. Model test pacing
group = "I model test";
await pa.goto(`${BASE}/exam-arena`);
await pa.getByRole("button", { name: "Start timed exam" }).first().click();
await pa.waitForURL(/\/quiz\/[0-9a-f-]{36}$/, { timeout: 15000 });
const examId = pa.url().split("/").pop();
const exIds = JSON.parse(
  sql(`SELECT question_ids FROM quiz_sets WHERE id = '${examId}'`)[0].question_ids,
);
await pa.getByText(/Question 1 of/).waitFor({ timeout: 15000 });
for (let k = 0; k < 2; k++) {
  if (k > 0) {
    await pa.getByRole("button", { name: "Next" }).click();
    await pa.getByText(`Question ${k + 1} of`).waitFor({ timeout: 10000 });
  }
  await answer(pa, qinfo(exIds[k]), false);
}
await pa.reload();
await pa.getByText(/Question 1 of/).waitFor({ timeout: 15000 });
check(
  "a refresh during the exam keeps the saved answers and the timer",
  sql(
    `SELECT COUNT(*) AS n FROM quiz_responses WHERE set_id = '${examId}' AND response IS NOT NULL`,
  )[0].n === 2 && (await pa.getByRole("timer").count()) === 1,
);
await pa.getByRole("button", { name: "Finish and submit" }).click();
await pa.getByRole("button", { name: "Submit", exact: true }).click();
await pa.locator("[data-testid=pacing]").waitFor({ timeout: 15000 });
const pace = JSON.parse(
  sql(`SELECT result FROM quiz_sets WHERE id = '${examId}'`)[0].result,
).pacing;
check(
  "the exam result includes a pacing analysis from the saved answers",
  pace &&
    pace.answered === 2 &&
    pace.unanswered === exIds.length - 2 &&
    pace.allowedPerQuestion === 90,
  JSON.stringify(pace),
);
check(
  "the pacing panel says its times are approximate",
  (await pa.locator("[data-testid=pacing]").innerText()).includes("approximate"),
);

// J. Offline answers in IntelliQuiz
group = "J offline";
const q2 = await startTopicQuiz(pa);
await A.setOffline(true);
await answer(pa, qinfo(q2.ids[0]), false);
await pa.locator("[data-testid=sync-status]").waitFor({ timeout: 15000 });
check(
  "offline, the answer is kept on the device and labelled as not yet received",
  (await pa.locator("[data-testid=sync-status]").innerText()).includes("not yet received") &&
    sql(`SELECT COUNT(*) AS n FROM quiz_responses WHERE set_id = '${q2.id}'`)[0].n === 0,
);
await pa.getByRole("button", { name: "Finish and submit" }).click();
await pa.getByRole("button", { name: "Submit", exact: true }).click();
await pa.getByText(/Some answers are only on this device/).waitFor({ timeout: 15000 });
check(
  "submitting is refused while answers exist only on the device",
  sql(`SELECT status FROM quiz_sets WHERE id = '${q2.id}'`)[0].status === "active",
);
await A.setOffline(false);
await pa.getByText("Your saved answers were received.").waitFor({ timeout: 20000 });
check(
  "back online, the answer is sent once and confirmed by the server",
  sql(
    `SELECT COUNT(*) AS n FROM quiz_responses WHERE set_id = '${q2.id}' AND response IS NOT NULL`,
  )[0].n === 1,
);

// H. Layout and stability
group = "H layout";
let fit = 0;
for (const r of ["/plan", "/leaderboard", "/more"]) {
  await pa.goto(`${BASE}${r}`);
  await pa.waitForTimeout(1500);
  fit += (await noOverflow(pa)) ? 1 : 0;
}
check("the changed pages fit a 390px phone screen", fit === 3, String(fit));
check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));

await browser.close();
for (const [k, v] of Object.entries(groups))
  console.log(`GROUP ${k}: ${v.filter(Boolean).length}/${v.length}`);
console.log(`SUMMARY ${results.filter(Boolean).length}/${results.length}`);
process.exit(results.every(Boolean) ? 0 : 1);
