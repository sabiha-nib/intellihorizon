// Browser checks for the Dec 2026 colour and gamification round: Home quick tiles, setup checklist and league card;
// leagues on the leaderboard; quiz combo and result tiles; profile; avatar builder; history tabs; light and dark.
// Run against a local server: PLAYWRIGHT=... DATABASE_URL=... node tests/e2e.horizon.mjs
import { execSync } from "node:child_process";
import { mkdirSync } from "node:fs";

const { chromium } = await import(process.env.PLAYWRIGHT ?? "playwright");
// The streak pop-up is a real modal: when it covers something a test clicks, close it the way a student would.
const calm = (pg) => {
  pg.addLocatorHandler(pg.getByTestId("streak-pop"), async () => { await pg.getByTestId("streak-pop-close").click(); });
  pg.addLocatorHandler(pg.getByTestId("freeze-pop"), async () => { await pg.getByTestId("freeze-pop-close").click(); });
  pg.addLocatorHandler(pg.getByTestId("reward-pop"), async () => { await pg.getByTestId("reward-pop-close").click(); }, { times: 20 });
  return pg;
};

const BASE = process.env.BASE ?? "http://127.0.0.1:3311";
const PW = "monsoon river kite 7";
const SHOTS = process.env.SHOTS ?? "/tmp/ih-horizon-shots";
mkdirSync(SHOTS, { recursive: true });
const sql = (q) => execSync(`psql "${process.env.DATABASE_URL}" -tAc ${JSON.stringify(q)}`).toString().trim();
sql("DELETE FROM rate_events");

const out = [];
const check = (name, ok, detail = "") => {
  out.push(!!ok);
  console.log(`${ok ? "PASS" : "FAIL"} ${name} ${ok ? "" : detail}`);
};
const errs = [];
const b = await chromium.launch();
const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
const p = calm(await c.newPage());
p.on("pageerror", (e) => errs.push(String(e)));

const u = "hz" + Date.now().toString().slice(-7);
await p.goto(`${BASE}/signup`);
await p.getByLabel("Full name").fill("Tanvir Hasan");
await p.getByLabel("Username").fill(u);
await p.getByLabel("Email", { exact: true }).fill(`${u}@example.test`);
await p.getByLabel("Password", { exact: true }).fill(PW);
await p.getByLabel("Confirm password").fill(PW);
await p.getByText("Available").waitFor({ timeout: 10000 });
await p.getByRole("button", { name: "Continue" }).click();
await p.waitForTimeout(300);
await p.getByRole("combobox").fill("Dhak");
await p.getByRole("option", { name: /^Dhaka ঢাকা/ }).click();
await p.getByRole("radio", { name: "Class 7" }).click();
await p.getByRole("radio", { name: /NCTB, Bangla Medium/ }).click();
await p.getByRole("button", { name: "Continue" }).click();
await p.getByRole("checkbox").check();
await p.getByRole("button", { name: "Create account" }).click();
await p.getByText(/^Welcome, /).waitFor({ timeout: 15000 });

/* ── Home ── */
await p.goto(`${BASE}/dashboard`);
await p.getByTestId("quick-tiles").waitFor({ timeout: 15000 });
check("Home shows five quick-action tiles", (await p.locator('[data-testid^="qt-"]').count()) === 5);
check("Question Bank tile links to the bank", (await p.getByTestId("qt-bank").getAttribute("href")) === "/quiz/bank");
check("mock exam tile opens the exam builder", /mode=exam/.test((await p.getByTestId("qt-exam").getAttribute("href")) ?? ""));
check("a new student starts in the Dawn league", (await p.getByTestId("league-card").first().getAttribute("data-league")) === "dawn");
const setup0 = await p.getByTestId("setup-count").textContent();
check("setup checklist starts at 0 of 7", setup0?.trim() === "0/7", setup0);
check("light/dark switch is still in the top bar", (await p.getByTestId("theme-toggle").count()) >= 1);
await p.screenshot({ path: `${SHOTS}/home-desktop-light.png` });

