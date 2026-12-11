import type { CardRow, Lesson, Progress, Rating, Saying, Spin, Spotted, User, Word } from "../domain/types";
import type { Store } from "./store";
import { fnv1a } from "../domain/hash";

export interface MemorySeed {
  users: User[];
  words: Word[];
  lessons: Lesson[];
  sayings: Saying[];
}

export class MemoryStore implements Store {
  private users: User[];
  private words: Word[];
  private lessons = new Map<number, Lesson>();
  private sayings: Saying[];
  private progress = new Map<string, Progress>();
  private cards = new Map<string, CardRow>();
  readonly reviews: { userId: string; rank: number; rating: Rating; at: Date }[] = [];
  readonly flags: { lesson: number; userId: string; note: string }[] = [];
  private spins = new Map<string, Spin>();
  private challenges = new Map<string, { userId: string; won: boolean }>();
  private spotted: Spotted[] = [];
  private points = new Map<string, { userId: string; date: string; amount: number }>();
  private nextId = 1;

  constructor(seed: MemorySeed) {
    this.users = seed.users.map((u) => ({ ...u }));
    this.words = [...seed.words].sort((a, b) => a.rank - b.rank);
    for (const l of seed.lessons) this.lessons.set(l.number, { ...l });
    this.sayings = seed.sayings;
  }

  async userByToken(token: string) {
    return this.users.find((u) => u.token === token) ?? null;
  }
  async listUsers() {
    return [...this.users];
  }
  async addUser(name: string, token: string) {
    if (this.users.some((u) => u.name === name)) throw new Error(`Learner "${name}" already exists`);
    const user: User = { id: `u${this.nextId++}-${name}`, name, token, pace: 1 };
    this.users.push(user);
    return user;
  }
  async setToken(name: string, token: string) {
    const u = this.users.find((x) => x.name === name);
    if (!u) throw new Error(`No learner "${name}"`);
    u.token = token;
  }
  async removeUser(name: string) {
    const u = this.users.find((x) => x.name === name);
    if (!u) return;
    this.users = this.users.filter((x) => x !== u);
    this.progress.delete(u.id);
    for (const [k, c] of this.cards) if (c.userId === u.id) this.cards.delete(k);
    for (const [k, c] of this.challenges) if (c.userId === u.id) this.challenges.delete(k);
    for (const [k, p] of this.points) if (p.userId === u.id) this.points.delete(k);
    this.spotted = this.spotted.filter((s) => s.userId !== u.id);
  }
  async setPace(userId: string, pace: 1 | 2) {
    const u = this.users.find((x) => x.id === userId);
    if (u) u.pace = pace;
  }

  async getProgress(userId: string) {
    let p = this.progress.get(userId);
    if (!p) {
      p = { userId, position: 1, streak: 0, lastSessionDate: null, startedDate: null, lastLessons: [] };
      this.progress.set(userId, p);
    }
    return { ...p, lastLessons: [...p.lastLessons] };
  }
  async saveProgress(p: Progress) {
    this.progress.set(p.userId, { ...p, lastLessons: [...p.lastLessons] });
  }

  async getLesson(n: number) {
    const l = this.lessons.get(n);
    return l ? { ...l } : null;
  }
  async upsertLesson(l: Lesson) {
    this.lessons.set(l.number, { ...l });
  }
  async flagLesson(n: number, userId: string, note: string) {
    this.flags.push({ lesson: n, userId, note });
    const l = this.lessons.get(n);
    if (l) l.status = "flagged";
  }
  async lessonsNeedingWork(upTo: number) {
    const out: number[] = [];
    for (let n = 1; n <= upTo; n++) {
      const l = this.lessons.get(n);
      if (!l || l.status !== "ready") out.push(n);
    }
    return out;
  }

  async getWords(ranks: number[]) {
    return ranks.map((r) => this.words.find((w) => w.rank === r)).filter((w): w is Word => !!w);
  }
  async wordByLemma(lemma: string) {
    const key = lemma.trim().toLowerCase();
    return this.words.find((w) => w.lemma.toLowerCase() === key) ?? null;
  }
  async listWords(opts: { advanced: boolean; maxRank?: number }) {
    return this.words.filter(
      (w) => !!w.advanced === opts.advanced && (opts.maxRank === undefined || w.rank <= opts.maxRank),
    );
  }

  async getCards(userId: string) {
    return [...this.cards.values()].filter((c) => c.userId === userId);
  }
  async getCard(userId: string, rank: number) {
    return this.cards.get(`${userId}:${rank}`) ?? null;
  }
  async upsertCard(c: CardRow) {
    this.cards.set(`${c.userId}:${c.wordRank}`, c);
  }
  async logReview(userId: string, rank: number, rating: Rating, at: Date) {
    this.reviews.push({ userId, rank, rating, at });
  }

  async getSpin(date: string) {
    return this.spins.get(date) ?? null;
  }
  async saveSpin(s: Spin) {
    if (!this.spins.has(s.date)) this.spins.set(s.date, s);
  }
  async recordChallenge(date: string, userId: string, won: boolean) {
    this.challenges.set(`${date}:${userId}`, { userId, won });
  }
  async challengesWon(userId: string) {
    return [...this.challenges.values()].filter((c) => c.userId === userId && c.won).length;
  }
  async addSpotted(userId: string, text: string, sourceUrl: string) {
    const s: Spotted = { id: String(this.nextId++), userId, text, sourceUrl, createdAt: new Date().toISOString() };
    this.spotted.push(s);
    return s;
  }
  async latestSpotted(excludeUserId: string) {
    const others = this.spotted.filter((s) => s.userId !== excludeUserId);
    return others[others.length - 1] ?? null;
  }
  async randomSaying(seed: string) {
    if (this.sayings.length === 0) throw new Error("No sayings loaded");
    return this.sayings[fnv1a(seed) % this.sayings.length];
  }

  async awardPoints(userId: string, date: string, key: string, amount: number) {
    const k = `${userId}:${date}:${key}`;
    if (this.points.has(k)) return false;
    this.points.set(k, { userId, date, amount });
    return true;
  }
  async pointsTotal(userId: string) {
    let t = 0;
    for (const p of this.points.values()) if (p.userId === userId) t += p.amount;
    return t;
  }
  async pointsOn(userId: string, date: string) {
    let t = 0;
    for (const p of this.points.values()) if (p.userId === userId && p.date === date) t += p.amount;
    return t;
  }
}
