# SignOff

**Live demo:** https://cyphermonkeylabs.github.io/signoff/  
**Source:** https://github.com/CypherMonkeyLabs/signoff  
**License:** MIT


> **LAB project.** The fixture app and every story are invented. This is a learning and portfolio build, not a production QA record, and it makes no claim about NICE, Amazon Connect or GenAI work.

**One command turns user stories into test evidence and a sign-off decision.**

```bash
npm install && npx playwright install chromium   # once
npm run signoff -- run stories --out signoff-out   # stories -> cases -> browser run -> evidence -> APPROVED or BLOCKED
```

You get `report.html` (accessible, light/dark), `signoff.md`, `traceability.csv` (and a Notion-ready `notion-import.csv`), `results.json` and an `evidence/` folder with one screenshot per acceptance criterion.

Screenshots of the report (light, dark, settings panel) are produced by `npm run shots` into `docs/shots/`.

## Why it exists, and where it fits

| Tool | What it is | What SignOff does differently |
|---|---|---|
| **TestRail**, **Xray** (Jira), **Zephyr** | Mature commercial test-management suites: plans, runs, dashboards, integrations, audit history. | They record results that someone or something else produced. SignOff produces the evidence itself. It is open source, runs offline, and needs no licence or server. |
| **Gherkin / Cucumber** | Open Given/When/Then syntax and runner. | Cucumber needs step definitions written in code before a story can run. SignOff compiles the story text directly to browser actions from a closed vocabulary, and flags anything it cannot execute instead of skipping it. |
| **Allure Report** | Open, well-loved HTML reports for results from another framework. | Allure reports on tests you already wrote. SignOff starts one step earlier, at the story, and ends with a decision and a traceability matrix. |

**The axis SignOff aims to win: open, agent-callable, story-to-evidence in one command.** Exit codes are stable (`0` APPROVED, `1` BLOCKED, `2` usage error or refused target, `3` runtime failure), `--json` prints a machine-readable summary, and a Cursor skill file (`skills/signoff/SKILL.md`) tells an agent how to call it.

Honest limits: those products are far more mature, scale to thousands of cases, and cover manual and exploratory testing, which SignOff does not. v1 runs a small step vocabulary against one bundled fixture app.

## Architecture

```mermaid
flowchart LR
  MD[Story files<br/>Markdown, Given/When/Then] --> P[parser.ts<br/>stories + diagnostics]
  P --> G[generator.ts<br/>one case per criterion<br/>stable IDs]
  S[steps.ts<br/>closed vocabulary<br/>vague-wording check] --> G
  G -->|executable cases| R[runner.ts<br/>CaseRunner interface<br/>Playwright]
  G -->|ambiguous or empty| N[evidence note<br/>never executed]
  F[fixture/app.ts<br/>bundled login + form<br/>fault injection] --> R
  GU[guard.ts<br/>fixture-only] --> R
  R --> E[evidence/<br/>screenshots + SHA-256]
  N --> E
  E --> D[decision.ts<br/>APPROVED or BLOCKED<br/>re-verifies evidence]
  D --> O[outputs/<br/>report.html, signoff.md,<br/>traceability.csv, notion-import.csv, results.json]
  CLI[cli.ts<br/>exit codes, --json] --> P
  D --> CLI
```

Design rules:

- **Typed seams.** `src/types.ts` holds every shared interface. `CaseRunner` is an interface, so another runner (for example an API runner) can replace Playwright without touching the rest. `Action` is a closed union with no URL field, so a story cannot carry a destination.
- **Pure core.** Parse, compile, generate and decide are pure functions. Only `runner.ts` and `pipeline.ts` touch a browser or disk.
- **Fail closed.** Anything uncertain (no cases, vague wording, no outcome step, missing or changed evidence) produces BLOCKED, never APPROVED.
- **Deterministic.** No model and no network. The same stories produce the same case IDs, in the same order.

## Pairs with the BA lab

