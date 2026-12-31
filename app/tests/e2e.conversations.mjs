// IntelliTutor conversations end to end (mock AI, local DB): creation, loading state, Bangla rendering, follow-ups,
// persistence across reload, history and search, rename, delete, isolation between students, and recovery after a
// provider failure. Synthetic accounts only.
const { chromium } = await import("./support/pw.mjs");
import { execSync } from "node:child_process";

const BASE = "http://127.0.0.1:8787";
const MOCK = "http://127.0.0.1:8790";
const PW = "monsoon river kite 7";
const WR = new URL("./support/d1-cli.sh", import.meta.url).pathname;
const sql = (q) => JSON.parse(execSync(`${WR} d1 execute DB --local --config local --json --command ${JSON.stringify(q)}`, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }))[0].results;
const results = [];
const check = (n, ok, x = "") => { results.push(!!ok); console.log(ok ? "PASS" : "FAIL", n, ok ? "" : String(x).slice(0, 300)); };
const mode = (m) => fetch(`${MOCK}/__mode`, { method: "POST", body: JSON.stringify({ mode: m }) });
await mode("ok");

async function register(page, name, username, email) {
  await page.goto(`${BASE}/signup`);
  await page.getByLabel("Full name").fill(name); await page.getByLabel("Username").fill(username); await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PW); await page.getByLabel("Confirm password").fill(PW);
  await page.getByText("Available").waitFor({ timeout: 10000 }); await page.getByRole("button", { name: "Continue" }).click(); await page.waitForTimeout(200);
  await page.getByRole("combobox").fill("Dhak"); await page.getByRole("option", { name: /^Dhaka ঢাকা/ }).click();
  await page.getByRole("radio", { name: "Class 7" }).click(); await page.getByRole("radio", { name: /NCTB, Bangla Medium/ }).click();
  await page.getByRole("button", { name: "Continue" }).click(); await page.getByRole("checkbox").check(); await page.getByRole("button", { name: "Create account" }).click();
  await page.getByText(/^Welcome, /).waitFor({ timeout: 15000 });
}
const browser = await chromium.launch();
const errors = [];
const A = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
A.on("pageerror", (e) => errors.push(e.message));
A.on("dialog", (d) => void d.accept());
const cspViolations = [];
A.on("console", (m) => { if (/Content Security Policy|Content-Security-Policy/i.test(m.text())) cspViolations.push(m.text().slice(0, 200)); });
await register(A, "Conv Synthetic", "conv_syn", "conv.syn@example.com");

const Q1 = "ধারাবাহিক অনুপাত কাকে বলে?";
await A.goto(`${BASE}/tutor?subject=mathematics`);
await A.getByPlaceholder(/^Ask (in Bangla|a follow-up)/).fill(Q1);
await A.getByRole("button", { name: "Send" }).click();
const sawLoading = await A.waitForFunction(() => /Preparing an answer/.test(document.querySelector("[data-testid=ask-status]")?.textContent ?? ""), null, { timeout: 5000 }).then(() => true).catch(() => false);
await A.waitForURL(/\/tutor\/[0-9a-f-]{36}$/, { timeout: 40000 });
const tid = A.url().split("/").pop();
await A.waitForLoadState("networkidle");
check("a conversation is created with the first question", sql(`SELECT COUNT(*) AS n FROM tutor_messages WHERE thread_id = '${tid}'`)[0].n === 2);
check("a polite live region (always present) says an answer is being prepared", sawLoading && (await A.locator("[data-testid=ask-status][role=status][aria-live=polite]").count()) === 1);
check("the Bangla question renders as typed", (await A.getByText(Q1, { exact: true }).count()) >= 1);

