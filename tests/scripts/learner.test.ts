import { describe, it, expect } from "vitest";
import { addLearner, rotateLearner, removeLearner } from "@/scripts/learner";
import { makeStore } from "../domain/fixtures";

const BASE = "https://claudio.example.app";

describe("learner admin", () => {
  it("adds a learner with a 64-hex-character link", async () => {
    const store = makeStore();
    const link = await addLearner(store, "Cleo", BASE);
    expect(link).toMatch(/^https:\/\/claudio\.example\.app\/u\/[0-9a-f]{64}\/mcp$/);
    const token = link.split("/u/")[1].split("/")[0];
    expect((await store.userByToken(token))?.name).toBe("Cleo");
  });

  it("rotating gives a new link and the old one stops working", async () => {
    const store = makeStore();
    const old = (await addLearner(store, "Cleo", BASE)).split("/u/")[1].split("/")[0];
    const fresh = (await rotateLearner(store, "Cleo", BASE)).split("/u/")[1].split("/")[0];
    expect(fresh).not.toBe(old);
    expect(await store.userByToken(old)).toBeNull();
    expect((await store.userByToken(fresh))?.name).toBe("Cleo");
  });

  it("removing deletes the learner and their progress and points", async () => {
    const store = makeStore();
    const token = (await addLearner(store, "Cleo", BASE)).split("/u/")[1].split("/")[0];
    const user = (await store.userByToken(token))!;
    await store.saveProgress({ ...(await store.getProgress(user.id)), position: 5 });
    await store.awardPoints(user.id, "2026-12-12", "session", 10);
    await removeLearner(store, "Cleo");
    expect(await store.userByToken(token)).toBeNull();
    expect((await store.listUsers()).map((u) => u.name)).not.toContain("Cleo");
    expect(await store.pointsTotal(user.id)).toBe(0);
    expect((await store.getProgress(user.id)).position).toBe(1);
  });
});
