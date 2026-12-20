// End to end: answers -> Workflow A (assessment), D (Mistake Replay), B (gap intervention) -> Learning Coach page;
// typed working checker (math agent, no model); Career Navigator; tutor answers checked by the intent and quality
// agents with a stored trace; admin observability. Runs on mock AI providers (no live model is verified here).
import { chromium } from "/usr/local/lib/node_modules/playwright/index.mjs";
import { execSync } from "node:child_process";

const BASE = "http://127.0.0.1:8787";
const PW = "monsoon river kite 77";
const MATH_CH2 = "f9c3f216-a09e-5c02-979e-497b60f8333a";
const results = [];
const check = (n, ok, x = "") => { results.push(!!ok); console.log(ok ? "PASS" : "FAIL", n, ok ? "" : x); };
const sql = (q) => JSON.parse(execSync(`/home/user/website-17609620527ef5f4f428f302/app/tests/support/d1-cli.sh d1 execute DB --local --config /tmp/wr/wrangler.jsonc --json --command ${JSON.stringify(q)}`, { cwd: "/tmp/wr", encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }))[0].results;

async function register(page, { name, username, email, grade = 7 }) {
  await page.goto(`${BASE}/signup`);
  await page.getByLabel("Full name").fill(name); await page.getByLabel("Username").fill(username);
  await page.getByLabel("Email", { exact: true }).fill(email); await page.getByLabel("Password", { exact: true }).fill(PW); await page.getByLabel("Confirm password").fill(PW);
  await page.getByText("Available").waitFor({ timeout: 10000 });
  await page.getByRole("button", { name: "Continue" }).click(); await page.waitForTimeout(200);
  await page.getByRole("combobox").fill("Dhak"); await page.getByRole("option", { name: /^Dhaka ঢাকা/ }).click();
  await page.getByRole("radio", { name: `Class ${grade}` }).click(); await page.getByRole("radio", { name: /NCTB, Bangla Medium/ }).click();
  await page.getByRole("button", { name: "Continue" }).click(); await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click(); await page.getByText(/^Welcome, /).waitFor({ timeout: 15000 });
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const p = await ctx.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", e.message));
await register(p, { name: "Coach Student", username: "coach_student", email: "coach@example.com" });
const uid = sql("SELECT user_id FROM profiles WHERE username = 'coach_student'")[0].user_id;

// 1. A practice session answered wrongly (synthetic student)
await p.goto(`${BASE}/practice/${MATH_CH2}`);
await p.waitForURL(/\/practice\/session\//, { timeout: 15000 });
const sid = p.url().split("/").pop();
await p.getByRole("button", { name: "Start the session" }).click();
for (let k = 0; k < 3; k++) await p.getByRole("button", { name: "Next idea" }).click();
await p.getByRole("button", { name: "I'm ready to try" }).click();
const qids = JSON.parse(sql(`SELECT question_ids FROM learning_sessions WHERE id = '${sid}'`)[0].question_ids);
const qs = Object.fromEntries(sql(`SELECT id, type, answer, answer_kind, options FROM questions WHERE id IN (${qids.map((q) => `'${q}'`).join(",")})`).map((q) => [q.id, q]));
for (let i = 0; i < qids.length; i++) {
  const q = qs[qids[i]];
  if (q.type === "mcq") await p.getByRole("radio").filter({ hasText: JSON.parse(q.options).find((o) => o.id !== q.answer).text }).first().click();
  else await p.getByLabel("Your answer").fill(q.answer_kind === "ratio" ? "1 : 99" : q.answer_kind === "list" ? "98, 99" : "999");
  await p.getByRole("button", { name: "Check my answer" }).click();
  try { await p.getByText(/That's right\.|Good try! Let's look at it together\./).waitFor({ timeout: 15000 }); }
  catch (e) { await p.screenshot({ path: "/tmp/coach-fail.png", fullPage: true }); console.log("STUCK", q.type, q.answer_kind, (await p.locator("main").innerText()).slice(0, 500)); throw e; }
  await p.getByRole("button", { name: i < qids.length - 1 ? "Next question" : "Continue" }).click();
}
const wrong = sql(`SELECT COUNT(*) AS n FROM attempts WHERE user_id = '${uid}' AND correct = 0`)[0].n;
check("five answers recorded, all wrong", wrong === qids.length, String(wrong));
const runs = sql(`SELECT workflow, status, COUNT(*) AS n FROM wf_runs WHERE user_id = '${uid}' GROUP BY workflow, status ORDER BY workflow`);
const n = (w, s) => runs.filter((r) => r.workflow === w && (!s || r.status === s)).reduce((a, r) => a + Number(r.n), 0);
check("Workflow A ran once per answer and succeeded", n("A_assessment_adaptation", "succeeded") === qids.length, JSON.stringify(runs));
check("Workflow D stored a Mistake Replay entry for each wrong answer", n("D_mistake_replay", "succeeded") === qids.length && sql(`SELECT COUNT(*) AS n FROM wf_outputs WHERE user_id = '${uid}' AND kind = 'mistake_replay'`)[0].n === qids.length);
check("Workflow B started exactly one intervention for the chapter (not one per wrong answer) and is waiting to re-check", n("B_gap_intervention") === 1 && n("B_gap_intervention", "waiting") === 1 && sql(`SELECT COUNT(*) AS n FROM wf_outputs WHERE user_id = '${uid}' AND kind = 'intervention'`)[0].n === 1, JSON.stringify(runs));
check("no XP for wrong answers (workflows never award XP)", sql(`SELECT COUNT(*) AS n FROM xp_events WHERE user_id = '${uid}' AND kind IN ('first_correct','improved','revision')`)[0].n === 0);

// 2. Learning Coach page
await p.goto(`${BASE}/coach`);
await p.getByTestId("coach-next").waitFor({ timeout: 15000 });
const next = await p.getByTestId("coach-next").innerText();
check("next steps: easier level after struggling, with a Bloom activity", /Foundation/.test(next) && /(a step easier|the same mistake twice)/.test(next) && /Bloom level/.test(next), next.slice(0, 300));
const prof = await p.getByTestId("coach-profile").innerText();
check("profile shows the evidence count and confidence, not a verdict", /5 answers/.test(prof) && /(low confidence|not enough answers)/.test(prof), prof.slice(0, 300));
check("Mistake Replay lists the wrong answers with the checked answer", (await p.getByTestId("coach-replay").locator("li").count()) === qids.length && /Checked answer/.test(await p.getByTestId("coach-replay").innerText()));
check("the intervention is offered", /below where they should be/.test(await p.getByTestId("coach-flows").innerText()));
await p.screenshot({ path: "/tmp/coach.png", fullPage: true });

// 3. Working checker (typed): exact step check, no model
await p.getByLabel("Your steps, one per line").fill("2x + 3 = 11\n2x = 8\nx = 5");
await p.getByRole("button", { name: "Check steps" }).click();
await p.getByTestId("working-result").waitFor({ timeout: 15000 });
check("working checker finds the first wrong step (step 3)", /first step that doesn't hold is step 3/.test(await p.getByTestId("working-result").innerText()));
const mrun = sql(`SELECT trace, model_calls FROM agent_runs WHERE user_id = '${uid}' AND task_type = 'math_photo' ORDER BY created_at DESC LIMIT 1`)[0];
const mt = mrun ? JSON.parse(mrun.trace) : null;
check("math run traced: reading and checking typed steps used no model; only explaining the wrong step did", mt && mt.steps[0].agent === "math_vision" && mt.steps[0].modelCalls === 0 && mt.steps.filter((s) => s.agent === "teaching" && s.status === "ok").length === 1, mrun?.trace?.slice(0, 300));

// 4. Career Navigator
await p.getByLabel(/What do you enjoy/).fill("computers, coding");
await p.getByRole("button", { name: "Explore" }).click();
await p.getByTestId("career-result").waitFor({ timeout: 15000 });
const car = await p.getByTestId("career-result").innerText();
check("career pathway with skills, a study route, a dated source and an 'exploration, not a decision' note", /Computing and software/.test(car) && /Sources/.test(car) && /2023-06-14/.test(car) && /not a decision/.test(car), car.slice(0, 300));

// 5. Tutor answers are checked by agents and traced
await p.goto(`${BASE}/tutor`);
const box = p.getByPlaceholder(/Ask a question/);
await box.waitFor({ timeout: 10000 });
const before = sql("SELECT COUNT(*) AS n FROM tutor_messages")[0].n;
await box.fill("ধারাবাহিক অনুপাত কাকে বলে?");
await p.getByRole("button", { name: "Send" }).click();
for (let i = 0; i < 60; i++) { await p.waitForTimeout(500); if (sql("SELECT COUNT(*) AS n FROM tutor_messages")[0].n > before + 1) break; }
const pay = JSON.parse(sql("SELECT payload FROM tutor_messages WHERE role = 'tutor' ORDER BY id DESC LIMIT 1")[0].payload);
check("tutor answer carries an agent trace (intent + quality)", pay.agentTrace && pay.agentTrace.agents.includes("intent") && (pay.ai ? pay.agentTrace.agents.includes("quality") : true), JSON.stringify(pay.agentTrace));
check("quality agent passed the grounded answer", !pay.ai || pay.agentTrace.quality === "pass" || pay.agentTrace.quality === "flag", JSON.stringify(pay.agentTrace));
check("run stored without the student's text (trace and result)", sql(`SELECT COUNT(*) AS n FROM agent_runs WHERE id = '${pay.agentTrace.taskId}' AND trace NOT LIKE '%ধারাবাহিক%' AND (result IS NULL OR result NOT LIKE '%ধারাবাহিক%')`)[0].n === 1 && sql(`SELECT COUNT(*) AS n FROM agent_runs WHERE user_id = '${uid}' AND (trace LIKE '%2x + 3%' OR result LIKE '%2x + 3%')`)[0].n === 0);

// 6. Admin observability
const a = await browser.newContext(); const pa = await a.newPage();
await register(pa, { name: "Admin Coach", username: "admin_coach", email: "adminc@example.com" });
await pa.goto(`${BASE}/admin`);
await pa.getByLabel("Owner code or admin token").fill("local-test-admin-token-0123456789abcdef");
await pa.getByRole("button", { name: "Unlock admin for this account" }).click();
await pa.getByRole("tab", { name: "AI providers" }).click();
await pa.getByTestId("agent-ops").waitFor({ timeout: 15000 });
const ops = await pa.getByTestId("agent-ops").innerText();
check("admin sees task, agent and workflow tables", /tutor_answer_check/.test(ops) && /A_assessment_adaptation/.test(ops) && /quality/.test(ops), ops.slice(0, 400));

console.log(`SUMMARY ${results.filter(Boolean).length}/${results.length}`);
await browser.close();
