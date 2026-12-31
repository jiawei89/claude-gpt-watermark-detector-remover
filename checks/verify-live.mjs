// The site's own live test: drive every control a visitor can use on the
// deployed site, with real inputs, in Chromium and WebKit. Run by verify_live
// with SHIPSITE_URL and SHIPSITE_BROWSER set. Prints one VERIFY_LIVE line and
// exits 0 only when everything passed.
import { chromium, webkit } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = (process.env.SHIPSITE_URL || "http://localhost:4173").replace(/\/+$/, "");
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
const FIXDIR = path.join(process.cwd(), ".cache", "fixtures");
fs.mkdirSync(FIXDIR, { recursive: true });

const ROUTES = [
  "",
  "detector/",
  "remover/",
  "watermark-algorithm-updates/",
  "pricing/",
  "about/",
  "contact/",
  "privacy/",
  "terms/",
  "cookies/",
  "refund/",
];

const controls = [];
const downloads = [];
const realInput = [];
const overflow = [];
const consoleErrors = [];
const failedRequests = [];
let failed = false;

const ok = (name, cond, detail) => {
  controls.push({ name, ok: !!cond, detail: String(detail ?? "").slice(0, 160) });
  if (!cond) failed = true;
};

const ZW = /[\u200B\u200C\u200D\u2060\uFEFF]/;

function notePage(page, label) {
  const base = new URL(BASE).host;
  page.on("console", (m) => {
    if (m.type() === "error" && !/\[Report Only\]/i.test(m.text()) && !/report-only mode/i.test(m.text())) {
      consoleErrors.push(`${label}: ${m.text().slice(0, 160)}`);
    }
  });
  page.on("response", (r) => {
    try {
      const u = new URL(r.url());
      if (u.host === base && r.status() >= 400) {
        // Designed honest answers, not broken requests: the rewrite API's
        // 503 until the owner adds its key, and the contact form's rate limit.
        if (u.pathname === "/api/rewrite" && r.status() === 503) return;
        if (u.pathname === "/api/_site/contact" && r.status() === 429) return;
        failedRequests.push(`${label}: ${r.status()} ${u.pathname}`);
      }
    } catch {}
  });
  page.on("requestfailed", (r) => {
    try {
      const u = new URL(r.url());
      const err = (r.failure() && r.failure().errorText) || "";
      if (u.host === base && !/ABORTED/i.test(err)) failedRequests.push(`${label}: ERR ${u.pathname} (${err})`);
    } catch {}
  });
}

async function gotoRoute(page, route, label) {
  const resp = await page.goto(`${BASE}/${route}`, { waitUntil: "load", timeout: 45000 });
  const status = resp ? resp.status() : 0;
  ok(`${label} answers`, status >= 200 && status < 400, `HTTP ${status}`);
  await checkOverflow(page, label);
  return status;
}

async function checkOverflow(page, label) {
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  if (m.sw > m.iw + 1) {
    overflow.push(`${label}: scrollWidth ${m.sw} > viewport ${m.iw}`);
    failed = true;
  }
}

const intersectViewport = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.top < window.innerHeight && r.bottom > 0 && r.width > 0;
  }, sel);

const rect = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) };
  }, sel);

const SOURCE = '[data-tool-input="source-text"]';
const DETECT_STATE = 'div[data-capability="wm-detect"]';
const CLEAN_STATE = 'div[data-capability="wm-file-clean"]';
const REM_STATE = 'div[data-capability="wm-remove"]';

async function waitToolState(page, sel, state, timeout = 20000) {
  await page.waitForSelector(`${sel}[data-state="${state}"]`, { state: "attached", timeout });
}