/* ── Avatar builder ── */
await p.goto(`${BASE}/profile/avatar`);
await p.getByTestId("avatar-preview").waitFor({ timeout: 15000 });
await p.getByTestId("avatar-tab-hair").click();
await p.getByTestId("avatar-opt-hair-2").click();
check("choosing an option marks it selected", (await p.getByTestId("avatar-opt-hair-2").getAttribute("aria-checked")) === "true");
await p.getByTestId("avatar-tab-fun").click();
check("lots of fun choices (hats, glasses, extras)", (await p.locator('[data-testid^="avatar-opt-hat-"]').count()) >= 12 && (await p.locator('[data-testid^="avatar-opt-extra-"]').count()) >= 14);
await p.getByTestId("avatar-opt-extra-3").click();
await p.getByTestId("avatar-opt-hat-3").click();
await p.screenshot({ path: `${SHOTS}/avatar-builder.png` });
await p.getByTestId("avatar-save").click();
await p.waitForURL(/\/profile$/, { timeout: 15000 });
const preset = sql(`SELECT p.avatar_preset FROM profiles p JOIN users x ON x.id = p.user_id WHERE p.username = '${u}'`);
check("built avatar is saved in the profile", /^c(-\d{1,2}){14}$/.test(preset) && preset.split("-")[4] === "2" && preset.split("-")[13] === "3" && preset.split("-")[14] === "3", preset);
await p.getByTestId("profile-banner").waitFor({ timeout: 15000 });
check("profile banner shows the built avatar", (await p.getByTestId("profile-banner").locator("[data-built-avatar]").count()) === 1);
check("top-bar account button shows it too", (await p.locator("header [data-built-avatar], .ih-topbar [data-built-avatar]").count()) >= 1);


/* ── Quick practice with combo and result tiles ── */
await p.goto(`${BASE}/quiz?mode=quick`);
await p.getByTestId("start-quiz").click();
await p.waitForURL(/\/quiz\/[0-9a-f-]{36}$/, { timeout: 15000 });
const setId = p.url().split("/").pop();
const qids = JSON.parse(sql(`SELECT question_ids FROM quiz_sets WHERE id='${setId}'`));
let answeredRight = 0;
for (let k = 0; k < qids.length; k++) {
  const [type, options, answer] = sql(`SELECT type, options, answer FROM questions WHERE id='${qids[k]}'`).split("|");
  if (type === "mcq") {
    const o = JSON.parse(options);
    await p.getByRole("radio").nth(Math.max(0, o.findIndex((x) => x.id === answer))).click();
  } else {
    await p.getByLabel("Your answer").fill(answer);
    await p.getByLabel("Your answer").blur();
  }
  await p.waitForTimeout(300);
  await p.getByRole("button", { name: "Check my answer" }).click();
  await p.getByTestId("answer-sheet").waitFor({ timeout: 10000 });
  if (await p.locator(".ih-sheet--right").count()) answeredRight++;
  if (k === 1 && answeredRight === 2) check("two right in a row shows a combo", await p.getByTestId("combo").isVisible());
  if (k === 1) await p.screenshot({ path: `${SHOTS}/answer-sheet.png` });
  await p.getByTestId("sheet-next").click();
  if (k === qids.length - 1) {
    await p.getByRole("button", { name: "Submit", exact: true }).click().catch(() => {});
  }
}
await p.getByTestId("result-tiles").waitFor({ timeout: 15000 });
check("results show XP, accuracy and time tiles", (await p.getByTestId("rt-xp").count()) === 1 && (await p.getByTestId("rt-acc").count()) === 1 && (await p.getByTestId("rt-time").count()) === 1);
check("some answers were checked right", answeredRight >= 1, answeredRight);
const xpTile = (await p.getByTestId("rt-xp").textContent()) ?? "";
check("XP tile counts XP earned answer by answer", answeredRight > 0 ? !/\+0\b/.test(xpTile) : true, xpTile);
await p.waitForTimeout(600);
await p.screenshot({ path: `${SHOTS}/results.png` });

