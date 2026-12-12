# Claudio 🇮🇹

**Claudio** is a personal Italian teacher that lives inside Claude. It isn't an app, and it has no screens: you talk to Claude, by typing or by voice, and Claudio runs your daily lesson.

It's a small personal project for a few friends who are beginners, working toward **the 2,000 most common Italian words**. The first milestone is getting by at the café, the grocery store and the pharmacy.

**How it works**
- Each person adds their own private Claudio link to Claude once, as a custom connector.
- *"Ciao Claudio, let's do today's Italian"* starts a 5–10 minute session: new words, phrase drills, a short dialogue, and spaced-repetition review.
- Each day starts with a 🌟 **word of the day**, the same for everyone.
- Then you spin the 🎡 **challenge wheel**, which lands on the same challenge for everyone that day, such as *Assurdo!*, where you work out an absurd Italian sentence.
- 🏆 **Points** for taking part, and a shared scoreboard.
- No buttons and nothing to tap: only speaking and writing.

**Rules we keep**
- All Italian is written in Italian, never translated into Italian.
- Claudio speaks as much Italian as you can handle, and more as you learn. English explanations are there whenever you ask.
- Proven methods for the basics, and our own invention for the fun.
- Free and open data only (Wiktionary via kaikki.org, open frequency lists).

**Built with:** an MCP server (Next.js + `mcp-handler`) on Vercel, Supabase, and FSRS for reviews.

## Run it locally

Everything runs on your own machine and needs no accounts. The database is a local Supabase that the Supabase CLI starts in Docker. The hosted Supabase project, Vercel and the GitHub Actions setup are only for whoever runs a live Claudio (see [Deploy and connect](docs/deploy.md)).

**You need:** Docker and Node 22 (or open the repo in the dev container, which has both). The word list must be in `content/` (`words.json`, `advanced-words.json`, `sayings.json`). It is added by the "Build word list" GitHub Action's pull request.

1. `npm install`
2. `npx supabase start` starts the local database in Docker and prints its API URL and `service_role` key.
3. `cp .env.example .env`, then set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from step 2, and `APP_URL=http://localhost:3000`.
4. `npx supabase db reset` applies the schema.
5. `npx tsx scripts/seed.ts` loads the words and sayings.
6. `npx tsx scripts/learner.ts add <name>` adds a learner and prints their private link.
7. `npm run dev` starts the server on port 3000.
8. `npx @modelcontextprotocol/inspector`, with transport "Streamable HTTP" and URL `http://localhost:3000/u/<token>/mcp`. Call `start_today` to see a session.

No lessons are written locally until you run the top-up (`npx tsx scripts/top-up.ts`, after `ant auth login`). Without them, `start_today` asks Claude to write a live lesson. `npx supabase stop` shuts the database down. More in [Development](DEVELOPMENT.md).

**Docs**
- [Roadmap](docs/roadmap.md)
- [Design](docs/superpowers/specs/2026-12-11-italian-app-design.md)
- [Build plan](docs/superpowers/plans/2026-12-11-claudio-mcp-server.md)
- [Development](DEVELOPMENT.md)
- [Deploy and connect](docs/deploy.md)

**Data sources and licences**
- Words, glosses, examples and sayings: [Wiktionary](https://www.wiktionary.org/), via the [kaikki.org](https://kaikki.org/) extract by Tatu Ylonen. Licensed CC BY-SA 4.0 (and GFDL).
- Word frequencies: [FrequencyWords](https://github.com/hermitdave/FrequencyWords) by Hermit Dave, built from OpenSubtitles. Licensed CC BY-SA 4.0.
- The content files in `content/` are derived from these sources and shared under CC BY-SA 4.0.
