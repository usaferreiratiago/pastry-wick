# Wick · MVP 1 delivery plan

The first milestone is one complete replenishment. A cart operator requests two bags of ice. A dispatch team member claims the request, assigns a courier and gives an ETA. The operator confirms receipt. Both users can reopen the same record.

[Figma](https://www.figma.com/design/Gvp4b24uKZJmzlEAXPPOSl/App?node-id=51-30541) · [72 screen states](figma.md) · [Expo migration](../.knowledge/expo-migration.md) · [Technical guide](../.knowledge/README.md) · [Collaboration](collaboration.md)

## Delivery order

| Increment | Outcome | Screens | API work |
| --- | --- | --- | --- |
| [WICK-01](WICK-01.md) | Complete a persisted request | A03–A04, A05.1, P03–P04 | Login, context, supplies, queue, detail, four events, versions and retry protection. |
| [WICK-02](WICK-02.md) | Set up the operation | A01–A02, A09.4, P01, P07–P09 | Activation, recovery, authorized locations, supply management and roles. |
| [WICK-03](WICK-03.md) | Recover interrupted submissions | A06, P02.4 | Reconcile pending requests and warn about similar open requests. |
| [WICK-04](WICK-04.md) | Cancel or decline before preparation | A07, P05.1, P06.1–2, P06.4 | Separate outcomes and reasons, guarded by the current version. |
| [WICK-05](WICK-05.md) | Replace damaged supplies | A08, P05.2, P06.3 | Link item issues and replacement deliveries to the original request. |
| [WICK-06](WICK-06.md) | Find past deliveries and follow updates | A05.2–4, A09.1–3, P02.1–3, P05.3–4 | Paginated history, receipts, counters and per-user notifications. |

The [web repository](https://github.com/wick-app/wick-web) owns product acceptance. The [Nest API](https://github.com/wick-app/wick-api) owns the [replenishment](https://github.com/wick-app/wick-api/blob/main/specs/WICK-01.md), [access](https://github.com/wick-app/wick-api/blob/main/specs/WICK-02-access.md) and [setup](https://github.com/wick-app/wick-api/blob/main/specs/WICK-02-setup.md) contracts. The [Expo repository](https://github.com/wick-app/wick-mobile) preserves prior work. Focus development on the responsive web app. Checkout and payments follow the replenishment MVP.

## Pilot readiness

- [x] Verify independent sessions, allowed actions and direct API access across tenants and locations.
- [x] Compare both layouts with the Figma reference. Check English, Brazilian Portuguese and Spanish.
- [x] Interrupt a submission, retry the same intent, compete for a claim and verify persisted events.
- [ ] Verify runtime compatibility, durable storage and polling costs on the free hosting target. Keep the public demo isolated and fictional until the hosted API has been approved and tested.
- [ ] Collect evidence and rollback instructions for all six increments.
