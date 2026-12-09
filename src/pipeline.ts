import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { decide } from "./decision.ts";
import { generateCases } from "./generator.ts";
import { notionCsv, traceabilityCsv } from "./outputs/csv.ts";
import { reportHtml } from "./outputs/html.ts";
import { signoffMarkdown } from "./outputs/markdown.ts";
import { parseStories } from "./parser.ts";
import { PlaywrightRunner } from "./runner.ts";
import type { CaseRunner, Diagnostic, FixtureFault, SignOff, Story, TestCase, CaseResult } from "./types.ts";

export class UsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UsageError";
  }
}

export async function loadStories(path: string): Promise<{ stories: Story[]; diagnostics: Diagnostic[]; files: string[] }> {
  let info;
  try {
    info = await stat(path);
  } catch {
    throw new UsageError(`Stories path not found: ${path}`);
  }
  const files = info.isDirectory()
    ? (await readdir(path)).filter((f) => f.toLowerCase().endsWith(".md")).sort().map((f) => join(path, f))
    : [path];
  const stories: Story[] = [];
  const diagnostics: Diagnostic[] = [];
  for (const f of files) {
    const r = parseStories(await readFile(f, "utf8"), basename(f));
    stories.push(...r.stories);
    diagnostics.push(...r.diagnostics);
  }
  // Duplicate story IDs across files get a diagnostic too.
  const seen = new Map<string, string>();
  for (const s of stories) {
    const prev = seen.get(s.id);
    if (prev && prev !== s.source) {
      diagnostics.push({ code: "DUPLICATE_STORY_ID", source: s.source, storyId: s.id, message: `Story ID ${s.id} is defined in both ${prev} and ${s.source}.` });
    }
    seen.set(s.id, s.source);
  }
  return { stories, diagnostics, files };
}

export function planCases(stories: Story[], diagnostics: Diagnostic[]): TestCase[] {
  return generateCases(stories, diagnostics);
}

export interface PipelineOptions {
  storiesPath: string;
  outDir: string;
  fixtureFault: FixtureFault;
  runner?: CaseRunner;
}

export interface PipelineResult {
  cases: TestCase[];
  results: CaseResult[];
  signoff: SignOff;
}

export async function runPipeline(opts: PipelineOptions): Promise<PipelineResult> {
  const { stories, diagnostics } = await loadStories(opts.storiesPath);
  const cases = planCases(stories, diagnostics);
  await mkdir(opts.outDir, { recursive: true });
  const runner = opts.runner ?? new PlaywrightRunner();
  const results = cases.length === 0 ? [] : await runner.run(cases, { outDir: opts.outDir, fixtureFault: opts.fixtureFault });
  const signoff = await decide(results, opts.outDir);

  await writeFile(join(opts.outDir, "traceability.csv"), traceabilityCsv(results), "utf8");
  await writeFile(join(opts.outDir, "notion-import.csv"), notionCsv(results), "utf8");
  await writeFile(join(opts.outDir, "signoff.md"), signoffMarkdown(results, signoff, opts.fixtureFault), "utf8");
  await writeFile(join(opts.outDir, "report.html"), reportHtml(results, signoff, opts.fixtureFault), "utf8");
  await writeFile(
    join(opts.outDir, "results.json"),
    JSON.stringify({
      decision: signoff.decision, totals: signoff.totals, blockers: signoff.blockers, fixtureFault: opts.fixtureFault,
      cases: results.map((r) => ({
        id: r.case.id, story: r.case.storyId, criterion: r.case.criterion, fingerprint: r.case.fingerprint,
        result: r.result, evidence: r.evidence, evidenceSha256: r.evidenceSha256, notes: r.notes,
      })),
    }, null, 2) + "\n",
    "utf8",
  );
  return { cases, results, signoff };
}
