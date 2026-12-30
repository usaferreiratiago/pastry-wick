# WICK-04 · Cancellations and stock shortages

[Plan](README.md) · [Figma](figma.md) · A07, P05.1, P06.1, P06.2 and P06.4

**Planned.** Before dispatch claims the request, operators may cancel and dispatch may decline because supplies are unavailable. Record the actor, time and reason. The demo already simulates early cancellation.

| Action | Condition | Outcome |
| --- | --- | --- |
| Keep request | Confirmation open | Return to detail without changes. |
| Cancel | Authorized operator, requested stage | Remove from the active queue and preserve the record for both profiles. |
| Claim during confirmation | Version changed | Refresh and show the claimant and tracking link. |
| Decline | Authorized dispatch member, requested stage | Require a reason, notify the cart and offer a different supply. |

Start with whole-request declines. Decide how to handle partial fulfillment and shortages found after claiming. Keep cancellations and declines distinct in filtering and history.

## Acceptance

- [ ] Simultaneous cancellation and claim produce one result. The other user sees the new state.
- [ ] Closed requests reject dispatch and receipt. Repeating an action with its original key preserves one event.
- [ ] Both profiles can read the reason. Dispatch can continue other work and the cart can request supplies again.
