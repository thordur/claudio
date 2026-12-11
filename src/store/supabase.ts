import type { SupabaseClient } from "@supabase/supabase-js";
import type { Card } from "ts-fsrs";
import type { CardRow, Lesson, Progress, Rating, Saying, Spin, Spotted, User, Word, Wedge } from "../domain/types";
import type { Store } from "./store";
import { fnv1a } from "../domain/hash";

const PAGE = 1000; // PostgREST returns at most this many rows per request

type Row = Record<string, any>;

type Result = { data: unknown; error: { message: string } | null };

/** Throws on a database error. Rows are untyped (no generated types), so callers map them explicitly. */
function check(res: Result, what: string): any {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
}

function maybe(res: Result, what: string): Row | null {
  return (check(res, what) as Row | null) ?? null;
}

const toUser = (r: Row): User => ({ id: r.id, name: r.name, token: r.token, pace: r.pace });
const toWord = (r: Row): Word => ({
  rank: r.rank, lemma: r.lemma, pos: r.pos, gloss: r.gloss,
  ...(r.example ? { example: r.example } : {}),
  ...(r.advanced ? { advanced: true } : {}),
});
const fromWord = (w: Word): Row => ({
  rank: w.rank, lemma: w.lemma, pos: w.pos, gloss: w.gloss, example: w.example ?? null, advanced: !!w.advanced,
});
const toLesson = (r: Row): Lesson => ({
  number: r.number, layer: r.layer,
  ...(r.place ? { place: r.place } : {}),
  wordRanks: r.word_ranks,
  ...(r.frame ? { frame: r.frame } : {}),
  drills: r.drills,
  dialogue: r.dialogue,
  ...(r.mission ? { mission: r.mission } : {}),
  status: r.status,
});
const fromLesson = (l: Lesson): Row => ({
  number: l.number, layer: l.layer, place: l.place ?? null, word_ranks: l.wordRanks, frame: l.frame ?? null,
  drills: l.drills, dialogue: l.dialogue, mission: l.mission ?? null, status: l.status, updated_at: new Date().toISOString(),
});
const toCard = (r: Row): CardRow => ({
  userId: r.user_id,
  wordRank: r.word_rank,
  learned: r.learned,
  fsrs: {
    ...r.fsrs,
    due: new Date(r.fsrs.due),
    ...(r.fsrs.last_review ? { last_review: new Date(r.fsrs.last_review) } : {}),
  } as Card,
});
const toSpotted = (r: Row): Spotted => ({
  id: r.id, userId: r.user_id, text: r.text, sourceUrl: r.source_url, createdAt: r.created_at,
});

export class SupabaseStore implements Store {
  constructor(private db: SupabaseClient) {}

  /** Upserts content (words, lessons, sayings). Safe to run again. */
  async seed(content: { words: Word[]; lessons: Lesson[]; sayings: Saying[] }) {
    for (let i = 0; i < content.words.length; i += PAGE) {
      check(await this.db.from("words").upsert(content.words.slice(i, i + PAGE).map(fromWord)), "seed words");
    }
    if (content.lessons.length) check(await this.db.from("lessons").upsert(content.lessons.map(fromLesson)), "seed lessons");
    if (content.sayings.length) {
      const rows = content.sayings.map((s) => ({ italian: s.italian, literal: s.literal, meaning: s.meaning }));
      check(await this.db.from("sayings").upsert(rows, { onConflict: "italian" }), "seed sayings");
    }
  }

  async userByToken(token: string) {
    const r = maybe(await this.db.from("users").select().eq("token", token).maybeSingle(), "userByToken");
    return r ? toUser(r) : null;
  }
  async listUsers() {
    return check(await this.db.from("users").select().order("name"), "listUsers").map(toUser);
  }
  async addUser(name: string, token: string) {
    return toUser(check(await this.db.from("users").insert({ name, token }).select().single(), "addUser"));
  }
  async setToken(name: string, token: string) {
    const rows = check(await this.db.from("users").update({ token }).eq("name", name).select(), "setToken");
    if (rows.length === 0) throw new Error(`No learner "${name}"`);
  }
  async removeUser(name: string) {
    check(await this.db.from("users").delete().eq("name", name), "removeUser");
  }
  async setPace(userId: string, pace: 1 | 2) {
    check(await this.db.from("users").update({ pace }).eq("id", userId), "setPace");
  }

