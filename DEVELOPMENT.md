# Development

Claudio is a remote MCP server (Next.js on Vercel + Supabase). There is no UI: you test it by talking to it.

## Run it locally

Follow [Run it locally](README.md#run-it-locally) in the README.

There is no hosted development database. Branch previews on Vercel have no database, so to try a change from a phone or in Claude voice mode, merge it and use the live server.

## Tests

- `npx vitest run` runs everything. The Supabase store tests run only when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are exported and point at the local database (127.0.0.1 or localhost), because they delete every row.
- `npx tsc --noEmit` type-checks.
- CI runs both on every pull request.

## Rules

- `main` is protected. Open a pull request; the maintainer reviews and merges.
- Never commit secrets. A pre-commit hook (`.githooks/pre-commit`, enabled by `npm install`) refuses Anthropic keys.
- No Anthropic API key is stored anywhere. Locally, sign in with `ant auth login` (the scripts pick it up). The weekly top-up uses Workload Identity Federation. The live server never calls the API, so Vercel has no Anthropic credentials.
- Keep the repo free of personal details. Say "the maintainer" or "the learners".
- Italian content is written in Italian, never translated into Italian.
- Words in `CONTEXT.md` mean exactly what the glossary says.