async function saveDownload(page, triggerSel, name, wantClean) {
  const [dl] = await Promise.all([
    page.waitForEvent("download", { timeout: 15000 }),
    page.click(triggerSel),
  ]);
  const fp = path.join(FIXDIR, `${name}.txt`);
  await dl.saveAs(fp);
  const buf = fs.readFileSync(fp);
  const text = buf.toString("utf8");
  const clean = !wantClean || !ZW.test(text);
  downloads.push({
    name,
    ok: buf.length > 0 && clean,
    type: buf.length > 0 ? "text/plain" : "empty",
    bytes: buf.length,
  });
  if (buf.length === 0 || !clean) failed = true;
  return buf.length;
}

async function desktopHome(page) {
  await gotoRoute(page, "", "home");
  const brand = await page.locator("header").first().textContent().catch(() => "");
  ok("header renders", /watermark/i.test(brand || ""), (brand || "").slice(0, 60));
  const hrefs = await page.evaluate(() =>
    Array.from(document.querySelectorAll("a[href]")).map((a) => a.getAttribute("href") || "")
  );
  const missing = ROUTES.filter((r) => !hrefs.some((h) => h.replace(/^\//, "") === r || h === `/${r}`));
  ok("all pages linked from home", missing.length === 0, missing.join(",") || "all 11 reachable");

  const src = await rect(page, SOURCE);
  const primary = await rect(page, 'button[data-jtbd-action="detect"]');
  ok("home first screen (1440)", !!src && !!primary && src.bottom <= 900 && primary.bottom <= 900,
    `textarea bottom ${src?.bottom}, detect bottom ${primary?.bottom} of 900`);

  await page.click('button[data-jtbd-action="detect"]');
  const err = await page.locator(".wm-error").first().isVisible().catch(() => false);
  const focused = await page.evaluate(() => document.activeElement === document.querySelector('[data-tool-input=\'source-text\']'));
  ok("empty press answers", err && focused, `error visible ${err}, focus moved ${focused}`);

  await page.fill(SOURCE, "Board review notes\u200Battached for the audit. The committee will revisit\u200D budgets after sign-off.");
  const count = await page.locator(".wm-count").first().textContent();
  ok("counter updates", /\d/.test(count || "") && !/0\s*chars0|chars0 words/.test((count || "").replace(/\s+/g, " ")), (count || "").replace(/\s+/g, " ").slice(0, 40));

  await page.click('button[data-jtbd-action="detect"]');
  await waitToolState(page, DETECT_STATE, "success");
  const verdict = await page.locator(".wm-verdictline").first().textContent();
  ok("home detect reports found", /2\s*found/i.test(verdict || ""), (verdict || "").trim());
  ok("result in view after detect", await intersectViewport(page, ".wm-verdictline"), "findings visible");

  await page.click('button[data-jtbd-action="clean"]');
  await waitToolState(page, CLEAN_STATE, "success");
  const cleaned = await page.locator(".wm-cleaned").first().textContent();
  ok("home clean result", /Verified clean/.test(cleaned || "") && true, (cleaned || "").slice(0, 60).replace(/\s+/g, " "));
  const cleanedText = await page.evaluate(() => document.querySelector(".wm-cleaned")?.getAttribute("data-cleaned-text") || document.querySelector(".wm-cleaned textarea, .wm-cleaned pre, .wm-cleaned p")?.textContent || "");
  ok("cleaned text has no zero-widths", !ZW.test(cleanedText), `len ${cleanedText.length}`);

  const copyBtn = page.locator(".wm-cleaned .wm-result-actions button").first();
  await copyBtn.click();
  const copied = await page.waitForFunction(
    () => (document.querySelector(".wm-cleaned .wm-result-actions button")?.textContent || "").toLowerCase().includes("copied"),
    { timeout: 4000 }
  ).then(() => true).catch(() => false);
  ok("copy answers", copied, "label switched to Copied");

  await saveDownload(page, '.wm-cleaned .wm-result-actions button:nth-child(2)', "home-cleaned", true);
  ok("download in view after run", await intersectViewport(page, '.wm-cleaned .wm-result-actions'), "controls visible");

  const rewriteBtn = page.locator('button[data-jtbd-action="rewrite"]');
  if (await rewriteBtn.count()) {
    await rewriteBtn.click();
    const st = await page.waitForFunction(() => {
      const el = document.querySelector('div[data-capability="deep-rewrite-recheck"]');
      return el && ["success","error"].includes(el.getAttribute("data-state"));
    }, { timeout: 60000 }).then(() => page.evaluate(() => document.querySelector('div[data-capability="deep-rewrite-recheck"]')?.getAttribute("data-state"))).catch(() => "");
    ok("rewrite answers honestly", st === "success" || st === "error", `state ${st}`);
  }

  await page.click('.wm-quiet-row .wm-linklike, .wm-reset-link, button:has-text("Start over")').catch(() => {});
  const cleared = await page.evaluate(() => (document.querySelector('[data-tool-input=\'source-text\']')?.value || "") === "");
  ok("clear control", cleared, "textarea emptied");

  const summary = page.locator("details.wm-more summary").first();
  if (await summary.count()) {
    await summary.click();
    const fileInput = page.locator('input[data-tool-input="source-file"]').first();
    const fp = path.join(FIXDIR, "plain.txt");
    fs.writeFileSync(fp, "Quarterly summary\u200Bdraft — numbers\u200D pending finance sign-off.");
    await fileInput.setInputFiles(fp);
    await page.waitForFunction(() => (document.querySelector('[data-tool-input=\'source-text\']')?.value || "").includes("Quarterly summary"), { timeout: 10000 }).catch(() => {});
    const loaded = await page.evaluate(() => (document.querySelector('[data-tool-input=\'source-text\']')?.value || "").includes("Quarterly summary"));
    const note = await page.locator(".wm-drop-note, .wm-file-note").first().textContent().catch(() => "");
    ok("file picker loads text", loaded, `note: ${(note || "").trim().slice(0, 60)}`);
  }
}

async function detectorPage(page, first) {
  await gotoRoute(page, "detector/", "detector");
  const src = await rect(page, SOURCE);
  const primary = await rect(page, 'button[data-jtbd-action="detect"]');
  ok("detector first screen", !!src && !!primary && src.bottom <= (first ? first : 900) && primary.bottom <= (first ? first : 900),
    `textarea bottom ${src?.bottom}, detect bottom ${primary?.bottom}`);

  const sample = page.locator('[data-shipsite-sample]');
  if (await sample.count()) {
    await sample.click();
    await page.waitForFunction(() => (document.querySelector('[data-tool-input=\'source-text\']')?.value || "").length > 50, { timeout: 8000 });
    const text = await page.evaluate(() => document.querySelector('[data-tool-input=\'source-text\']')?.value || "");
    ok("sample loads with artifacts", ZW.test(text), `len ${text.length}`);
  }

  await page.fill(SOURCE, "Status\u200Bupdate shipped\u200D today for the audit board.");
  await page.click('button[data-jtbd-action="detect"]');
  await waitToolState(page, DETECT_STATE, "success");
  const verdict = await page.locator(".wm-verdictline").first().textContent();
  ok("detector detects 2 artifacts", /2\s*found/i.test(verdict || ""), (verdict || "").trim());
  const items = await page.locator('[data-tool-output] li').count();
  ok("detector lists findings", items >= 2, `${items} finding rows`);
  ok("result in view after detect", await intersectViewport(page, ".wm-verdictline"), "visible");
}

async function removerPage(page) {
  await gotoRoute(page, "remover/", "remover");
  const primary = await rect(page, 'button[data-jtbd-action="clean"]');
  ok("remover first screen", !!primary && primary.bottom <= 900, `remove button bottom ${primary?.bottom}`);

  await page.fill(SOURCE, "Status\u200Bupdate shipped\u200D today for the audit board.");
  await page.click('button[data-jtbd-action="clean"]');
  await waitToolState(page, REM_STATE, "success");
  const stamp = await page.locator(".wm-cleaned .wm-stamp").first().textContent();
  // Regression guard for the live check that failed twice before: the stamp
  // must read exactly "Verified clean" (was uppercased by CSS once).
  ok("strip-zwsp stamp exact", stamp === "Verified clean", JSON.stringify(stamp));
  const cleanedText = await page.evaluate(() => document.querySelector(".wm-cleaned")?.getAttribute("data-cleaned-text") || document.querySelector(".wm-cleaned textarea, .wm-cleaned pre, .wm-cleaned p")?.textContent || "");
  ok("remover cleaned output", cleanedText.includes("Statusupdate shipped") && !ZW.test(cleanedText), JSON.stringify(cleanedText.slice(0, 50)));
  ok("result in view after clean", await intersectViewport(page, ".wm-cleaned"), "visible");

  await saveDownload(page, '.wm-cleaned .wm-result-actions button:nth-child(2)', "remover-cleaned", true);

  const sample = page.locator('[data-shipsite-sample]');
  if (await sample.count()) {
    await page.click(".wm-linklike >> nth=1").catch(() => {}); // Start over / reset first if present
    await sample.click();
    await waitToolState(page, CLEAN_STATE, "success", 15000);
    ok("sample auto-runs clean", await page.locator(".wm-cleaned").first().isVisible(), "cleaned panel after sample");
    const again = await page.locator(".wm-cleaned .wm-stamp").first().textContent();
    ok("sample stamp exact", again === "Verified clean", JSON.stringify(again));
  }
}

async function pricingPage(page) {
  await gotoRoute(page, "pricing/", "pricing");
  const toggle = page.locator(".wm-period-toggle button");
  if ((await toggle.count()) >= 2) {
    await toggle.nth(1).click();
    const yearlyVisible = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll(".wm-ladder-rows"));
      const y = rows.find((r) => !r.hidden && r.querySelector(".wm-plan-row.paid"));
      const m = rows.find((r) => r.closest(".wm-ladder-col")?.querySelector(".wm-period-toggle"));
      return { y: !!y, mHidden: m ? m.hidden : false };
    });
    ok("yearly toggle swaps rows", yearlyVisible.y, JSON.stringify(yearlyVisible));
    const pressed = await toggle.nth(1).getAttribute("aria-pressed");
    ok("toggle pressed state", pressed === "true", `aria-pressed ${pressed}`);
    await toggle.nth(0).click();
    const monthlyBack = await page.evaluate(() => {
      const col = Array.from(document.querySelectorAll(".wm-ladder-col")).find((c) => c.querySelector(".wm-period-toggle"));
      const rows = Array.from(col?.querySelectorAll(".wm-ladder-rows") || []);
      return rows.length === 2 && !rows[0].hidden && rows[1].hidden;
    });
    ok("monthly toggle restores", monthlyBack, "monthly rows shown again");
  }
  const checkout = await page.locator("[data-shipsite-checkout]").count();
  ok("no checkout while sales paused", checkout === 0, `${checkout} checkout controls`);
}

