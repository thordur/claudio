import { describe, it, expect, beforeEach } from "vitest";
import type { Store } from "@/src/store/store";
import type { Lesson, Saying, Word } from "@/src/domain/types";
import { newCard, review } from "@/src/domain/scheduler";

export interface ContractSeed {
  words: Word[];
  lessons: Lesson[];
  sayings: Saying[];
}

const lesson = (n: number): Lesson => ({
  number: n, layer: "survival", wordRanks: [1, 2], drills: ["Vorrei un caffè."], dialogue: "— Ciao!", status: "ready",
});

export const contractSeed: ContractSeed = {
  words: [
    { rank: 1, lemma: "essere", pos: "verb", gloss: "to be" },
    { rank: 2, lemma: "caffè", pos: "noun", gloss: "coffee", example: "Un caffè, per favore." },
    { rank: 100001, lemma: "parcheggio", pos: "noun", gloss: "car park", advanced: true },
  ],
  lessons: [lesson(1), lesson(2), lesson(3)],
  sayings: [{ id: 1, italian: "In bocca al lupo", literal: "In the wolf's mouth", meaning: "Good luck" }],
};

/**
 * The behaviour every Store must have. `make` returns a fresh store seeded with
 * `contractSeed` and one learner named Anna with token "t-anna".
 */
export function runStoreContract(name: string, make: () => Promise<Store>) {
  describe(`${name} store contract`, () => {
    let s: Store;
    let uid: string;
    beforeEach(async () => {
      s = await make();
      uid = (await s.userByToken("t-anna"))!.id;
    });

    it("finds a user by token, null for an unknown token", async () => {
      expect((await s.userByToken("t-anna"))?.name).toBe("Anna");
      expect(await s.userByToken("nope")).toBeNull();
    });

    it("adds, re-links and removes learners", async () => {
      const bo = await s.addUser("Bo", "t-bo");
      expect(bo.pace).toBe(1);
      await s.setToken("Bo", "t-bo2");
      expect(await s.userByToken("t-bo")).toBeNull();
      expect((await s.userByToken("t-bo2"))?.id).toBe(bo.id);
      await s.awardPoints(bo.id, "2026-12-12", "session", 10);
      await s.removeUser("Bo");
      expect(await s.userByToken("t-bo2")).toBeNull();
      expect((await s.listUsers()).map((u) => u.name)).toEqual(["Anna"]);
    });

    it("sets pace", async () => {
      await s.setPace(uid, 2);
      expect((await s.userByToken("t-anna"))?.pace).toBe(2);
    });

    it("creates default progress for a new learner and saves changes", async () => {
      expect(await s.getProgress(uid)).toEqual({
        userId: uid, position: 1, streak: 0, lastSessionDate: null, startedDate: null, lastLessons: [],
      });
      const p = { userId: uid, position: 3, streak: 2, lastSessionDate: "2026-12-12", startedDate: "2026-12-11", lastLessons: [3] };
      await s.saveProgress(p);
      expect(await s.getProgress(uid)).toEqual(p);
    });

    it("stores lessons and lists missing and flagged ones", async () => {
      expect(await s.getLesson(1)).toEqual(lesson(1));
      expect(await s.getLesson(99)).toBeNull();
      await s.flagLesson(2, uid, "sounds wrong");
      expect((await s.getLesson(2))?.status).toBe("flagged");
      expect(await s.lessonsNeedingWork(5)).toEqual([2, 4, 5]);
      await s.upsertLesson({ ...lesson(2), dialogue: "— Buonasera!" });
      expect(await s.lessonsNeedingWork(3)).toEqual([]);
    });

    it("looks up words by rank and lemma and lists them by rank", async () => {
      expect((await s.getWords([2, 1])).map((w) => w.lemma).sort()).toEqual(["caffè", "essere"]);
      expect((await s.wordByLemma("Caffè"))?.rank).toBe(2);
      expect(await s.wordByLemma("astronave")).toBeNull();
      expect((await s.listWords({ advanced: false })).map((w) => w.rank)).toEqual([1, 2]);
      expect((await s.listWords({ advanced: false, maxRank: 1 })).map((w) => w.rank)).toEqual([1]);
      expect((await s.listWords({ advanced: true })).map((w) => w.lemma)).toEqual(["parcheggio"]);
      expect((await s.getWords([2]))[0].example).toBe("Un caffè, per favore.");
    });

    it("round-trips FSRS cards", async () => {
      const now = new Date("2026-12-12T09:00:00Z");
      const c = review(newCard(uid, 1, now), "good", now);
      await s.upsertCard(c);
      const back = await s.getCard(uid, 1);
      expect(back?.learned).toBe(true);
      expect(back?.fsrs.due.getTime()).toBe(c.fsrs.due.getTime());
      expect(back?.fsrs.last_review?.getTime()).toBe(now.getTime());
      expect(back?.fsrs.stability).toBe(c.fsrs.stability);
      expect((await s.getCards(uid)).length).toBe(1);
      expect(await s.getCard(uid, 2)).toBeNull();
      await s.logReview(uid, 1, "good", now);
    });

    it("keeps the first spin of a date", async () => {
      await s.saveSpin({ date: "2026-12-12", wedge: "assurdo", payload: {} });
      await s.saveSpin({ date: "2026-12-12", wedge: "saying", payload: {} });
      expect((await s.getSpin("2026-12-12"))?.wedge).toBe("assurdo");
      expect(await s.getSpin("2026-12-13")).toBeNull();
    });

    it("records one challenge result per date and user (last write wins)", async () => {
      await s.recordChallenge("2026-12-12", uid, true);
      await s.recordChallenge("2026-12-12", uid, false);
      expect(await s.challengesWon(uid)).toBe(0);
      await s.recordChallenge("2026-12-13", uid, true);
      expect(await s.challengesWon(uid)).toBe(1);
    });

    it("shows the latest spotted post from someone else", async () => {
      const bo = await s.addUser("Bo", "t-bo");
      await s.addSpotted(bo.id, "Vietato fumare", "https://example.org/a");
      const mine = await s.addSpotted(uid, "Saldi", "https://example.org/b");
      expect(mine.text).toBe("Saldi");
      expect((await s.latestSpotted(uid))?.text).toBe("Vietato fumare");
      expect((await s.latestSpotted(bo.id))?.text).toBe("Saldi");
    });

    it("picks a saying", async () => {
      expect((await s.randomSaying("2026-12-12")).italian).toBe("In bocca al lupo");
    });

    it("awards points once per user, date and key", async () => {
      expect(await s.awardPoints(uid, "2026-12-12", "session", 10)).toBe(true);
      expect(await s.awardPoints(uid, "2026-12-12", "session", 10)).toBe(false);
      await s.awardPoints(uid, "2026-12-13", "session", 10);
      expect(await s.pointsTotal(uid)).toBe(20);
      expect(await s.pointsOn(uid, "2026-12-12")).toBe(10);
    });
  });
}
