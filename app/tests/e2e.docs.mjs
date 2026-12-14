// Run against a built app with a throwaway database: BASE=http://127.0.0.1:3311 DATABASE_URL=postgres://… node tests/e2e.docs.mjs
// It deletes rate_events and docs:* settings in that database, so never point it at production.
// /docs end to end on the local stack: closed by default, admin preview, open now, edit/draft/publish, team photo,
// reorder, search, deck, exports, close again. Screenshots go to shots-docs/.
const { chromium } = await import(process.env.PLAYWRIGHT ?? "playwright");
import { deflateSync, crc32 } from "node:zlib";
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
const BASE = process.env.BASE ?? "http://127.0.0.1:3311", PW = "monsoon river kite 7", SHOTS = process.env.SHOTS ?? "/tmp/ih-shots-docs";
mkdirSync(SHOTS, { recursive: true });
// A 600×400 two-colour PNG, to check that team photos are centre-cropped and resized to 256×256.
const MEMBER_PNG = (() => {
  const w = 600, h = 400, row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: w }, (_, x) => (x < w / 2 ? [87, 112, 122] : [249, 168, 212])).flat())]);
  const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(Buffer.concat(Array(h).fill(row)))), chunk("IEND", Buffer.alloc(0))]);
})();
const sql = (q) => execSync(`psql "${process.env.DATABASE_URL}" -tAc ${JSON.stringify(q)}`).toString().trim();
const out = []; const check = (n, ok, x = "") => { out.push(!!ok); console.log(ok ? "PASS" : "FAIL", n, ok ? "" : x); };
sql("DELETE FROM rate_events"); sql("DELETE FROM app_settings WHERE key LIKE 'docs:%'");
const b = await chromium.launch();
const errs = [];
async function ctx(opts = {}) { const c = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2, ...opts }); const p = await c.newPage(); p.on("pageerror", (e) => errs.push(String(e))); return { c, p }; }

// 1. Anonymous: closed by default (judging window is in June).
const anon = await ctx();
let r = await anon.p.goto(`${BASE}/docs`);
check("closed by default: HTTP 403", r.status() === 403, r.status());
check("closed page explains when it opens", /opens on 10 Jun 2027, 00:00 \(Dhaka\)/.test(await anon.p.getByTestId("docs-closed").innerText()));
await anon.p.screenshot({ path: `${SHOTS}/01-closed.png` });
check("markdown export closed too", (await anon.p.request.get(`${BASE}/api/docs.md`)).status() === 403);
check("admin editor refuses a signed-out visitor", await (async () => { await anon.p.goto(`${BASE}/docs/admin`); return (await anon.p.getByText(/Sign in/).count()) > 0; })());

// 2. Admin account.
const adm = await ctx();
const p = adm.p;
await p.goto(`${BASE}/signup`);
const uname = "docsadm" + Date.now().toString().slice(-6);
await p.getByLabel("Full name").fill("Docs Admin");
await p.getByLabel("Username").fill(uname);
await p.getByLabel("Email", { exact: true }).fill(`${uname}@example.test`);
await p.getByLabel("Password", { exact: true }).fill(PW);
await p.getByLabel("Confirm password").fill(PW);
await p.getByText("Available").waitFor({ timeout: 10000 });
await p.getByRole("button", { name: "Continue" }).click();
await p.waitForTimeout(300);
await p.getByRole("combobox").fill("Dhak");
await p.getByRole("option", { name: /^Dhaka ঢাকা/ }).click();
await p.getByRole("radio", { name: "Class 9" }).click();
await p.getByRole("radio", { name: /NCTB, Bangla Medium/ }).click();
await p.getByRole("button", { name: "Continue" }).click();
await p.getByRole("checkbox").check();
await p.getByRole("button", { name: "Create account" }).click();
await p.getByText(/^Welcome, /).waitFor({ timeout: 15000 });
await p.goto(`${BASE}/docs/admin`);
check("a student is refused the editor", await p.getByTestId("docs-admin-denied").waitFor({ timeout: 10000 }).then(() => true, () => false));
sql(`UPDATE users SET role = 'admin' FROM profiles WHERE profiles.user_id = users.id AND profiles.username = '${uname}'`);

