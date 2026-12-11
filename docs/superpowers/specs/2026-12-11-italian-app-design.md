# Italian app: idea-stage design

*11 December 2026 · Status: approved 11 Dec 2026 · Tech decided the same day (see the last section)*

## What it is and why

A small, personal Italian app for a few friends. It is not a product and won't compete with other apps. All the learners start from near zero ("buongiorno", "un caffè, per favore").

**The goal: the 2,000 most common words.** This is a realistic target, not mastery. A common rule of thumb is that about 2,000 words cover most of everyday conversation. Anyone who wants more can keep going past 2,000 at their own pace.

**First milestone on the way:** being able to get by out loud at a café, a grocery store and a pharmacy, including numbers, prices, days and months.

**Pace:** one lesson (about 8 new words) per session reaches 2,000 in roughly 8–9 months. A learner can take 2 lessons per session to speed up or catch up.

**Guiding principle:** don't reinvent the wheel on the basics. Use proven methods: frequency order, spaced repetition with an established scheduling method, words learned in context, and listening before speaking. The originality goes into the fun and challenge layer, which is ours to invent.

## What makes adult learning hard, and the answer

| Hurdle | What the app does |
|---|---|
| Forgetting to practise; words fade without consistency (raised by the maintainer) | A daily reminder at a chosen time. Short sessions of 5–10 minutes, where even 3 minutes counts. Spaced repetition decides what to review. A missed day never turns into a backlog wall: only the most important reviews show, and the rest are spread out. |
| Fast native speech | Claudio speaks slowly first, then at normal speed when asked. |
| Words don't stick on their own | New words always appear inside the day's dialogue, never only as flashcards. |

## Version one

**Only speaking and writing.** There are no buttons and nothing to tap. Everything happens by talking or typing to Claudio.

