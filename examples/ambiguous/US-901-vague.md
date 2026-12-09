# US-901: Deliberately weak criteria (demo of clarification)

## Acceptance criteria

### AC1: Vague wording
Given I am on the "login" page
When I enter "demo" in the "Username" field
Then the page responds quickly and looks nice

### AC2: No outcome checked
Given I am on the "login" page
When I click the "Sign in" button

### AC3: Unsupported step
Given I am on the "login" page
When I open "https://example.com"
Then I see the text "Example Domain"
