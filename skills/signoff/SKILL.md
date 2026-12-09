---
name: signoff
description: Turn user stories with Given/When/Then acceptance criteria into browser-tested evidence, a traceability matrix and an APPROVED or BLOCKED decision. LAB project, fixture app only.
---

# SignOff skill (LAB)

Use this when asked to verify user stories, produce test evidence, or build a sign-off or traceability matrix.
v1 only tests its bundled, invented fixture app. Never pass it a URL.

## Run

```bash
npm install && npx playwright install chromium     # first time only
npm run signoff -- run <stories-dir-or-file> --out signoff-out --json
```

Exit codes: `0` APPROVED, `1` BLOCKED, `2` usage error or refused target, `3` runtime failure.
`--json` prints `{decision, totals, blockers, outDir, report, traceability}`.
Use `generate <path>` to list the cases without a browser.
`--fault login-broken|form-broken` injects a deliberate defect into the fixture, for demos.

## Write a story

```markdown
# US-101: Title
## Acceptance criteria
### AC1: Short name
Given I am on the "login" page
When I enter "demo" in the "Username" field
And I click the "Sign in" button
Then I see the text "Welcome, Demo"
```

Shape (as taught in the Business Analyst Free University lab, https://github.com/CypherMonkeyLabs/ba-lab-grok-free-university-mesmerizing): one line `As a <role> I want <capability> so that <outcome>`, a Given/When/Then main path, and at least one unhappy path per story.

Rules: every criterion needs at least one `Then`. Fixture demo login is `demo` / `correct-horse`.

## Step vocabulary (closed)

| Keyword | Step |
|---|---|
| Given / When | `I am on the "<page>" page` or `I open the "<page>" page` (pages: login, contact, welcome, thanks) |
| Given / When | `I enter "<value>" in the "<label>" field` |
| When | `I click the "<name>" button` |
| Then | `I see the text "<text>"` (visible text only) |
| Then | `I do not see the text "<text>"` |
| Then | `I am on the "<page>" page` |

Anything else, and vague words like "quickly", "intuitive" or "properly", is reported as `AMBIGUOUS`. Fix the story. Do not loosen the tool.

## Read the result

- `signoff.md` and `report.html`: the decision, blockers and matrix.
- `traceability.csv`: story, case, result, evidence path, SHA-256. Import into Sheets, or `notion-import.csv` into Notion.
- On BLOCKED, report each blocker's story ID, case ID and message, and link its evidence file. Never say APPROVED unless the exit code is 0.

## Hard rules

No deploys, no marketplace submissions, no real customer data. Label anything shared as LAB.