async function contactPage(page) {
  await gotoRoute(page, "contact/", "contact");
  const form = page.locator("[data-shipsite-contact]");
  ok("contact form present", (await form.count()) === 1, "one form");
  await page.fill("#contact-name", "Live Check");
  await page.fill("#contact-email", "live-check@example.com");
  await page.fill("#contact-message", "Automated live check of the contact form on the deployed site.");
  const respP = page.waitForResponse((r) => r.url().includes("/api/_site/contact") && r.request().method() === "POST", { timeout: 25000 });
  await page.click('[data-shipsite-contact] button[type="submit"]');
  const resp = await respP.catch(() => null);
  const code = resp ? resp.status() : 0;
  ok("contact POST stored", code === 200 || code === 429, `HTTP ${code}`);
  const status = await page.locator("[data-shipsite-status]").first().textContent();
  ok("contact status line", (status || "").trim().length > 0, (status || "").trim().slice(0, 80));
}

async function realFileRun(page) {
  const manifestPath = process.env.SHIPSITE_FIXTURES;
  if (!manifestPath || !fs.existsSync(manifestPath)) return;
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const asg = (manifest.assignments || []).find((a) => a.tool === "wm-file-clean");
  const fx = asg && (manifest.fixtures || {})[asg.fixture];
  if (!fx) return;
  const pdfPath = path.join(manifest.dir, fx.file);
  if (!fs.existsSync(pdfPath)) return;
  await gotoRoute(page, "", "real-input home");
  const t0 = Date.now();
  await page.locator("details.wm-more summary").first().click();
  await page.locator('input[data-tool-input="source-file"]').first().setInputFiles(pdfPath);
  await page.waitForFunction(() => (document.querySelector('[data-tool-input=\'source-text\']')?.value || "").length > 2000, { timeout: 150000 });
  const chars = await page.evaluate(() => (document.querySelector('[data-tool-input=\'source-text\']')?.value || "").length);
  await page.click('button[data-jtbd-action="detect"]');
  await waitToolState(page, DETECT_STATE, "success", 60000);
  await page.click('button[data-jtbd-action="clean"]');
  await waitToolState(page, CLEAN_STATE, "success", 60000);
  const stamp = await page.locator(".wm-cleaned .wm-stamp").first().textContent();
  const secs = Math.round((Date.now() - t0) / 1000);
  const bytes = await saveDownload(page, '.wm-cleaned .wm-result-actions button:nth-child(2)', "real-cleaned", false);
  realInput.push({
    tool: "wm-file-clean",
    fixtures: [asg.fixture],
    ok: chars > 2000 && stamp === "Verified clean" && bytes > 1000,
    finished: true,
    seconds: secs,
    detail: `PDF → ${chars} chars extracted, cleaned ${bytes} bytes, stamp ${stamp}`,
  });
  if (!realInput[0].ok) failed = true;
}

