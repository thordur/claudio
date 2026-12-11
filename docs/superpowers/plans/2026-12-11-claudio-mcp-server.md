# Claudio Italian Teacher (MCP server) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A remote MCP server, "Claudio", that each learner in a small group adds to their own Claude as a custom connector. It runs a daily Italian session (word of the day, new words, frame drills, dialogue, spaced-repetition review), a shared daily challenge wheel, and points with a scoreboard, all through speaking or writing.

**Architecture:** A Next.js app on Vercel exposes one MCP endpoint per user at `/u/{token}/mcp` via `mcp-handler`. Pure domain logic (scheduler, session, word of the day, wheel, points, scoreboard) sits behind a `Store` interface with an in-memory implementation for tests and a Supabase implementation for production. Words are built offline from open data. Lessons are written by an AI writer and passed by a separate AI checker in a weekly GitHub Action that keeps a buffer of ~30 lessons in Supabase; no human proofreads lessons.

**Tech Stack:** TypeScript, Node 20+, Next.js 16, `mcp-handler@^2` + `@modelcontextprotocol/server@^2` + `zod@^4`, `ts-fsrs@^6`, `@supabase/supabase-js@^2`, Vitest, GitHub Actions, `@anthropic-ai/sdk` (top-up job only, model `claude-opus-5-5`).

**Spec:** `docs/superpowers/specs/2026-12-11-italian-app-design.md`

## Global Constraints

- Users: a small invited group of learners. It must work for any group size (users are rows, never hard-coded).
- No UI, no graphics, nothing to tap. Only speaking and writing: everything is MCP tools plus server `instructions`.
- In *Assurdo!* the learner may answer in any language, but Claudio always answers in Italian.
- Adaptive immersion levels by words learned: 1 = <150, 2 = 150–499, 3 = 500–1199, 4 = ≥1200. English explanations are always available on request.
- Interface language is English. All Italian content is written in Italian first, never translated into Italian.
- Nothing licensed: kaikki.org (Wiktionary, CC BY-SA), the FrequencyWords list (OpenSubtitles, CC BY-SA 4.0), and Claude-written content only.
- Goal is 2,000 words; the path is endless and follows frequency through the top 10,000. One word = one dictionary form (lemma).
- Lesson N covers word ranks `(N-1)*8+1 … N*8` (non-advanced words). Pace = lessons per session, 1 (default) or 2. Each learner has their own position; a missed day never skips a lesson.
- Lessons: written by the writer (Opus 5.5) and passed by a separate checker (Opus 5.5). A failed lesson is rewritten once with the checker's problems; a second failure marks it `skipped`. No human proofreading.
- Buffer: the weekly top-up keeps lessons written up to `max(position) + 30`. If a learner reaches a lesson that isn't `ready`, the session returns a `liveLesson` and the learner's own Claude writes it on the spot.
- Grading: only Claudio grades, leniently, on meaning (small spelling/accent slips and voice mishearings count as right).
- Two Supabase projects: `dev` (local + Vercel previews) and `prod` (main). No backups.
- The Anthropic API key lives only in a local git-ignored `.env` and as the GitHub Actions secret `ANTHROPIC_API_KEY`; never in the repo or on Vercel.
- Reviews use FSRS (`ts-fsrs`) with default parameters. Never invent a scheduler.
- At most 20 reviews per session. A missed day never produces a backlog wall. When more than 20 reviews are due, the session is review-only: no new lesson until they are back under control (decided after the final review).
- The "day" for shared things (wheel spin, streaks) is the **UTC date** (simple and shared; time-zone offsets accepted).
- Wheel wedges in v1: `price_check`, `speed_swap`, `listen_and_pick`, `saying`, `real_world_mission`, `spotted_in_the_wild`, `assurdo`.
- Scoreboard metrics: points, current streak (days in a row), words learned (cards with ≥1 successful review).
- Points: finish session 10 · each review answered 1 · word of the day used 3 · wheel challenge played 3, won +5 · Spotted post 5 · streak bonus +min(streak, 10). Each award has a key and counts at most once per user per UTC date (review key is `review:<rank>`).
- Word of the day: the same for everyone. On days where `fnv1a(date) % 7 === 0` it's an advanced everyday word (outside the 2,000), otherwise a word from ranks 1–2000.

