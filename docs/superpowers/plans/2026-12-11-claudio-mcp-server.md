# Claudio Italian Teacher (MCP server) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A remote MCP server, "Claudio", that each learner in a small group adds to their own Claude as a custom connector. It runs a daily Italian session (word of the day, new words, frame drills, dialogue, spaced-repetition review), a shared daily challenge wheel, and points with a scoreboard, all through speaking or writing.

**Architecture:** A Next.js app on Vercel exposes one MCP endpoint per user at `/u/{token}/mcp` via `mcp-handler`. Pure domain logic (scheduler, session, word of the day, wheel, points, scoreboard) sits behind a `Store` interface with an in-memory implementation for tests and a Supabase implementation for production. Content (the 2,000 words and the prepared path) is built offline by scripts, reviewed by the maintainer, and then seeded into Supabase.

**Tech Stack:** TypeScript, Node 20+, Next.js 16, `mcp-handler@^2` + `@modelcontextprotocol/server@^2` + `zod@^4`, `ts-fsrs@^6`, `@supabase/supabase-js@^2`, Vitest, `@anthropic-ai/sdk` (content script only).

**Spec:** `docs/superpowers/specs/2026-12-11-italian-app-design.md`

## Global Constraints

- Users: a small invited group of learners. It must work for any group size (users are rows, never hard-coded).
- No UI, no graphics, nothing to tap. Only speaking and writing: everything is MCP tools plus server `instructions`.
- In *Assurdo!* the learner may answer in any language, but Claudio always answers in Italian.
- Adaptive immersion levels by words learned: 1 = <150, 2 = 150–499, 3 = 500–1199, 4 = ≥1200. English explanations are always available on request.
- Interface language is English. All Italian content is written in Italian first, never translated into Italian.
- Nothing licensed: kaikki.org (Wiktionary, CC BY-SA), the FrequencyWords list (OpenSubtitles, CC BY-SA 4.0), and Claude-written content only.
- Goal is 2,000 words. Default pace is 8 new words a day, adjustable per user (1–30). Users may continue past 2,000.
- Reviews use FSRS (`ts-fsrs`) with default parameters. Never invent a scheduler.
- At most 20 reviews per session. A missed day never produces a backlog wall.
- The "day" for shared things (wheel spin, streaks) is the **UTC date** (simple and shared; time-zone offsets accepted).
- Wheel wedges in v1: `price_check`, `speed_swap`, `listen_and_pick`, `saying`, `real_world_mission`, `spotted_in_the_wild`, `assurdo`.
- Scoreboard metrics: points, current streak (days in a row), words learned (cards with ≥1 successful review).
- Points: finish session 10 · each review answered 1 · word of the day used 3 · wheel challenge played 3, won +5 · Spotted post 5 · streak bonus +min(streak, 10). Each award has a key and counts at most once per user per UTC date (review key is `review:<rank>`).
- Word of the day: the same for everyone. On days where `fnv1a(date) % 7 === 0` it's an advanced everyday word (outside the 2,000), otherwise a word from ranks 1–2000.

## Review Focus

1. **Coming back after 10 missed days** with ~150 due cards: `start_today` returns at most 20, most overdue first (lowest retrievability), and the session still feels normal. Test is in Task 2.
2. **A wrong or missing token** in the URL returns 401 and touches no data. One user can never read another's cards; the scoreboard shows only aggregates. Test is in Task 5.
3. **Calling `start_today` or `finish_session` twice on the same day** does not advance the path twice, double-count the streak, or award points twice. Test is in Task 3.
4. **The prepared path runs out** (current day > last prepared day): the session returns reviews only, plus `note: "No new path days prepared yet."`. It never throws. Test is in Task 3.
5. **`record_review` for a word the user has no card for** (Claude passing a wrong rank) returns an MCP error result with a clear message, not a crash. Test is in Task 5.

---

## File Structure

