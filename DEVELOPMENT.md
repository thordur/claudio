# Development

Claudio is a remote MCP server (Next.js on Vercel + Supabase). There is no UI: you test it by talking to it.

## Run it locally

1. Open the repo in the dev container (VS Code: "Reopen in Container", or GitHub Codespaces). It has Node 22, Docker and the Supabase CLI.
2. Start a local database: `supabase start`. Copy the printed API URL and `service_role` key into `.env` (see `.env.example`).
3. Apply the schema and load content: `supabase db reset`, then `npx tsx scripts/seed.ts`.
4. Add yourself as a learner: `npx tsx scripts/learner.ts add <name>`. It prints your private link.
5. Run the server: `npm run dev`.
6. Try the tools: `npx @modelcontextprotocol/inspector`, transport "Streamable HTTP", URL `http://localhost:3000/u/<token>/mcp`.

To try it from a phone or in Claude voice mode, push a branch: Vercel builds a preview URL that uses the `dev` database.

## Tests

- `npx vitest run` runs everything. Supabase store tests run only when `SUPABASE_URL` is set.
- `npx tsc --noEmit` type-checks.
- CI runs both on every pull request.

## Rules

- `main` is protected. Open a pull request; the maintainer reviews and merges.
- Never commit secrets. A pre-commit hook (`.githooks/pre-commit`, enabled by `npm install`) refuses Anthropic keys.
- No Anthropic API key is stored anywhere. Locally, sign in with `ant auth login` (the scripts pick it up). The weekly top-up uses Workload Identity Federation. The live server never calls the API, so Vercel has no Anthropic credentials.
- Keep the repo free of personal details. Say "the maintainer" or "the learners".
- Italian content is written in Italian, never translated into Italian.
- Words in `CONTEXT.md` mean exactly what the glossary says.
