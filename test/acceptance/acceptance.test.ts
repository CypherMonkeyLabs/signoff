import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, stat, writeFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { loadStories, planCases, runPipeline } from "../../src/pipeline.ts";
import { decide } from "../../src/decision.ts";

const run = promisify(execFile);
const STORIES = new URL("../../stories", import.meta.url).pathname;
const CLI = new URL("../../src/cli.ts", import.meta.url).pathname;
const tmp = (): Promise<string> => mkdtemp(join(tmpdir(), "signoff-"));
const exists = async (p: string): Promise<boolean> => stat(p).then((s) => s.size > 0, () => false);

async function storyFile(md: string, name = "s.md"): Promise<string> {
  const d = await tmp();
  await mkdir(d, { recursive: true });
  await writeFile(join(d, name), md);
  return d;
}

test("T1: 3 sample stories produce 3 or more test cases with stable IDs", async () => {
  const { stories, diagnostics, files } = await loadStories(STORIES);
  assert.equal(files.length, 3);
  const a = planCases(stories, diagnostics);
  const b = planCases((await loadStories(STORIES)).stories, []);
  assert.ok(a.length >= 3, `cases: ${a.length}`);
  assert.deepEqual(a.map((c) => c.id), b.map((c) => c.id));
  assert.ok(a.every((c) => /^TC-US-\d+-AC\d+$/.test(c.id)));
  console.log("T1 case IDs:", a.map((c) => c.id).join(", "));
});

test("T2: healthy fixture gives APPROVED and every row links a screenshot", async () => {
  const out = await tmp();
  const { signoff, results } = await runPipeline({ storiesPath: STORIES, outDir: out, fixtureFault: "none" });
  assert.equal(signoff.decision, "APPROVED");
  for (const r of results) {
    assert.equal(r.result, "PASS");
    assert.equal(r.evidenceKind, "screenshot");
    assert.ok(await exists(join(out, r.evidence)), r.evidence);
  }
  assert.match(await readFile(join(out, "signoff.md"), "utf8"), /Sign-off decision: APPROVED/);
  console.log(`T2 decision=${signoff.decision} totals=${JSON.stringify(signoff.totals)}`);
});

test("T3: broken fixture gives BLOCKED, failing story ID and a screenshot", async () => {
  const out = await tmp();
  const { signoff, results } = await runPipeline({ storiesPath: STORIES, outDir: out, fixtureFault: "login-broken" });
  assert.equal(signoff.decision, "BLOCKED");
  const failing = signoff.blockers.filter((b) => b.kind === "FAIL").map((b) => b.storyId);
  assert.ok(failing.includes("US-101"), failing.join());
  const row = results.find((r) => r.case.id === "TC-US-101-AC1")!;
  assert.equal(row.result, "FAIL");
  assert.equal(row.evidenceKind, "screenshot");
  assert.ok(await exists(join(out, row.evidence)));
  assert.match(await readFile(join(out, "signoff.md"), "utf8"), /US-101/);
  console.log(`T3 decision=${signoff.decision} failing=${[...new Set(failing)].join(",")} evidence=${row.evidence}`);
});

test("T3b: the form fault blocks US-102 and leaves US-101 passing", async () => {
  const out = await tmp();
  const { signoff } = await runPipeline({ storiesPath: STORIES, outDir: out, fixtureFault: "form-broken" });
  assert.equal(signoff.decision, "BLOCKED");
  const failing = new Set(signoff.blockers.filter((b) => b.kind === "FAIL").map((b) => b.storyId));
  assert.ok(failing.has("US-102") && !failing.has("US-101"), [...failing].join());
});

test("T4: traceability.csv has no empty evidence cell (healthy, broken and ambiguous runs)", async () => {
  for (const [path, fault] of [[STORIES, "none"], [STORIES, "login-broken"], [new URL("../../examples/ambiguous", import.meta.url).pathname, "none"]] as const) {
    const out = await tmp();
    await runPipeline({ storiesPath: path, outDir: out, fixtureFault: fault });
    const lines = (await readFile(join(out, "traceability.csv"), "utf8")).trim().split("\n");
    const header = lines[0]!.split(",");
    const idx = header.indexOf("evidence");
    assert.ok(lines.length > 1);
    for (const l of lines.slice(1)) assert.ok((l.split(",")[idx] ?? "").length > 0, l);
    console.log(`T4 ${fault} ${path.split("/").pop()}: ${lines.length - 1} rows, 0 empty evidence cells`);
  }
});

test("T5: arbitrary URL is refused (CLI exit 2, no outputs), fixture-only", async () => {
  const out = await tmp();
  for (const flag of ["--url", "--base-url", "--target"]) {
    const r = await run("node", [CLI, "run", STORIES, flag, "https://example.com", "--out", out]).then(
      () => ({ code: 0, stderr: "" }), (e: { code: number; stderr: string }) => ({ code: e.code, stderr: e.stderr }));
    assert.equal(r.code, 2);
    assert.match(r.stderr, /Refused/);
  }
  assert.deepEqual(await readdir(out), [], "a refused run must write nothing");
  console.log("T5 refused --url/--base-url/--target with exit 2 and wrote no files");
});

