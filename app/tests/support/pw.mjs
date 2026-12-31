// Playwright for the end-to-end suites, with one addition: the celebration pop-ups a real student sees (streak,
// streak freeze, level/badge rewards) are closed the way a student would close them, so suites written before those
// pop-ups existed are not blocked by them. Suites that test the pop-ups themselves import Playwright directly.
const pw = await import(process.env.PLAYWRIGHT ?? "playwright");

// When a suite stops on an error, every open page's address and visible text (and, with E2E_SHOTS set, a screenshot)
// are printed, so a failure log shows what the student would have seen.
const pages = new Set();
process.on("uncaughtException", async (e) => {
  console.error(e);
  for (const [i, pg] of [...pages].entries()) {
    try {
      console.error(`--- page ${i}: ${pg.url()}`);
      console.error((await pg.locator("body").innerText({ timeout: 3000 })).slice(0, 2500));
      if (process.env.E2E_SHOTS) await pg.screenshot({ path: `${process.env.E2E_SHOTS}/fail-${i}.png`, fullPage: true, timeout: 5000 });
    } catch { /* page already closed */ }
  }
  process.exit(1);
});

function quiet(page) {
  pages.add(page);
  page.on("close", () => pages.delete(page));
  page.addLocatorHandler(page.getByTestId("reward-pop"), async () => { await page.getByTestId("reward-pop-close").click(); }).catch(() => {});
  page.addLocatorHandler(page.getByTestId("streak-pop"), async () => { await page.getByTestId("streak-pop-close").click(); }).catch(() => {});
  page.addLocatorHandler(page.getByTestId("freeze-pop"), async () => { await page.waitForTimeout(1200); await page.getByTestId("freeze-pop-close").click(); }).catch(() => {});
}
function wrapContext(ctx) {
  ctx.on("page", quiet);
  return ctx;
}
export const chromium = {
  ...pw.chromium,
  async launch(opts) {
    const browser = await pw.chromium.launch(opts);
    const newContext = browser.newContext.bind(browser);
    const newPage = browser.newPage.bind(browser);
    browser.newContext = async (o) => wrapContext(await newContext(o));
    browser.newPage = async (o) => { const p = await newPage(o); quiet(p); return p; };
    return browser;
  },
};
export const devices = pw.devices;
