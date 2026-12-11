// G23: every script the server renders carries a per-request nonce, and the strict nonce policy produces no
// violations on public and signed-in pages in Chromium. Runs in two modes: default (strict policy Report-Only next to
// the unchanged enforced policy) and CSP_STRICT=enforce (strict policy enforced), chosen by the server config.
import { chromium } from "/usr/local/lib/node_modules/playwright/index.mjs";

const BASE = "http://127.0.0.1:8787";
const PW = "monsoon river kite 7";
const results = [];
const check = (n, ok, x = "") => { results.push(!!ok); console.log(ok ? "PASS" : "FAIL", n, ok ? "" : String(x).slice(0, 600)); };

const r1 = await fetch(`${BASE}/help`);
const r2 = await fetch(`${BASE}/help`, { headers: { "x-ih-csp-nonce": "attackerchosennonce1234" } });
const enforced = r1.headers.get("content-security-policy") ?? "";
const ENFORCE = enforced.includes("'nonce-");
console.log(ENFORCE ? "MODE strict policy enforced (CSP_STRICT=enforce)" : "MODE strict policy report-only (default)");
const strict1 = ENFORCE ? enforced : r1.headers.get("content-security-policy-report-only") ?? "";
const strict2 = ENFORCE ? r2.headers.get("content-security-policy") ?? "" : r2.headers.get("content-security-policy-report-only") ?? "";
const n1 = /'nonce-([^']+)'/.exec(strict1)?.[1];
const n2 = /'nonce-([^']+)'/.exec(strict2)?.[1];
if (ENFORCE) {
  check("enforce mode: the strict nonce policy is enforced, no inline-script allowance, framing still denied", !!n1 && strict1.includes("'strict-dynamic'") && strict1.includes("object-src 'none'") && !/script-src[^;]*unsafe-inline/.test(strict1) && strict1.includes("frame-ancestors 'none'") && !r1.headers.get("content-security-policy-report-only"), strict1);
} else {
  check("the enforced policy is unchanged (not weakened)", enforced.includes("script-src 'self' 'unsafe-inline'") && enforced.includes("frame-ancestors 'none'"), enforced);
  check("a strict nonce policy is sent as Report-Only", !!n1 && strict1.includes("'strict-dynamic'") && strict1.includes("object-src 'none'") && !/script-src[^;]*unsafe-inline/.test(strict1), strict1);
}
check("other security headers are intact (HSTS, nosniff, frame DENY, referrer)", /max-age=63072000/.test(r1.headers.get("strict-transport-security") ?? "") && r1.headers.get("x-content-type-options") === "nosniff" && r1.headers.get("x-frame-options") === "DENY" && !!r1.headers.get("referrer-policy"));
check("each response gets a fresh nonce, and an incoming nonce header is ignored", n1 && n2 && n1 !== n2 && n2 !== "attackerchosennonce1234");
const html = await r1.text();
const scripts = [...html.matchAll(/<script\b([^>]*)>/g)].map((m) => m[1]).filter((a) => !/type="application\/ld\+json"/.test(a));
check("every executable script in the HTML carries this response's nonce", scripts.length > 0 && scripts.every((a) => a.includes(`nonce="${n1}"`)), `${scripts.length} scripts`);
const api = await fetch(`${BASE}/manifest.webmanifest`);
check("non-HTML responses don't carry the page policy", !api.headers.get("content-security-policy-report-only") && !(api.headers.get("content-security-policy") ?? "").includes("'nonce-"));

const browser = await chromium.launch();
const page = await browser.newPage();
const violations = [];
page.on("console", (m) => { if (/Content Security Policy|Content-Security-Policy/i.test(m.text())) violations.push(`${page.url()} :: ${m.text().slice(0, 200)}`); });
for (const path of ["/", "/help", "/signin", "/signup", "/privacy", "/offline", "/chapters/f9c3f216-a09e-5c02-979e-497b60f8333a"]) {
  await page.goto(`${BASE}${path}`);
  await page.waitForTimeout(1500);
}
check("no violations on public pages, the library and a chapter page (Chromium)", violations.length === 0, violations.join("\n"));

// Signed in: the pages students use most, with real actions.
await page.goto(`${BASE}/signup`);
await page.getByLabel("Full name").fill("Csp Synthetic"); await page.getByLabel("Username").fill("csp_syn"); await page.getByLabel("Email", { exact: true }).fill("csp.syn@example.com");
await page.getByLabel("Password", { exact: true }).fill(PW); await page.getByLabel("Confirm password").fill(PW);
await page.getByText("Available").waitFor({ timeout: 10000 }); await page.getByRole("button", { name: "Continue" }).click(); await page.waitForTimeout(200);
await page.getByRole("combobox").fill("Dhak"); await page.getByRole("option", { name: /^Dhaka ঢাকা/ }).click();
await page.getByRole("radio", { name: "Class 7" }).click(); await page.getByRole("radio", { name: /NCTB, Bangla Medium/ }).click();
await page.getByRole("button", { name: "Continue" }).click(); await page.getByRole("checkbox").check(); await page.getByRole("button", { name: "Create account" }).click();
const signedUp = await page.getByText(/^Welcome, /).waitFor({ timeout: 15000 }).then(() => true).catch(() => false);
check("sign-up works under this policy", signedUp);
await page.goto(`${BASE}/tutor?subject=mathematics`);
await page.getByPlaceholder(/Ask a question/).fill("ধারাবাহিক অনুপাত কাকে বলে?");
await page.getByRole("button", { name: "Send" }).click();
check("the tutor works under this policy (question sent, answer page opened)", await page.waitForURL(/\/tutor\/[0-9a-f-]{36}/, { timeout: 40000 }).then(() => true).catch(() => false));
for (const path of ["/dashboard", "/quiz", "/practice", "/plan", "/revision", "/model-test", "/progress", "/account", "/offline", "/chapters/f9c3f216-a09e-5c02-979e-497b60f8333a"]) {
  await page.goto(`${BASE}${path}`);
  await page.waitForTimeout(1500);
}
await page.getByRole("button", { name: "Save for offline" }).click().catch(() => undefined);
await page.waitForTimeout(1500);
check("no violations on signed-in pages (dashboard, tutor, quiz, practice, plan, revision, model test, progress, account, offline, chapter + save)", violations.length === 0, violations.join("\n"));
await page.context().clearCookies();
await page.goto(`${BASE}/signin`);
await page.waitForTimeout(800);
check("the app still hydrates (sign-in form is interactive)", await page.getByRole("button", { name: /sign in/i }).first().isEnabled());
await browser.close();
const passed = results.filter(Boolean).length;
console.log(`\nSUMMARY ${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
