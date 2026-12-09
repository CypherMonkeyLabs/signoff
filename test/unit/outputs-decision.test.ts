import { test } from "node:test";
import assert from "node:assert/strict";
import { safeCell, traceabilityCsv, notionCsv } from "../../src/outputs/csv.ts";
import { reportHtml } from "../../src/outputs/html.ts";
import { decide } from "../../src/decision.ts";
import { assertNoTargetOverride, isAllowedRequest, RefusedTargetError } from "../../src/guard.ts";
import { parseArgs } from "../../src/cli.ts";
import type { CaseResult, Result } from "../../src/types.ts";

function res(id: string, result: Result, over: Partial<CaseResult> = {}, title = "Title"): CaseResult {
  return {
    case: { id, storyId: "US-1", storyTitle: title, criterionId: "AC1", criterion: "crit", fingerprint: "ab", steps: [], ambiguities: [] },
    result, evidence: `evidence/${id}.png`, evidenceKind: "screenshot", evidenceSha256: "h1", steps: [], notes: result === "PASS" ? "" : "why", durationMs: 1,
    ...over,
  };
}
const goodHash = async () => "h1";

test("CSV: formula-looking cells are neutralised and quoting is RFC 4180", () => {
  assert.equal(safeCell("=HYPERLINK(\"x\")"), "\"'=HYPERLINK(\"\"x\"\")\"");
  assert.equal(safeCell("+1"), "'+1");
  assert.equal(safeCell("a,b"), '"a,b"');
  assert.equal(safeCell("plain"), "plain");
});

test("CSV: no empty evidence cell, Notion export has a Name column", () => {
  const csv = traceabilityCsv([res("TC-1", "PASS"), res("TC-2", "FAIL")]);
  const rows = csv.trim().split("\n").slice(1);
  for (const r of rows) assert.ok((r.split(",")[5] ?? "").length > 0);
  assert.ok(notionCsv([res("TC-1", "PASS")]).startsWith("Name,"));
});

test("decision: APPROVED only when all pass with intact evidence", async () => {
  const so = await decide([res("A", "PASS"), res("B", "PASS")], "/x", goodHash);
  assert.equal(so.decision, "APPROVED");
  assert.deepEqual(so.totals, { cases: 2, pass: 2, fail: 0, ambiguous: 0 });
});

test("decision: zero cases is BLOCKED, never vacuously approved", async () => {
  const so = await decide([], "/x", goodHash);
  assert.equal(so.decision, "BLOCKED");
  assert.equal(so.blockers[0]?.kind, "NO_CASES");
});

test("decision: a failing case blocks and names the story", async () => {
  const so = await decide([res("A", "PASS"), res("B", "FAIL")], "/x", goodHash);
  assert.equal(so.decision, "BLOCKED");
  assert.equal(so.blockers[0]?.storyId, "US-1");
});

test("decision: ambiguous criteria block", async () => {
  assert.equal((await decide([res("A", "AMBIGUOUS")], "/x", goodHash)).decision, "BLOCKED");
});

test("decision: missing, empty or tampered evidence blocks even if the case passed", async () => {
  const missing = await decide([res("A", "PASS")], "/x", async () => null);
  assert.equal(missing.decision, "BLOCKED");
  assert.equal(missing.blockers[0]?.kind, "EVIDENCE_MISSING");
  const tampered = await decide([res("A", "PASS")], "/x", async () => "different");
  assert.match(tampered.blockers[0]!.message, /hash mismatch/);
});

test("guard: URL override flags are refused; only the fixture origin is allowed", () => {
  for (const f of ["url", "base-url", "target", "host"]) {
    assert.throws(() => assertNoTargetOverride({ [f]: "http://example.com" }), RefusedTargetError);
  }
  assert.doesNotThrow(() => assertNoTargetOverride({ out: "x" }));
  const o = "http://127.0.0.1:5000";
  assert.equal(isAllowedRequest("http://127.0.0.1:5000/login", o), true);
  for (const u of ["http://127.0.0.1:5001/", "https://example.com/", "http://127.0.0.1.evil.test/", "file:///etc/passwd", "not a url"]) {
    assert.equal(isAllowedRequest(u, o), false, u);
  }
});

test("report: untrusted text is escaped, settings panel and a11y landmarks exist", () => {
  const html = reportHtml([res("TC-1", "PASS", {}, "<script>alert(1)</script>"), res("TC-2", "FAIL", { notes: "<img src=x onerror=alert(1)>" })],
    { decision: "BLOCKED", blockers: [{ storyId: "US-1", caseId: "TC-2", kind: "FAIL", message: "<b>x</b>" }], totals: { cases: 2, pass: 1, fail: 1, ambiguous: 0 } }, "none");
  assert.ok(!html.includes("<script>alert(1)"));
  assert.ok(!html.includes("<img src=x onerror"));
  for (const needle of ['name="theme" value="light"', 'name="theme" value="dark"', 'value="system"', 'aria-expanded="false"', 'class="skip"', "<main", "<caption>", 'scope="col"', 'lang="en"', "prefers-color-scheme", "prefers-reduced-motion", "focus-visible"]) {
    assert.ok(html.includes(needle), needle);
  }
  assert.ok(html.includes("✕") && html.includes("Fail"), "status is not colour-only");
});

test("cli args: key=value, flags, positionals", () => {
  const a = parseArgs(["run", "stories", "--out", "o", "--fault=login-broken", "--json"]);
  assert.deepEqual(a.positional, ["run", "stories"]);
  assert.deepEqual(a.flags, { out: "o", fault: "login-broken", json: true });
});
