import type { Criterion, Diagnostic, Keyword, ParseResult, RawStep, Story } from "./types.ts";

/**
 * Story format (Markdown):
 *
 *   # US-101: Title
 *   ## Acceptance criteria
 *   ### AC1: Title
 *   Given ... / When ... / And ... / Then ...
 *
 * The parser never throws on bad input. It returns diagnostics instead,
 * so one broken story cannot hide the rest of the pack.
 */
const STORY_RE = /^#\s+([A-Za-z][A-Za-z0-9]*-\d+)\s*[:\-–]\s*(.+?)\s*$/;
const CRIT_RE = /^###\s+(AC\d+)\s*[:\-–]?\s*(.*?)\s*$/i;
const STEP_RE = /^\s*(?:[-*]\s+)?(Given|When|Then|And|But)\s+(.*\S)\s*$/i;

function cap(k: string): string {
  return k.charAt(0).toUpperCase() + k.slice(1).toLowerCase();
}

export function slugFromSource(source: string): string {
  const base = source.replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, "");
  return "FILE-" + (base.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toUpperCase() || "UNNAMED");
}

export function parseStories(markdown: string, source: string): ParseResult {
  const diagnostics: Diagnostic[] = [];
  const stories: Story[] = [];
  const lines = markdown.replace(/^\uFEFF/, "").split(/\r?\n/);

  if (markdown.trim() === "") {
    diagnostics.push({
      code: "EMPTY_FILE", source, storyId: slugFromSource(source),
      message: `${source} is empty: no stories to verify.`,
    });
    return { stories, diagnostics };
  }

  let story: Story | null = null;
  let crit: Criterion | null = null;
  let last: Keyword | null = null;
  let inFence = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const n = i + 1;
    if (/^\s*```/.test(line)) { inFence = !inFence; continue; }
    if (inFence) continue;

    const s = STORY_RE.exec(line);
    if (s) {
      story = { id: (s[1] as string).toUpperCase(), title: s[2] as string, source, criteria: [] };
      stories.push(story);
      crit = null; last = null;
      continue;
    }
    const c = CRIT_RE.exec(line);
    if (c && story) {
      crit = { id: (c[1] as string).toUpperCase(), title: c[2] || (c[1] as string), steps: [], line: n };
      story.criteria.push(crit);
      last = null;
      continue;
    }
    const st = STEP_RE.exec(line);
    if (st && crit) {
      const word = cap(st[1] as string);
      const kw: Keyword = word === "And" || word === "But" ? (last ?? "Given") : (word as Keyword);
      last = kw;
      const step: RawStep = { keyword: kw, text: (st[2] as string).trim(), line: n };
      crit.steps.push(step);
    }
  }

  if (stories.length === 0) {
    diagnostics.push({
      code: "NO_STORY_HEADING", source, storyId: slugFromSource(source),
      message: `${source} has no story heading like "# US-101: Title".`,
    });
    return { stories, diagnostics };
  }

  const seen = new Set<string>();
  for (const st of stories) {
    if (seen.has(st.id)) {
      diagnostics.push({
        code: "DUPLICATE_STORY_ID", source, storyId: st.id,
        message: `Story ID ${st.id} appears more than once in ${source}.`,
      });
    }
    seen.add(st.id);
    if (st.criteria.length === 0) {
      diagnostics.push({
        code: "NO_CRITERIA", source, storyId: st.id,
        message: `${st.id} has no acceptance criteria ("### AC1: ...").`,
      });
    }
    const cseen = new Set<string>();
    for (const cr of st.criteria) {
      if (cseen.has(cr.id)) {
        diagnostics.push({
          code: "DUPLICATE_CRITERION_ID", source, storyId: st.id,
          message: `${st.id} repeats criterion ${cr.id}.`,
        });
      }
      cseen.add(cr.id);
    }
  }
  return { stories, diagnostics };
}
