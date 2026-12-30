# Testing and review

Use the checked-in Bun lockfile. Leave `VITE_API_URL` unset for the demo.

```sh
bun install --frozen-lockfile
bun run test
bunx tsc --noEmit
bun run lint
bun run build
```

| Layer | What to check |
| --- | --- |
| Domain | Quantity bounds, unique items, ordering, authorized transitions and version conflicts. |
| UI | Keyboard navigation, focus after review, edits, double submission, loading, empty states and failure recovery. |
| Languages | Browser preference order, English fallback, Brazilian Portuguese and Spanish. Check dates, labels, errors, accessibility text and wrapping. |
| HTTP | Valid and malformed responses, session expiry, wrong origin, cookie scope, idempotency keys, timeout and no automatic mutation retries. |
| Integration | Follow [WICK-01](../../specs/WICK-01.md) using separate browser profiles. Confirm the same code and four events after reload. |

Check phone layouts from 360 px and desktop from 1280 px. Include long names, multiple supplies, enlarged text and a slow connection.

## WICK-02 checks

Follow the [local setup](../../README.md#test-with-nest-locally) and [acceptance criteria](../../specs/WICK-02.md). Keep the disposable SQLite fixture running while refreshing both profiles. The API suite separately tests reopening Nest with the same database. Record which checks ran with mocks, real HTTP and a browser.

| Frames | Exercise | Expected result |
| --- | --- | --- |
| P01, P07–P09 | As a manager, register a cart, edit its address, add a supply with limits of 2–4 units and invite an operator. Sign in separately as dispatch staff. | Only the manager has setup access. The operator sees the new address and supply after activation. |
| A01, P01, P09.4 | Activate a member, recover a password and try an expired, replaced or used code. Include a code with a leading zero. | Verification alone grants no access. Setting the password consumes the code. Invalid attempts reveal no account details. |
| A02, A09.4 | Try zero, one and two assignments. Add access while the operator is blocked, then choose **Check again**. Switch carts, reload and sign out. | The selection survives reload. Old drafts and private data disappear on switch or sign-out. A third, unassigned cart remains inaccessible. |
| A03–A05.1, P03–P04, P08 | Try quantities outside the bounds, complete an order within them and change the package or availability afterward. | New requests follow the updated catalog. Both receipts retain the original line items. |

Check cross-organization access, restricted grants, session revocation and code expiry in the [API suites](https://github.com/wick-app/wick-api/tree/main/test). Exclude passwords, live codes, tokens and cookies from test output and screenshots.

## Release and rollback

Keep the public build in demo mode. After sync, open both sign-in pages, complete a sample setup in one tab and confirm that `GET /api/v1/setup` returns HTTP 404. Use a new revert commit to undo a published web change. Preserve shared history.

Before upgrading an existing local pilot, back up SQLite offline and record the web and API revisions. Follow the [migration notes](https://github.com/wick-app/wick-api/blob/main/specs/WICK-02-setup.md#errors-and-upgrades). Existing users must sign in again. To roll back a migrated pilot, restore that backup and the matching web and API revisions together.
