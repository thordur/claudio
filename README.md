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