await A.getByPlaceholder(/^Ask (in Bangla|a follow-up)/).fill("আরও সহজ করে বলো");
await A.getByRole("button", { name: "Send" }).click();
for (let i = 0; i < 60 && sql(`SELECT COUNT(*) AS n FROM tutor_messages WHERE thread_id = '${tid}'`)[0].n < 4; i++) await A.waitForTimeout(500);
check("a follow-up is added to the same conversation", sql(`SELECT COUNT(*) AS n FROM tutor_messages WHERE thread_id = '${tid}'`)[0].n === 4);
await A.reload(); await A.waitForTimeout(1500);
check("after reload, both questions are still there", (await A.getByText(Q1, { exact: true }).count()) >= 1 && (await A.getByText("আরও সহজ করে বলো", { exact: true }).count()) >= 1);

await A.getByRole("button", { name: "Conversation options" }).click();
await A.getByRole("menuitem", { name: "Rename" }).click();
await A.getByLabel("Conversation name").fill("Ratio notes");
await A.getByRole("button", { name: "Save", exact: true }).click();
await A.waitForTimeout(1000);
check("rename is saved", sql(`SELECT title FROM tutor_threads WHERE id = '${tid}'`)[0]?.title === "Ratio notes", JSON.stringify(sql(`SELECT id, title FROM tutor_threads`)) + " url " + A.url());
await A.goto(`${BASE}/tutor`);
await A.getByText("Ratio notes").first().waitFor({ timeout: 10000 }).catch(() => undefined);
check("the conversation appears in history under its new name", (await A.getByText("Ratio notes").count()) >= 1);

const B = await (await browser.newContext()).newPage();
await register(B, "Other Synthetic", "other_syn", "other.syn@example.com");
await B.goto(`${BASE}/tutor/${tid}`); await B.waitForTimeout(2000);
check("another student can't read this conversation", (await B.getByText(Q1, { exact: true }).count()) === 0);

await mode("fail");
await A.goto(`${BASE}/tutor/${tid}`);
await A.getByPlaceholder(/^Ask (in Bangla|a follow-up)/).fill("উদাহরণ দাও");
await A.getByRole("button", { name: "Send" }).click();
for (let i = 0; i < 60 && sql(`SELECT COUNT(*) AS n FROM tutor_messages WHERE thread_id = '${tid}'`)[0].n < 6; i++) await A.waitForTimeout(500);
await A.waitForTimeout(800);
const failPayload = JSON.parse(sql(`SELECT payload FROM tutor_messages WHERE thread_id = '${tid}' AND role = 'tutor' ORDER BY id DESC LIMIT 1`)[0].payload);
check("provider failure: the turn is saved with an honest status, nothing generated", failPayload.ai?.status !== "ok" && !(failPayload.ai?.blocks ?? []).length, failPayload.ai?.status);
await mode("ok");
await A.getByPlaceholder(/^Ask (in Bangla|a follow-up)/).fill("উদাহরণ দাও");
await A.getByRole("button", { name: "Send" }).click();
for (let i = 0; i < 60 && sql(`SELECT COUNT(*) AS n FROM tutor_messages WHERE thread_id = '${tid}'`)[0].n < 8; i++) await A.waitForTimeout(500);
check("after the provider recovers, the same conversation continues", sql(`SELECT COUNT(*) AS n FROM tutor_messages WHERE thread_id = '${tid}'`)[0].n === 8);
check("the conversation fits a phone screen", await A.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));

await A.getByRole("button", { name: "Conversation options" }).click();
await A.getByRole("menuitem", { name: "Delete" }).click();
await A.waitForURL((u) => u.pathname === "/tutor" || u.pathname === "/tutor/", { timeout: 10000 }).catch(() => undefined);
check("delete removes the conversation and its messages", sql(`SELECT COUNT(*) AS n FROM tutor_threads WHERE id = '${tid}'`)[0].n === 0 && sql(`SELECT COUNT(*) AS n FROM tutor_messages WHERE thread_id = '${tid}'`)[0].n === 0);
check("no page errors", errors.length === 0, errors.join(" | "));
check("no CSP violations during the conversation workflow", cspViolations.length === 0, cspViolations.join(" | "));
await browser.close();
const passed = results.filter(Boolean).length;
console.log(`SUMMARY ${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
