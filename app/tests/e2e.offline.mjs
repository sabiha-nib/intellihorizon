// End-to-end for offline chapter reading (G19), against a fresh local database and the real server. A synthetic student
// saves a chapter, the browser is really disconnected (context.setOffline and then the server stopped), and the saved
// chapter still opens. Also: content-version invalidation, expiry, licence gating, removal, privacy and sign-out.
import { chromium } from "/usr/local/lib/node_modules/playwright/index.mjs";
import { execSync } from "node:child_process";

const BASE = "http://127.0.0.1:8787";
const PW = "monsoon river kite 7";
const results = [];
const check = (n, ok, x = "") => {
  results.push(!!ok);
  console.log(ok ? "PASS" : "FAIL", n, ok ? "" : x);
};
const WR = "/home/user/website-17609620527ef5f4f428f302/app/tests/support/d1-cli.sh";
const sql = (q) =>
  JSON.parse(
    execSync(
      `${WR} d1 execute DB --local --config /tmp/wr/wrangler.jsonc --json --command ${JSON.stringify(q)}`,
      { cwd: "/tmp/wr", encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    ),
  )[0].results;
const CH2 = "f9c3f216-a09e-5c02-979e-497b60f8333a";
const BOOK = sql(`SELECT textbook_id AS id FROM chapters WHERE id = '${CH2}'`)[0].id;

const browser = await chromium.launch();
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
p.on("pageerror", (e) => errors.push(e.message));
await p.goto(`${BASE}/signup`);
await p.getByLabel("Full name").fill("Offline Synthetic");
await p.getByLabel("Username").fill("offline_syn");
await p.getByLabel("Email", { exact: true }).fill("offline.syn@example.com");
await p.getByLabel("Password", { exact: true }).fill(PW);
await p.getByLabel("Confirm password").fill(PW);
await p.getByText("Available").waitFor({ timeout: 10000 });
await p.getByRole("button", { name: "Continue" }).click();
await p.waitForTimeout(200);
await p.getByRole("combobox").fill("Dhak");
await p.getByRole("option", { name: /^Dhaka ঢাকা/ }).click();
await p.getByRole("radio", { name: "Class 7" }).click();
await p.getByRole("radio", { name: /NCTB, Bangla Medium/ }).click();
await p.getByRole("button", { name: "Continue" }).click();
await p.getByRole("checkbox").check();
await p.getByRole("button", { name: "Create account" }).click();
await p.getByText(/^Welcome, /).waitFor({ timeout: 15000 });

const idb = () =>
  p.evaluate(
    () =>
      new Promise((res) => {
        const r = indexedDB.open("ih-offline", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("chapters", { keyPath: "chapterId" });
        r.onsuccess = () => {
          const t = r.result.transaction("chapters", "readonly").objectStore("chapters").getAll();
          t.onsuccess = () => {
            res(t.result);
            r.result.close();
          };
        };
      }),
  );
const state = () => p.locator("[data-testid=save-offline]").getAttribute("data-state");

// 1. Nothing is downloaded until asked; then the licence decides whether the book's text is included.
await p.goto(`${BASE}/chapters/${CH2}`);
await p.locator("[data-testid=save-offline]").waitFor({ timeout: 15000 });
await p.waitForTimeout(800);
check(
  "nothing is saved until the student asks",
  (await idb()).length === 0 && (await state()) === "none",
);
const lic = sql(`SELECT license_status FROM textbooks WHERE id = '${BOOK}'`)[0].license_status;
await p.getByRole("button", { name: "Save for offline" }).click();
await p.waitForFunction(
  () =>
    document.querySelector("[data-testid=save-offline]")?.getAttribute("data-state") === "saved",
  null,
  { timeout: 15000 },
);
let packs = await idb();
check(
  "the chapter is saved with a content version and a 30-day expiry",
  packs.length === 1 &&
    packs[0].version.length === 64 &&
    Math.round((Date.parse(packs[0].expiresAt) - Date.parse(packs[0].savedAt)) / 86400000) === 30,
);
check(
  `with the book's licence '${lic}', the book's own text is ${lic === "permitted" ? "included" : "not included"}`,
  lic === "permitted"
    ? packs[0].text.length > 0
    : packs[0].textIncluded === false && packs[0].text.length === 0,
);
check(
  "only reviewed outcomes are packed",
  packs[0].objectives.length ===
    sql(
      `SELECT COUNT(*) AS n FROM objectives WHERE chapter_id = '${CH2}' AND review_status IN ('checked','teacher_reviewed')`,
    )[0].n,
);
const raw = JSON.stringify(packs);
check(
  "the saved copy holds nothing about the student",
  !/offline_syn|offline\.syn@example\.com|Offline Synthetic/.test(raw),
);
if (lic !== "permitted") {
  check(
    "without the book's text, the control says only an outline was saved",
    (await p.getByRole("button", { name: "Outline saved for offline" }).count()) === 1 &&
      (await p.locator("[data-testid=outline-note]").count()) === 1,
  );
}

// With written permission recorded, the text comes too, each passage labelled reviewed or OCR.
sql(`UPDATE textbooks SET license_status = 'permitted' WHERE id = '${BOOK}'`);
await p.reload();
await p.waitForFunction(
  () =>
    document.querySelector("[data-testid=save-offline]")?.getAttribute("data-state") === "stale",
  null,
  { timeout: 15000 },
);
check(
  "a licence change makes the saved copy show as out of date (not silently kept)",
  (await state()) === "stale",
);
await p.getByRole("button", { name: "Update the offline copy" }).click();
await p.waitForFunction(
  () =>
    document.querySelector("[data-testid=save-offline]")?.getAttribute("data-state") === "saved",
  null,
  { timeout: 15000 },
);
packs = await idb();
const visible = sql(
  `SELECT COUNT(*) AS n FROM passages p JOIN textbooks t ON t.id = p.textbook_id JOIN chapters c ON c.id = '${CH2}' WHERE p.textbook_id = '${BOOK}' AND p.page BETWEEN c.start_page AND c.end_page AND COALESCE(p.review_status,'') != 'rejected' AND (p.publish_status = 'published' OR (t.status = 'indexed' AND COALESCE(p.publish_status,'draft') = 'draft' AND p.blocked = 0))`,
)[0].n;
check(
  "the textbook text is included once permission is recorded",
  packs[0].textIncluded === true && packs[0].text.length === Math.min(visible, 400) && visible > 0,
  `${packs[0].text.length} vs ${visible}`,
);
check(
  "each passage says whether a person checked it",
  packs[0].text.every((x) => typeof x.reviewed === "boolean"),
);

// Signing out removes saved chapters (shared phones); signing back in and saving again works.
await p.goto(`${BASE}/offline`);
await p.locator("[data-testid=offline-pack]").first().waitFor({ timeout: 15000 });
check(
  "visiting the library online remembers the student's class, medium and curriculum",
  (await p.evaluate(() => localStorage.getItem("ih-offline-scope"))) !== null,
);
await p.goto(`${BASE}/account`);
await p.getByRole("button", { name: "Sign out", exact: true }).click();
await p.waitForURL((u) => !u.pathname.startsWith("/account"), { timeout: 15000 });
check(
  "signing out removes saved chapters and the remembered scope from the device",
  (await idb()).length === 0 &&
    (await p.evaluate(() => localStorage.getItem("ih-offline-scope"))) === null,
);
await p.goto(`${BASE}/signin`);
await p.getByLabel("Email or username").fill("offline_syn");
await p.getByLabel("Password", { exact: true }).fill(PW);
await p.getByRole("button", { name: "Sign in", exact: true }).click();
await p.waitForURL((u) => !u.pathname.startsWith("/signin"), { timeout: 15000 });
await p.goto(`${BASE}/chapters/${CH2}`);
await p.getByRole("button", { name: "Save for offline" }).click();
await p.waitForFunction(
  () =>
    document.querySelector("[data-testid=save-offline]")?.getAttribute("data-state") === "saved",
  null,
  { timeout: 15000 },
);
check(
  "after signing in again, the chapter saves with its text",
  (await idb()).length === 1 && (await idb())[0].textIncluded === true,
);

// 2. Library page online.
await p.goto(`${BASE}/offline`);
await p.locator("[data-testid=offline-pack]").first().waitFor({ timeout: 15000 });
check(
  "the library lists the saved chapter",
  (await p.locator("[data-testid=offline-pack]").count()) === 1,
);
check(
  "the library shows storage used",
  /Saved chapters use \d/.test(await p.locator("[data-testid=offline-storage]").innerText()),
);

// 3. Really offline: the browser loses its network and the server is stopped.
await p.evaluate(async () => {
  await navigator.serviceWorker.ready;
});
await p.reload();
await p.waitForTimeout(1500);
const cached = await p.evaluate(async () => {
  const out = [];
  for (const k of await caches.keys()) {
    const c = await caches.open(k);
    for (const r of await c.keys()) out.push(new URL(r.url).pathname);
  }
  return out;
});
check(
  "the offline library page is precached by the service worker",
  cached.includes("/offline"),
  cached.filter((x) => !x.startsWith("/assets/")).join(","),
);
await ctx.setOffline(true);
try {
  execSync("pkill -f '[.]output/server/index.mjs'; true");
} catch {
  /* stopped */
}
await new Promise((r) => setTimeout(r, 1500));
await p.goto(`${BASE}/offline`).catch(() => undefined);
await p
  .locator("[data-testid=offline-pack]")
  .first()
  .waitFor({ timeout: 15000 })
  .catch(() => undefined);
check(
  "offline: the library opens with no network and no server",
  (await p.locator("[data-testid=offline-pack]").count()) === 1,
);
check(
  "offline: it says the device is offline",
  /offline/i.test(
    await p
      .locator("[data-testid=net-state]")
      .innerText()
      .catch(() => ""),
  ),
);
await p.getByRole("button", { name: "Read", exact: true }).click();
await p
  .locator("[data-testid=offline-reader]")
  .waitFor({ timeout: 5000 })
  .catch(() => undefined);
const reader = await p
  .locator("[data-testid=offline-reader]")
  .innerText()
  .catch(() => "");
check(
  "offline: the chapter's text opens and is labelled reviewed or scanned",
  reader.length > 200 && /checked by a person|scanned text, not yet reviewed/.test(reader),
  reader.slice(0, 200),
);
check(
  "offline: the reader fits a phone screen",
  await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
);
check(
  "offline: the saved chapter matches the remembered class, medium and curriculum",
  (await p.locator("[data-testid=scope-mismatch]").count()) === 0,
);
await p.evaluate(() =>
  localStorage.setItem(
    "ih-offline-scope",
    JSON.stringify({ grade: 8, medium: "bangla", version: "nctb-2026" }),
  ),
);
await p.reload().catch(() => undefined);
await p
  .locator("[data-testid=offline-pack]")
  .first()
  .waitFor({ timeout: 15000 })
  .catch(() => undefined);
check(
  "offline: a chapter from another class is flagged",
  /Doesn't match your current class/.test(
    await p
      .locator("[data-testid=scope-mismatch]")
      .innerText()
      .catch(() => ""),
  ),
);

// 4. Expiry: an expired copy isn't offered for reading.
await p.evaluate(
  () =>
    new Promise((res) => {
      const r = indexedDB.open("ih-offline", 1);
      r.onsuccess = () => {
        const s = r.result.transaction("chapters", "readwrite").objectStore("chapters");
        const g = s.getAll();
        g.onsuccess = () => {
          for (const x of g.result) s.put({ ...x, expiresAt: "2020-01-01T00:00:00.000Z" });
          s.transaction.oncomplete = () => {
            r.result.close();
            res(null);
          };
        };
      };
    }),
);
await p.reload().catch(() => undefined);
await p
  .locator("[data-testid=offline-pack]")
  .first()
  .waitFor({ timeout: 15000 })
  .catch(() => undefined);
check(
  "an expired copy is marked expired and can't be read",
  (await p.locator("[data-testid=offline-pack]").first().getAttribute("data-expired")) === "1" &&
    (await p.getByRole("button", { name: "Read", exact: true }).count()) === 0,
);
check(
  "offline, it says to reconnect to save it again",
  await p.getByText("Connect to the internet to save it again.").isVisible(),
);

// 5. Removal by the student.
await p.getByRole("button", { name: /^Remove .* from this device$/ }).click();
await p
  .locator("[data-testid=offline-empty]")
  .waitFor({ timeout: 5000 })
  .catch(() => undefined);
check(
  "the student can remove a saved chapter",
  (await idb()).length === 0 && (await p.locator("[data-testid=offline-empty]").count()) === 1,
);

check("no page errors", errors.length === 0, errors.join(" | "));
await browser.close();
const passed = results.filter(Boolean).length;
console.log(`\nSUMMARY ${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