r = await p.goto(`${BASE}/docs`);
check("admin sees a preview while closed (200)", r.status() === 200 && await p.getByTestId("docs-preview").isVisible());
check("all 27 default sections render", (await p.getByTestId("docs-section").count()) === 27, await p.getByTestId("docs-section").count());
check("MCP servers block lists five endpoints", (await p.getByTestId("docs-live-mcp").locator("tbody tr").count()) === 5);
check("live numbers render", /Registered accounts/.test(await p.getByTestId("docs-live-stats").innerText()));
check("feature matrix is live", (await p.getByTestId("docs-live-features").locator("tbody tr").count()) >= 10);
check("diagrams render as SVG", (await p.getByTestId("docs-diagram").count()) === 2);
await p.getByText("Show all server functions").click();
check("API inventory lists getDocs", /getDocs/.test(await p.getByTestId("docs-live-apis").innerText()));

// 3. Editor: open now, team, edit, reorder, draft, publish.
await p.goto(`${BASE}/docs/admin`);
await p.getByTestId("docs-admin").waitFor();
await p.screenshot({ path: `${SHOTS}/05-admin-top.png` });
await p.getByRole("button", { name: "Open now for 24 hours" }).click();
await p.getByText("Open now for 24 hours.").waitFor();
check("status says public now", /Public now, until/.test(await p.getByTestId("docs-vis-status").innerText()));
r = await anon.p.goto(`${BASE}/docs`);
check("anonymous sees docs once opened (200)", r.status() === 200 && (await anon.p.getByTestId("docs-section").count()) === 27);
check("no preview banner for the public", (await anon.p.getByTestId("docs-preview").count()) === 0);

await p.getByTestId("docs-add-member").click();
const row = p.getByTestId("docs-member-row").first();
await row.getByLabel("Full name").fill("Nadia Rahman");
await row.getByLabel("Role in the app").fill("Product and curriculum");
await row.getByLabel("Email").fill("nadia@example.test");
await row.locator('input[type="file"]').setInputFiles({ name: "member.png", mimeType: "image/png", buffer: MEMBER_PNG });
await row.locator("img").waitFor();
const dims = await row.locator("img").evaluate((i) => [i.naturalWidth, i.naturalHeight, i.src.slice(0, 15)]);
check("photo resized to 256×256", dims[0] === 256 && dims[1] === 256, dims);
await p.getByTestId("docs-add-member").click();
await p.getByTestId("docs-member-row").nth(1).getByLabel("Full name").fill("Tanvir Hasan");
await p.getByTestId("docs-member-row").nth(1).getByLabel("Role in the app").fill("Engineering");

