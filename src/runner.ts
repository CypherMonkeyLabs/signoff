import { createHash } from "node:crypto";
import { mkdir, rm, writeFile, readFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { startFixture } from "./fixture/app.ts";
import { isAllowedRequest } from "./guard.ts";
import type { Action, CaseResult, CaseRunner, RunContext, StepOutcome, TestCase } from "./types.ts";

const STEP_TIMEOUT_MS = 3000;

export function describeAction(a: Action): string {
  switch (a.kind) {
    case "open": return `open the ${a.page} page`;
    case "fill": return `enter "${a.value}" in the "${a.label}" field`;
    case "click": return `click the "${a.button}" button`;
    case "seeText": return `see the text "${a.text}"`;
    case "notSeeText": return `do not see the text "${a.text}"`;
    case "onPage": return `be on the ${a.page} page`;
  }
}

async function visibleMatches(page: Page, text: string): Promise<number> {
  const loc = page.getByText(text);
  const all = await loc.all();
  let n = 0;
  for (const l of all) if (await l.isVisible()) n++;
  return n;
}

async function poll(fn: () => Promise<boolean>, ms: number): Promise<boolean> {
  const end = Date.now() + ms;
  do {
    if (await fn()) return true;
    await new Promise((r) => setTimeout(r, 100));
  } while (Date.now() < end);
  return false;
}

async function perform(page: Page, origin: string, a: Action): Promise<void> {
  switch (a.kind) {
    case "open":
      await page.goto(`${origin}/${a.page}`, { timeout: STEP_TIMEOUT_MS });
      return;
    case "fill":
      try {
        await page.getByLabel(a.label, { exact: true }).fill(a.value, { timeout: STEP_TIMEOUT_MS });
      } catch {
        throw new Error(`Could not find an editable field labelled "${a.label}" within ${STEP_TIMEOUT_MS / 1000}s.`);
      }
      return;
    case "click":
      try {
        await page.getByRole("button", { name: a.button, exact: true }).click({ timeout: STEP_TIMEOUT_MS });
      } catch {
        throw new Error(`Could not find a button named "${a.button}" within ${STEP_TIMEOUT_MS / 1000}s.`);
      }
      await page.waitForLoadState("load", { timeout: STEP_TIMEOUT_MS });
      return;
    case "seeText": {
      const ok = await poll(async () => (await visibleMatches(page, a.text)) > 0, STEP_TIMEOUT_MS);
      if (!ok) throw new Error(`Expected visible text "${a.text}" but it was not on the page.`);
      return;
    }
    case "notSeeText": {
      await page.waitForLoadState("load", { timeout: STEP_TIMEOUT_MS });
      const n = await visibleMatches(page, a.text);
      if (n > 0) throw new Error(`Expected no visible text "${a.text}" but found ${n} match(es).`);
      return;
    }
    case "onPage": {
      const ok = await poll(async () => new URL(page.url()).pathname === `/${a.page}`, STEP_TIMEOUT_MS);
      if (!ok) throw new Error(`Expected to be on /${a.page} but the URL is ${new URL(page.url()).pathname}.`);
      return;
    }
  }
}

export const sha256 = (b: Uint8Array): string => createHash("sha256").update(b).digest("hex");

async function writeNote(outDir: string, c: TestCase, lines: string[]): Promise<{ rel: string; sha: string }> {
  const rel = `evidence/${c.id}.txt`;
  const body = [`Case: ${c.id}`, `Story: ${c.storyId}`, `Criterion: ${c.criterionId}`, "Status: NOT EXECUTED", ...lines, ""].join("\n");
  await writeFile(join(outDir, rel), body, "utf8");
  return { rel, sha: sha256(Buffer.from(body, "utf8")) };
}

export class PlaywrightRunner implements CaseRunner {
  async run(cases: TestCase[], ctx: RunContext): Promise<CaseResult[]> {
    // Fresh evidence folder every run: no stale or forged files can be reused.
    await rm(join(ctx.outDir, "evidence"), { recursive: true, force: true });
    await mkdir(join(ctx.outDir, "evidence"), { recursive: true });

    const results: CaseResult[] = [];
    const executable = cases.filter((c) => c.ambiguities.length === 0);
    const fixture = executable.length > 0 ? await startFixture(ctx.fixtureFault) : null;
    const browser = fixture ? await chromium.launch() : null;

    try {
      for (const c of cases) {
        const t0 = Date.now();
        if (c.ambiguities.length > 0 || !fixture || !browser) {
          const note = await writeNote(ctx.outDir, c, c.ambiguities.map((a) => `- ${a.reason} (line ${a.line}): ${a.detail}`));
          results.push({
            case: c, result: "AMBIGUOUS", evidence: note.rel, evidenceKind: "note", evidenceSha256: note.sha,
            steps: [], notes: c.ambiguities.map((a) => a.detail).join(" | "), durationMs: Date.now() - t0,
          });
          continue;
        }

        const context = await browser.newContext({ viewport: { width: 900, height: 640 } });
        const violations: string[] = [];
        await context.route("**/*", (route) => {
          const u = route.request().url();
          if (isAllowedRequest(u, fixture.origin)) return route.continue();
          violations.push(u);
          return route.abort("blockedbyclient");
        });
        const page = await context.newPage();
        const steps: StepOutcome[] = [];
        let failure = "";
        for (const s of c.steps) {
          const label = `${s.raw.keyword} ${describeAction(s.action)}`;
          try {
            await perform(page, fixture.origin, s.action);
            steps.push({ step: label, ok: true });
          } catch (e) {
            const msg = (e instanceof Error ? e.message : String(e)).split("\n")[0] ?? "error";
            steps.push({ step: label, ok: false, error: msg });
            failure = msg;
            break;
          }
        }
        if (violations.length > 0) failure = failure || `Blocked off-fixture request: ${violations[0]}`;
        const result = failure ? "FAIL" : "PASS";

        const rel = `evidence/${c.id}.png`;
        let png: Buffer | null = null;
        try {
          png = await page.screenshot({ path: join(ctx.outDir, rel), fullPage: true });
        } catch { /* fall through to a note */ }
        await context.close();

        if (png && png.length > 0) {
          results.push({
            case: c, result, evidence: rel, evidenceKind: "screenshot", evidenceSha256: sha256(png),
            steps, notes: failure, durationMs: Date.now() - t0,
          });
        } else {
          const note = await writeNote(ctx.outDir, c, ["Screenshot capture failed.", failure]);
          results.push({
            case: c, result: "FAIL", evidence: note.rel, evidenceKind: "note", evidenceSha256: note.sha,
            steps, notes: failure || "Screenshot capture failed.", durationMs: Date.now() - t0,
          });
        }
      }
    } finally {
      await browser?.close();
      await fixture?.close();
    }
    return results;
  }
}

export async function fileSha256(path: string): Promise<string | null> {
  try {
    const b = await readFile(path);
    return b.length === 0 ? null : sha256(b);
  } catch {
    return null;
  }
}
