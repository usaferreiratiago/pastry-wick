<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

# Wick Web · project instructions

- Build the responsive MVP 1 for cart operators at `/app` and dispatch teams at `/painel`. Checkout and payments belong to MVP 2.
- Read the [delivery plan](specs/README.md), the relevant WICK spec and the [technical guide](.knowledge/README.md). Use the A and P identifiers in the [Figma map](specs/figma.md) to locate the intended states.
- Guilherme works in Codex on the web app, NestJS, integration and tests. Tiago uses Lovable only for agreed, small presentation edits. Coordinate one editor per file. Follow the [collaboration guide](specs/collaboration.md).
- Use the `GuilhermeAlbert` GitHub identity for small, focused commits on `main`. Check the remote tip before editing and again before pushing. Group validated commits into a single push per repository. Protect shared history and keep the public demo usable.
- Write code, project documentation, tests and commit messages in English. Localize user-facing content for `en`, `pt-BR` and `es`. Resolve the initial language from `navigator.languages`, with English as the fallback. Keep the existing routes and API identifiers stable.
- Use TanStack Start, React, strict TypeScript, Bun and the checked-in lockfile. Reuse `src/components/ui`, Wick components and theme tokens from `src/styles.css`. Preserve generated files and keep Expo in the reference repository.
- Follow route → component → TanStack Query hook → `WickApi`. Keep transport in `src/lib/api`, session forwarding in `src/lib/wick-proxy.server.ts` and domain rules independent of the UI. Validate network input and test state transitions.
- Leave `VITE_API_URL` unset in the public demo. Use fictional data only. Connect to Nest locally for integration tests. Keep credentials and tokens out of source, logs, prompts and client scripts.
- Run [the checks](.knowledge/best-practices/testing.md). Update specs when acceptance changes and documentation when architecture changes. Report the WICK and frame IDs, observed results, remaining simulations and rollback steps.
