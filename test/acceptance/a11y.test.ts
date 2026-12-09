import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import { runPipeline } from "../../src/pipeline.ts";

const axeSource = await readFile(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const STORIES = new URL("../../stories", import.meta.url).pathname;

interface AxeResult { violations: { id: string; impact: string; nodes: unknown[] }[]; }

test("report has zero axe-core violations (incl. colour contrast) in light and dark, approved and blocked", async () => {
  const browser = await chromium.launch();
  try {
    for (const fault of ["none", "login-broken"] as const) {
      const out = await mkdtemp(join(tmpdir(), "signoff-a11y-"));
      await runPipeline({ storiesPath: STORIES, outDir: out, fixtureFault: fault });
      for (const theme of ["light", "dark"] as const) {
        const ctx = await browser.newContext({ colorScheme: theme });
        const page = await ctx.newPage();
        await page.goto(`file://${out}/report.html`);
        await page.getByRole("button", { name: "Settings" }).click();
        await page.getByLabel(theme === "dark" ? "Dark" : "Light").check();
        assert.equal(await page.locator("html").getAttribute("data-theme"), theme);
        await page.evaluate(axeSource);
        const r = (await page.evaluate("axe.run(document, {runOnly:['wcag2a','wcag2aa','wcag21aa','best-practice']})")) as AxeResult;
        console.log(`axe ${fault}/${theme}: violations=${r.violations.length} ${r.violations.map((v) => v.id).join(",")}`);
        assert.deepEqual(r.violations.map((v) => `${v.id}(${v.impact})`), []);
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }
});

test("theme choice persists across reloads and Escape closes the panel", async () => {
  const out = await mkdtemp(join(tmpdir(), "signoff-theme-"));
  await runPipeline({ storiesPath: STORIES, outDir: out, fixtureFault: "none" });
  const browser = await chromium.launch();
  try {
    const page = await (await browser.newContext({ colorScheme: "light" })).newPage();
    await page.goto(`file://${out}/report.html`);
    assert.equal(await page.locator("html").getAttribute("data-theme"), "system");
    await page.getByRole("button", { name: "Settings" }).click();
    await page.getByLabel("Dark").check();
    await page.keyboard.press("Escape");
    assert.equal(await page.getByRole("button", { name: "Settings" }).getAttribute("aria-expanded"), "false");
    await page.reload();
    assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  } finally {
    await browser.close();
  }
});
