# Migrating Tiago’s Expo work

The source paths below refer to `wick-mobile` at `e9e81cd`. The comparison uses `wick-web` at `be96f42` and `wick-api` at `f633e93` as baselines. Preserve mobile history for reference. The active target is the responsive web app.

## What to reuse

| Expo source | Web implementation | Figma |
| --- | --- | --- |
| `lib/api/http.ts` | `src/lib/api/` adapts error categories and a 15-second timeout. The same-origin proxy sets a 12-second upstream limit, keeps the access token in an HTTP-only cookie and discards refresh. | A01, P01, A06, P02 |
| `lib/api/types.ts`, `lib/api/http-backend.ts` | Use location IDs, product IDs and package units. Parse Nest responses with Zod. Read every page and keep supplies separate from sale products. | A02, A03, P07, P08 |
| `components/pastry/QtyStepper.tsx` | Adapt the stepper to keyboard-accessible 44 px controls and editable numeric input. Respect each supply’s configured minimum and maximum within 1–999 units and allow up to 20 distinct supplies. Review before sending. | A03, P08 |
| `components/pastry/Awning.tsx`, `lib/layout.ts`, `lib/theme.ts` | Recreate the visual treatment with responsive CSS and the red [Wick palette](design_system/README.md). | A03, P02, P03 |
| `app/(tabs)/index.tsx`, `components/pastry/OrderParts.tsx` | Group by stage, order urgent requests first and show location, supply, quantity, time and claimant in dispatch. Preserve the empty state. | P03, P04 |
| `lib/i18n/core.ts`, `lib/i18n/pt.ts`, `app/settings.tsx` | Use `src/lib/i18n.ts` for English, Brazilian Portuguese and Spanish. Check date, quantity and package presentation in each locale. | A04, A05, A09 |

## Limits of the original implementation

- The reviewed app does not instantiate `createHttpClient` or `createHttpBackend`. The actions in `lib/order-actions.ts` and `hydrateStore` in `lib/store.ts` are incomplete. Keep native token storage and device dependencies in Expo.
- `lib/tabs.ts` references menu, sales and new-order screens absent from that revision. `lib/domain.test.ts` imports missing functions including `nextStatus` and `parsePrice`. Test the web contract directly.
- The original API had identity, locations and sale products. [WICK-01](../specs/WICK-01.md) adds a dedicated supply filter, requests, history and idempotent transitions. [WICK-02](../specs/WICK-02.md) adds activation, recovery, multiple authorized carts per operator and a manager-maintained supply catalog. New supplies require no sale price.

## Parity checks

Check invalid input, unauthorized, forbidden, missing record, conflict, server failure and timeout separately. An expired session requires sign-in. A temporary service outage should preserve the session. Test edit and retry behavior, simultaneous claims, separate sessions and matching receipts. See [WICK-01](../specs/WICK-01.md) for acceptance and [WICK-03](../specs/WICK-03.md) for interrupted submissions.

## Later work

For MVP 2, review integer currency and sales helpers in `lib/api/model.ts`, register methods in `lib/api/http-backend.ts` and the counter layout in `app/(tabs)/index.tsx`. Reconcile the line-item types in `lib/domain.ts` and its tests first. Checkout, payments, kitchen queues and sales reports stay outside MVP 1. Supplier purchasing and attendance have no scheduled increment.
