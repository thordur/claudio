# Deploy and connect

One-time setup for whoever hosts a Claudio: the maintainer's live server, or your own copy if you want to run one. Everything here uses free tiers. To work on the code you don't need any of this: see [Run it locally](../README.md#run-it-locally).

## 1. Supabase (one project)

Development uses a local Supabase in Docker (see [Run it locally](../README.md#run-it-locally)), so there is only one hosted project, for the live server.

1. Create a project at supabase.com, for example `claudio`.
2. Note the project URL and the `service_role` key (Project Settings → API). Treat the key like a password.
3. Apply the schema: `npx supabase login`, then `npx supabase link --project-ref <ref>` (it asks for the database password you chose), then `npx supabase db push`.

## 2. Content

1. In GitHub: Actions → **Build word list** → Run workflow. It pushes a branch `content/wordlist-<run>` with `content/*.json` and opens a pull request for it. If GitHub doesn't let Actions open pull requests, open one from that branch yourself (or allow it under Settings → Actions → General). Review and merge it.
2. Load it into the hosted database: put the hosted project's URL and key in `.env`, then `npx tsx scripts/seed.ts`. Put the local values back in `.env` afterwards, so local runs never touch the live data.

## 3. Lesson top-up: GitHub and Anthropic (no API key)

The weekly top-up signs in to the Claude API with Workload Identity Federation: GitHub proves which repo and branch is running, and no API key is stored anywhere.

1. In the Claude Console, open API keys → Workload identity (`platform.claude.com/keys/workload-identity`), click **Connect workload** and pick **GitHub Actions**. Restrict it to this repository and the `main` branch (`repo:<owner>/claudio:*` with `ref` = `refs/heads/main`), audience `https://api.anthropic.com`, scope `workspace:developer`. The wizard creates the service account and the federation rule.
2. In GitHub: Settings → Secrets and variables → Actions.
   - **Variables** tab (these are IDs, not secrets): `ANTHROPIC_FEDERATION_RULE_ID` (`fdrl_…`), `ANTHROPIC_ORGANIZATION_ID` (from Console → Settings → Organization), `ANTHROPIC_SERVICE_ACCOUNT_ID` (`svac_…`).
   - **Secrets** tab: `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` of the hosted project.
3. Actions → **Lesson top-up** → Run workflow (on `main`) to write the first ~30 lessons. After that it runs every Monday at 03:00 UTC.

If the run fails with `401 Authentication failed`, the Console's Workload identity → History tab shows why (for example a branch or repo mismatch).

To write lessons from your own computer instead, run `ant auth login` once, then `npx tsx scripts/top-up.ts`.

## 4. Vercel

1. Import the GitHub repo into Vercel (framework: Next.js).
2. Environment variables:
   - Production only: `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` of the hosted project. Leave them off Preview, so branch previews never touch the learners' data.
   - Vercel needs no Anthropic credentials: the server never calls the API.
3. Deploy. The app URL is something like `https://<app>.vercel.app`.

## 5. Learners

With the hosted project in `.env` and `APP_URL=https://<app>.vercel.app` (put the local values back afterwards):

```bash
npx tsx scripts/learner.ts add <name>      # prints the learner's private link
npx tsx scripts/learner.ts rotate <name>   # new link, the old one stops working
npx tsx scripts/learner.ts remove <name>   # deletes the learner and their progress
```

Send each learner their link privately. The link is their password.

## 6. Smoke test

`npx @modelcontextprotocol/inspector`, transport "Streamable HTTP", URL = a learner's link. Call `start_today` and `spin_wheel`. A link with a wrong token must return 401.

## 7. Each learner connects Claude

1. On claude.ai (web): Settings → Connectors → Add custom connector. Name it Claudio and paste the private link.
2. On the phone, in the Claude app, start a voice conversation and say: *"Ciao Claudio, let's do today's Italian."*
