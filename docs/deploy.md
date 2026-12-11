# Deploy and connect

One-time setup for the maintainer. Everything here uses free tiers.

## 1. Supabase (two projects)

1. Create two projects at supabase.com: `claudio-dev` and `claudio-prod`.
2. For each, note the project URL and the `service_role` key (Project Settings → API). Treat the key like a password.
3. Apply the schema to each: `npx supabase link --project-ref <ref>` then `npx supabase db push`.

## 2. Content

1. In GitHub: Actions → **Build word list** → Run workflow. It opens a pull request with `content/*.json`. Review and merge it.
2. Load it into both databases: put the project's URL and key in `.env`, then `npx tsx scripts/seed.ts`. Run once per project.

## 3. GitHub secrets (for the weekly lesson top-up)

Settings → Secrets and variables → Actions → New repository secret:

- `ANTHROPIC_API_KEY`
- `SUPABASE_URL` (prod)
- `SUPABASE_SERVICE_ROLE_KEY` (prod)

Then Actions → **Lesson top-up** → Run workflow, to write the first ~30 lessons. After that it runs every Monday at 03:00 UTC.

## 4. Vercel

1. Import the GitHub repo into Vercel (framework: Next.js).
2. Environment variables:
   - Production: `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` of **prod**.
   - Preview: the same two of **dev**.
   - Never add `ANTHROPIC_API_KEY` to Vercel.
3. Deploy. The app URL is something like `https://<app>.vercel.app`.

## 5. Learners

With prod in `.env` and `APP_URL=https://<app>.vercel.app`:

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