  async getProgress(userId: string): Promise<Progress> {
    let found = maybe(await this.db.from("progress").select().eq("user_id", userId).maybeSingle(), "getProgress");
    if (!found) {
      check(await this.db.from("progress").upsert({ user_id: userId }, { ignoreDuplicates: true }), "getProgress insert");
      found = check(await this.db.from("progress").select().eq("user_id", userId).single(), "getProgress");
    }
    const r = found as Row;
    return {
      userId, position: r.position, streak: r.streak, lastSessionDate: r.last_session_date,
      startedDate: r.started_date, lastLessons: r.last_lessons ?? [],
    };
  }
  async saveProgress(p: Progress) {
    check(
      await this.db.from("progress").upsert({
        user_id: p.userId, position: p.position, streak: p.streak, last_session_date: p.lastSessionDate,
        started_date: p.startedDate, last_lessons: p.lastLessons,
      }),
      "saveProgress",
    );
  }

  async getLesson(n: number) {
    const r = maybe(await this.db.from("lessons").select().eq("number", n).maybeSingle(), "getLesson");
    return r ? toLesson(r) : null;
  }
  async upsertLesson(l: Lesson) {
    check(await this.db.from("lessons").upsert(fromLesson(l)), "upsertLesson");
  }
  async flagLesson(n: number, userId: string, note: string) {
    check(await this.db.from("lesson_flags").insert({ lesson_number: n, user_id: userId, note }), "flagLesson");
    check(await this.db.from("lessons").update({ status: "flagged" }).eq("number", n), "flagLesson status");
  }
  async lessonsNeedingWork(upTo: number) {
    const ready = new Set<number>();
    for (let from = 0; ; from += PAGE) {
      const rows = check(
        await this.db.from("lessons").select("number").eq("status", "ready").lte("number", upTo)
          .order("number").range(from, from + PAGE - 1),
        "lessonsNeedingWork",
      );
      rows.forEach((r: Row) => ready.add(r.number));
      if (rows.length < PAGE) break;
    }
    const out: number[] = [];
    for (let n = 1; n <= upTo; n++) if (!ready.has(n)) out.push(n);
    return out;
  }

  async getWords(ranks: number[]) {
    if (ranks.length === 0) return [];
    const rows: Word[] = check(await this.db.from("words").select().in("rank", ranks), "getWords").map(toWord);
    const byRank = new Map(rows.map((w) => [w.rank, w]));
    return ranks.map((r) => byRank.get(r)).filter((w): w is Word => !!w);
  }
  async wordByLemma(lemma: string) {
    const pattern = lemma.trim().replace(/[\\%_]/g, (c) => `\\${c}`);
    const r = check(await this.db.from("words").select().ilike("lemma", pattern).limit(1), "wordByLemma");
    return r[0] ? toWord(r[0]) : null;
  }
  async listWords(opts: { advanced: boolean; maxRank?: number }) {
    const out: Word[] = [];
    for (let from = 0; ; from += PAGE) {
      let q = this.db.from("words").select().eq("advanced", opts.advanced);
      if (opts.maxRank !== undefined) q = q.lte("rank", opts.maxRank);
      const rows = check(await q.order("rank").range(from, from + PAGE - 1), "listWords");
      out.push(...rows.map(toWord));
      if (rows.length < PAGE) break;
    }
    return out;
  }

