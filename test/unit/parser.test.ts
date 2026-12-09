import { test } from "node:test";
import assert from "node:assert/strict";
import { parseStories } from "../../src/parser.ts";

const ok = `# US-1: Title
## Acceptance criteria
### AC1: First
Given I am on the "login" page
When I click the "Sign in" button
And I click the "Other" button
Then I see the text "x"
`;

test("parses story, criterion and steps; And inherits the previous keyword", () => {
  const r = parseStories(ok, "a.md");
  assert.equal(r.diagnostics.length, 0);
  const steps = r.stories[0]!.criteria[0]!.steps;
  assert.deepEqual(steps.map((s) => s.keyword), ["Given", "When", "When", "Then"]);
});

test("empty file gives EMPTY_FILE diagnostic, not a throw", () => {
  for (const input of ["", "   \n\n  "]) {
    const r = parseStories(input, "empty.md");
    assert.equal(r.stories.length, 0);
    assert.equal(r.diagnostics[0]?.code, "EMPTY_FILE");
    assert.equal(r.diagnostics[0]?.storyId, "FILE-EMPTY");
  }
});

test("text without a story heading gives NO_STORY_HEADING", () => {
  const r = parseStories("just some notes\nGiven nothing", "notes.md");
  assert.equal(r.diagnostics[0]?.code, "NO_STORY_HEADING");
});

test("story without criteria gives NO_CRITERIA", () => {
  const r = parseStories("# US-2: Lonely\nSome prose only.\n", "x.md");
  assert.equal(r.stories.length, 1);
  assert.equal(r.diagnostics[0]?.code, "NO_CRITERIA");
});

test("duplicate story and criterion IDs are reported", () => {
  const r = parseStories(`# US-3: A\n### AC1: x\nThen I see the text "a"\n### AC1: y\nThen I see the text "b"\n# US-3: B\n### AC1: z\n`, "d.md");
  const codes = r.diagnostics.map((d) => d.code);
  assert.ok(codes.includes("DUPLICATE_CRITERION_ID"));
  assert.ok(codes.includes("DUPLICATE_STORY_ID"));
});

test("handles BOM, CRLF and ignores fenced code", () => {
  const r = parseStories("\uFEFF# US-4: Win\r\n### AC1: x\r\n```\r\nThen I see the text \"hidden\"\r\n```\r\nGiven I am on the \"login\" page\r\n", "w.md");
  assert.equal(r.stories[0]!.criteria[0]!.steps.length, 1);
});
