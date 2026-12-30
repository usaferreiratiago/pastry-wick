# WICK-06 · History, notifications and overview

[Plan](README.md) · [Figma](figma.md) · A05.2–4, A09.1–3, P02.1–3 and P05.3–4

**Planned.** Dispatch needs an overview of open work. Operators need to find a previous delivery and start a similar request.

Build history, detail, repeat requests, profile, help, in-app notifications, dispatch account and overview. Link counters and alerts to authorized records or filtered queues. Distinguish empty, failed and stale queries.

Use paginated queries by context and date range. Track recipients and read state individually. Define the tenant’s reporting time zone before computing daily totals.

## Acceptance

- [ ] Show receipts, cancellations, declines and replacements with names and packaging from the original event.
- [ ] Request again creates a draft, rechecks availability and package size, warns about similar open requests and requires review.
- [ ] Totals match the queue across pages with identical filters. Notifications respect access changes.
- [ ] Test profile, help, password changes and sign-out without demo shortcuts. Reading a notification affects only its recipient.
