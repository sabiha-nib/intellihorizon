// Spec test 7 (permanent): the production provider set-up (Gemini first, Groq as fallback; AI_RETRIES=0) against local
// doubles of both vendors' wire formats (tests/mock-providers.mjs). Gemini times out -> Groq answers, the timeout is
// logged and the student gets an answer; both down -> an honest message, nothing generated. Not a real-provider test.
import { chromium } from "/usr/local/lib/node_modules/playwright/index.mjs";
import { execSync } from "node:child_process";

const BASE = "http://127.0.0.1:8787";
const MOCK = "http://127.0.0.1:8791";
const PW = "monsoon river kite 7";
const CFG = process.env.WR_CONFIG ?? "/tmp/wr/wrangler.prodlike.jsonc";
const WR = "/home/user/website-17609620527ef5f4f428f302/app/tests/support/d1-cli.sh";
const sql = (q) => JSON.parse(execSync(`${WR} d1 execute DB --local --config ${CFG} --json --command ${JSON.stringify(q)}`, { cwd: "/tmp/wr", encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }))[0].results;
const results = [];
const check = (n, ok, x = "") => { results.push(!!ok); console.log(ok ? "PASS" : "FAIL", n, ok ? "" : String(x).slice(0, 300)); };
const pmode = (m) => fetch(`${MOCK}/__pmode`, { method: "POST", body: JSON.stringify(m) });
await fetch(`${MOCK}/__reset`, { method: "POST", body: "{}" });

const browser = await chromium.launch();
const p = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await p.goto(`${BASE}/signup`);
await p.getByLabel("Full name").fill("Fallback Synthetic"); await p.getByLabel("Username").fill("fallback_syn"); await p.getByLabel("Email", { exact: true }).fill("fallback.syn@example.com");
await p.getByLabel("Password", { exact: true }).fill(PW); await p.getByLabel("Confirm password").fill(PW);
await p.getByText("Available").waitFor({ timeout: 10000 }); await p.getByRole("button", { name: "Continue" }).click(); await p.waitForTimeout(200);
await p.getByRole("combobox").fill("Dhak"); await p.getByRole("option", { name: /^Dhaka ঢাকা/ }).click();
await p.getByRole("radio", { name: "Class 7" }).click(); await p.getByRole("radio", { name: /NCTB, Bangla Medium/ }).click();
await p.getByRole("button", { name: "Continue" }).click(); await p.getByRole("checkbox").check(); await p.getByRole("button", { name: "Create account" }).click();
await p.getByText(/^Welcome, /).waitFor({ timeout: 15000 });

async function ask(q) {
  sql("DELETE FROM ai_cache");
  const before = sql("SELECT COALESCE(MAX(id), 0) AS m FROM ai_requests")[0].m;
  const t0 = Date.now();
  await p.goto(`${BASE}/tutor?subject=mathematics`);
  await p.getByPlaceholder(/Ask a question/).fill(q);
  await p.getByRole("button", { name: "Send" }).click();
  await p.waitForURL(/\/tutor\/[0-9a-f-]{36}/, { timeout: 60000 });
  await p.waitForLoadState("networkidle");
  const pay = JSON.parse(sql("SELECT payload FROM tutor_messages WHERE role = 'tutor' ORDER BY id DESC LIMIT 1")[0].payload);
  const rows = sql(`SELECT provider, status, role FROM ai_requests WHERE id > ${before} ORDER BY id`);
  return { pay, rows, ms: Date.now() - t0 };
}
const Q = "ধারাবাহিক অনুপাত কাকে বলে?";

let r = await ask(Q);
check("baseline: Gemini answers", r.pay.ai?.status === "ok" && r.rows.some((x) => x.provider === "gemini" && x.status === "ok"), JSON.stringify(r.rows));

// A hanging model hangs for every kind of call (author and reviewer), as in production on 7 Dec.
await pmode({ gemini: "slow" });
r = await ask(Q);
check("Gemini times out: the answer still arrives, written by Groq", r.pay.ai?.status === "ok" && r.pay.ai.provider === "groq", `${r.pay.ai?.status} ${r.pay.ai?.provider} ${JSON.stringify(r.rows)}`);
check("the Gemini timeout is logged, not hidden", r.rows.some((x) => x.provider === "gemini" && x.status !== "ok"), JSON.stringify(r.rows));
const gemFails = r.rows.filter((x) => x.provider === "gemini" && x.status !== "ok").length;
console.log(`MEASURED first fallback: ${gemFails} Gemini model(s) timed out before Groq; ${r.ms} ms end to end with a 3 s timeout (production: 12 s each)`);
check("each Gemini model in the chain is tried at most once, and the timed-out provider is not asked again to review (no retry storm)", gemFails <= 3 && r.ms < 30000, `${gemFails} ${r.ms} ms`);
// Health ranking: after repeated timeouts the failing models go to the back, so later students don't wait for them.
for (let i = 0; i < 2; i++) await ask(Q);
r = await ask(Q);
const firstAuthor = r.rows.find((x) => x.status === "ok");
console.log(`MEASURED after 4 questions with Gemini hanging: ${r.rows.filter((x) => x.provider === "gemini" && x.status !== "ok").length} Gemini timeout(s); ${r.ms} ms`);
check("after repeated timeouts, the next question goes to Groq first (no Gemini wait)", r.pay.ai?.status === "ok" && firstAuthor?.provider === "groq" && r.rows.filter((x) => x.provider === "gemini").length === 0, JSON.stringify(r.rows));
check("textbook evidence is still shown and cited only from retrieved passages", r.pay.excerpts.length > 0 && r.pay.ai.blocks.every((b) => b.cites.every((c) => r.pay.excerpts.some((e) => e.source.passageId === c))));

await pmode({ gemini: "fail", groq: "fail" });
r = await ask(Q);
check("both providers down: nothing generated, passages still shown, said honestly", r.pay.ai?.status !== "ok" && r.pay.excerpts.length > 0 && (await p.getByText(/MOCK/).count()) === 0, `${r.pay.ai?.status}`);
await pmode({ gemini: "ok", groq: "ok" });

await browser.close();
const passed = results.filter(Boolean).length;
console.log(`SUMMARY ${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
