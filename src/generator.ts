import { createHash } from "node:crypto";
import { compileStep } from "./steps.ts";
import type { Ambiguity, Diagnostic, ExecutableStep, Story, TestCase } from "./types.ts";

export function fingerprint(parts: string[]): string {
  return createHash("sha256").update(parts.join("\n")).digest("hex").slice(0, 8);
}

/** One case per criterion, plus one synthetic case per parse diagnostic. Pure and deterministic. */
export function generateCases(stories: Story[], diagnostics: Diagnostic[] = []): TestCase[] {
  const cases: TestCase[] = [];

  for (const story of stories) {
    for (const c of story.criteria) {
      const steps: ExecutableStep[] = [];
      const ambiguities: Ambiguity[] = [];

      if (c.steps.length === 0) {
        ambiguities.push({ reason: "NO_STEPS", line: c.line, detail: `${c.id} has no Given/When/Then steps.` });
      }
      for (const raw of c.steps) {
        const r = compileStep(raw);
        if (r.ok) steps.push(r.step);
        else ambiguities.push(r.ambiguity);
      }
      if (c.steps.length > 0) {
        if (!c.steps.some((s) => s.keyword === "Then")) {
          ambiguities.push({
            reason: "NO_OUTCOME_ASSERTION", line: c.line,
            detail: `${c.id} has no "Then" step, so nothing is checked. A criterion without an outcome would pass for free.`,
          });
        }
        const firstThen = c.steps.findIndex((s) => s.keyword === "Then");
        const hasSetup = c.steps.some((s) => s.keyword === "Given" || s.keyword === "When");
        if (firstThen >= 0 && !hasSetup) {
          ambiguities.push({
            reason: "MISSING_PRECONDITION", line: c.line,
            detail: `${c.id} asserts an outcome but never opens a page (no Given/When).`,
          });
        }
      }
      cases.push({
        id: `TC-${story.id}-${c.id}`,
        storyId: story.id,
        storyTitle: story.title,
        criterionId: c.id,
        criterion: c.title,
        fingerprint: fingerprint(c.steps.map((s) => `${s.keyword} ${s.text}`)),
        steps,
        ambiguities,
      });
    }
  }

  for (const d of diagnostics) {
    // Duplicates are reported on the real cases already; others become blocking cases.
    cases.push({
      id: `TC-${d.storyId}-${d.code}`,
      storyId: d.storyId,
      storyTitle: d.message,
      criterionId: d.code,
      criterion: d.message,
      fingerprint: fingerprint([d.code, d.message]),
      steps: [],
      ambiguities: [{ reason: "NO_STEPS", line: 0, detail: d.message }],
      synthetic: d.code,
    });
  }

  // Duplicate IDs would overwrite each other's evidence: rename and flag them.
  const seen = new Map<string, number>();
  for (const c of cases) {
    const n = (seen.get(c.id) ?? 0) + 1;
    seen.set(c.id, n);
    if (n > 1) {
      c.id = `${c.id}-DUP${n}`;
      c.ambiguities.push({
        reason: "NO_STEPS", line: 0,
        detail: `Duplicate ID: ${c.storyId}/${c.criterionId} was already defined. Rename it.`,
      });
    }
  }

  // Stable order: by ID. Same input gives the same file bytes.
  return cases.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
