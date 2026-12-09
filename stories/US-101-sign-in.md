# US-101: Sign in to the account

As a registered user, I want to sign in so that I can see my account.

## Acceptance criteria

### AC1: Valid credentials open the account
Given I am on the "login" page
When I enter "demo" in the "Username" field
And I enter "correct-horse" in the "Password" field
And I click the "Sign in" button
Then I am on the "welcome" page
And I see the text "Welcome, Demo"

### AC2: Wrong password shows an error
Given I am on the "login" page
When I enter "demo" in the "Username" field
And I enter "wrong-password" in the "Password" field
And I click the "Sign in" button
Then I see the text "Invalid username or password"
And I am on the "login" page