## Review Focus

1. **Coming back after 10 missed days** with ~150 due cards: `start_today` returns at most 20, most overdue first (lowest retrievability), and the session still feels normal. Test is in Task 2.
2. **A wrong or missing token** in the URL returns 401 and touches no data. One user can never read another's cards; the scoreboard shows only aggregates. Test is in Task 5.
3. **Calling `start_today` or `finish_session` twice on the same day** does not advance the path twice, double-count the streak, or award points twice. Test is in Task 3.
4. **The buffer runs dry or the next lesson is flagged/skipped:** the session returns `liveLesson` with that lesson's words, Claudio writes it live, and finishing still advances the position. It never throws. Test is in Task 3.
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
src/lessons/plan.ts             lessonBrief: which layer/place/words a lesson covers
src/lessons/writer.ts           writeLesson (Opus 5.5)
src/lessons/checker.ts          checkLesson (separate Opus 5.5 call)
supabase/migrations/0001_init.sql
scripts/build-wordlist.ts       → content/words.json (10,000), advanced-words.json, sayings.json
scripts/seed.ts                 content/*.json → Supabase (idempotent)
scripts/top-up.ts               writer + checker → lessons in Supabase
scripts/learner.ts              add | rotate | remove a learner, prints link
.github/workflows/ci.yml        tests on every PR
.github/workflows/top-up.yml    weekly lesson top-up
.devcontainer/                  Node 20 + Docker + Supabase CLI
DEVELOPMENT.md                  how to run and contribute
tests/**                        Vitest, mirrors src/
```

## Shared types (`src/domain/types.ts`, created in Task 1)

```ts
export type Rating = "again" | "hard" | "good" | "easy";
export interface Word { rank: number; lemma: string; pos: string; gloss: string; example?: string; advanced?: boolean }
export interface Lesson {
  number: number; layer: "survival" | "frames" | "slots" | "place" | "everyday";
  place?: string; wordRanks: number[]; frame?: string; drills: string[];
  dialogue: string; mission?: string; status: "ready" | "flagged" | "skipped";
}
export interface User { id: string; name: string; token: string; pace: 1 | 2 }
export interface Progress { userId: string; position: number; streak: number; lastSessionDate: string | null; startedDate: string | null; lastLessons: number[] }
export interface CardRow { userId: string; wordRank: number; fsrs: import("ts-fsrs").Card; learned: boolean }
export interface Spin { date: string; wedge: Wedge; payload: Record<string, unknown> }
export type Wedge = "price_check" | "speed_swap" | "listen_and_pick" | "saying" | "real_world_mission" | "spotted_in_the_wild" | "assurdo";
export interface Spotted { id: string; userId: string; text: string; sourceUrl: string; createdAt: string }
export interface Saying { id: number; italian: string; literal: string; meaning: string }
```

---

### Task 1: Project scaffold, types, Store interface, in-memory Store

**Files:**
- Create: `package.json`, `tsconfig.json`, `vitest.config.ts`, `next.config.ts`, `.gitignore` (`.env`, `data/`), `.env.example` (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`)
- Create: `.devcontainer/devcontainer.json` (Node 20 image, `docker-in-docker` feature, `postCreateCommand: npm ci && npm i -g supabase`), `.github/workflows/ci.yml` (on `pull_request`: `npm ci`, `npx tsc --noEmit`, `npx vitest run`), `DEVELOPMENT.md` (open in container → `supabase start` → `npm run dev` → test with `npx @modelcontextprotocol/inspector` → open a PR), and a pre-commit check that rejects staged text matching `sk-ant-`
- Create: `src/domain/types.ts` (above), `src/store/store.ts`, `src/store/memory.ts`
- Test: `tests/store/memory.test.ts`

**Interfaces:**
- Produces `interface Store`:
  - `userByToken(token: string): Promise<User | null>`
  - `listUsers(): Promise<User[]>`
  - `addUser(name: string, token: string): Promise<User>`, `setToken(name: string, token: string): Promise<void>`, `removeUser(name: string): Promise<void>` (removes their progress, cards, points too)
  - `getProgress(userId: string): Promise<Progress>` (creates the default `{position: 1, streak: 0, lastSessionDate: null, startedDate: null, lastLessons: []}` if missing)
  - `saveProgress(p: Progress): Promise<void>`
  - `getLesson(n: number): Promise<Lesson | null>`, `upsertLesson(l: Lesson): Promise<void>`, `flagLesson(n: number, userId: string, note: string): Promise<void>` (sets status `flagged`), `lessonsNeedingWork(upTo: number): Promise<number[]>` (missing, flagged or skipped numbers ≤ upTo), `setPace(userId: string, pace: 1 | 2): Promise<void>`, `getWords(ranks: number[]): Promise<Word[]>`, `wordByLemma(lemma: string): Promise<Word | null>`
  - `getCards(userId: string): Promise<CardRow[]>`, `getCard(userId: string, rank: number): Promise<CardRow | null>`, `upsertCard(c: CardRow): Promise<void>`
  - `logReview(userId: string, rank: number, rating: Rating, at: Date): Promise<void>`
  - `getSpin(date: string): Promise<Spin | null>`, `saveSpin(s: Spin): Promise<void>` (a second save for the same date is ignored: first write wins)
  - `recordChallenge(date: string, userId: string, won: boolean): Promise<void>` (upsert per date+user), `challengesWon(userId: string): Promise<number>`
  - `addSpotted(userId: string, text: string, sourceUrl: string): Promise<Spotted>`, `latestSpotted(excludeUserId: string): Promise<Spotted | null>`
  - `randomSaying(seed: string): Promise<Saying>`
  - `listWords(opts: { advanced: boolean; maxRank?: number }): Promise<Word[]>` (ordered by rank)
  - `awardPoints(userId: string, date: string, key: string, amount: number): Promise<boolean>` (false if that user+date+key already exists), `pointsTotal(userId: string): Promise<number>`
- Produces `class MemoryStore implements Store` with constructor `(seed: { users: User[]; words: Word[]; lessons: Lesson[]; sayings: Saying[] })`.

- [ ] **Step 1:** Scaffold Next.js + TS + Vitest. Install the stack's packages at the versions above.
- [ ] **Step 2: Write failing tests** `tests/store/memory.test.ts`:
  - `userByToken("t-anna")` returns Anna; `userByToken("nope")` returns `null`.
  - `getProgress("u1")` on a fresh store equals `{userId:"u1", position:1, streak:0, lastSessionDate:null, startedDate:null, lastLessons:[]}`.
  - `lessonsNeedingWork(5)` with lessons 1–3 ready and 2 then flagged returns `[2, 4, 5]`.
  - `saveSpin` twice for `"2026-12-12"` with different wedges: `getSpin` returns the first.
  - `recordChallenge` twice for the same date and user (`true` then `false`): `challengesWon` is 0.
  - `awardPoints("u1","2026-12-12","session",10)` twice: first returns `true`, second `false`, and `pointsTotal("u1") === 10`.
- [ ] **Step 3:** Run `npx vitest run tests/store`. Expected: FAIL (module not found).
- [ ] **Step 4:** Implement `Store` and `MemoryStore`.
- [ ] **Step 5:** Run `npx vitest run tests/store`. Expected: PASS.
- [ ] **Step 6:** Commit `feat: scaffold, dev container, CI, store interface, memory store`.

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

### Task 3: Daily session, lessons and streak

**Files:** Create `src/domain/session.ts`. Test: `tests/domain/session.test.ts`

**Interfaces:**
- Consumes: `Store`, `newCard`, `dueForToday`.
- Produces:
  - `utcDate(now: Date): string` → `"YYYY-MM-DD"`
  - `startToday(store: Store, user: User, now: Date): Promise<TodaySession>` where
    `TodaySession = { wordOfTheDay: Word; immersion: { level: 1 | 2 | 3 | 4; wordsLearned: number }; lessons: Lesson[]; liveLesson?: { number: number; newWords: Word[] }; reviews: { rank: number; lemma: string; gloss: string }[] }`
  - `lessonWordRanks(n: number): number[]` → `(n-1)*8+1 … n*8`
  - `finishSession(store: Store, user: User, now: Date): Promise<Progress>`
  - `immersionLevel(wordsLearned: number): 1 | 2 | 3 | 4` (bands in Global Constraints)
  - `wordOfTheDay(store: Store, date: string): Promise<Word>` (rule in Global Constraints; index = `fnv1a(date + ":wotd") % list.length`)
  - In `src/domain/points.ts`: `POINTS = { session: 10, review: 1, wordOfTheDay: 3, challengePlayed: 3, challengeWon: 5, spotted: 5, streakCap: 10 } as const` and `fnv1a(s: string): number` (shared hash)

**Rules:**
- `startToday` takes lessons `position … position + pace - 1`. A `ready` lesson goes into `lessons`; the first one that is missing, flagged or skipped becomes `liveLesson` (its `lessonWordRanks`) and stops there. It creates cards for all their word ranks (only if missing, so it's idempotent) and stores the numbers in `progress.lastLessons`. Reviews are `dueForToday`, excluding today's new words.
- `finishSession`: if `lastSessionDate === today`, it returns the progress unchanged. Otherwise it sets `position += lastLessons.length`, sets `streak` to `streak + 1` if `lastSessionDate === yesterday` and to `1` otherwise, sets `lastSessionDate = today`, and sets `startedDate ??= today`. It then awards `session` (10) and `streak` (`min(streak, 10)`).

- [ ] **Step 1: Write failing tests:**
  - Lesson 1 returns its words, frame, dialogue and no reviews. With `pace: 2`, lessons 1 and 2 are returned, and finishing moves `position` to 3.
  - `immersionLevel`: 0 → 1, 149 → 1, 150 → 2, 499 → 2, 500 → 3, 1199 → 3, 1200 → 4. `startToday` reports `immersion.wordsLearned` equal to the count of `learned` cards.
  - `wordOfTheDay` is the same for two users on the same date, and comes from the advanced list on a date where `fnv1a(date) % 7 === 0`.
  - **Idempotent (Review Focus 3):** `startToday` twice creates the cards once. `finishSession` twice on the same date gives `position === 2`, `streak === 1` and `pointsTotal === 11` (10 + streak bonus 1).
  - Consecutive dates give streak 2. A gap of 2 days resets the streak to 1.
  - **Buffer dry / flagged (Review Focus 4):** a position with no lesson, or a flagged lesson, returns `liveLesson` with ranks `lessonWordRanks(n)`, reviews still present, and finishing advances the position.
- [ ] **Step 2:** Run `npx vitest run tests/domain/session.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat: daily session, lessons, word of the day, streaks and session points`.

### Task 4: Challenge wheel, points and scoreboard

**Files:** Create `src/domain/wheel.ts`, `src/domain/scoreboard.ts`. Test: `tests/domain/wheel.test.ts`, `tests/domain/scoreboard.test.ts`

**Interfaces:**
- Produces:
  - `spinForDate(store: Store, user: User, date: string): Promise<Spin>`: returns the stored spin for the date, or creates one. The wedge is picked by `hash(date) % wedges.length` (any stable string hash, e.g. FNV-1a), so it's the same for everyone. If the picked wedge is `spotted_in_the_wild` and `latestSpotted(user.id)` is null, fall back to the next wedge in the list order.
  - Payload per wedge:
    - `price_check`: `{ euros: number, cents: number }` from a seeded RNG on the date (euros 1–20, cents ∈ {0, 10, 20, 50, 90}). Claudio says the price in Italian, and the learner says or writes the number.
    - `speed_swap`: `{ frame }` from the latest lesson before the user's position that has a frame.
    - `listen_and_pick`: `{ dialogue }` from the latest lesson before the user's position.
    - `saying`: `randomSaying(date)`.
    - `real_world_mission`: `{ mission }` from the latest lesson before the user's position with a mission.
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
| `finish_session` | none | `{ streak, position, pointsToday }` |
| `flag_lesson` | `{ lessonNumber: int, note: string }` | `{ ok: true }` (withdraws it; the next top-up rewrites it) |
| `spin_wheel` | none | `Spin` (payload for this user) |
| `record_challenge` | `{ won: boolean }` | `{ awarded: number }` (via `playChallenge`) |
| `post_spotted` | `{ text: string max 300, sourceUrl: url }` | `Spotted` (awards `spotted`, 5) |
| `add_word` | `{ lemma: string }` | `{ rank }` or error "Not in the word list yet" |
| `set_pace` | `{ lessons: 1 \| 2 }` | `{ pace }` |
| `get_scoreboard` | none | scoreboard |

- `route.ts`: `POST`/`GET`/`DELETE` handlers look up `params.token` through `store.userByToken`. Unknown token gives `new Response("Unauthorized", {status: 401})`. Otherwise build `createMcpHandler(s => registerClaudioTools(s, ctx), { serverInfo: { name: "claudio", version: "1.0.0" }, instructions: CLAUDIO_INSTRUCTIONS })` and return `handler(req)`.
- `CLAUDIO_INSTRUCTIONS` must say: you are Claudio, a warm Italian tutor who speaks English. Everything happens by speaking or writing; never offer buttons or ask the user to tap. Speak Italian according to `immersion.level` from `start_today`: level 1, English with Italian for greetings, praise and the day's phrases; level 2, simple Italian for greetings, praise and instructions, with English explanations; level 3, mostly Italian using words the learner knows, with English only for grammar and nuance; level 4, Italian only. Whenever the learner asks for English, explain in English, then return to the level. When the user wants to practise, call `start_today`. Open with the *parola del giorno* and invite the user to use it in a sentence (call `use_word_of_the_day` when they get it right). Introduce the new words in context, run the frame drills, read the dialogue (slowly first in voice mode), act out the dialogue with the user playing themselves, and then quiz each review and grade it yourself via `record_review` (again/hard/good/easy). Grade leniently, on meaning: a small spelling or accent slip, or a voice mishearing of the right word, counts as right; point out the slip kindly. If `liveLesson` is present, write that lesson yourself on the spot, directly in Italian, around its new words, and mention it's fresh. If the learner says something in a lesson sounds wrong, call `flag_lesson`. Call `finish_session`, tell the user their points, then offer `spin_wheel`. Explain meaning and *why* Italians say it that way; never just translate. Any Italian you write is composed in Italian, never translated into Italian. For `assurdo`, invent one short, absurd Italian sentence or passage using `knownLemmas` + `newLemma` (in the spirit of *Sono il diavolo nel mezzo*). The user may guess in any language, but you answer only in Italian, with hints in simple Italian, until they crack it; if they say "add it", call `add_word`. Keep sessions 5–10 minutes. Be encouraging after missed days, and never mention backlogs.

- [ ] **Step 1: Write failing tests** (call the route handler with `new Request(...)` using a `MemoryStore`, via the MCP JSON-RPC `tools/call`):
  - **Auth (Review Focus 2):** an unknown token gives status 401. Anna's token cannot affect Marco's cards (after Anna's `record_review`, Marco's `getCards` is unchanged).
  - **Bad rank (Review Focus 5):** `record_review {rank: 99999}` returns `isError: true` with the text "No card for that word".
  - `start_today` → `record_review` → `finish_session` round trip gives `streak: 1`.
  - `tools/list` returns exactly the 11 tools above.
- [ ] **Step 2:** Run `npx vitest run tests/mcp`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npx vitest run`. Expected: all PASS.
- [ ] **Step 5:** Commit `feat: Claudio MCP tools and per-user endpoint`.

### Task 6: Supabase schema and store

**Files:** Create `supabase/migrations/0001_init.sql`, `src/store/supabase.ts`. Test: `tests/store/supabase.test.ts` (runs the same contract tests as Task 1 against Supabase)

- Tables: `users(id uuid pk default gen_random_uuid(), name text unique, token text unique, pace int default 1 check (pace in (1,2)))`, `words(rank int pk, lemma text unique, pos text, gloss text, example text, advanced bool default false)`, `lessons(number int pk, layer text, place text, word_ranks int[], frame text, drills jsonb, dialogue text, mission text, status text check (status in ('ready','flagged','skipped')), updated_at timestamptz default now())`, `lesson_flags(id bigserial, lesson_number int, user_id uuid, note text, created_at timestamptz default now())`, `progress(user_id uuid pk references users on delete cascade, position int, streak int, last_session_date date, started_date date, last_lessons int[])`, `cards(user_id uuid, word_rank int, fsrs jsonb, learned bool, due timestamptz, pk(user_id, word_rank))`, `review_log(id bigserial, user_id uuid, word_rank int, rating text, reviewed_at timestamptz)`, `spins(date date pk, wedge text)`, `challenge_results(date date, user_id uuid, won bool, pk(date,user_id))`, `spotted(id uuid pk default gen_random_uuid(), user_id uuid, text text, source_url text, created_at timestamptz default now())`, `sayings(id serial pk, italian text, literal text, meaning text)`, `points(user_id uuid, date date, key text, amount int, pk(user_id, date, key))`.
- RLS is enabled on all tables with no policies. Only the server's service-role key reads or writes.
- `saveSpin` uses `insert ... on conflict (date) do nothing`.
- Refactor the Task 1 tests into `tests/store/contract.ts` exporting `runStoreContract(makeStore)`, used by both store test files. The Supabase file runs against a local stack (`npx supabase start`, which needs Docker) using `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` from `supabase status`.

- [ ] **Step 1:** Write the migration and the contract refactor.
- [ ] **Step 2:** Run `npx supabase start && npx supabase db reset && npx vitest run tests/store`. Expected: Supabase tests FAIL (no implementation).
- [ ] **Step 3:** Implement `SupabaseStore`. Make `route.ts` use it when `SUPABASE_URL` is set.
- [ ] **Step 4:** Run the same command. Expected: PASS for both stores.
- [ ] **Step 5:** Commit `feat: Supabase schema and store`.

### Task 7: Build the word list (top 10,000)

**Files:** Create `scripts/build-wordlist.ts`, output `content/words.json`, `content/sayings.json`, `content/advanced-words.json`. Test: `tests/scripts/wordlist.test.ts` on a fixture of 20 kaikki lines + a 30-line frequency file.

- Inputs (downloaded to `data/`, which is git-ignored): `https://kaikki.org/dictionary/Italian/kaikki.org-dictionary-Italian.jsonl` and `https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/it/it_50k.txt`.
- `buildWordList(kaikkiLines: AsyncIterable<string>, freqLines: string[], limit = 10000): Word[]`:
  - Map each inflected form to its lemma using kaikki senses with `form_of`.
  - Walk the frequency list in order, resolve each form to its lemma, skip lemmas already taken, proper nouns (`pos === "name"`), and entries with no English gloss.
  - Stop at `limit`. `gloss` is the first sense gloss, and `example` is the first example text if present.
- `pickAdvancedWords(kaikkiLines, freqLines, taken: Set<string>, limit = 150): Word[]`: nouns ranked 2001–20000 in the frequency list and not already among the top 10,000 whose kaikki `topics` or `categories` include one of `household`, `transport`, `food`, `medicine`, `shops`, `clothing`, `weather`. Ranks start at 100001, `advanced: true`. Test: a fixture noun tagged `household` at frequency rank 5000 (e.g. *lavatrice*) is picked, and one already in the 2,000 is not.
- `extractSayings(kaikkiLines): Saying[]`: entries with `pos` "phrase" or "proverb", the gloss as `meaning`, and `literal` from the `literal_meaning` field if present (otherwise `""`). Keep ≤ 300.
- Tests: forms `sono`/`è` both resolve to lemma `essere`, which appears once at the rank of the first form. Proper nouns are skipped. `limit` is respected.

- [ ] Steps: write test → run it (FAIL) → implement → run (PASS) → run the real script → check that `content/words.json` has 10,000 entries, and spot-check that ranks 1–20 look like ("essere", "avere", "non", "che", …) → commit `feat: build 10,000-word list from kaikki + frequency list` (include `content/*.json`, plus attribution for both sources in `README.md`).

### Task 8: Lesson top-up (writer + checker) and seeding

**Files:** Create `scripts/top-up.ts`, `src/lessons/writer.ts`, `src/lessons/checker.ts`, `src/lessons/plan.ts`, `scripts/seed.ts`, `.github/workflows/top-up.yml`. Test: `tests/lessons/*.test.ts` (the Anthropic client is injected and faked in tests; no network)

**Interfaces:**
- `lessonBrief(n: number, words: Word[]): { layer: Lesson["layer"]; place?: string; words: Word[] }`: lessons 1–7 `survival`, 8–14 `frames`, 15–30 `place: "cafe"`, 31–45 `place: "grocery"`, 46–60 `place: "pharmacy"`, then `everyday` with topics rotating by `n` (home, transport, weather, food, health, work, family, free time).
- `writeLesson(client, brief, problems?: string[]): Promise<Omit<Lesson, "status">>`: one Opus 5.5 call with structured output matching the `Lesson` zod schema. The prompt says *"Write in Italian directly. Do not translate from English."* and allows only the brief's new words plus words of earlier lessons.
- `checkLesson(client, lesson, brief): Promise<{ pass: boolean; problems: string[] }>`: a separate Opus 5.5 call acting as a strict Italian teacher, checking correctness, naturalness, the word limit and the level.
- `topUp(store, client, now): Promise<{ written: number[]; skipped: number[] }>`: target = `max(position over learners) + 30`. For each number in `lessonsNeedingWork(target)`: write → check → if fail, rewrite once with the problems → check → `ready` or `skipped`.
- Follow the `claude-api` skill at execution time for SDK usage, structured outputs and `refusal` handling.
- `top-up.yml`: `schedule: cron "0 3 * * 1"` plus `workflow_dispatch`; runs `npx tsx scripts/top-up.ts` with secrets `ANTHROPIC_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (prod).
- `scripts/seed.ts` upserts words (including advanced words) and sayings. It's idempotent.

- [ ] **Step 1: Write failing tests:** `lessonBrief(16)` is the café; a lesson that fails the check twice ends `skipped`; one that fails then passes ends `ready` and the second write received the problems; `topUp` writes only missing/flagged/skipped numbers up to `max(position) + 30`.
- [ ] **Step 2:** Run `npx vitest run tests/lessons`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npx vitest run`. Expected: all PASS.
- [ ] **Step 5:** Commit `feat: lesson writer, checker and weekly top-up`.

### Task 9: Learner admin, deploy and connect

- [ ] `scripts/learner.ts`: `add <name>` creates a learner with a 32-byte random hex token and prints `https://<app>.vercel.app/u/<token>/mcp`; `rotate <name>` issues a new token (the old link stops working); `remove <name>` deletes the learner and their progress. Test with `MemoryStore`: rotate invalidates the old token; remove cascades. Commit `feat: learner admin commands`.
- [ ] Create two Supabase projects, `claudio-dev` and `claudio-prod`. Apply the migration to both and run `scripts/seed.ts` against both.
- [ ] Vercel: Production env vars point to prod, Preview env vars to dev.
- [ ] Add the repo secrets for the top-up workflow, then run it once by hand (`workflow_dispatch`) to fill the first ~30 lessons.
- [ ] Run `scripts/learner.ts add <name>` for each learner against prod.
- [ ] Smoke test: `npx @modelcontextprotocol/inspector` against one learner's URL calls `start_today` and `spin_wheel` successfully. A wrong token returns 401.
- [ ] Each learner adds their URL in Claude → Settings → Connectors → Add custom connector (on the web), then on the phone says *"Ciao Claudio, let's do today's Italian"* in voice mode.
- [ ] Send each learner their own URL privately (each URL is a password).