  async getCards(userId: string) {
    const out: CardRow[] = [];
    for (let from = 0; ; from += PAGE) {
      const rows = check(
        await this.db.from("cards").select().eq("user_id", userId).order("word_rank").range(from, from + PAGE - 1),
        "getCards",
      );
      out.push(...rows.map(toCard));
      if (rows.length < PAGE) break;
    }
    return out;
  }
  async getCard(userId: string, rank: number) {
    const r = maybe(
      await this.db.from("cards").select().eq("user_id", userId).eq("word_rank", rank).maybeSingle(), "getCard",
    );
    return r ? toCard(r) : null;
  }
  async upsertCard(c: CardRow) {
    check(
      await this.db.from("cards").upsert({
        user_id: c.userId, word_rank: c.wordRank, fsrs: c.fsrs, learned: c.learned, due: c.fsrs.due.toISOString(),
      }),
      "upsertCard",
    );
  }
  async logReview(userId: string, rank: number, rating: Rating, at: Date) {
    check(
      await this.db.from("review_log").insert({ user_id: userId, word_rank: rank, rating, reviewed_at: at.toISOString() }),
      "logReview",
    );
  }

  async getSpin(date: string): Promise<Spin | null> {
    const r = maybe(await this.db.from("spins").select().eq("date", date).maybeSingle(), "getSpin");
    return r ? { date, wedge: r.wedge as Wedge, payload: {} } : null;
  }
  async saveSpin(s: Spin) {
    check(
      await this.db.from("spins").upsert({ date: s.date, wedge: s.wedge }, { onConflict: "date", ignoreDuplicates: true }),
      "saveSpin",
    );
  }
  async recordChallenge(date: string, userId: string, won: boolean) {
    check(await this.db.from("challenge_results").upsert({ date, user_id: userId, won }), "recordChallenge");
  }
  async challengesWon(userId: string) {
    const { count, error } = await this.db.from("challenge_results")
      .select("*", { count: "exact", head: true }).eq("user_id", userId).eq("won", true);
    if (error) throw new Error(`challengesWon: ${error.message}`);
    return count ?? 0;
  }
  async addSpotted(userId: string, text: string, sourceUrl: string) {
    return toSpotted(check(
      await this.db.from("spotted").insert({ user_id: userId, text, source_url: sourceUrl }).select().single(),
      "addSpotted",
    ));
  }
  async latestSpotted(excludeUserId: string) {
    const r = check(
      await this.db.from("spotted").select().neq("user_id", excludeUserId).order("created_at", { ascending: false }).limit(1),
      "latestSpotted",
    );
    return r[0] ? toSpotted(r[0]) : null;
  }
  async randomSaying(seed: string): Promise<Saying> {
    const { count, error } = await this.db.from("sayings").select("*", { count: "exact", head: true });
    if (error) throw new Error(`randomSaying: ${error.message}`);
    if (!count) throw new Error("No sayings loaded");
    const i = fnv1a(seed) % count;
    const r = check(await this.db.from("sayings").select().order("id").range(i, i).single(), "randomSaying");
    return { id: r.id, italian: r.italian, literal: r.literal, meaning: r.meaning };
  }

  async awardPoints(userId: string, date: string, key: string, amount: number) {
    const rows = check(
      await this.db.from("points")
        .upsert({ user_id: userId, date, key, amount }, { onConflict: "user_id,date,key", ignoreDuplicates: true })
        .select(),
      "awardPoints",
    );
    return rows.length > 0;
  }
  private async sumPoints(userId: string, date?: string) {
    let total = 0;
    for (let from = 0; ; from += PAGE) {
      let q = this.db.from("points").select("amount").eq("user_id", userId);
      if (date) q = q.eq("date", date);
      const rows = check(await q.order("date").order("key").range(from, from + PAGE - 1), "points");
      total += rows.reduce((t: number, r: Row) => t + r.amount, 0);
      if (rows.length < PAGE) break;
    }
    return total;
  }
  async pointsTotal(userId: string) {
    return this.sumPoints(userId);
  }
  async pointsOn(userId: string, date: string) {
    return this.sumPoints(userId, date);
  }
}
