# WICK-01 · From cart to dispatch and back

[Plan](README.md) · [Figma states](figma.md) · [Collaboration](collaboration.md) · [API contract](https://github.com/wick-app/wick-api/blob/main/specs/WICK-01.md)

**Verified locally.** Two separate Chromium sessions completed the workflow against Nest and a disposable SQLite database. The [public preview](https://wick-web.wickhq.workers.dev/) stays in demo mode. Hosted API persistence, runtime compatibility and costs remain open.

## Reference flow

| Time | Action | Other profile | API state |
| --- | --- | --- | --- |
| 14:32 | Lucas requests two 5 kg bags of ice for cart 024 at MASP. He marks the request urgent, reviews and sends it. A03 and A04.1 | Dispatch sees the location and urgent request in P03. | `REQUESTED` |
| 14:34 | Ana claims it in P04.1. | A04.2 shows who is preparing the delivery and when they started. | `CLAIMED` |
| 14:38 | Ana enters Bruno as courier, adds a future ETA and confirms dispatch in P04.2–3. | A04.3 shows the courier and ETA. | `DISPATCHED` |
| 14:46 | Lucas checks the items and quantities in A04.4 and confirms receipt in A05.1. | P04.4 shows proof of delivery with the location, actor and time. | `RECEIVED` |

The times and names are illustrative. Start the [local fixture](https://github.com/wick-app/wick-api#local-development), then [connect the web app](../README.md#test-with-nest-locally). Use separate browser profiles for cart and dispatch so their session cookies stay independent.

## Rules

- Allow 1–20 distinct supplies, 1–999 whole units per item and an optional note up to 280 characters. Use the current catalog. The Figma shortcut illustrates a smaller selection.
- Group by stage before pagination. Show urgent requests first within each open stage, then the oldest of each priority. Order completed requests by most recently updated.
- Only the claimant dispatches. Reassignment needs a separate decision and audit trail. Integrated cancellation belongs to [WICK-04](WICK-04.md).
- Use one idempotency key per intent. Keep it across equivalent retries. Check current version before transitioning. Distinguish a new similar request from a retry.

## Acceptance

- [x] Editing preserves the draft. Review performs no write. Double submission creates a single request. Failed submission keeps the draft available.
- [x] Both profiles see the same code, location, supplies and priority. The open queue updates without reloading. Measure the initial 20-second polling interval.
- [x] Exactly one of two competing claims succeeds. The other person can see the current assignee. Block premature dispatch and receipt.
- [x] Reject an operator dispatch, another location or tenant and expired sessions. Replaying an intent creates no duplicate event.
- [x] Refresh both profiles and compare the receipt and four ordered events with actors and timestamps. Record both commit IDs, environment, test results and remaining simulations.

## Verification record

- Tested [Wick Web 929d4bc](https://github.com/wick-app/wick-web/commit/929d4bc) with [Wick API 31ccdb7](https://github.com/wick-app/wick-api/commit/31ccdb7). Vite served the local web build and proxied requests to Nest through the same origin.
- At 390 px the operator edited and reviewed an urgent request for two bags of ice. The 1400 px queue updated after 19.9 seconds without a reload. Dispatch assigned Bruno, reviewed the ETA and sent the order. The cart updated automatically. Both sessions showed the same receipt code and duration after reloading. Dispatch history showed all four actors and timestamps. Sign-out returned to login.
- The mobile demo at 360 px switched between English, Brazilian Portuguese and Spanish and completed the handoff in English. The demo uses browser memory. Cancellation is simulated. The local integration uses signed-in accounts and persisted events.
- Web passed 81 tests, type checking and the production build. Nest passed 19 unit tests and 156 end-to-end tests. The SQLite suite checks concurrent claims, replay, permission boundaries, rollback and reopening the database. Web session tests exercise expiry and account changes. Lint had no errors.
- To roll back an isolated change, revert its commit on main and retest the demo. For a coordinated rollback, revert dependent web changes first. Keep the API offline and retain existing tables and events. Review any database recovery separately before applying it to durable data.
