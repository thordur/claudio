import { createEmptyCard, fsrs, Rating as FsrsRating, type Grade } from "ts-fsrs";
import type { CardRow, Rating } from "./types";

const scheduler = fsrs();

const GRADES: Record<Rating, Grade> = {
  again: FsrsRating.Again,
  hard: FsrsRating.Hard,
  good: FsrsRating.Good,
  easy: FsrsRating.Easy,
};

export function newCard(userId: string, rank: number, now: Date): CardRow {
  return { userId, wordRank: rank, fsrs: createEmptyCard(now), learned: false };
}

/** Applies one answer. A word counts as learned after its first non-"again" answer, and stays learned. */
export function review(card: CardRow, rating: Rating, now: Date): CardRow {
  const { card: next } = scheduler.next(card.fsrs, now, GRADES[rating]);
  return { ...card, fsrs: next, learned: card.learned || rating !== "again" };
}

/** Cards due now, most at risk of being forgotten first, at most `cap`. */
/** At most this many reviews in one session. */
export const REVIEW_CAP = 20;

export function dueForToday(cards: CardRow[], now: Date, cap = REVIEW_CAP): CardRow[] {
  return cards
    .filter((c) => c.fsrs.due.getTime() <= now.getTime())
    .map((c) => ({ c, r: scheduler.retrievability(c.fsrs, now) }))
    .sort((a, b) => a.r - b.r)
    .slice(0, cap)
    .map((x) => x.c);
}
