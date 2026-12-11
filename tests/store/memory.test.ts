import { describe, it, expect } from "vitest";
import { MemoryStore } from "@/src/store/memory";
import type { Lesson, User } from "@/src/domain/types";

const anna: User = { id: "u1", name: "Anna", token: "t-anna", pace: 1 };
const lesson = (n: number): Lesson => ({
  number: n, layer: "survival", wordRanks: [], drills: [], dialogue: "", status: "ready",
});
const fresh = (lessons: Lesson[] = []) =>
  new MemoryStore({ users: [anna], words: [], lessons, sayings: [] });

describe("MemoryStore", () => {
  it("finds a user by token, null for an unknown token", async () => {
    const s = fresh();
    expect(await s.userByToken("t-anna")).toEqual(anna);
    expect(await s.userByToken("nope")).toBeNull();
  });

  it("creates default progress for a new learner", async () => {
    expect(await fresh().getProgress("u1")).toEqual({
      userId: "u1", position: 1, streak: 0, lastSessionDate: null, startedDate: null, lastLessons: [],
    });
  });

  it("lists missing and flagged lessons up to a number", async () => {
    const s = fresh([lesson(1), lesson(2), lesson(3)]);
    await s.flagLesson(2, "u1", "sounds wrong");
    expect(await s.lessonsNeedingWork(5)).toEqual([2, 4, 5]);
  });

  it("keeps the first spin of a date", async () => {
    const s = fresh();
    await s.saveSpin({ date: "2026-12-12", wedge: "assurdo", payload: {} });
    await s.saveSpin({ date: "2026-12-12", wedge: "saying", payload: {} });
    expect((await s.getSpin("2026-12-12"))?.wedge).toBe("assurdo");
  });

  it("records one challenge result per date and user (last write wins)", async () => {
    const s = fresh();
    await s.recordChallenge("2026-12-12", "u1", true);
    await s.recordChallenge("2026-12-12", "u1", false);
    expect(await s.challengesWon("u1")).toBe(0);
  });

  it("awards points once per user, date and key", async () => {
    const s = fresh();
    expect(await s.awardPoints("u1", "2026-12-12", "session", 10)).toBe(true);
    expect(await s.awardPoints("u1", "2026-12-12", "session", 10)).toBe(false);
    expect(await s.pointsTotal("u1")).toBe(10);
  });
});
