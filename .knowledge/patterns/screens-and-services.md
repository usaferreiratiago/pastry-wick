# Screens and services

## Screen changes

1. Find the state in the [Figma map](../../specs/figma.md). Keep related states in one component when navigation, identity and data stay the same.
2. Compose routes under `src/routes/`. Validate filters from the URL. Preserve the operator’s draft across review and edits.
3. Reuse UI primitives and Wick components. Use typed props, stable IDs and `@/` imports between modules. Group larger components in kebab-case folders.
4. Write project identifiers and source copy in English. Translate all user-facing strings, including empty states and accessible names. On first load, match `navigator.languages` in preference order against `en`, `pt-BR` and `es`. Fall back to English.

## Network operations

- Extend `WickApi` for orders, `SetupApi` for carts, supplies and people, and `accessApi` for account and location changes. Update demo and Nest adapters, consumers and tests together. Keep request transport out of presentation components. Parse external values from `unknown`.
- Keep activation and recovery codes as six-digit strings to preserve leading zeros. Display a generated code only in the current workflow. Keep credentials out of URLs, persistent browser storage, logs and query keys. The password change checks the code again before opening a session.
- Distinguish network loss, expired session, denied access, missing records, invalid input, conflict and server failure. Map known codes to localized guidance. Keep raw server errors off screen.
- On conflicts, refresh the record before offering another action. Keep one idempotency key per intent. Never retry a mutation automatically.
- Require a new review if supply availability or packaging changes. Nest determines the actor and checks permissions. The browser cannot grant access through a submitted identifier.