```
app/u/[token]/mcp/route.ts      MCP endpoint per user (auth by token)
src/domain/types.ts             Shared types (below)
src/domain/scheduler.ts         FSRS wrapper + backlog cap
src/domain/session.ts           Build today's session, finish session, streak
src/domain/wheel.ts             Deterministic daily spin + payloads
src/domain/points.ts            Point values + award helper
src/domain/scoreboard.ts        Aggregate metrics
src/store/store.ts              Store interface
src/store/memory.ts             In-memory Store (tests)
src/store/supabase.ts           Supabase Store (prod)
src/mcp/server.ts               registerClaudioTools(server, ctx)
src/mcp/instructions.ts         CLAUDIO_INSTRUCTIONS (persona + session script)
supabase/migrations/0001_init.sql
scripts/build-wordlist.ts       → content/words.json
scripts/generate-path.ts        → content/path.json (Claude API)
scripts/seed.ts                 content/*.json → Supabase
scripts/add-user.ts             creates user, prints connector URL
tests/**                        Vitest, mirrors src/
```

## Shared types (`src/domain/types.ts`, created in Task 1)

```ts
export type Rating = "again" | "hard" | "good" | "easy";
export interface Word { rank: number; lemma: string; pos: string; gloss: string; example?: string; advanced?: boolean }
export interface PathDay {
  day: number; layer: "survival" | "frames" | "slots" | "place";
  place?: "cafe" | "grocery" | "pharmacy"; wordRanks: number[];
  frame?: string; drills: string[]; dialogue: string; mission?: string;
}
export interface User { id: string; name: string; token: string; dailyNew: number }
export interface Progress { userId: string; currentDay: number; streak: number; lastSessionDate: string | null; startedDate: string | null }
export interface CardRow { userId: string; wordRank: number; fsrs: import("ts-fsrs").Card; learned: boolean }
export interface Spin { date: string; wedge: Wedge; payload: Record<string, unknown> }
export type Wedge = "price_check" | "speed_swap" | "listen_and_pick" | "saying" | "real_world_mission" | "spotted_in_the_wild" | "assurdo";
export interface Spotted { id: string; userId: string; text: string; sourceUrl: string; createdAt: string }
export interface Saying { id: number; italian: string; literal: string; meaning: string }
```

---

### Task 1: Project scaffold, types, Store interface, in-memory Store

