# US-102: Send a message through the contact form

As a visitor, I want to send a message so that the team can reply.

## Acceptance criteria

### AC1: A complete form is accepted
Given I am on the "contact" page
When I enter "Asha Test" in the "Name" field
And I enter "asha@example.invalid" in the "Email" field
And I enter "Hello from the demo" in the "Message" field
And I click the "Send message" button
Then I am on the "thanks" page
And I see the text "Thank you, Asha Test"

### AC2: A missing name is rejected
Given I am on the "contact" page
When I enter "asha@example.invalid" in the "Email" field
And I click the "Send message" button
Then I see the text "Name is required"
And I am on the "contact" page
