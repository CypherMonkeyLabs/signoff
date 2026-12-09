import type { Action, Ambiguity, ExecutableStep, PageName, RawStep } from "./types.ts";

/**
 * Closed step vocabulary. Deterministic: a step either matches one pattern
 * exactly or is reported as ambiguous. There is no model and no guessing.
 * No pattern can carry a URL, which is how the runner stays on the fixture.
 */
export const PAGES: readonly PageName[] = ["login", "contact", "welcome", "thanks"];

/** Words that make a criterion untestable as written. */
export const VAGUE_WORDS: readonly string[] = [
  "quickly", "fast", "slow", "easily", "easy", "user-friendly", "intuitive", "properly",
  "appropriate", "appropriately", "correctly", "nice", "good", "bad", "reasonable",
  "seamless", "seamlessly", "as expected", "etc", "and so on", "some", "several", "robust",
];

const Q = `"([^"\\n]{1,200})"`;

interface Pattern {
  re: RegExp;
  keywords: readonly string[];
  build(m: RegExpExecArray): Action | null;
}

function page(v: string | undefined): PageName | null {
  const p = (v ?? "").toLowerCase() as PageName;
  return PAGES.includes(p) ? p : null;
}

const PATTERNS: readonly Pattern[] = [
  {
    re: new RegExp(`^I (?:am on|open) the ${Q} page$`, "i"),
    keywords: ["Given", "When"],
    build: (m) => { const p = page(m[1]); return p ? { kind: "open", page: p } : null; },
  },
  {
    re: new RegExp(`^I enter ${Q} in the ${Q} field$`, "i"),
    keywords: ["Given", "When"],
    build: (m) => ({ kind: "fill", value: m[1] as string, label: m[2] as string }),
  },
  {
    re: new RegExp(`^I click the ${Q} button$`, "i"),
    keywords: ["When"],
    build: (m) => ({ kind: "click", button: m[1] as string }),
  },
  {
    re: new RegExp(`^I see the text ${Q}$`, "i"),
    keywords: ["Then"],
    build: (m) => ({ kind: "seeText", text: m[1] as string }),
  },
  {
    re: new RegExp(`^I do not see the text ${Q}$`, "i"),
    keywords: ["Then"],
    build: (m) => ({ kind: "notSeeText", text: m[1] as string }),
  },
  {
    re: new RegExp(`^I am on the ${Q} page$`, "i"),
    keywords: ["Then"],
    build: (m) => { const p = page(m[1]); return p ? { kind: "onPage", page: p } : null; },
  },
];

export function vagueWordIn(text: string): string | null {
  const lower = ` ${text.toLowerCase().replace(/"[^"]*"/g, " ")} `;
  for (const w of VAGUE_WORDS) {
    if (new RegExp(`[^a-z-]${w.replace(/[-]/g, "\\-")}[^a-z-]`).test(lower)) return w;
  }
  return null;
}

export type CompileResult = { ok: true; step: ExecutableStep } | { ok: false; ambiguity: Ambiguity };

export function compileStep(raw: RawStep): CompileResult {
  const vague = vagueWordIn(raw.text);
  if (vague) {
    return {
      ok: false,
      ambiguity: {
        reason: "VAGUE_WORDING", line: raw.line,
        detail: `"${raw.text}" uses the untestable word "${vague}". Say what is observed.`,
      },
    };
  }
  for (const p of PATTERNS) {
    const m = p.re.exec(raw.text);
    if (!m) continue;
    if (!p.keywords.includes(raw.keyword)) continue;
    const action = p.build(m);
    if (action) return { ok: true, step: { raw, action } };
    return {
      ok: false,
      ambiguity: {
        reason: "STEP_NOT_IN_VOCABULARY", line: raw.line,
        detail: `"${raw.text}" names a page that is not part of the fixture (${PAGES.join(", ")}).`,
      },
    };
  }
  return {
    ok: false,
    ambiguity: {
      reason: "STEP_NOT_IN_VOCABULARY", line: raw.line,
      detail: `"${raw.keyword} ${raw.text}" does not match a supported step. See skills/signoff/SKILL.md for the vocabulary.`,
    },
  };
}
