# US-103: Sign out of the account

As a signed-in user, I want to sign out so that nobody else can use my session.

## Acceptance criteria

### AC1: Signing out returns to the login page
Given I am on the "login" page
When I enter "demo" in the "Username" field
And I enter "correct-horse" in the "Password" field
And I click the "Sign in" button
And I click the "Sign out" button
Then I am on the "login" page
And I do not see the text "Welcome, Demo"

### AC2: The account page is closed after signing out
Given I am on the "login" page
When I enter "demo" in the "Username" field
And I enter "correct-horse" in the "Password" field
And I click the "Sign in" button
And I click the "Sign out" button
And I open the "welcome" page
Then I am on the "login" page
And I see the text "Sign in"
