import type { Store } from "../store/store";
import type { Lesson, Progress, User, Word } from "./types";
import { dueForToday, newCard, REVIEW_CAP } from "./scheduler";
import { fnv1a, POINTS } from "./points";

export interface TodaySession {
  wordOfTheDay: Word;
  immersion: { level: 1 | 2 | 3 | 4; wordsLearned: number };
  /** True when more than REVIEW_CAP reviews were due: no new lesson today, reviews only. */
  reviewOnly: boolean;
  lessons: (Lesson & { words: Word[] })[];
  liveLesson?: { number: number; newWords: Word[] };
  reviews: { rank: number; lemma: string; gloss: string }[];
}

const DAY_MS = 86_400_000;
const WORDS_PER_LESSON = 8;
const CORE_WORDS = 2000;

export function utcDate(now: Date): string {
  return now.toISOString().slice(0, 10);
}

export function lessonWordRanks(n: number): number[] {
  return Array.from({ length: WORDS_PER_LESSON }, (_, i) => (n - 1) * WORDS_PER_LESSON + i + 1);
}

export function immersionLevel(wordsLearned: number): 1 | 2 | 3 | 4 {
  if (wordsLearned < 150) return 1;
  if (wordsLearned < 500) return 2;
  if (wordsLearned < 1200) return 3;
  return 4;
}

/** Same word for everyone on a date. Roughly one day in seven it is an advanced everyday word. */
export async function wordOfTheDay(store: Store, date: string): Promise<Word> {
  const advanced = fnv1a(date) % 7 === 0 ? await store.listWords({ advanced: true }) : [];
  const list = advanced.length > 0 ? advanced : await store.listWords({ advanced: false, maxRank: CORE_WORDS });
  if (list.length === 0) throw new Error("No words loaded");
  return list[fnv1a(`${date}:wotd`) % list.length];
}

export async function startToday(store: Store, user: User, now: Date): Promise<TodaySession> {
  const date = utcDate(now);
  const progress = await store.getProgress(user.id);

  // Review-only day: too many reviews are due, so the path waits until they are under control.
  const dueBefore = (await store.getCards(user.id)).filter((c) => c.fsrs.due.getTime() <= now.getTime()).length;
  const reviewOnly = dueBefore > REVIEW_CAP;

  const lessons: TodaySession["lessons"] = [];
  let liveLesson: TodaySession["liveLesson"];
  const taken: number[] = [];
  const newRanks: number[] = [];
  for (let n = progress.position; !reviewOnly && n < progress.position + user.pace; n++) {
    const l = await store.getLesson(n);
    taken.push(n);
    if (l && l.status === "ready") {
      lessons.push({ ...l, words: await store.getWords(l.wordRanks) });
      newRanks.push(...l.wordRanks);
    } else {
      const ranks = lessonWordRanks(n);
      liveLesson = { number: n, newWords: await store.getWords(ranks) };
      newRanks.push(...ranks);
      break;
    }
  }

  for (const rank of newRanks) {
    if (!(await store.getCard(user.id, rank))) await store.upsertCard(newCard(user.id, rank, now));
  }
  await store.saveProgress({ ...progress, lastLessons: taken });

  const cards = await store.getCards(user.id);
  const fresh = new Set(newRanks);
  const due = dueForToday(cards.filter((c) => !fresh.has(c.wordRank)), now);
  const dueWords = new Map((await store.getWords(due.map((c) => c.wordRank))).map((w) => [w.rank, w]));
  const reviews = due.flatMap((c) => {
    const w = dueWords.get(c.wordRank);
    return w ? [{ rank: w.rank, lemma: w.lemma, gloss: w.gloss }] : [];
  });

  const wordsLearned = cards.filter((c) => c.learned).length;
  return {
    wordOfTheDay: await wordOfTheDay(store, date),
    immersion: { level: immersionLevel(wordsLearned), wordsLearned },
    reviewOnly,
    lessons,
    ...(liveLesson ? { liveLesson } : {}),
    reviews,
  };
}

/**
 * Advances the path past the lessons handed out by start_today (once: they are cleared here).
 * The streak and the session points count once per UTC day.
 */
export async function finishSession(store: Store, user: User, now: Date): Promise<Progress> {
  const today = utcDate(now);
  const p = await store.getProgress(user.id);
  const firstToday = p.lastSessionDate !== today;
  const yesterday = utcDate(new Date(now.getTime() - DAY_MS));
  const streak = !firstToday ? p.streak : p.lastSessionDate === yesterday ? p.streak + 1 : 1;
  const next: Progress = {
    ...p,
    position: p.position + p.lastLessons.length,
    streak,
    lastSessionDate: today,
    startedDate: p.startedDate ?? today,
    lastLessons: [],
  };
  await store.saveProgress(next);
  if (firstToday) {
    await store.awardPoints(user.id, today, "session", POINTS.session);
    await store.awardPoints(user.id, today, "streak", Math.min(streak, POINTS.streakCap));
  }
  return next;
}
