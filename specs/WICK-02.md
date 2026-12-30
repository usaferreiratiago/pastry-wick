# WICK-02 · Access and setup

[Delivery plan](README.md) · [Figma screen map](figma.md) · [API access](https://github.com/wick-app/wick-api/blob/main/specs/WICK-02-access.md) · [API setup](https://github.com/wick-app/wick-api/blob/main/specs/WICK-02-setup.md)

**Implemented and verified locally.** The [Cloudflare preview](https://wick-web.wickhq.workers.dev/) simulates this increment with fictional data. The local integration uses Nest and SQLite. Keep the preview disconnected from the API.

## Product flow

| Figma states | What someone can do |
| --- | --- |
| A01.1–4, A02.4, P01.1–3 | Sign in, handle invalid credentials, verify an activation or recovery code and choose a password. |
| A02.1–3, A09.4 | Confirm the assigned cart, choose another authorized cart, recheck a missing assignment, switch accounts and confirm sign-out. |
| P01.4 | Start setup from the manager’s organization menu or open the dispatch queue. |
| P07.1–4 | Register a cart with a delivery address and landmark. Review and correct it, assign an operator and inspect the latest request. The map illustrates the address without geocoding it. Finish outstanding deliveries before deactivating the cart. |
| P08.1–4 | Create or edit a supply, its package, contents, availability and quantity limits. Operators can request active supplies within those limits. Receipts retain the original supply and package. |
| P09.1–4 | Create access, inspect a member’s profile, assign roles and locations, suspend or restore access and issue a single-use code. |

## Decisions

- Bootstrap the first manager with the [local CLI](https://github.com/wick-app/wick-api/blob/main/specs/WICK-02-setup.md#first-manager). Activate a second trusted manager for recovery. Managers cannot reset their own accounts. Dispatch staff can fulfill requests without gaining setup privileges.
- Managers verify the recipient and share the six-digit code directly. There is no email or SMS integration. A replacement invalidates the previous code. A code expires after 15 minutes or five wrong attempts. Verification alone grants no session.
- The active cart is saved per organization membership. A member can have zero to 100 authorized carts. Changing the active cart removes the previous draft and private query data. Sign-out revokes the current Nest session. Other devices keep their own sessions.
- A supply has no required sale price. Its limits apply to all authorized carts in the organization. Payments remain outside MVP 1.

## Acceptance

- [x] Test zero, one and two allowed locations. Direct access to a third location fails. Disabling a membership removes API access.
- [x] Enforce tenant boundaries and restrict permission grants to authorized roles.
- [x] Reject invalid, expired and used codes. Avoid revealing account existence during recovery. Sign-out revokes renewable sessions.
- [x] Complete WICK-01 with a new tenant. Reload and confirm that the location and catalog are correct.

## Evidence

The [web revision](https://github.com/wick-app/wick-web/commit/5298310) and [API revision](https://github.com/wick-app/wick-api/commit/bcb187b) include the following checks. See the [test guide](../.knowledge/best-practices/testing.md) to repeat them.

- 99 web tests cover the proxy, session and query boundaries, forms, localization, code handling, catalog and delivery flows. The API passed 19 unit tests and 167 end-to-end tests. The imported HTTP suites use mocks. The [setup suite](https://github.com/wick-app/wick-api/blob/main/test/setup-sqlite.e2e-spec.ts) bootstraps an organization, completes a delivery and checks saved line items on real SQLite. A separate upgrade test checks existing assignments.
- In independent Chromium sessions connected to a disposable Nest fixture, a manager at 1440 px created cart 071, a new supply with limits of 2–4 and an operator with two assignments. The operator at 360 px activated access, chose 071, reloaded and requested two boxes. Dispatch sent the order. Both profiles reopened their receipts after reload. The operator then signed out and recovered access with another manager-issued code.
- The original two-bag ice request, queue polling, delivery and sign-out passed independently. The demo also covered the unassigned account, switching between 024 and 016, first sign-in and the responsive dashboard in English, Brazilian Portuguese and Spanish.

## Release and rollback

Use the [demo instructions](../README.md#run-the-demo) in one tab. Reloading resets setup. A hosted database and API still require a separate pilot. Back up an existing local database offline before migrating. All users must sign in again after migration. To undo the release, revert the WICK-02 commits on main and restore the matching database backup with the prior web and API builds. Preserve published history.
