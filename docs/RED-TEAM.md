# Red-team: three ways SignOff could fail

Each item states the failure, why it matters, the fix, and the test that proves the fix. Ranked worst first.

## 1. False APPROVED from a criterion that checks nothing (worst)

**Failure.** A criterion with only `Given` and `When` steps runs, nothing fails, and it reports PASS. A pack of such criteria would be approved with screenshots attached, so the evidence looks real while proving nothing. A related case is a pack with zero criteria, which is "all passed" in a naive check.

**Why it is worst.** SignOff's value is a trustworthy APPROVED. This failure is silent and looks like success.

**Fix.** The generator marks a criterion with no `Then` step as `NO_OUTCOME_ASSERTION`. It is not executed and it blocks sign-off. An outcome with no opened page is `MISSING_PRECONDITION`. Zero cases is `NO_CASES` and is BLOCKED. Vague wording ("quickly", "intuitive") is flagged the same way.

**Tests.** `red-team 1`, `decision: zero cases is BLOCKED`, `no Then step is ambiguous`, `edge: a mixed pack with one ambiguous criterion cannot be APPROVED`.

## 2. Stale, forged or edited evidence carrying an approval

**Failure.** A screenshot left over from an earlier healthy run, or edited afterwards, sits next to a decision that no longer matches it.

**Fix.** The `evidence/` folder is deleted and rebuilt on every run. Each row records the SHA-256 of its evidence file. The decision step re-hashes every file and returns BLOCKED if one is missing, empty or changed.

**Tests.** `red-team 2` (plants a stale file, flips the fault, then edits a PNG after the run), `decision: missing, empty or tampered evidence blocks`.

## 3. A story steering the browser off the fixture

**Failure.** A story such as `When I open "http://example.com"` makes the runner browse an arbitrary site, which is a safety and data-exposure risk and breaks the "fixture only" promise.

**Fix.** Three layers. (1) The step vocabulary has no pattern that accepts a URL and `Action` has no URL field. (2) The CLI refuses `--url`, `--base-url` and `--target` with exit 2 before writing anything. (3) The browser aborts any request whose origin is not the local fixture.

**Tests.** `red-team 3`, `T5`, `guard: URL override flags are refused`, `a URL in a step is never executable`.

## Also checked

- **Spreadsheet formula injection.** A story title like `=HYPERLINK(...)` is prefixed so Sheets and Excel show text. Test: `red-team 4`.
- **HTML injection in the report.** All story-derived text is escaped. Test: `report: untrusted text is escaped`.
- **Hidden text passing as visible.** Only visible text counts. Test: `edge: failing evidence (hidden text)`.

## Not covered in v1

- The fixture is the only target, so SignOff proves nothing about a real application yet.
- `I do not see the text` passes on a blank page. Pair it with a positive `Then` step, as the samples do.
- Case fingerprints show that a criterion changed but v1 does not yet diff against a previous run.
