// G18: automated accessibility checks in Chromium (Playwright DOM rules, not axe-core: axe isn't installed and no
// network install was made). Checked on public pages and the new pages, at 320px and 1280px:
// page language, one main landmark, a page heading, accessible names for every control and link, image alt text,
// form fields with labels, no positive tabindex, heading levels not skipped, 24px minimum targets (WCAG 2.2 AA 2.5.8)
// and no horizontal scroll at 320px (reflow, 1.4.10). Contrast, screen readers and real devices are NOT covered here.
import { chromium } from "/usr/local/lib/node_modules/playwright/index.mjs";

const BASE = "http://127.0.0.1:8787";
const results = [];
const check = (n, ok, x = "") => { results.push(!!ok); console.log(ok ? "PASS" : "FAIL", n, ok ? "" : String(x).slice(0, 400)); };
const PAGES = ["/", "/signin", "/signup", "/help", "/privacy", "/offline", "/forgot-password", "/chapters/f9c3f216-a09e-5c02-979e-497b60f8333a"];

const audit = () => {
  const out = [];
  // Visually hidden until focused (skip link) or hidden from assistive tech: not judged as visible targets.
  const hiddenOnPurpose = (e) => e.closest(".sr-only, [aria-hidden=true]") !== null;
  const vis = (e) => { if (hiddenOnPurpose(e)) return false; const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const name = (e) => (e.getAttribute("aria-label") || (e.getAttribute("aria-labelledby") ? e.getAttribute("aria-labelledby").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ") : "") || e.textContent || e.getAttribute("title") || e.querySelector("img[alt]")?.getAttribute("alt") || e.getAttribute("value") || "").trim();
  if (!document.documentElement.lang) out.push("html has no lang");
  if (document.querySelectorAll("main, [role=main]").length !== 1) out.push(`main landmarks: ${document.querySelectorAll("main, [role=main]").length}`);
  if (!document.querySelector("h1")) out.push("no h1");
  for (const e of document.querySelectorAll("button, a[href], [role=button], [role=tab], [role=link]")) if (vis(e) && !name(e)) out.push(`unnamed ${e.tagName.toLowerCase()}: ${e.outerHTML.slice(0, 120)}`);
  for (const e of document.querySelectorAll("img")) if (!e.hasAttribute("alt")) out.push(`img without alt: ${e.src.slice(-60)}`);
  for (const e of document.querySelectorAll("input:not([type=hidden]), select, textarea")) {
    if (e.closest("[aria-hidden=true]") || (!vis(e) && !e.classList.contains("sr-only"))) continue;
    const labelled = e.getAttribute("aria-label") || e.getAttribute("aria-labelledby") || (e.id && document.querySelector(`label[for="${e.id}"]`)) || e.closest("label") || e.getAttribute("title");
    if (!labelled) out.push(`unlabelled field: ${e.outerHTML.slice(0, 120)}`);
  }
  for (const e of document.querySelectorAll("[tabindex]")) if (Number(e.getAttribute("tabindex")) > 0) out.push(`positive tabindex: ${e.outerHTML.slice(0, 80)}`);
  let last = 0;
  for (const h of document.querySelectorAll("h1, h2, h3, h4, h5, h6")) { if (!vis(h)) continue; const l = Number(h.tagName[1]); if (last && l > last + 1) out.push(`heading jumps h${last}→h${l}: ${h.textContent.slice(0, 40)}`); last = l; }
  const small = [];
  for (const e of document.querySelectorAll("button, a[href], input[type=checkbox], input[type=radio], select")) {
    if (!vis(e)) continue;
    const r = e.getBoundingClientRect();
    const inline = e.tagName === "A" && getComputedStyle(e).display === "inline";
    if (!inline && (r.width < 24 || r.height < 24)) small.push(`${e.tagName.toLowerCase()} ${Math.round(r.width)}x${Math.round(r.height)} "${name(e).slice(0, 30)}"`);
  }
  if (small.length) out.push(`targets under 24px: ${small.slice(0, 5).join("; ")}`);
  return out;
};

const browser = await chromium.launch();
for (const [w, h] of [[320, 720], [1280, 900]]) {
  const p = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
  for (const path of PAGES) {
    await p.goto(`${BASE}${path}`);
    await p.waitForTimeout(1200);
    const issues = await p.evaluate(audit);
    check(`${path} at ${w}px: structure, names, labels, headings, target size`, issues.length === 0, issues.join(" | "));
    if (w === 320) check(`${path} at 320px: no horizontal scroll (reflow)`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  }
}
{
  const p = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await p.goto(`${BASE}/help`);
  await p.waitForTimeout(800);
  await p.keyboard.press("Tab");
  const skip = await p.evaluate(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); return { text: e.textContent.trim(), w: r.width, h: r.height }; });
  check("the first Tab shows a visible skip link of at least 24px", /skip/i.test(skip.text) && skip.w >= 24 && skip.h >= 24, JSON.stringify(skip));
}
await browser.close();
const passed = results.filter(Boolean).length;
console.log(`\nSUMMARY ${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
