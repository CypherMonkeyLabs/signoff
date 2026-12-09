import type { CaseResult, SignOff } from "../types.ts";

const cell = (s: string): string => s.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");

export function signoffMarkdown(results: CaseResult[], so: SignOff, fault: string): string {
  const t = so.totals;
  const out: string[] = [
    `# Sign-off decision: ${so.decision}`,
    "",
    "> LAB project. Fixture app and stories are invented. Not a production QA record.",
    "",
    `- Decision: **${so.decision}**`,
    `- Cases: ${t.cases} (pass ${t.pass}, fail ${t.fail}, needs clarification ${t.ambiguous})`,
    `- Fixture fault injected: ${fault}`,
    "",
  ];
  if (so.blockers.length > 0) {
    out.push("## Blockers", "");
    for (const b of so.blockers) {
      const ev = results.find((r) => r.case.id === b.caseId)?.evidence;
      out.push(`- **${b.storyId}** / ${b.caseId} (${b.kind}): ${b.message}${ev ? ` [evidence](${ev})` : ""}`);
    }
    out.push("");
  }
  out.push("## Traceability matrix", "", "| Story | Case | Criterion | Result | Evidence |", "|---|---|---|---|---|");
  for (const r of results) {
    out.push(`| ${cell(r.case.storyId)} | ${cell(r.case.id)} | ${cell(r.case.criterion)} | ${r.result} | [${cell(r.evidence)}](${r.evidence}) |`);
  }
  out.push("");
  return out.join("\n");
}
