# WhatsApp credit reservations

Deploy the backend (including its queue reconciliation changes) before the messenger. No schema migration is required. A WhatsApp send now reserves one credit and creates a `sending` message in the same transaction before calling Meta. Confirmed acceptance converts the reservation into a used credit; a confirmed rejection releases it. A timeout or lost response leaves the message and reservation pending. Never automatically resend such an attempt. An operator must investigate with provider evidence before resolving it; an operator reconciliation interface is not yet implemented.

Staging checks (require a real database and test Meta sender):
- With one available credit, run two simultaneous sends: only one may reserve.
- Confirm a provider rejection releases the reservation without increasing used credits.
- Confirm provider acceptance increments used credits once, and repeating settlement cannot charge again.
- Simulate a lost response; verify the pending row and reserved credit survive queue reconciliation.
- Verify call reservations and SMS behavior remain unchanged.

This does not implement a durable campaign queue, campaign records, CSV import, or analytics. Keep the existing bounded batch limit. Do not deploy to production until staging checks pass. Pending reservations may require manual investigation, including across billing cycle changes.
