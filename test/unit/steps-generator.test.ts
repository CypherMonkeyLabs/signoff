import { test } from "node:test";
import assert from "node:assert/strict";
import { compileStep, vagueWordIn } from "../../src/steps.ts";
import { generateCases } from "../../src/generator.ts";
import { parseStories } from "../../src/parser.ts";
import type { Keyword } from "../../src/types.ts";

const raw = (keyword: Keyword, text: string) => ({ keyword, text, line: 1 });

test("supported steps compile to typed actions", () => {
  const r = compileStep(raw("When", 'I enter "demo" in the "Username" field'));
  assert.ok(r.ok && r.step.action.kind === "fill");
  const o = compileStep(raw("Then", 'I am on the "welcome" page'));
  assert.ok(o.ok && o.step.action.kind === "onPage");
});

test("keyword matters: a Then step cannot click", () => {
  assert.equal(compileStep(raw("Then", 'I click the "Sign in" button')).ok, false);
});

test("unknown page names are not in the vocabulary", () => {
  const r = compileStep(raw("Given", 'I am on the "admin" page'));
  assert.ok(!r.ok && r.ambiguity.reason === "STEP_NOT_IN_VOCABULARY");
});

test("vague words are flagged, but quoted values are not", () => {
  assert.equal(vagueWordIn("the page loads quickly"), "quickly");
  assert.equal(vagueWordIn('I see the text "Good morning"'), null);
  const r = compileStep(raw("Then", "the form is user-friendly"));
  assert.ok(!r.ok && r.ambiguity.reason === "VAGUE_WORDING");
});

test("a URL in a step is never executable", () => {
  for (const t of ['I open "https://example.com"', 'I am on the "https://evil.test" page', "I go to http://x.test"]) {
    assert.equal(compileStep(raw("Given", t)).ok, false, t);
  }
});

const md = `# US-7: S
### AC1: ok
Given I am on the "login" page
Then I see the text "Sign in"
### AC2: no outcome
Given I am on the "login" page
### AC3: empty
`;

test("one case per criterion with stable IDs; same input gives identical output", () => {
  const { stories, diagnostics } = parseStories(md, "s.md");
  const a = generateCases(stories, diagnostics);
  const b = generateCases(stories, diagnostics);
  assert.deepEqual(a, b);
  assert.deepEqual(a.map((c) => c.id), ["TC-US-7-AC1", "TC-US-7-AC2", "TC-US-7-AC3"]);
});

test("no Then step is ambiguous (no free passes); empty criterion has NO_STEPS", () => {
  const { stories } = parseStories(md, "s.md");
  const cases = generateCases(stories);
  assert.equal(cases[0]!.ambiguities.length, 0);
  assert.equal(cases[1]!.ambiguities[0]!.reason, "NO_OUTCOME_ASSERTION");
  assert.equal(cases[2]!.ambiguities[0]!.reason, "NO_STEPS");
});

test("an outcome with no page ever opened is ambiguous", () => {
  const { stories } = parseStories(`# US-8: S\n### AC1: x\nThen I see the text "a"\n`, "s.md");
  assert.equal(generateCases(stories)[0]!.ambiguities[0]!.reason, "MISSING_PRECONDITION");
});

test("diagnostics become blocking synthetic cases; duplicate IDs are renamed", () => {
  const { stories, diagnostics } = parseStories(`# US-9: A\n### AC1: x\nGiven I am on the "login" page\nThen I see the text "a"\n### AC1: y\nGiven I am on the "login" page\nThen I see the text "b"\n`, "d.md");
  const cases = generateCases(stories, diagnostics);
  const ids = cases.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length, "IDs must be unique");
  assert.ok(cases.some((c) => c.synthetic === "DUPLICATE_CRITERION_ID"));
  assert.ok(cases.some((c) => c.id.endsWith("-DUP2") && c.ambiguities.length > 0));
});
