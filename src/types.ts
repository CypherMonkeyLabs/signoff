/** Shared, dependency-free types. Every module talks through these interfaces. */

export type Keyword = "Given" | "When" | "Then";

export interface RawStep {
  /** Effective keyword: "And"/"But" inherit the previous keyword. */
  keyword: Keyword;
  /** Text after the keyword, trimmed. */
  text: string;
  line: number;
}

export interface Criterion {
  /** e.g. "AC1" */
  id: string;
  title: string;
  steps: RawStep[];
  line: number;
}

export interface Story {
  /** e.g. "US-101" */
  id: string;
  title: string;
  source: string;
  criteria: Criterion[];
}

export type DiagnosticCode =
  | "EMPTY_FILE"
  | "NO_STORY_HEADING"
  | "NO_CRITERIA"
  | "EMPTY_CRITERION"
  | "DUPLICATE_STORY_ID"
  | "DUPLICATE_CRITERION_ID";

export interface Diagnostic {
  code: DiagnosticCode;
  source: string;
  storyId: string;
  message: string;
}

export interface ParseResult {
  stories: Story[];
  diagnostics: Diagnostic[];
}

/** Fixture pages the runner may open. Anything else is refused. */
export type PageName = "login" | "contact" | "welcome" | "thanks";

/** A compiled, executable step. Closed union: no step can carry a URL. */
export type Action =
  | { kind: "open"; page: PageName }
  | { kind: "fill"; label: string; value: string }
  | { kind: "click"; button: string }
  | { kind: "seeText"; text: string }
  | { kind: "notSeeText"; text: string }
  | { kind: "onPage"; page: PageName };

export interface ExecutableStep {
  raw: RawStep;
  action: Action;
}

export type AmbiguityReason =
  | "STEP_NOT_IN_VOCABULARY"
  | "VAGUE_WORDING"
  | "NO_OUTCOME_ASSERTION"
  | "NO_STEPS"
  | "MISSING_PRECONDITION";

export interface Ambiguity {
  reason: AmbiguityReason;
  line: number;
  detail: string;
}

export interface TestCase {
  /** Stable: TC-<storyId>-<criterionId>. Same input, same ID. */
  id: string;
  storyId: string;
  storyTitle: string;
  criterionId: string;
  criterion: string;
  /** Hash of the criterion text, so drift is visible across runs. */
  fingerprint: string;
  steps: ExecutableStep[];
  /** Non-empty means the case cannot be executed and needs a human. */
  ambiguities: Ambiguity[];
  /** Set for diagnostics turned into cases (e.g. a story with no criteria). */
  synthetic?: DiagnosticCode;
}

export type Result = "PASS" | "FAIL" | "AMBIGUOUS";

export interface StepOutcome {
  step: string;
  ok: boolean;
  error?: string;
}

export interface CaseResult {
  case: TestCase;
  result: Result;
  /** Path relative to the output folder, always set. */
  evidence: string;
  evidenceKind: "screenshot" | "note";
  evidenceSha256: string;
  steps: StepOutcome[];
  notes: string;
  durationMs: number;
}

export type Decision = "APPROVED" | "BLOCKED";

export interface Blocker {
  storyId: string;
  caseId: string;
  kind: "FAIL" | "AMBIGUOUS" | "EVIDENCE_MISSING" | "NO_CASES";
  message: string;
}

export interface SignOff {
  decision: Decision;
  blockers: Blocker[];
  totals: { cases: number; pass: number; fail: number; ambiguous: number };
}

/** Anything that can execute cases. The default is the Playwright runner. */
export interface CaseRunner {
  run(cases: TestCase[], ctx: RunContext): Promise<CaseResult[]>;
}

export interface RunContext {
  outDir: string;
  /** Fixture fault to inject, or "none". */
  fixtureFault: FixtureFault;
}

export type FixtureFault = "none" | "login-broken" | "form-broken";
export const FIXTURE_FAULTS: readonly FixtureFault[] = ["none", "login-broken", "form-broken"];