/* ── Home again: setup progress and streak ── */
await p.goto(`${BASE}/dashboard`);
await p.getByTestId("setup-count").waitFor({ timeout: 15000 });
const setup1 = (await p.getByTestId("setup-count").textContent())?.trim() ?? "";
check("setup checklist counts the avatar and the finished set", Number(setup1.split("/")[0]) >= 2, setup1);

/* ── Profile ── */
await p.goto(`${BASE}/profile`);
await p.getByTestId("profile-stats").waitFor({ timeout: 15000 });
check("profile shows five stat tiles", (await p.locator('[data-testid^="ps-"]').count()) === 5);
check("profile counts the finished set", (await p.getByTestId("ps-sets").textContent())?.includes("1"));
check("activity chart has seven days", (await p.getByTestId("activity").locator("ol > li").count()) === 7);
check("subject report lists Mathematics", (await p.getByTestId("subject-report").textContent())?.includes("Math"));
check("calendar marks today as a study day", (await p.getByTestId("calendar").locator(".ih-cal-day--on.ih-cal-day--today").count()) === 1);
await p.screenshot({ path: `${SHOTS}/profile-desktop-light.png`, fullPage: true });

/* ── Leaderboard leagues ── */
await p.goto(`${BASE}/leaderboard`);
await p.getByTestId("league-panel").waitFor({ timeout: 15000 });
check("leaderboard shows all six leagues", (await p.getByTestId("league-panel").locator("li[aria-current], li").count()) >= 6);
await p.getByTestId("board").waitFor({ timeout: 15000 });
const mine = (await p.getByTestId("my-row").innerText().catch(() => "")) ?? "";
check("every student is on the class board without joining", mine.includes("Tanvir Hasan") && mine.includes(`@${u}`), mine);
check("league badges are glossy candy shields", (await p.getByTestId("league-panel").locator("svg[data-league] linearGradient").count()) >= 6);
await p.getByTestId("league-replay").click();
await p.getByTestId("league-up").waitFor({ timeout: 5000 });
await p.waitForTimeout(1800);
await p.screenshot({ path: `${SHOTS}/league-up.png` });
check("the league-up moment shows the league and closes", (await p.getByTestId("league-up").innerText()).includes("league") && (await p.getByTestId("league-up-close").isVisible()));
await p.keyboard.press("Escape");
check("Escape closes the league-up moment", (await p.getByTestId("league-up").count()) === 0);
// Moving up since the last visit plays it by itself, once.
await p.evaluate(() => localStorage.setItem("ih-league-seen-v1", "-1"));
await p.reload();
await p.getByTestId("league-up").waitFor({ timeout: 10000 });
await p.getByTestId("league-up-close").click();
await p.reload();
await p.getByTestId("league-panel").waitFor({ timeout: 15000 });
await p.waitForTimeout(600);
check("the league-up moment plays only once per new league", (await p.getByTestId("league-up").count()) === 0);
{
  const c2 = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p2 = calm(await c2.newPage());
  const u2 = "hy" + Date.now().toString().slice(-7);
  await p2.goto(`${BASE}/signup`);
  await p2.getByLabel("Full name").fill("Nusrat Jahan");
  await p2.getByLabel("Username").fill(u2);
  await p2.getByLabel("Email", { exact: true }).fill(`${u2}@example.test`);
  await p2.getByLabel("Password", { exact: true }).fill(PW);
  await p2.getByLabel("Confirm password").fill(PW);
  await p2.getByText("Available").waitFor({ timeout: 10000 });
  await p2.getByRole("button", { name: "Continue" }).click();
  await p2.waitForTimeout(300);
  await p2.getByRole("combobox").fill("Dhak");
  await p2.getByRole("option", { name: /^Dhaka ঢাকা/ }).click();
  await p2.getByRole("radio", { name: "Class 7" }).click();
  await p2.getByRole("radio", { name: /NCTB, Bangla Medium/ }).click();
  await p2.getByRole("button", { name: "Continue" }).click();
  await p2.getByRole("checkbox").check();
  await p2.getByRole("button", { name: "Create account" }).click();
  await p2.getByText(/^Welcome, /).waitFor({ timeout: 15000 });
  await p2.goto(`${BASE}/leaderboard`);
  await p2.getByTestId("board").waitFor({ timeout: 15000 });
  const list = await p2.getByTestId("board").innerText();
  const html = await p2.content();
  const uid = sql(`SELECT id FROM users WHERE id = (SELECT user_id FROM profiles WHERE username = '${u}')`);
  check("a classmate sees the student's name, username and XP, never the internal id", list.includes("Tanvir Hasan") && list.includes(`@${u}`) && !html.includes(uid), list.slice(0, 200));
  // By username: the local database holds many same-named test students from earlier runs.
  check("Tanvir ranks above a classmate with no XP", list.includes(`@${u2}`) ? list.indexOf(`@${u}`) < list.indexOf(`@${u2}`) : list.includes(`@${u}`), `@${u} at ${list.indexOf(`@${u}`)}, @${u2} at ${list.indexOf(`@${u2}`)}`);
  const c3 = await b.newContext();
  const anon = await (await c3.newPage()).goto(`${BASE}/api/avatar?u=${u}`);
  check("signed-out visitors can't load a student's picture", anon.status() === 401, String(anon.status()));
  await c3.close();
  await c2.close();
}

