import type { CardRow, Lesson, Progress, Rating, Saying, Spin, Spotted, User, Word } from "../domain/types";

export interface Store {
  userByToken(token: string): Promise<User | null>;
  listUsers(): Promise<User[]>;
  addUser(name: string, token: string): Promise<User>;
  setToken(name: string, token: string): Promise<void>;
  /** Removes the learner and their progress, cards, reviews, challenges, spotted posts and points. */
  removeUser(name: string): Promise<void>;
  setPace(userId: string, pace: 1 | 2): Promise<void>;

  /** Creates the default progress if the learner has none yet. */
  getProgress(userId: string): Promise<Progress>;
  saveProgress(p: Progress): Promise<void>;

  getLesson(n: number): Promise<Lesson | null>;
  upsertLesson(l: Lesson): Promise<void>;
  /** Sets the lesson's status to `flagged` and keeps the learner's note. */
  flagLesson(n: number, userId: string, note: string): Promise<void>;
  /** Lesson numbers ≤ upTo that are missing, flagged or skipped, ascending. */
  lessonsNeedingWork(upTo: number): Promise<number[]>;

  getWords(ranks: number[]): Promise<Word[]>;
  wordByLemma(lemma: string): Promise<Word | null>;
  /** Ordered by rank. */
  listWords(opts: { advanced: boolean; maxRank?: number }): Promise<Word[]>;

  getCards(userId: string): Promise<CardRow[]>;
  getCard(userId: string, rank: number): Promise<CardRow | null>;
  upsertCard(c: CardRow): Promise<void>;
  logReview(userId: string, rank: number, rating: Rating, at: Date): Promise<void>;

  getSpin(date: string): Promise<Spin | null>;
  /** First write for a date wins; later saves are ignored. */
  saveSpin(s: Spin): Promise<void>;
  /** One result per date and user; a later call replaces the earlier one. */
  recordChallenge(date: string, userId: string, won: boolean): Promise<void>;
  challengesWon(userId: string): Promise<number>;
  addSpotted(userId: string, text: string, sourceUrl: string): Promise<Spotted>;
  latestSpotted(excludeUserId: string): Promise<Spotted | null>;
  randomSaying(seed: string): Promise<Saying>;

  /** False if this user already got this key on this date. */
  awardPoints(userId: string, date: string, key: string, amount: number): Promise<boolean>;
  pointsTotal(userId: string): Promise<number>;
  pointsOn(userId: string, date: string): Promise<number>;
}
