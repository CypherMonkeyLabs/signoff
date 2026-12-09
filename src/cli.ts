#!/usr/bin/env node
import { resolve } from "node:path";
import { assertNoTargetOverride, RefusedTargetError } from "./guard.ts";
import { loadStories, planCases, runPipeline, UsageError } from "./pipeline.ts";
import { FIXTURE_FAULTS, type FixtureFault } from "./types.ts";

/**
 * Exit codes (stable, so agents and CI can branch on them):
 *   0 APPROVED   1 BLOCKED   2 usage error or refused target   3 runtime failure
 */
const HELP = `SignOff (LAB): user stories to test evidence and a sign-off matrix.

Usage:
  signoff run <stories-dir-or-file> [--out DIR] [--fault none|login-broken|form-broken] [--json]
  signoff generate <stories-dir-or-file>        Print test cases as JSON. No browser.

Exit codes: 0 APPROVED, 1 BLOCKED, 2 usage error or refused target, 3 runtime failure.
v1 only runs against the bundled fixture app. --url and similar options are refused.
`;

export function parseArgs(argv: string[]): { positional: string[]; flags: Record<string, string | boolean> } {
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] as string;
    if (a.startsWith("--")) {
      const eq = a.indexOf("=");
      if (eq > 0) { flags[a.slice(2, eq).toLowerCase()] = a.slice(eq + 1); continue; }
      const key = a.slice(2).toLowerCase();
      const next = argv[i + 1];
      if (key !== "json" && next !== undefined && !next.startsWith("--")) { flags[key] = next; i++; }
      else flags[key] = true;
    } else positional.push(a);
  }
  return { positional, flags };
}

process.stdout.on("error", (e: NodeJS.ErrnoException) => { if (e.code !== "EPIPE") throw e; });

async function main(argv: string[]): Promise<number> {
  const { positional, flags } = parseArgs(argv);
  const [cmd, path] = positional;
  if (!cmd || cmd === "help" || flags["help"]) { process.stdout.write(HELP); return cmd ? 0 : 2; }

  try {
    assertNoTargetOverride(flags);
    if (cmd !== "run" && cmd !== "generate") throw new UsageError(`Unknown command "${cmd}".\n\n${HELP}`);
    if (!path) throw new UsageError("Missing <stories-dir-or-file>.");

    if (cmd === "generate") {
      const { stories, diagnostics } = await loadStories(path);
      process.stdout.write(JSON.stringify(planCases(stories, diagnostics), null, 2) + "\n");
      return 0;
    }

    const fault = String(flags["fault"] ?? "none") as FixtureFault;
    if (!FIXTURE_FAULTS.includes(fault)) throw new UsageError(`--fault must be one of: ${FIXTURE_FAULTS.join(", ")}.`);
    const outDir = resolve(String(flags["out"] ?? "signoff-out"));
    const { results, signoff } = await runPipeline({ storiesPath: path, outDir, fixtureFault: fault });

    if (flags["json"]) {
      process.stdout.write(JSON.stringify({
        decision: signoff.decision, totals: signoff.totals, blockers: signoff.blockers, outDir,
        report: `${outDir}/report.html`, traceability: `${outDir}/traceability.csv`,
      }, null, 2) + "\n");
    } else {
      process.stdout.write(`SignOff decision: ${signoff.decision}\n`);
      process.stdout.write(`Cases: ${signoff.totals.cases} | pass ${signoff.totals.pass} | fail ${signoff.totals.fail} | needs clarification ${signoff.totals.ambiguous}\n`);
      for (const r of results) process.stdout.write(`  ${r.result.padEnd(9)} ${r.case.id}  ${r.evidence}\n`);
      for (const b of signoff.blockers) process.stdout.write(`BLOCKER ${b.storyId} ${b.caseId} [${b.kind}] ${b.message}\n`);
      process.stdout.write(`Report: ${outDir}/report.html\n`);
    }
    return signoff.decision === "APPROVED" ? 0 : 1;
  } catch (e) {
    if (e instanceof RefusedTargetError || e instanceof UsageError) {
      process.stderr.write(`${e.message}\n`);
      return 2;
    }
    process.stderr.write(`Runtime failure: ${e instanceof Error ? e.message : String(e)}\n`);
    return 3;
  }
}

if (import.meta.url === new URL(`file://${process.argv[1]}`).href || process.argv[1]?.endsWith("cli.ts")) {
  process.exitCode = await main(process.argv.slice(2));
}
