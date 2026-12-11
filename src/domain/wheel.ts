import type { Store } from "../store/store";
import type { Lesson, Spin, User, Wedge } from "./types";
import { fnv1a, POINTS } from "./points";

export const WEDGES: readonly Wedge[] = [
  "price_check",
  "speed_swap",
  "listen_and_pick",
  "saying",
  "real_world_mission",
  "spotted_in_the_wild",
  "assurdo",
];

/** The wedge everyone lands on for a UTC date. */
export function wedgeForDate(date: string): Wedge {
  return WEDGES[fnv1a(`${date}:wheel`) % WEDGES.length];
}

/** Small seeded PRNG (mulberry32), so "random" picks are the same for a given seed. */
function rng(seed: string): () => number {
  let a = fnv1a(seed);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function latestLessonBefore(store: Store, position: number, has: (l: Lesson) => boolean) {
  for (let n = position - 1; n >= 1; n--) {
    const l = await store.getLesson(n);
    if (l && l.status === "ready" && has(l)) return l;
  }
  return (await store.getLesson(1)) ?? null;
}

/**
 * Today's challenge for this learner. The wedge is shared by date and stored once;
 * the payload is worked out per learner when read.
 */
export async function spinForDate(store: Store, user: User, date: string): Promise<Spin> {
  let stored = await store.getSpin(date);
  if (!stored) {
    await store.saveSpin({ date, wedge: wedgeForDate(date), payload: {} });
    stored = (await store.getSpin(date))!;
  }
  let wedge = stored.wedge;
  const spotted = wedge === "spotted_in_the_wild" ? await store.latestSpotted(user.id) : null;
  if (wedge === "spotted_in_the_wild" && !spotted) {
    wedge = WEDGES[(WEDGES.indexOf(wedge) + 1) % WEDGES.length];
  }
  return { date, wedge, payload: await payloadFor(store, user, date, wedge, spotted) };
}

async function payloadFor(
  store: Store, user: User, date: string, wedge: Wedge, spotted: Awaited<ReturnType<Store["latestSpotted"]>>,
): Promise<Record<string, unknown>> {
  const { position } = await store.getProgress(user.id);
  switch (wedge) {
    case "price_check": {
      const r = rng(`${date}:price`);
      const cents = [0, 10, 20, 50, 90];
      return { euros: 1 + Math.floor(r() * 20), cents: cents[Math.floor(r() * cents.length)] };
    }
    case "speed_swap":
      return { frame: (await latestLessonBefore(store, position, (l) => !!l.frame))?.frame ?? null };
    case "listen_and_pick":
      return { dialogue: (await latestLessonBefore(store, position, () => true))?.dialogue ?? null };
    case "saying":
      return { ...(await store.randomSaying(date)) };
    case "real_world_mission":
      return { mission: (await latestLessonBefore(store, position, (l) => !!l.mission))?.mission ?? null };
    case "spotted_in_the_wild":
      return { ...spotted! };
    case "assurdo": {
      const cards = await store.getCards(user.id);
      const learnedRanks = cards.filter((c) => c.learned).map((c) => c.wordRank);
      const r = rng(`${date}:${user.id}:assurdo`);
      const pool = [...learnedRanks];
      const picks: number[] = [];
      while (picks.length < 3 && pool.length > 0) picks.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
      const knownLemmas = (await store.getWords(picks)).map((w) => w.lemma);
      const highest = cards.reduce((m, c) => Math.max(m, c.wordRank), 0);
      const next = (await store.listWords({ advanced: false })).find((w) => w.rank > highest);
      return { knownLemmas, newLemma: next?.lemma ?? null };
    }
  }
}

/** Records today's challenge and awards points. Returns the points given (0 if already played today). */
export async function playChallenge(store: Store, user: User, date: string, won: boolean): Promise<number> {
  if (!(await store.awardPoints(user.id, date, "challenge", POINTS.challengePlayed))) return 0;
  await store.recordChallenge(date, user.id, won);
  let total: number = POINTS.challengePlayed;
  if (won && (await store.awardPoints(user.id, date, "challenge:won", POINTS.challengeWon))) total += POINTS.challengeWon;
  return total;
}