// ---- Edge cases ----
test("edge: empty story file is BLOCKED with a synthetic case and an evidence note", async () => {
  const out = await tmp();
  const { signoff, results } = await runPipeline({ storiesPath: await storyFile("   \n"), outDir: out, fixtureFault: "none" });
  assert.equal(signoff.decision, "BLOCKED");
  assert.equal(results[0]!.evidenceKind, "note");
  assert.ok(await exists(join(out, results[0]!.evidence)));
});

test("edge: empty directory is BLOCKED (no cases), never approved", async () => {
  const out = await tmp();
  const { signoff } = await runPipeline({ storiesPath: await tmp(), outDir: out, fixtureFault: "none" });
  assert.equal(signoff.decision, "BLOCKED");
  assert.equal(signoff.blockers[0]!.kind, "NO_CASES");
});

test("edge: ambiguous criteria are not executed and block sign-off", async () => {
  const out = await tmp();
  const { signoff, results } = await runPipeline({
    storiesPath: new URL("../../examples/ambiguous", import.meta.url).pathname, outDir: out, fixtureFault: "none" });
  assert.equal(signoff.decision, "BLOCKED");
  assert.ok(results.every((r) => r.result === "AMBIGUOUS" && r.evidenceKind === "note"));
});

test("edge: a mixed pack with one ambiguous criterion cannot be APPROVED", async () => {
  const md = (await readFile(join(STORIES, "US-101-sign-in.md"), "utf8")) + `\n### AC3: Weak\nGiven I am on the "login" page\nThen the page feels intuitive\n`;
  const { signoff } = await runPipeline({ storiesPath: await storyFile(md), outDir: await tmp(), fixtureFault: "none" });
  assert.equal(signoff.decision, "BLOCKED");
  assert.deepEqual(signoff.totals, { cases: 3, pass: 2, fail: 0, ambiguous: 1 });
});

test("edge: failing evidence (hidden text) FAILS rather than passing on invisible DOM text", async () => {
  const md = `# US-500: Hidden text\n### AC1: Hidden lock message must not count\nGiven I am on the "login" page\nWhen I enter "demo" in the "Username" field\nAnd I enter "correct-horse" in the "Password" field\nAnd I click the "Sign in" button\nThen I see the text "Account locked"\n`;
  const { signoff, results } = await runPipeline({ storiesPath: await storyFile(md), outDir: await tmp(), fixtureFault: "none" });
  assert.equal(results[0]!.result, "FAIL");
  assert.equal(results[0]!.evidenceKind, "screenshot");
  assert.equal(signoff.decision, "BLOCKED");
});

test("edge: unknown field or button fails with a readable message and a screenshot", async () => {
  const md = `# US-501: Missing control\n### AC1: x\nGiven I am on the "login" page\nWhen I click the "Launch rockets" button\nThen I see the text "Sign in"\n`;
  const { results } = await runPipeline({ storiesPath: await storyFile(md), outDir: await tmp(), fixtureFault: "none" });
  assert.equal(results[0]!.result, "FAIL");
  assert.match(results[0]!.notes, /Could not find a button named "Launch rockets"/);
});

test("red-team 1: criterion with no outcome step cannot pass for free", async () => {
  const md = `# US-600: Vacuous\n### AC1: nothing checked\nGiven I am on the "login" page\nWhen I click the "Sign in" button\n`;
  const { signoff, results } = await runPipeline({ storiesPath: await storyFile(md), outDir: await tmp(), fixtureFault: "none" });
  assert.equal(results[0]!.result, "AMBIGUOUS");
  assert.equal(signoff.decision, "BLOCKED");
});

test("red-team 2: stale or tampered evidence cannot carry an approval", async () => {
  const out = await tmp();
  await runPipeline({ storiesPath: STORIES, outDir: out, fixtureFault: "none" });
  await writeFile(join(out, "evidence", "forged-old.png"), "stale");
  const second = await runPipeline({ storiesPath: STORIES, outDir: out, fixtureFault: "login-broken" });
  assert.ok(!(await exists(join(out, "evidence", "forged-old.png"))), "evidence folder is rebuilt every run");
  assert.equal(second.signoff.decision, "BLOCKED");
  const third = await runPipeline({ storiesPath: STORIES, outDir: out, fixtureFault: "none" });
  assert.equal(third.signoff.decision, "APPROVED");
  await writeFile(join(out, third.results[0]!.evidence), "tampered after the run");
  assert.equal((await decide(third.results, out)).decision, "BLOCKED");
});

test("red-team 3: a story cannot steer the browser off the fixture", async () => {
  const md = `# US-700: Escape\n### AC1: x\nGiven I am on the "login" page\nWhen I open "http://example.com"\nThen I see the text "Example Domain"\n`;
  const { results } = await runPipeline({ storiesPath: await storyFile(md), outDir: await tmp(), fixtureFault: "none" });
  assert.equal(results[0]!.result, "AMBIGUOUS");
  assert.ok(results[0]!.steps.length === 0, "no browser step ran");
});

test("red-team 4: formula-style story titles are neutralised in CSV exports", async () => {
  const md = `# US-800: =HYPERLINK("http://x.test","click")\n### AC1: x\nGiven I am on the "login" page\nThen I see the text "Sign in"\n`;
  const out = await tmp();
  await runPipeline({ storiesPath: await storyFile(md), outDir: out, fixtureFault: "none" });
  const csv = await readFile(join(out, "traceability.csv"), "utf8");
  assert.ok(!/^[^,]*,"?=HYPERLINK/m.test(csv) && csv.includes("'=HYPERLINK"));
});