// edit the Problem section title
await p.getByTestId("docs-section-row").first().getByRole("button", { name: "Pitch: Problem" }).click();
await p.getByTestId("docs-section-title").fill("The problem");
await p.getByTestId("docs-section-body").fill("Students study from NCTB books.\n\n::: live stats");
check("editor preview matches the renderer", /Registered accounts/.test(await p.getByTestId("docs-section-preview").innerText()));
// drag Vision (12th) above Problem
const rows = p.getByTestId("docs-section-row");
await p.setViewportSize({ width: 1280, height: 1800 });
await rows.nth(0).scrollIntoViewIfNeeded();
{ const a = await rows.nth(11).boundingBox(), t = await rows.nth(0).boundingBox();
  await p.mouse.move(a.x + 10, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(t.x + 10, t.y + t.height / 2, { steps: 15 }); await p.mouse.up(); }
await p.setViewportSize({ width: 1280, height: 900 });
check("drag and drop reorders", /Vision/.test(await rows.nth(0).innerText()), await rows.nth(0).innerText());
await rows.nth(0).getByRole("button", { name: "Move Vision down" }).click();
check("arrow buttons reorder", /The problem/.test(await rows.nth(0).innerText()));
check("unsaved marker", /Unsaved/.test(await p.getByTestId("docs-dirty").innerText()));
await p.screenshot({ path: `${SHOTS}/06-admin-editing.png`, fullPage: true });
await p.getByTestId("docs-save-draft").click();
await p.getByText(/Draft saved/).waitFor();
await anon.p.reload();
check("draft doesn't change the public page", !(await anon.p.getByText("The problem", { exact: true }).count()));
await p.getByLabel("Version note").fill("Team and problem statement");
await p.getByTestId("docs-publish").click();
await p.getByText("Published as version 1.").waitFor();
check("history lists v1", /v1/.test(await p.getByTestId("docs-history").innerText()));
await anon.p.reload();
const titles = await anon.p.locator("[data-testid=docs-section] h2").allInnerTexts();
check("published order and title are public", /The problem/.test(titles[0]) && /Vision/.test(titles[1]), titles.slice(0, 3));
check("team shows both members", (await anon.p.getByTestId("docs-member").count()) === 2);
check("missing photo falls back to initials", /TH/.test(await anon.p.getByTestId("docs-member").nth(1).innerText()));

// 4. Public features: search, deck, exports, anchors.
await anon.p.getByTestId("docs-search").fill("GraphRAG");
check("search finds the AI layer", /AI layer/.test(await anon.p.getByTestId("docs-hits").innerText()));
await anon.p.getByTestId("docs-hits").getByRole("link").first().click();
await anon.p.waitForTimeout(400);
check("search result jumps to the anchor", anon.p.url().endsWith("#ai"));
await anon.p.goto(`${BASE}/docs`);
await anon.p.screenshot({ path: `${SHOTS}/02-docs-desktop.png` });
await anon.p.getByTestId("docs-present").click();
await anon.p.getByTestId("docs-deck").waitFor();
await anon.p.keyboard.press("ArrowRight");
check("deck advances with arrow keys", /2 \/ 12/.test(await anon.p.getByTestId("docs-deck").innerText()));
await anon.p.screenshot({ path: `${SHOTS}/03-deck.png` });
await anon.p.keyboard.press("Escape");
check("Esc closes the deck", (await anon.p.getByTestId("docs-deck").count()) === 0);
const [dl] = await Promise.all([anon.p.waitForEvent("download"), anon.p.getByTestId("docs-md").click()]);
const md = readFileSync(await dl.path(), "utf8");
check("downloaded Markdown has live snapshot and team", /Registered accounts \| \d+/.test(md) && /Nadia Rahman/.test(md) && /```mermaid/.test(md));
const api = await anon.p.request.get(`${BASE}/api/docs.md`);
check("shareable Markdown link works while open", api.status() === 200 && /## The problem/.test(await api.text()));
await anon.p.emulateMedia({ media: "print" });
check("print hides navigation and buttons", !(await anon.p.getByTestId("docs-present").isVisible()) && !(await anon.p.getByTestId("docs-search").isVisible()));
await anon.p.pdf?.({ path: `${SHOTS}/docs.pdf` }).catch(() => {});
await anon.p.emulateMedia({ media: "screen" });

// 5. Phone and light theme.
const phone = await ctx({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await phone.p.goto(`${BASE}/docs`);
const ov = await phone.p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check("no horizontal overflow on a phone", ov <= 0, ov);
await phone.p.screenshot({ path: `${SHOTS}/04-phone.png` });
await phone.p.locator("#team").scrollIntoViewIfNeeded();
await phone.p.screenshot({ path: `${SHOTS}/04b-phone-team.png` });
await anon.p.evaluate(() => { localStorage.setItem("ih-appearance", "light"); });
await anon.p.goto(`${BASE}/docs#team`);
await anon.p.evaluate(() => document.documentElement.setAttribute("data-appearance", "light"));
await anon.p.waitForTimeout(300);
await anon.p.screenshot({ path: `${SHOTS}/07-light-team.png` });
await anon.p.goto(`${BASE}/docs#architecture`);
await anon.p.evaluate(() => document.documentElement.setAttribute("data-appearance", "light"));
await anon.p.waitForTimeout(300);
await anon.p.screenshot({ path: `${SHOTS}/08-light-architecture.png` });

// 6. Close now, then load a version back.
await p.getByTestId("docs-close-now").click();
await p.getByText(/Closed\. The public sees/).waitFor();
r = await anon.p.goto(`${BASE}/docs`);
check("Close now: public gets 403 at once", r.status() === 403);
await p.getByTestId("docs-history").getByRole("button", { name: "Load into draft" }).last().click();
await p.getByText(/original default content is in your draft/).waitFor();
check("default content loads into the draft", (await p.getByTestId("docs-member-row").count()) === 0);
check("audit log recorded the changes", Number(sql("SELECT COUNT(*) FROM audit_log WHERE action IN ('docs_published','docs_visibility_changed')")) >= 3);
check("no page errors", errs.length === 0, errs.join(" | "));
await b.close();
console.log(`${out.filter(Boolean).length}/${out.length} passed`);