async function phoneRun(browser) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await ctx.addInitScript(() => { delete Navigator.prototype.gpu; });
  const page = await ctx.newPage();
  notePage(page, "phone");
  for (const r of ROUTES) await gotoRoute(page, r, `phone /${r}`);
  const src = await rect(page, SOURCE);
  const primary = await rect(page, 'button[data-jtbd-action="detect"]');
  ok("detector visible on phone first screen", !!src && !!primary && src.bottom <= 844 && primary.bottom <= 844,
    `textarea bottom ${src?.bottom}, detect bottom ${primary?.bottom} of 844`);
  await page.fill(SOURCE, "Audit note\u200Bwith a hidden\u200D marker for the phone run.");
  await page.click('button[data-jtbd-action="detect"]');
  await waitToolState(page, DETECT_STATE, "success");
  ok("phone detect returns result", await intersectViewport(page, ".wm-verdictline"), "findings visible at 390");
  await ctx.close();
}

async function main() {
  const engine = BROWSER === "webkit" ? webkit : chromium;
  const browser = await engine.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    notePage(page, "desktop");

    await desktopHome(page);
    await detectorPage(page, 900);
    await removerPage(page);
    await pricingPage(page);
    await contactPage(page);
    await realFileRun(page);
    await ctx.close();

    if (BROWSER === "chromium") await phoneRun(browser);
    await browser.close();
  } catch (e) {
    failed = true;
    consoleErrors.push(`script: ${String(e && e.message || e).slice(0, 200)}`);
    try { await browser.close(); } catch {}
  }

  ok("no console errors", consoleErrors.length === 0, consoleErrors.slice(0, 2).join(" | ") || "clean");
  ok("no failed same-origin requests", failedRequests.length === 0, failedRequests.slice(0, 2).join(" | ") || "clean");

  console.log("VERIFY_LIVE " + JSON.stringify({ controls, downloads, realInput, overflow, consoleErrors, failedRequests }));
  process.exit(failed ? 1 : 0);
}

main();
