# Italian app: idea-stage design

*11 December 2026 · Status: approved by Thordur, 11 Dec 2026 · Tech decided the same day (see the last section)*

## What it is and why

A small, personal Italian app made by Thordur, for Thordur, Jonni and Högni. It is not a product and won't compete with other apps. All three are Icelandic and start from near zero ("buongiorno", "un caffè, per favore"). Jonni lives in Italy.

**The goal: the 2,000 most common words.** This is a realistic target, not mastery. A common rule of thumb is that about 2,000 words cover most of everyday conversation. Anyone who wants more (Jonni, who lives there) can keep going past 2,000 at their own pace.

**First milestone on the way:** being able to get by out loud at a café, a grocery store and a pharmacy, including numbers, prices, days and months.

**Pace (Claude's proposal):** about 8 new words a day reaches 2,000 in roughly 8–9 months. Each person can turn their own pace up or down.

**Guiding principle:** don't reinvent the wheel on the basics. Use proven methods: frequency order, spaced repetition with an established scheduling method, words learned in context, and listening before speaking. The originality goes into the fun and challenge layer, which is ours to invent.

## What makes adult learning hard, and the answer

| Hurdle | What the app does |
|---|---|
| Forgetting to practise; words fade without consistency (Thordur) | A daily reminder at a chosen time. Short sessions of 5–10 minutes, where even 3 minutes counts. Spaced repetition decides what to review. A missed day never turns into a backlog wall: only the most important reviews show, and the rest are spread out. |
| Fast native speech | Claudio speaks slowly first, then at normal speed when asked. |
| Words don't stick on their own | New words always appear inside the day's dialogue, never only as flashcards. |

## Version one

**The daily session** (the same new content for everyone that day):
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
- *Price check*: hear a price in Italian, type the number
- *Speed swap*: fill a phrase frame with as many words as you can before the timer ends
- *Listen and pick*: hear a short café exchange and pick what was asked for
- *Saying of the week*: an Italian saying from Wiktionary, with the AI explaining why it's said that way
- *Spotted in the wild*: one of you finds a real Italian headline or fun short passage that uses words from your 2,000 and pastes it in, with a link to where it came from. The app highlights the words you know. The others guess what it means, with AI hints step by step. Keep it short, a headline or a sentence or two, the same as sharing it in a group chat between friends. This brings in real, untranslated Italian without the app collecting anything itself.
- *Language bridge*: a random, bizarre phrase, written in Italian, built around a word you already know (*sono*) plus one or two you don't (*angolo*). Underneath it is the same phrase in English, Icelandic, German and Danish. You work out the new word from the patterns and look-alikes, and the odder the sentence, the better it sticks. For example: *Sono da solo nell'angolo* · I am alone in the corner · Ég er einn úti í horni · Ich bin allein in der Ecke. Or: *Sono il diavolo nel mezzo* · I am the devil in the middle · Ich bin der Teufel in der Mitte. A new word you've worked out can be added to your reviews with one tap. The Italian is always the original, and the other languages are only bridges.
- *Real-world mission*: do it for real (Jonni, at the café) or save it for the next trip

Everyone gets the same spin result each day, so results can be compared. New wedges can be added over time.

**Help when stuck:** meanings are in English. Tapping a word or phrase gets an AI explanation of what it really means and why Italians say it that way. It explains rather than just translating.

**Together:** a "who's used it more" comparison (days in a row, words learned toward 2,000, and wheel challenges won). Nothing else social. The app is built for a small invited group, not hard-wired for exactly two or three.

## Rules

- **Real Italian, never translated into Italian.** All Italian is written in Italian from the start. Translation only goes the other way, as a hint.
- **The app's language is English.** The word data is in English, and nuance gets explained rather than translated.
- **Nothing licensed.** Only free and open sources, or content made for the app.
- **Concise and realistic.** When in doubt, leave it out.

## Approaches considered (how daily content gets made)

1. **Prepared path (chosen).** The whole path is written in Italian and voiced in advance, and Thordur checks it once. Everyone follows the same days, and only reviews are personal. It's simple, the Italian is checked before anyone learns it, and everyone shares the same dialogue to talk about. The downside is that new material has to be written when the path runs out.
2. **Made fresh daily by AI per person.** This never runs out, but the Italian goes unchecked, which is risky for beginners, and people no longer share the same day.
3. **Prepared path plus a daily AI extra** (for example a café role-play). Kept for later.

*Chosen by Claude as the fit for "concise, realistic, made by me". Thordur can overrule this.*

## Sources (all free)

- **Words and meanings:** kaikki.org Wiktionary extracts, ordered by an open Italian frequency list (for example Wiktionary's)
- **Audio:** Claude's own voice mode. No audio files are needed.
- **Dialogues and drills:** written by AI directly in Italian, then checked by Thordur. Native sentences from Tatoeba can be mixed in.

## Not in version one

Detailed pronunciation scoring · AI role-play · headlines · photos · songs · grammar lessons · tests · chat between users · an Icelandic interface.

## Later ideas (parked)

More wheel wedges: a headline the app picks itself (needs licensing) · photo of the day · gestures · song lines · AI role-play before a real-world mission. Also: fresh daily AI extras, and the app checking your pronunciation.

## How it's built (decided 11 Dec 2026)

- **No app and no graphics.** Each person talks to **Claude**, typing or speaking, on phone or computer. Thordur chose Claude for all three.
- **"Claudio"** is the teacher's persona: a friendly Italian tutor who speaks English and explains nuance.
- **One shared connector** (a remote MCP server), which each person adds to their own Claude once. It works on the Free plan (one custom connector) and in voice mode. It holds:
  - the 2,000-word list (kaikki Wiktionary data plus a frequency list) and the prepared path (layers, frames, places, dialogues)
  - each person's review schedule, using FSRS, the open, research-backed method that Anki uses
  - today's session, the daily wheel spin (the same for everyone), Spotted-in-the-wild posts, and the scoreboard
  - Claudio's session instructions, so every Claude teaches the same way
- **Hosting:** the server on Vercel, the data in Supabase. Thordur has both, and the free tiers cover three people.
- **The prepared path** is written in Italian by Claude ahead of time, and Thordur checks it.
- **Reminders** are outside the app: a daily phone reminder.
- **Later:** ChatGPT could use the same server if their plans support custom MCP with write tools.

*Left to the builder:* language and libraries, how each person is identified to the server, how much of the path is prepared before day one, and database layout.