/* ── IntelliTutor: a creative question comes back in the board format (ক, খ, গ, ঘ, each with "উত্তর:") ── */
{
  await p.goto(`${BASE}/tutor`);
  const box = p.getByPlaceholder(/Ask in Bangla/).first();
  await box.waitFor({ timeout: 15000 });
  await box.fill("এই সৃজনশীল প্রশ্নটির উত্তর দাও।\nউদ্দীপক: দরিদ্র বর্গাচাষি গফুরের অতি আদরের একমাত্র ষাঁড় মহেশ।\nক. শরৎচন্দ্র চট্টোপাধ্যায়ের দেওঘরে যাওয়ার কারণ কী?\nখ. অতিথি কিছুতে ভিতরে ঢোকার ভরসা পেল না কেন?\nগ. উদ্দীপকে মহেশের প্রতি গফুরের আচরণ ব্যাখ্যা করো।\nঘ. মন্তব্যটির যথার্থতা বিচার করো।");
  await p.getByRole("button", { name: "Send" }).click();
  const kind = p.getByTestId("tutor-situation").last();
  await kind.waitFor({ timeout: 30000 }).catch(() => {});
  check("tutor labels the answer as a creative question", (await kind.getAttribute("data-situation").catch(() => null)) === "creative");
  const parts = p.locator("[data-role=part]");
  const titles = await parts.evaluateAll((els) => els.map((e) => e.querySelector(".ih-blk-title")?.textContent?.trim() ?? ""));
  check("four parts in order ক খ গ ঘ, each titled with its question", titles.length === 4 && titles.map((t) => t[0]).join("") === "কখগঘ" && titles.every((t) => /^[কখগঘ]\.\s/.test(t)), JSON.stringify(titles));
  const uttor = await parts.evaluateAll((els) => els.every((e) => /উত্তর:|Answer:/.test(e.querySelector(".ih-blk-uttor")?.textContent ?? "")));
  check("every part shows 'উত্তর:' before its answer", uttor);
  await parts.first().scrollIntoViewIfNeeded();
  await p.screenshot({ path: `${SHOTS}/tutor-creative.png`, fullPage: false });
}

/* ── History tabs ── */
for (const [path, cur] of [["/quiz/mistake-book", 0], ["/saved", 1], ["/history", 2]]) {
  await p.goto(`${BASE}${path}`);
  await p.getByTestId("history-tabs").waitFor({ timeout: 15000 });
  const links = p.getByTestId("history-tabs").locator("a");
  check(`history tabs on ${path} mark the right tab`, (await links.nth(cur).getAttribute("aria-current")) === "page");
}

