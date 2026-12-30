# WICK-03 · Interrupted submissions and open requests

[Plan](README.md) · [Figma](figma.md) · A06 and P02.4

**Planned after WICK-01 and WICK-02.** WICK-01 provides idempotent writes. This increment recovers uncertain outcomes and distinguishes retries from similar requests.

| Situation | Expected behavior |
| --- | --- |
| The cart already requested this supply | Show code, time and stage. Offer the existing request or another supply. Confirm whether operations permit another identical request. |
| Connection fails after submission | Keep a pending summary. Retry with the original key and payload, then read current status. |
| The operator edits a pending submission | Check whether the original succeeded first. Give a new intent a new key. |
| Dispatch loses connectivity | Show the last confirmed update. Pause writes and refresh the queue before resuming actions. |
| No requests exist | Show the empty state and an action to start a request. Show query failures separately. |

Scope drafts and keys to the user, tenant and location. Define expiry and cleanup. Keep credentials out of drafts.

## Acceptance

- [ ] Interrupt before and after the write. Recovery produces one request and one creation event.
- [ ] Another account cannot see the draft. Reusing a key with different data conflicts. Similar new requests trigger the warning.
- [ ] A stale queue recovers without duplicates or actions already completed by someone else.