**The daily session** (each learner's next lesson, at their own pace):
0. 🌟 *Parola del giorno* (word of the day): one word, the same for everyone. Usually it's a word from the 2,000 list, and about once a week it's an everyday "advanced" word outside the list, such as *parcheggio* (parking lot) or *lavatrice* (washing machine). Use it in a sentence to earn points.
1. A few new words, taken in frequency order
2. A phrase frame with slot drills, such as *Vorrei un ___* → *due caffè* → *un caffè grande*
3. A short dialogue set in the current place, which Claudio reads aloud in voice mode
4. "Say it": in voice mode you say the line to Claudio, who plays the other person (the barista, for example) and asks again when it didn't catch what you said
5. Review: personal spaced repetition

**The learning path, in layers:**
1. Survival kit: greetings, please and thanks, yes and no, numbers 1–20, "non capisco", "più piano, per favore"
2. Phrase frames: *Vorrei ___ · Avete ___? · Quanto costa ___? · Un/una ___, per favore*
3. Slot filling with the most-used nouns, adjectives and numbers
4. Places, unlocked in order: café, then grocery store, then pharmacy. Prices bring in bigger numbers, and opening hours bring in days and months.

**🎡 The challenge wheel (our own invention):** after the daily session, you spin a wheel once. It lands on one short challenge, uses only words you have already learned, and needs no licensed content:
- *Price check*: hear a price in Italian, then say or write the number
- *Speed swap*: fill a phrase frame with as many words as you can before the timer ends
- *Listen and pick*: hear a short café exchange and pick what was asked for
- *Saying of the week*: an Italian saying from Wiktionary, with the AI explaining why it's said that way
- *Spotted in the wild*: one of you finds a real Italian headline or fun short passage that uses words from your 2,000 and pastes it in, with a link to where it came from. Claudio points out the words you already know. The others guess what it means, with AI hints step by step. Keep it short, a headline or a sentence or two, the same as sharing it in a group chat between friends. This brings in real, untranslated Italian without the app collecting anything itself.
- *Assurdo!* (absurd passage): Claudio makes up a random, absurd Italian sentence or short passage, built around words you already know (*sono*) plus one or two you don't (*angolo*). The fun is working out what it means. Starters: *Sono da solo nell'angolo*, *Sono il diavolo nel mezzo*. You can guess in your own language, but Claudio always answers in Italian, with hints in simple Italian, until you crack it. Say "add it" and the new word goes into your reviews.
- *Real-world mission*: do it for real (at a café) or save it for the next trip

Everyone gets the same spin result each day, so results can be compared. New wedges can be added over time.

**🎚️ Italian that grows with you (adaptive immersion):** Claudio knows how far each learner has come (words learned) and speaks as much Italian as they can handle. You can always say "in English, please" for an explanation.

| Level | Words learned | How Claudio talks |
|---|---|---|
| 1 | under 150 | English, with Italian for greetings, praise and the day's phrases |
| 2 | 150–499 | Simple Italian for greetings, praise and instructions; English for explanations |
| 3 | 500–1,199 | Mostly Italian, using words you know; English only for grammar and nuance |
| 4 | 1,200+ | Italian only, unless you ask |

*Assurdo!* is always fully in Italian, whatever the level. *(Band limits are Claude's proposal, to tune after real use.)*

**Help when stuck:** meanings are in English. Ask Claudio about any word or phrase and you get an explanation of what it really means and why Italians say it that way. It explains rather than just translating.

**🏆 Points (Claude's proposal, to tune after real use):** everyone earns points for taking part. The scoreboard shows points, the current streak and words learned toward 2,000.

| Action | Points |
|---|---|
| Finish the daily session | 10 |
| Answer a review (any answer counts) | 1 |
| Use the word of the day in a sentence | 3 |
| Play the wheel challenge / win it | 3 / +5 |
| Share a *Spotted in the wild* post | 5 |
| Streak bonus each day | +1 per day in a row, up to +10 |

Each action counts once per day where that makes sense, so repeating a session doesn't farm points. Nothing else is social. The app is built for a small invited group, not hard-wired for a fixed number of people.

## Rules

- **Real Italian, never translated into Italian.** All Italian is written in Italian from the start. Translation only goes the other way, as a hint.
- **English is the fallback, not the goal.** Meanings in the word data are English, and English explanations are always available on request, but Claudio uses as much Italian as each learner can handle.
- **Nothing licensed.** Only free and open sources, or content made for the app.
- **Concise and realistic.** When in doubt, leave it out.

## Approaches considered (how daily content gets made)

1. **Prepared path (chosen, revised in the tech grilling).** Lessons are written in Italian ahead of time by an AI writer and passed by a separate AI checker (the learners can't proofread Italian yet). A weekly job keeps about 30 lessons ready, so the path never ends. Each learner moves at their own pace, and word of the day and the wheel stay shared by date.
2. **Made fresh daily by AI per person.** This never runs out, but the Italian goes unchecked, which is risky for beginners, and people no longer share the same day.
3. **Prepared path plus a daily AI extra** (for example a café role-play). Kept for later.

*Chosen as the fit for "concise and realistic". The maintainer can overrule this.*

## Sources (all free)

- **Words and meanings:** kaikki.org Wiktionary extracts, ordered by an open Italian frequency list (for example Wiktionary's)
- **Audio:** Claude's own voice mode. No audio files are needed.
- **Dialogues and drills:** written by AI directly in Italian, then passed by a second, independent AI check. Learners can flag anything that sounds wrong, and the lesson is rewritten.

## Not in version one

Detailed pronunciation scoring · AI role-play · headlines · photos · songs · grammar lessons · tests · chat between users · a non-English interface.

## Later ideas (parked)

More wheel wedges: a headline the app picks itself (needs licensing) · photo of the day · gestures · song lines · AI role-play before a real-world mission. Also: fresh daily AI extras, and the app checking your pronunciation.

## How it's built (decided 11 Dec 2026)

- **No app and no graphics.** Each person talks to **Claude**, typing or speaking, on phone or computer. Claude was chosen for everyone.
- **"Claudio"** is the teacher's persona: a friendly Italian tutor who speaks English and explains nuance.
- **One shared connector** (a remote MCP server), which each person adds to their own Claude once. It works on the Free plan (one custom connector) and in voice mode. It holds:
  - the 2,000-word list (kaikki Wiktionary data plus a frequency list) and the prepared path (layers, frames, places, dialogues)
  - each person's review schedule, using FSRS, the open, research-backed method that Anki uses
  - today's session, the word of the day and the daily wheel spin (both the same for everyone), Spotted-in-the-wild posts, points, and the scoreboard
  - Claudio's session instructions, so every Claude teaches the same way
- **Hosting:** the server on Vercel, the data in Supabase. The free tiers cover a small group.
- **The path** is endless (top 10,000 words, 8 per lesson). A weekly GitHub Action writes and checks lessons with Claude Opus 5.5, keeping ~30 ready. If none is ready, the learner's own Claude writes one live.
- **Learners** each get a private link (real sign-in later), go at their own pace (1 or 2 lessons per session), and are graded only by Claudio, leniently, on meaning.
- **Environments:** two Supabase projects (dev and prod), a dev container for local work, and tests on every PR. No backups: it's a fun project.
- **Reminders** are outside the app: a daily phone reminder.
- **Later:** ChatGPT could use the same server if their plans support custom MCP with write tools.

*Left to the builder:* language and libraries, how each person is identified to the server, how much of the path is prepared before day one, and database layout.
