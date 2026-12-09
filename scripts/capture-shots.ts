// Captures screenshots of the sample reports into docs/shots (used in the README).
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const root = new URL("..", import.meta.url).pathname;
const out = `${root}docs/shots`;
await mkdir(out, { recursive: true });
const browser = await chromium.launch();
async function shot(sample: string, scheme: "light" | "dark", name: string, panel = false): Promise<void> {
  const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 1100, height: 820 } });
  const page = await ctx.newPage();
  await page.goto(`file://${root}samples/${sample}/report.html`);
  if (panel) await page.getByRole("button", { name: "Settings" }).click();
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: !panel });
  await ctx.close();
}
await shot("healthy", "light", "report-approved-light");
await shot("blocked", "dark", "report-blocked-dark");
await shot("blocked", "light", "report-settings-panel", true);
await browser.close();
