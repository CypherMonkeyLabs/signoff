import { join } from "node:path";
import { fileSha256 } from "./runner.ts";
import type { Blocker, CaseResult, SignOff } from "./types.ts";

/**
 * APPROVED only if: at least one case exists, every case PASSED, and every
 * case's evidence file exists, is non-empty and still matches its recorded hash.
 * Anything else is BLOCKED, with the reasons listed.
 */
export async function decide(
  results: CaseResult[],
  outDir: string,
  hashOf: (path: string) => Promise<string | null> = fileSha256,
): Promise<SignOff> {
  const blockers: Blocker[] = [];
  const totals = { cases: results.length, pass: 0, fail: 0, ambiguous: 0 };

  if (results.length === 0) {
    blockers.push({ storyId: "-", caseId: "-", kind: "NO_CASES", message: "No test cases were produced, so there is nothing to approve." });
  }
  for (const r of results) {
    if (r.result === "PASS") totals.pass++;
    else if (r.result === "FAIL") totals.fail++;
    else totals.ambiguous++;

    if (r.result === "FAIL") {
      blockers.push({ storyId: r.case.storyId, caseId: r.case.id, kind: "FAIL", message: r.notes || "Case failed." });
    } else if (r.result === "AMBIGUOUS") {
      blockers.push({ storyId: r.case.storyId, caseId: r.case.id, kind: "AMBIGUOUS", message: r.notes || "Criterion needs clarification." });
    }
    const actual = await hashOf(join(outDir, r.evidence));
    if (actual === null || actual !== r.evidenceSha256) {
      blockers.push({
        storyId: r.case.storyId, caseId: r.case.id, kind: "EVIDENCE_MISSING",
        message: actual === null ? `Evidence file ${r.evidence} is missing or empty.` : `Evidence file ${r.evidence} changed after the run (hash mismatch).`,
      });
    }
  }
  return { decision: blockers.length === 0 ? "APPROVED" : "BLOCKED", blockers, totals };
}
