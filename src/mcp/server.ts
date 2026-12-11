import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Store } from "../store/store";
import type { User } from "../domain/types";
import { finishSession, startToday, utcDate } from "../domain/session";
import { review } from "../domain/scheduler";
import { newCard } from "../domain/scheduler";
import { playChallenge, spinForDate } from "../domain/wheel";
import { scoreboard } from "../domain/scoreboard";
import { POINTS } from "../domain/points";

export interface ClaudioContext {
  store: Store;
  user: User;
  now: () => Date;
}

const ok = (value: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(value) }] });
const fail = (message: string) => ({ content: [{ type: "text" as const, text: message }], isError: true });

export function registerClaudioTools(server: McpServer, ctx: ClaudioContext): void {
  const { store, user } = ctx;
  const today = () => utcDate(ctx.now());

  server.registerTool(
    "start_today",
    { description: "Start today's session: word of the day, immersion level, new lessons and up to 20 reviews." },
    async () => ok(await startToday(store, user, ctx.now())),
  );

  server.registerTool(
    "record_review",
    {
      description: "Record your grade for one review (you grade, leniently, on meaning).",
      inputSchema: z.object({ rank: z.number().int(), rating: z.enum(["again", "hard", "good", "easy"]) }),
    },
    async ({ rank, rating }) => {
      const card = await store.getCard(user.id, rank);
      if (!card) return fail("No card for that word. Use a rank from start_today's lessons or reviews.");
      const now = ctx.now();
      const next = review(card, rating, now);
      await store.upsertCard(next);
      await store.logReview(user.id, rank, rating, now);
      await store.awardPoints(user.id, today(), `review:${rank}`, POINTS.review);
      return ok({ rank, nextDue: next.fsrs.due.toISOString() });
    },
  );

  server.registerTool(
    "use_word_of_the_day",
    {
      description: "Call only after the learner used the word of the day correctly in a sentence.",
      inputSchema: z.object({ sentence: z.string().min(1).max(500) }),
    },
    async () => {
      const given = await store.awardPoints(user.id, today(), "wotd", POINTS.wordOfTheDay);
      return ok({ awarded: given ? POINTS.wordOfTheDay : 0 });
    },
  );

  server.registerTool(
    "finish_session",
    { description: "Finish today's session: advances the path, updates the streak and awards points." },
    async () => {
      const p = await finishSession(store, user, ctx.now());
      return ok({ streak: p.streak, position: p.position, pointsToday: await store.pointsOn(user.id, today()) });
    },
  );

  server.registerTool(
    "flag_lesson",
    {
      description: "The learner says something in a lesson sounds wrong. Withdraws it; it is rewritten later.",
      inputSchema: z.object({ lessonNumber: z.number().int().min(1), note: z.string().max(1000) }),
    },
    async ({ lessonNumber, note }) => {
      await store.flagLesson(lessonNumber, user.id, note);
      return ok({ ok: true });
    },
  );

  server.registerTool(
    "spin_wheel",
    { description: "Spin today's challenge wheel (same wedge for everyone today)." },
    async () => ok(await spinForDate(store, user, today())),
  );

  server.registerTool(
    "record_challenge",
    { description: "Record today's challenge result.", inputSchema: z.object({ won: z.boolean() }) },
    async ({ won }) => ok({ awarded: await playChallenge(store, user, today(), won) }),
  );

  server.registerTool(
    "post_spotted",
    {
      description: "Share an Italian sign, menu or phrase the learner found in the wild.",
      inputSchema: z.object({ text: z.string().min(1).max(300), sourceUrl: z.string().url() }),
    },
    async ({ text, sourceUrl }) => {
      const s = await store.addSpotted(user.id, text, sourceUrl);
      await store.awardPoints(user.id, today(), "spotted", POINTS.spotted);
      return ok(s);
    },
  );

  server.registerTool(
    "add_word",
    {
      description: "Add a word (dictionary form) to the learner's reviews, e.g. after Assurdo!",
      inputSchema: z.object({ lemma: z.string().min(1).max(60) }),
    },
    async ({ lemma }) => {
      const w = await store.wordByLemma(lemma);
      if (!w) return fail("Not in the word list yet.");
      if (!(await store.getCard(user.id, w.rank))) await store.upsertCard(newCard(user.id, w.rank, ctx.now()));
      return ok({ rank: w.rank });
    },
  );

  server.registerTool(
    "set_pace",
    {
      description: "Set how many lessons a session has: 1 or 2.",
      inputSchema: z.object({ lessons: z.union([z.literal(1), z.literal(2)]) }),
    },
    async ({ lessons }) => {
      await store.setPace(user.id, lessons);
      return ok({ pace: lessons });
    },
  );

  server.registerTool(
    "get_scoreboard",
    { description: "Points, current streaks and words learned for everyone." },
    async () => ok(await scoreboard(store, ctx.now())),
  );
}
