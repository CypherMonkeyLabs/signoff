import type { CaseResult } from "../types.ts";

/**
 * CSV safe for Excel, Google Sheets and Notion import.
 * Cells that start with = + - @ or a tab/CR are prefixed with an apostrophe-free
 * guard (a leading single quote is shown literally by Sheets), so a story title
 * like "=HYPERLINK(...)" is never evaluated as a formula.
 */
export function safeCell(v: string): string {
  const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const row = (cells: string[]): string => cells.map(safeCell).join(",");

export const TRACE_HEADER = ["story_id", "story_title", "case_id", "criterion", "result", "evidence", "evidence_sha256", "notes"];

export function traceabilityCsv(results: CaseResult[]): string {
  const lines = [row(TRACE_HEADER)];
  for (const r of results) {
    lines.push(row([
      r.case.storyId, r.case.storyTitle, r.case.id, r.case.criterion, r.result,
      r.evidence, r.evidenceSha256, r.notes,
    ]));
  }
  return lines.join("\n") + "\n";
}

/** Same data with a "Name" title column first: Notion uses it as the page title on CSV import. */
export function notionCsv(results: CaseResult[]): string {
  const lines = [row(["Name", "Story", "Criterion", "Result", "Evidence", "Notes"])];
  for (const r of results) {
    lines.push(row([r.case.id, `${r.case.storyId}: ${r.case.storyTitle}`, r.case.criterion, r.result, r.evidence, r.notes]));
  }
  return lines.join("\n") + "\n";
}
