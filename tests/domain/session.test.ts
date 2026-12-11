import { describe, it, expect } from "vitest";
import {
  utcDate, startToday, finishSession, immersionLevel, wordOfTheDay, lessonWordRanks,
} from "@/src/domain/session";
import { fnv1a } from "@/src/domain/points";
import { newCard, review } from "@/src/domain/scheduler";
import { anna, bo, lesson, makeStore } from "./fixtures";

const day = (d: string) => new Date(`${d}T09:00:00Z`);

describe("session", () => {
  it("formats the UTC date", () => {
    expect(utcDate(new Date("2026-12-12T23:30:00-02:00"))).toBe("2026-12-13");
  });

  it("lesson N covers ranks (N-1)*8+1 … N*8", () => {
    expect(lessonWordRanks(2)).toEqual([9, 10, 11, 12, 13, 14, 15, 16]);
  });

  it("first day: lesson 1 with its words, frame and dialogue, no reviews", async () => {
    const s = await startToday(makeStore(), anna, day("2026-12-12"));
    expect(s.lessons.map((l) => l.number)).toEqual([1]);
    expect(s.lessons[0].words.map((w) => w.rank)).toEqual(lessonWordRanks(1));
    expect(s.lessons[0].frame).toBe("Vorrei …");
    expect(s.lessons[0].dialogue).toContain("vorrei");
    expect(s.reviews).toEqual([]);
    expect(s.liveLesson).toBeUndefined();
  });

  it("pace 2 gives two lessons and finishing moves to lesson 3", async () => {
    const store = makeStore();
    const fast = { ...anna, pace: 2 as const };
    const s = await startToday(store, fast, day("2026-12-12"));
    expect(s.lessons.map((l) => l.number)).toEqual([1, 2]);
    expect((await finishSession(store, fast, day("2026-12-12"))).position).toBe(3);
  });

  it("maps words learned to immersion levels", () => {
    expect([0, 149, 150, 499, 500, 1199, 1200].map(immersionLevel)).toEqual([1, 1, 2, 2, 3, 3, 4]);
  });

  it("reports words learned from learned cards", async () => {
    const store = makeStore();
    const now = day("2026-12-12");
    await startToday(store, anna, now);
    for (const r of [1, 2, 3]) {
      const c = (await store.getCard("u1", r))!;
      await store.upsertCard(review(c, "good", now));
    }
    const s = await startToday(store, anna, day("2026-12-13"));
    expect(s.immersion).toEqual({ level: 1, wordsLearned: 3 });
  });

  it("word of the day is shared, and advanced on 1-in-7 dates", async () => {
    const store = makeStore();
    expect(await wordOfTheDay(store, "2026-12-12")).toEqual(await wordOfTheDay(store, "2026-12-12"));
    let date = new Date("2026-12-01T00:00:00Z");
    while (fnv1a(utcDate(date)) % 7 !== 0) date = new Date(date.getTime() + 86_400_000);
    expect((await wordOfTheDay(store, utcDate(date))).advanced).toBe(true);
    let plain = new Date("2026-12-01T00:00:00Z");
    while (fnv1a(utcDate(plain)) % 7 === 0) plain = new Date(plain.getTime() + 86_400_000);
    const w = await wordOfTheDay(store, utcDate(plain));
    expect(w.advanced).toBeFalsy();
    expect(w.rank).toBeLessThanOrEqual(2000);
  });

  it("starting and finishing twice in a day counts once", async () => {
    const store = makeStore();
    const now = day("2026-12-12");
    await startToday(store, anna, now);
    await startToday(store, anna, now);
    expect(await store.getCards("u1")).toHaveLength(8);
    await finishSession(store, anna, now);
    const p = await finishSession(store, anna, now);
    expect(p.position).toBe(2);
    expect(p.streak).toBe(1);
    expect(await store.pointsTotal("u1")).toBe(11);
  });

  it("a second session after finishing the same day still advances, without extra streak or points", async () => {
    const store = makeStore();
    const now = day("2026-12-12");
    await startToday(store, anna, now);
    await finishSession(store, anna, now);
    const again = await startToday(store, anna, now);
    expect(again.lessons.map((l) => l.number)).toEqual([2]);
    const p = await finishSession(store, anna, now);
    expect(p.position).toBe(3);
    expect(p.streak).toBe(1);
    expect(await store.pointsTotal("u1")).toBe(11);
  });

  it("with more than 20 reviews due, the day is review-only and the path waits", async () => {
    const store = makeStore([lesson(1), lesson(2), lesson(3), lesson(4)]);
    const past = day("2026-11-01");
    for (let r = 1; r <= 21; r++) await store.upsertCard(review(newCard("u1", r, past), "good", past));
    await store.saveProgress({ ...(await store.getProgress("u1")), position: 4 });
    const s = await startToday(store, anna, day("2026-12-12"));
    expect(s.reviewOnly).toBe(true);
    expect(s.lessons).toEqual([]);
    expect(s.liveLesson).toBeUndefined();
    expect(s.reviews).toHaveLength(20);
    expect((await finishSession(store, anna, day("2026-12-12"))).position).toBe(4);
  });

  it("with 20 or fewer reviews due, the lesson comes as usual", async () => {
    const store = makeStore([lesson(1), lesson(2), lesson(3), lesson(4)]);
    const past = day("2026-11-01");
    for (let r = 1; r <= 20; r++) await store.upsertCard(review(newCard("u1", r, past), "good", past));
    await store.saveProgress({ ...(await store.getProgress("u1")), position: 4 });
    const s = await startToday(store, anna, day("2026-12-12"));
    expect(s.reviewOnly).toBe(false);
    expect(s.lessons.map((l) => l.number)).toEqual([4]);
  });

  it("consecutive days build a streak; a gap resets it", async () => {
    const store = makeStore([lesson(1), lesson(2), lesson(3), lesson(4)]);
    for (const d of ["2026-12-12", "2026-12-13"]) {
      await startToday(store, anna, day(d));
      await finishSession(store, anna, day(d));
    }
    expect((await store.getProgress("u1")).streak).toBe(2);
    await startToday(store, anna, day("2026-12-16"));
    const p = await finishSession(store, anna, day("2026-12-16"));
    expect(p.streak).toBe(1);
    expect(p.startedDate).toBe("2026-12-12");
  });

  it("each learner has their own position", async () => {
    const store = makeStore();
    await startToday(store, anna, day("2026-12-12"));
    await finishSession(store, anna, day("2026-12-12"));
    const s = await startToday(store, bo, day("2026-12-12"));
    expect(s.lessons.map((l) => l.number)).toEqual([1]);
  });

  for (const [label, lessons] of [
    ["missing", [lesson(1)]],
    ["flagged", [lesson(1), lesson(2, "flagged")]],
  ] as const) {
    it(`a ${label} next lesson becomes a live lesson and still advances`, async () => {
      const store = makeStore([...lessons]);
      await startToday(store, anna, day("2026-12-12"));
      for (const r of lessonWordRanks(1)) {
        const c = (await store.getCard("u1", r))!;
        await store.upsertCard(review(c, "good", day("2026-12-12")));
      }
      await finishSession(store, anna, day("2026-12-12"));
      const s = await startToday(store, anna, day("2026-12-25"));
      expect(s.lessons).toEqual([]);
      expect(s.liveLesson?.number).toBe(2);
      expect(s.liveLesson?.newWords.map((w) => w.rank)).toEqual(lessonWordRanks(2));
      expect(s.reviews.length).toBeGreaterThan(0);
      expect((await finishSession(store, anna, day("2026-12-25"))).position).toBe(3);
    });
  }
});
