# Working together on WICK-01

[Plan](README.md) · [Flow](WICK-01.md) · [Lovable project](https://lovable.dev/projects/b1f6b4ad-0f78-4f5f-a17b-c59a72e3dc50)

Guilherme uses Codex for both responsive views, NestJS, integration, documentation and tests. Tiago uses Lovable for small, agreed copy or presentation changes. Assign one editor per file. Coordinate changes to shared components and translations before starting.

## Small commits on main

1. Check the organization repository and current remote `main`. Verify the active GitHub account is `GuilhermeAlbert`. Preserve other contributors’ changes.
2. Keep each English-language commit focused on one behavior. Examples include quantity controls, editable review or queue selection. Leave the project buildable.
3. Run targeted tests and inspect the diff. Before publishing, run the complete tests, type checks, lint and build. Recheck remote `main` and reconcile parallel changes without rewriting history.
4. Group validated commits into one push per repository. The web preview must use sample data with `VITE_API_URL` unset. Keep the API local until deployment is approved.
5. Verify the demo after sync. Undo a published change with a new revert commit.

## Lovable handoff

Check the [active GitHub branch](https://docs.lovable.dev/integrations/github) and [project instructions](https://docs.lovable.dev/features/knowledge) before editing. A change on `main` can trigger a new build.

> Read AGENTS.md and WICK-01. Make only the agreed visual adjustment to the assigned component. Preserve the Wick palette, translated labels, request states and tests. Leave HTTP, session, database, routing and deployment settings unchanged. List the files edited.
