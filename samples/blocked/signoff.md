# Sign-off decision: BLOCKED

> LAB project. Fixture app and stories are invented. Not a production QA record.

- Decision: **BLOCKED**
- Cases: 6 (pass 3, fail 3, needs clarification 0)
- Fixture fault injected: login-broken

## Blockers

- **US-101** / TC-US-101-AC1 (FAIL): Expected to be on /welcome but the URL is /login. [evidence](evidence/TC-US-101-AC1.png)
- **US-103** / TC-US-103-AC1 (FAIL): Could not find a button named "Sign out" within 3s. [evidence](evidence/TC-US-103-AC1.png)
- **US-103** / TC-US-103-AC2 (FAIL): Could not find a button named "Sign out" within 3s. [evidence](evidence/TC-US-103-AC2.png)

## Traceability matrix

| Story | Case | Criterion | Result | Evidence |
|---|---|---|---|---|
| US-101 | TC-US-101-AC1 | Valid credentials open the account | FAIL | [evidence/TC-US-101-AC1.png](evidence/TC-US-101-AC1.png) |
| US-101 | TC-US-101-AC2 | Wrong password shows an error | PASS | [evidence/TC-US-101-AC2.png](evidence/TC-US-101-AC2.png) |
| US-102 | TC-US-102-AC1 | A complete form is accepted | PASS | [evidence/TC-US-102-AC1.png](evidence/TC-US-102-AC1.png) |
| US-102 | TC-US-102-AC2 | A missing name is rejected | PASS | [evidence/TC-US-102-AC2.png](evidence/TC-US-102-AC2.png) |
| US-103 | TC-US-103-AC1 | Signing out returns to the login page | FAIL | [evidence/TC-US-103-AC1.png](evidence/TC-US-103-AC1.png) |
| US-103 | TC-US-103-AC2 | The account page is closed after signing out | FAIL | [evidence/TC-US-103-AC2.png](evidence/TC-US-103-AC2.png) |