SignOff is the "run it" half of the free [Business Analyst Free University](https://github.com/CypherMonkeyLabs/ba-lab-grok-free-university-mesmerizing) lab. That lab teaches how to write a story (role, capability, outcome), turn the outcome into Given/When/Then scenarios with one unhappy path, trace each criterion to a test, and record at UAT whether a defect is a missed criterion or a changed need. SignOff automates the middle of that chain and records the sign-off.

Credit: the story shape and the "every criterion needs a test, including the unhappy path" rule follow the lab's *User story card* and *Requirements* room, which in turn cite Atlassian's user-story guide and the Gherkin reference. The lab has no licence file, so no text or files were copied: the stories here are written fresh, and the lab is linked, not bundled.

## Story format

```markdown
# US-101: Sign in to the account
## Acceptance criteria
### AC1: Valid credentials open the account
Given I am on the "login" page
When I enter "demo" in the "Username" field
And I click the "Sign in" button
Then I am on the "welcome" page
And I see the text "Welcome, Demo"
```

Case IDs are `TC-<story>-<criterion>` (for example `TC-US-101-AC1`). The full step vocabulary is in [`skills/signoff/SKILL.md`](skills/signoff/SKILL.md).

## Edge cases it handles

| Input | Result |
|---|---|
| Empty file, or text with no story heading | A blocking case with an evidence note |
| Story with no criteria, or an empty criterion | Blocking case |
| Duplicate story or criterion IDs | Renamed (`-DUP2`) and blocked, so evidence is never overwritten |
| Vague wording ("quickly", "user-friendly") | `AMBIGUOUS`, not executed, blocks sign-off |
| Criterion with no `Then` step | `AMBIGUOUS` (it would otherwise pass for free) |
| Unsupported step or an unknown page | `AMBIGUOUS` |
| Text that exists only in hidden DOM | The case fails: only visible text counts |
| Missing, empty or edited evidence | Decision becomes BLOCKED |
| `--url`, `--base-url`, `--target` | Refused with exit 2, nothing written |

Red-team notes: [`docs/RED-TEAM.md`](docs/RED-TEAM.md).

## Run it (4 commands)

```bash
npm install
npx playwright install chromium
npm run signoff -- run stories --out signoff-out                          # healthy: APPROVED
npm run signoff -- run stories --out signoff-out-broken --fault login-broken   # BLOCKED, names US-101 and US-103
```

Other commands: `npm run signoff -- generate stories` (cases as JSON, no browser), `npm run test:all` (typecheck, unit tests, browser acceptance tests).
Example outputs (CSV, Markdown, JSON) are in [`samples/`](samples/). Run the commands above to regenerate the report and PNG evidence.

## 90-second demo script

1. **0:00** Open `stories/US-101-sign-in.md`. Say: "Plain-English acceptance criteria. No code."
2. **0:15** Run `npm run signoff -- run stories --out signoff-out`. Say: "One command: cases, a real browser, evidence."
3. **0:35** Open `signoff-out/report.html`. Point at **APPROVED**, the matrix and a screenshot per criterion.
4. **0:50** Re-run with `--fault login-broken`. The decision flips to **BLOCKED**. Click the blocker for US-101 to see the failing step and the screenshot.
5. **1:10** Run `npm run signoff -- run examples/ambiguous --out /tmp/amb`. "Vague criteria are not guessed at. They are flagged."
6. **1:20** Open Settings in the report and switch to Dark. Then run `--url https://example.com` and show it refused.
7. **1:30** Close: "Open, agent-callable, story to evidence in one command."

## Import into Notion or Google Sheets

- **Sheets:** File > Import > upload `traceability.csv`.
- **Notion:** Import > CSV with `notion-import.csv`. The `Name` column becomes the page title.

Cells that start with `=`, `+`, `-` or `@` are neutralised so story text cannot run as a spreadsheet formula.

## Layout

```
src/        types, parser, steps, generator, runner, decision, guard, pipeline, cli
src/fixture bundled invented app (login + contact form) with fault injection
src/outputs csv, markdown, html report
stories/    3 sample stories, 6 criteria, each with an unhappy path     examples/ambiguous/  deliberately weak stories
test/       unit + browser acceptance (incl. axe-core accessibility)
docs/       RED-TEAM.md, screenshots   samples/  committed example runs
```

Free and offline: no paid API, no model key, no deploy. v1 never contacts anything except its own local fixture server.

## Credits

Inspired by Andrej Karpathy; built with Grok Bot. Published by CypherMonkey Labs under the MIT license.
