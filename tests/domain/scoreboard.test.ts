import { describe, it, expect } from "vitest";
import { scoreboard } from "@/src/domain/scoreboard";
import { newCard, review } from "@/src/domain/scheduler";
import { anna, bo, makeStore } from "./fixtures";

describe("scoreboard", () => {
  it("shows names, points, current streaks and learned words, best first", async () => {
    const store = makeStore();
    const now = new Date("2026-12-12T09:00:00Z");
    await store.upsertCard(review(newCard("u1", 1, now), "good", now));
    await store.upsertCard(newCard("u1", 2, now));
    await store.awardPoints("u2", "2026-12-12", "session", 10);
    await store.awardPoints("u1", "2026-12-12", "review:1", 1);
    await store.saveProgress({ ...(await store.getProgress("u2")), streak: 3, lastSessionDate: "2026-12-11" });
    await store.saveProgress({ ...(await store.getProgress("u1")), streak: 5, lastSessionDate: "2026-12-09" });

    const board = await scoreboard(store, now);
    expect(board).toEqual([
      { name: "Bo", points: 10, streak: 3, wordsLearned: 0 },
      { name: "Anna", points: 1, streak: 0, wordsLearned: 1 },
    ]);
    expect(JSON.stringify(board)).not.toContain(anna.token);
    expect(JSON.stringify(board)).not.toContain(bo.token);
  });
});
