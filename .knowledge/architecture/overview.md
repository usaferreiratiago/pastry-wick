# Architecture and state

TanStack Start serves one responsive app. Cart and dispatch views share the replenishment model.

| Layer | Responsibility |
| --- | --- |
| `src/routes/` | Compose screens, validate URL state and choose actions for the active profile. |
| `src/components/wick/` | Gate the active view in `access.tsx`. Keep sign-in and cart selection in `entry/`, manager forms in `setup/` and request drafts local to the active cart. |
| `src/hooks/` | Fetch setup and replenishment records through TanStack Query. Invalidate setup, catalog and queue data after a manager saves a change. |
| `src/lib/api/` | Route sign-in and cart selection through `accessApi`, management through `SetupApi` and replenishment through `WickApi`. Validate Nest responses at this boundary. |
| `src/lib/wick-proxy.server.ts` | Allow only approved access, setup and replenishment requests. Check the origin, handle the session cookie and forward the access token to Nest. |

## Data modes

With `VITE_API_URL` unset, `demo-setup.ts` simulates accounts, codes, carts and supplies in the current page. `memory.ts` uses this catalog and resolves cart labels when processing fictional requests. Other tabs in the same browser can receive request updates via `BroadcastChannel`. Setup changes and credentials stay in the originating tab and reset on reload.

In [local integration mode](../../README.md#test-with-nest-locally) the browser calls same-origin `/api/v1` routes. The proxy accepts the configured Nest origin with or without `/api/v1`. Successful login or password reset sets a host-only, HTTP-only, SameSite Strict cookie scoped to that path. It uses Secure outside local HTTP and takes its lifetime from Nest. The proxy discards the refresh token. Users must sign in again after expiry. Sign-out revokes the current Nest session and clears the browser cookie.

## Access and data isolation

- Read `/replenishments/context` after login and location changes. Operators can have zero to 100 assigned carts. A user without an active assignment can recheck access or sign out. Nest stores the selected cart on the membership and checks the assignment on every request.
- Use `canManageSetup` to show manager tools. Nest checks both `replenishments.manage` and `setup.manage` before accepting setup requests. Dispatch staff without setup permission can still process orders.
- Keep query clients isolated per request. `sessionScope` includes tenant, user, profile, active location and setup permission. Add filters to private query keys. Clear stale queries, mutations and drafts when the scope changes. A random change marker tells other tabs to refresh the context without sharing credentials.
- Refresh open queues on reconnect. Budget for a 20-second polling interval. Nest checks the current state and version before accepting a transition.