**Files:**
- Create: `package.json`, `tsconfig.json`, `vitest.config.ts`, `next.config.ts`, `.env.example` (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`)
- Create: `src/domain/types.ts` (above), `src/store/store.ts`, `src/store/memory.ts`
- Test: `tests/store/memory.test.ts`

**Interfaces:**
- Produces `interface Store`:
  - `userByToken(token: string): Promise<User | null>`
  - `listUsers(): Promise<User[]>`
  - `getProgress(userId: string): Promise<Progress>` (creates the default `{currentDay: 1, streak: 0, lastSessionDate: null, startedDate: null}` if missing)
  - `saveProgress(p: Progress): Promise<void>`
  - `getPathDay(day: number): Promise<PathDay | null>`, `getWords(ranks: number[]): Promise<Word[]>`, `wordByLemma(lemma: string): Promise<Word | null>`
  - `getCards(userId: string): Promise<CardRow[]>`, `getCard(userId: string, rank: number): Promise<CardRow | null>`, `upsertCard(c: CardRow): Promise<void>`
  - `logReview(userId: string, rank: number, rating: Rating, at: Date): Promise<void>`
  - `getSpin(date: string): Promise<Spin | null>`, `saveSpin(s: Spin): Promise<void>` (a second save for the same date is ignored: first write wins)
  - `recordChallenge(date: string, userId: string, won: boolean): Promise<void>` (upsert per date+user), `challengesWon(userId: string): Promise<number>`
  - `addSpotted(userId: string, text: string, sourceUrl: string): Promise<Spotted>`, `latestSpotted(excludeUserId: string): Promise<Spotted | null>`
  - `randomSaying(seed: string): Promise<Saying>`
  - `listWords(opts: { advanced: boolean }): Promise<Word[]>` (non-advanced = ranks 1–2000 only, ordered by rank)
  - `awardPoints(userId: string, date: string, key: string, amount: number): Promise<boolean>` (false if that user+date+key already exists), `pointsTotal(userId: string): Promise<number>`
- Produces `class MemoryStore implements Store` with constructor `(seed: { users: User[]; words: Word[]; path: PathDay[]; sayings: Saying[] })`.

- [ ] **Step 1:** Scaffold Next.js + TS + Vitest. Install the stack's packages at the versions above.
- [ ] **Step 2: Write failing tests** `tests/store/memory.test.ts`:
  - `userByToken("t-anna")` returns Anna; `userByToken("nope")` returns `null`.
  - `getProgress("u1")` on a fresh store equals `{userId:"u1", currentDay:1, streak:0, lastSessionDate:null, startedDate:null}`.
  - `saveSpin` twice for `"2026-12-12"` with different wedges: `getSpin` returns the first.
  - `recordChallenge` twice for the same date and user (`true` then `false`): `challengesWon` is 0.
  - `awardPoints("u1","2026-12-12","session",10)` twice: first returns `true`, second `false`, and `pointsTotal("u1") === 10`.
- [ ] **Step 3:** Run `npx vitest run tests/store`. Expected: FAIL (module not found).
- [ ] **Step 4:** Implement `Store` and `MemoryStore`.
- [ ] **Step 5:** Run `npx vitest run tests/store`. Expected: PASS.
- [ ] **Step 6:** Commit `feat: scaffold, domain types, store interface, memory store`.

### Task 2: Scheduler (FSRS + backlog cap)

**Files:** Create `src/domain/scheduler.ts`. Test: `tests/domain/scheduler.test.ts`

**Interfaces:**
- Consumes: `CardRow`, `Rating`.
- Produces:
  - `newCard(userId: string, rank: number, now: Date): CardRow` (`createEmptyCard(now)`, `learned:false`)
  - `review(card: CardRow, rating: Rating, now: Date): CardRow` (ts-fsrs `fsrs().next` with `Rating.Again|Hard|Good|Easy`; sets `learned=true` when the rating is not `again`, and never sets it back to false)
  - `dueForToday(cards: CardRow[], now: Date, cap = 20): CardRow[]`: cards with `fsrs.due <= now`, sorted by retrievability ascending (`fsrs().get_retrievability(card, now, false)`), sliced to `cap`

- [ ] **Step 1: Write failing tests:**
  - `review(newCard(...), "good", now)` has `fsrs.due > now` and `learned === true`.
  - `review(..., "again", now)` on a new card has `learned === false`, and the due date is within 10 minutes.
  - **Backlog (Review Focus 1):** 150 cards due 1–10 days ago gives `dueForToday(...).length === 20`, and the first card is the most overdue (lowest retrievability).
  - Cards with a future due date are excluded.
- [ ] **Step 2:** Run `npx vitest run tests/domain/scheduler.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat: FSRS scheduler with 20-card backlog cap`.

### Task 3: Daily session and streak

**Files:** Create `src/domain/session.ts`. Test: `tests/domain/session.test.ts`

**Interfaces:**
- Consumes: `Store`, `newCard`, `dueForToday`.
- Produces:
  - `utcDate(now: Date): string` → `"YYYY-MM-DD"`
  - `startToday(store: Store, user: User, now: Date): Promise<TodaySession>` where
    `TodaySession = { day: number; wordOfTheDay: Word; immersion: { level: 1 | 2 | 3 | 4; wordsLearned: number }; layer: PathDay["layer"] | null; place?: string; newWords: Word[]; frame?: string; drills: string[]; dialogue?: string; reviews: { rank: number; lemma: string; gloss: string }[]; note?: string }`
  - `finishSession(store: Store, user: User, now: Date): Promise<Progress>`
  - `immersionLevel(wordsLearned: number): 1 | 2 | 3 | 4` (bands in Global Constraints)
  - `wordOfTheDay(store: Store, date: string): Promise<Word>` (rule in Global Constraints; index = `fnv1a(date + ":wotd") % list.length`)
  - In `src/domain/points.ts`: `POINTS = { session: 10, review: 1, wordOfTheDay: 3, challengePlayed: 3, challengeWon: 5, spotted: 5, streakCap: 10 } as const` and `fnv1a(s: string): number` (shared hash)

**Rules:**
- `startToday` uses the path day `progress.currentDay`. It creates cards for that day's `wordRanks` (only if missing, so it's idempotent) and takes up to `user.dailyNew` of them. Reviews are `dueForToday`, excluding today's new words. If `getPathDay` returns null: `newWords: []`, `layer: null`, `note: "No new path days prepared yet."`.
- `finishSession`: if `lastSessionDate === today`, it returns the progress unchanged. Otherwise it sets `currentDay += 1`, sets `streak` to `streak + 1` if `lastSessionDate === yesterday` and to `1` otherwise, sets `lastSessionDate = today`, and sets `startedDate ??= today`. It then awards `session` (10) and `streak` (`min(streak, 10)`).

- [ ] **Step 1: Write failing tests:**
  - Day 1 returns its words, frame, dialogue and no reviews.
  - `immersionLevel`: 0 → 1, 149 → 1, 150 → 2, 499 → 2, 500 → 3, 1199 → 3, 1200 → 4. `startToday` reports `immersion.wordsLearned` equal to the count of `learned` cards.
  - `wordOfTheDay` is the same for two users on the same date, and comes from the advanced list on a date where `fnv1a(date) % 7 === 0`.
  - **Idempotent (Review Focus 3):** `startToday` twice creates the cards once. `finishSession` twice on the same date gives `currentDay === 2`, `streak === 1` and `pointsTotal === 11` (10 + streak bonus 1).
  - Consecutive dates give streak 2. A gap of 2 days resets the streak to 1.
  - **Path runs out (Review Focus 4):** `currentDay` beyond the last path day returns `newWords: []` and the note, with reviews still present.
- [ ] **Step 2:** Run `npx vitest run tests/domain/session.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat: daily session, word of the day, streaks and session points`.

### Task 4: Challenge wheel, points and scoreboard

**Files:** Create `src/domain/wheel.ts`, `src/domain/scoreboard.ts`. Test: `tests/domain/wheel.test.ts`, `tests/domain/scoreboard.test.ts`

**Interfaces:**
- Produces:
  - `spinForDate(store: Store, user: User, date: string): Promise<Spin>`: returns the stored spin for the date, or creates one. The wedge is picked by `hash(date) % wedges.length` (any stable string hash, e.g. FNV-1a), so it's the same for everyone. If the picked wedge is `spotted_in_the_wild` and `latestSpotted(user.id)` is null, fall back to the next wedge in the list order.
  - Payload per wedge:
    - `price_check`: `{ euros: number, cents: number }` from a seeded RNG on the date (euros 1–20, cents ∈ {0, 10, 20, 50, 90}). Claude says the price in Italian, and the user types the number.
    - `speed_swap`: `{ frame }` from the user's latest path day that has a frame.
    - `listen_and_pick`: `{ dialogue }` from the user's latest path day.
    - `saying`: `randomSaying(date)`.
    - `real_world_mission`: `{ mission }` from the latest path day with a mission.
    - `spotted_in_the_wild`: the `Spotted` row.
    - `assurdo`: `{ knownLemmas: string[], newLemma: string }`. `knownLemmas` are up to 3 random learned words of the user; `newLemma` is the next unseen word above their highest rank. Claudio invents the absurd sentence live, in Italian.
  - Because payloads that depend on the user are computed per user, store only `{date, wedge}` as shared, and compute the payload at read time.
  - `playChallenge(store: Store, user: User, date: string, won: boolean): Promise<number>`: records it and awards `challenge` (3, plus 5 if won). Returns the points awarded (0 if already played today).
  - `scoreboard(store: Store): Promise<{ name: string; points: number; streak: number; wordsLearned: number }[]>`, sorted by `points` descending.

- [ ] **Step 1: Write failing tests:**
  - Two users on the same date get the same `wedge`.
  - `spotted_in_the_wild` with no posts falls back to another wedge.
  - `price_check` payload is stable for the same date.
  - The scoreboard counts only `learned` cards, sorts by points, and returns names, never tokens.
  - `playChallenge(..., won: true)` gives 8. A second call the same day gives 0.
- [ ] **Step 2:** Run `npx vitest run tests/domain`. Expected: FAIL on the new tests.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat: daily challenge wheel, points and scoreboard`.

### Task 5: MCP tools, Claudio instructions, per-user endpoint

**Files:** Create `src/mcp/server.ts`, `src/mcp/instructions.ts`, `app/u/[token]/mcp/route.ts`. Test: `tests/mcp/server.test.ts`

**Interfaces:**
- Consumes: everything above.
- Produces `registerClaudioTools(server, ctx: { store: Store; user: User; now: () => Date })` registering:

| Tool | Input (zod) | Returns (JSON text) |
|---|---|---|
| `start_today` | none | `TodaySession` |
| `record_review` | `{ rank: int, rating: enum Rating }` | `{ rank, nextDue }` (awards `review:<rank>`, 1) |
| `use_word_of_the_day` | `{ sentence: string }` | `{ awarded: number }` (Claudio calls it only after judging the sentence correct; awards `wotd`, 3) |
| `finish_session` | none | `{ streak, currentDay }` |
| `spin_wheel` | none | `Spin` (payload for this user) |
| `record_challenge` | `{ won: boolean }` | `{ awarded: number }` (via `playChallenge`) |
| `post_spotted` | `{ text: string max 300, sourceUrl: url }` | `Spotted` (awards `spotted`, 5) |
| `add_word` | `{ lemma: string }` | `{ rank }` or error "Not in the word list yet" |
| `set_pace` | `{ newPerDay: int 1–30 }` | `{ dailyNew }` |
| `get_scoreboard` | none | scoreboard |

- `route.ts`: `POST`/`GET`/`DELETE` handlers look up `params.token` through `store.userByToken`. Unknown token gives `new Response("Unauthorized", {status: 401})`. Otherwise build `createMcpHandler(s => registerClaudioTools(s, ctx), { serverInfo: { name: "claudio", version: "1.0.0" }, instructions: CLAUDIO_INSTRUCTIONS })` and return `handler(req)`.
- `CLAUDIO_INSTRUCTIONS` must say: you are Claudio, a warm Italian tutor who speaks English. Everything happens by speaking or writing; never offer buttons or ask the user to tap. Speak Italian according to `immersion.level` from `start_today`: level 1, English with Italian for greetings, praise and the day's phrases; level 2, simple Italian for greetings, praise and instructions, with English explanations; level 3, mostly Italian using words the learner knows, with English only for grammar and nuance; level 4, Italian only. Whenever the learner asks for English, explain in English, then return to the level. When the user wants to practise, call `start_today`. Open with the *parola del giorno* and invite the user to use it in a sentence (call `use_word_of_the_day` when they get it right). Introduce the new words in context, run the frame drills, read the dialogue (slowly first in voice mode), act out the dialogue with the user playing themselves, and then quiz each review (rating via `record_review`, choosing again/hard/good/easy from how the user did). Call `finish_session`, tell the user their points, then offer `spin_wheel`. Explain meaning and *why* Italians say it that way; never just translate. Any Italian you write is composed in Italian, never translated into Italian. For `assurdo`, invent one short, absurd Italian sentence or passage using `knownLemmas` + `newLemma` (in the spirit of *Sono il diavolo nel mezzo*). The user may guess in any language, but you answer only in Italian, with hints in simple Italian, until they crack it; if they say "add it", call `add_word`. Keep sessions 5–10 minutes. Be encouraging after missed days, and never mention backlogs.

- [ ] **Step 1: Write failing tests** (call the route handler with `new Request(...)` using a `MemoryStore`, via the MCP JSON-RPC `tools/call`):
  - **Auth (Review Focus 2):** an unknown token gives status 401. Anna's token cannot affect Marco's cards (after Anna's `record_review`, Marco's `getCards` is unchanged).
  - **Bad rank (Review Focus 5):** `record_review {rank: 99999}` returns `isError: true` with the text "No card for that word".
  - `start_today` → `record_review` → `finish_session` round trip gives `streak: 1`.
  - `tools/list` returns exactly the 10 tools above.
- [ ] **Step 2:** Run `npx vitest run tests/mcp`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npx vitest run`. Expected: all PASS.
- [ ] **Step 5:** Commit `feat: Claudio MCP tools and per-user endpoint`.

### Task 6: Supabase schema and store

**Files:** Create `supabase/migrations/0001_init.sql`, `src/store/supabase.ts`. Test: `tests/store/supabase.test.ts` (runs the same contract tests as Task 1 against Supabase)

- Tables: `users(id uuid pk default gen_random_uuid(), name text, token text unique, daily_new int default 8)`, `words(rank int pk, lemma text unique, pos text, gloss text, example text, advanced bool default false)`, `path_days(day int pk, layer text, place text, word_ranks int[], frame text, drills jsonb, dialogue text, mission text)`, `progress(user_id uuid pk references users, current_day int, streak int, last_session_date date, started_date date)`, `cards(user_id uuid, word_rank int, fsrs jsonb, learned bool, due timestamptz, pk(user_id, word_rank))`, `review_log(id bigserial, user_id uuid, word_rank int, rating text, reviewed_at timestamptz)`, `spins(date date pk, wedge text)`, `challenge_results(date date, user_id uuid, won bool, pk(date,user_id))`, `spotted(id uuid pk default gen_random_uuid(), user_id uuid, text text, source_url text, created_at timestamptz default now())`, `sayings(id serial pk, italian text, literal text, meaning text)`, `points(user_id uuid, date date, key text, amount int, pk(user_id, date, key))`.
- RLS is enabled on all tables with no policies. Only the server's service-role key reads or writes.
- `saveSpin` uses `insert ... on conflict (date) do nothing`.
- Refactor the Task 1 tests into `tests/store/contract.ts` exporting `runStoreContract(makeStore)`, used by both store test files. The Supabase file runs against a local stack (`npx supabase start`, which needs Docker) using `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` from `supabase status`.

- [ ] **Step 1:** Write the migration and the contract refactor.
- [ ] **Step 2:** Run `npx supabase start && npx supabase db reset && npx vitest run tests/store`. Expected: Supabase tests FAIL (no implementation).
- [ ] **Step 3:** Implement `SupabaseStore`. Make `route.ts` use it when `SUPABASE_URL` is set.
- [ ] **Step 4:** Run the same command. Expected: PASS for both stores.
- [ ] **Step 5:** Commit `feat: Supabase schema and store`.

### Task 7: Build the 2,000-word list

**Files:** Create `scripts/build-wordlist.ts`, output `content/words.json`, `content/sayings.json`, `content/advanced-words.json`. Test: `tests/scripts/wordlist.test.ts` on a fixture of 20 kaikki lines + a 30-line frequency file.

- Inputs (downloaded to `data/`, which is git-ignored): `https://kaikki.org/dictionary/Italian/kaikki.org-dictionary-Italian.jsonl` and `https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/it/it_50k.txt`.
- `buildWordList(kaikkiLines: AsyncIterable<string>, freqLines: string[], limit = 2000): Word[]`:
  - Map each inflected form to its lemma using kaikki senses with `form_of`.
  - Walk the frequency list in order, resolve each form to its lemma, skip lemmas already taken, proper nouns (`pos === "name"`), and entries with no English gloss.
  - Stop at `limit`. `gloss` is the first sense gloss, and `example` is the first example text if present.
- `pickAdvancedWords(kaikkiLines, freqLines, taken: Set<string>, limit = 150): Word[]`: nouns ranked 2001–20000 in the frequency list whose kaikki `topics` or `categories` include one of `household`, `transport`, `food`, `medicine`, `shops`, `clothing`, `weather`. Ranks start at 20001, `advanced: true`. Test: a fixture noun tagged `household` at frequency rank 5000 (e.g. *lavatrice*) is picked, and one already in the 2,000 is not.
- `extractSayings(kaikkiLines): Saying[]`: entries with `pos` "phrase" or "proverb", the gloss as `meaning`, and `literal` from the `literal_meaning` field if present (otherwise `""`). Keep ≤ 300.
- Tests: forms `sono`/`è` both resolve to lemma `essere`, which appears once at the rank of the first form. Proper nouns are skipped. `limit` is respected.

- [ ] Steps: write test → run it (FAIL) → implement → run (PASS) → run the real script → check that `content/words.json` has 2,000 entries, and spot-check that ranks 1–20 look like ("essere", "avere", "non", "che", …) → commit `feat: build 2,000-word list from kaikki + frequency list` (include `content/*.json`, plus attribution for both sources in `README.md`).

### Task 8: Generate the prepared path (the maintainer reviews it)

**Files:** Create `scripts/generate-path.ts`, output `content/path.json`; `scripts/seed.ts`. Test: `tests/scripts/path.test.ts` (validates the JSON with a zod schema for `PathDay[]`)

- Scope for launch: **days 1–60**. That covers the survival kit (days 1–7), frames (8–14), then café (15–30), grocery (31–45) and pharmacy (46–60), with numbers, days and months woven in through prices and opening hours. Each day uses the next 8 frequency words, swapping in place-specific words only where the place requires them. Place vocabulary beyond the list is added to `words.json` with ranks starting at 10001.
- The generator calls the Claude API (check the `claude-api` skill for the current model id and SDK usage when executing). One call per day, with the prompt rule: *"Write in Italian directly. Do not translate from English."* The output must match the `PathDay` zod schema, and the call is retried once on a schema failure.
- `scripts/seed.ts` upserts words (including advanced words), sayings and path days into Supabase. It's idempotent.
- **Human gate:** after generating, export `content/path-review.md` (one readable section per day). **The maintainer reads it and flags fixes before seeding.**

- [ ] Steps: write the schema test → FAIL → implement the generator and seed → PASS → generate days 1–60 → write `path-review.md` → commit `feat: prepared path days 1–60 (pending the maintainer's review)` → **stop and ask the maintainer to review**.

### Task 9: Deploy and connect

- [ ] Create the Supabase project and apply the migration (Supabase connector or CLI). Run `scripts/seed.ts`.
- [ ] Deploy to Vercel with env vars `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- [ ] Run `scripts/add-user.ts <name>` for each learner. Each prints `https://<app>.vercel.app/u/<32-byte random hex>/mcp`.
- [ ] Smoke test: `npx @modelcontextprotocol/inspector` against one learner's URL calls `start_today` and `spin_wheel` successfully. A wrong token returns 401.
- [ ] Each learner adds their URL in Claude → Settings → Connectors → Add custom connector (on the web), then on the phone says *"Ciao Claudio, let's do today's Italian"* in voice mode.
- [ ] Send each learner their own URL privately (each URL is a password).
