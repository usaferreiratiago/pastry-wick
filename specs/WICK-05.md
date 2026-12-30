# WICK-05 · Damage and replacements

[Plan](README.md) · [Figma](figma.md) · A08, P05.2 and P06.3

**Planned.** During delivery review the operator reports a damaged supply. Dispatch organizes a replacement against the original request.

1. In A04.4, select the affected item and quantity, explain the problem and confirm. Keep the request open.
2. Show the location, item, time, reason and original request to dispatch. Record the replacement courier and ETA.
3. Track the replacement and confirm receipt. Preserve the original history and final outcome for both users.

Use the current version and an idempotency key for reporting, dispatching and receiving a replacement. Start with one open issue per request. Confirm rules for multiple issues and repeated replacements.

## Acceptance

- [ ] The affected quantity is positive and at most the delivered quantity. Reject reports before dispatch or from another location.
- [ ] Pause normal receipt while an issue is open. Require a replacement dispatch before replacement receipt.
- [ ] Retrying creates one issue. The final receipt includes original and replacement actors and timestamps.