/* ── Dark mode and mobile ── */
/* ── Class view: a teacher adds students' teacher codes and sees the class together ── */
{
  await p.goto(`${BASE}/share`);
  await p.getByRole("button", { name: "Teacher", exact: true }).click();
  await p.getByRole("button", { name: "Make a code" }).click();
  const tcode = (await p.getByTestId("share-code").locator("p.font-mono").innerText()).trim();
  check("the share page points teachers to the class view", (await p.getByTestId("share-code").getByRole("link", { name: "Class view" }).count()) === 1);
  await p.getByRole("button", { name: "Parent", exact: true }).click();
  await p.getByRole("button", { name: "Make a code" }).click();
  await p.waitForTimeout(500);
  const pcode = (await p.getByTestId("share-code").locator("p.font-mono").innerText()).trim();
  const T = await b.newContext({ viewport: { width: 1280, height: 860 } });
  const tp = calm(await T.newPage());
  tp.on("pageerror", (e) => errs.push(String(e)));
  await tp.goto(`${BASE}/class`);
  await tp.getByTestId("class-empty").waitFor({ timeout: 15000 });
  for (const [n, cd] of [["Roll 7", tcode.toLowerCase()], ["Parent code", pcode]]) {
    await tp.getByLabel("Student's name (only on this device)").fill(n);
    await tp.getByLabel("Teacher code from the student").fill(cd);
    await tp.getByRole("button", { name: "Add to class" }).click();
  }
  await tp.getByTestId("class-stats").waitFor({ timeout: 15000 });
  await tp.waitForTimeout(1500);
  const rows = await tp.getByTestId("class-student").allInnerTexts();
  check("class view: the student's practice shows with accuracy", rows.some((r) => r.startsWith("Roll 7") && /\d+%/.test(r)), JSON.stringify(rows));
  check("class view: a parent code is refused with a clear message", rows.some((r) => r.startsWith("Parent code") && /parent code/i.test(r)), JSON.stringify(rows));
  check("class view: chapters to reteach come from real answers", (await tp.getByTestId("class-weak").locator("li").count()) > 0);
  const body = await tp.locator("body").innerText();
  check("class view: never shows the code's private label or the student's account", !body.includes("Tanvir") && !body.includes("@example.test"));
  await tp.screenshot({ path: `${SHOTS}/class-view.png`, fullPage: true });
  await tp.reload();
  await tp.getByTestId("class-stats").waitFor({ timeout: 15000 });
  check("class view: the class is remembered on the teacher's device", (await tp.getByTestId("class-student").count()) === 2);
  await T.close();
}

const state = await c.storageState();
for (const [vp, w, h] of [["desktop", 1440, 900], ["mobile", 390, 844]]) {
  for (const scheme of ["light", "dark"]) {
    const cc = await b.newContext({ viewport: { width: w, height: h }, storageState: state, colorScheme: scheme });
    await cc.addInitScript((s) => localStorage.setItem("ih-theme", s), scheme);
    const pp = calm(await cc.newPage());
    pp.on("pageerror", (e) => errs.push(String(e)));
    for (const [n, path, wait] of [["home", "/dashboard", "quick-tiles"], ["profile", "/profile", "profile-stats"], ["leaderboard", "/leaderboard", "league-panel"], ["avatar", "/profile/avatar", "avatar-preview"]]) {
      await pp.goto(BASE + path);
      await pp.getByTestId(wait).waitFor({ timeout: 15000 });
      await pp.waitForTimeout(400);
      const mode = await pp.evaluate(() => document.documentElement.getAttribute("data-appearance"));
      const overflow = await pp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(`${n} ${vp} ${scheme}: right mode, no sideways scroll`, mode === scheme && overflow <= 1, `${mode} ${overflow}`);
      await pp.screenshot({ path: `${SHOTS}/${n}-${vp}-${scheme}.png` });
    }
    await cc.close();
  }
}

check("no page errors", errs.length === 0, errs.slice(0, 3).join(" | "));
await b.close();
const passed = out.filter(Boolean).length;
console.log(`\n${passed}/${out.length} passed`);
process.exit(passed === out.length ? 0 : 1);
