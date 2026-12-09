# Sign-off decision: BLOCKED

> LAB project. Fixture app and stories are invented. Not a production QA record.

- Decision: **BLOCKED**
- Cases: 3 (pass 0, fail 0, needs clarification 3)
- Fixture fault injected: none

## Blockers

- **US-901** / TC-US-901-AC1 (AMBIGUOUS): "the page responds quickly and looks nice" uses the untestable word "quickly". Say what is observed. [evidence](evidence/TC-US-901-AC1.txt)
- **US-901** / TC-US-901-AC2 (AMBIGUOUS): AC2 has no "Then" step, so nothing is checked. A criterion without an outcome would pass for free. [evidence](evidence/TC-US-901-AC2.txt)
- **US-901** / TC-US-901-AC3 (AMBIGUOUS): "When I open "https://example.com"" does not match a supported step. See skills/signoff/SKILL.md for the vocabulary. [evidence](evidence/TC-US-901-AC3.txt)

## Traceability matrix

| Story | Case | Criterion | Result | Evidence |
|---|---|---|---|---|
| US-901 | TC-US-901-AC1 | Vague wording | AMBIGUOUS | [evidence/TC-US-901-AC1.txt](evidence/TC-US-901-AC1.txt) |
| US-901 | TC-US-901-AC2 | No outcome checked | AMBIGUOUS | [evidence/TC-US-901-AC2.txt](evidence/TC-US-901-AC2.txt) |
| US-901 | TC-US-901-AC3 | Unsupported step | AMBIGUOUS | [evidence/TC-US-901-AC3.txt](evidence/TC-US-901-AC3.txt) |
