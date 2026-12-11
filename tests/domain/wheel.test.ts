import { describe, it, expect } from "vitest";
import { spinForDate, playChallenge, wedgeForDate, WEDGES } from "@/src/domain/wheel";
import { utcDate } from "@/src/domain/session";
import { newCard, review } from "@/src/domain/scheduler";
import { anna, bo, lesson, makeStore } from "./fixtures";

const dateWhere = (pred: (d: string) => boolean) => {
  let t = new Date("2026-12-01T00:00:00Z").getTime();
  while (!pred(utcDate(new Date(t)))) t += 86_400_000;
  return utcDate(new Date(t));
};

describe("wheel", () => {
  it("gives everyone the same wedge on a date", async () => {
    const store = makeStore();
    const d = dateWhere((x) => wedgeForDate(x) !== "spotted_in_the_wild");
    expect((await spinForDate(store, anna, d)).wedge).toBe((await spinForDate(store, bo, d)).wedge);
  });

  it("falls back to the next wedge when nobody else has spotted anything", async () => {
    const store = makeStore();
    const d = dateWhere((x) => wedgeForDate(x) === "spotted_in_the_wild");
    const spin = await spinForDate(store, anna, d);
    expect(spin.wedge).toBe(WEDGES[(WEDGES.indexOf("spotted_in_the_wild") + 1) % WEDGES.length]);
    await store.addSpotted("u1", "Vietato parcheggiare", "https://example.org/sign");
    const forBo = await spinForDate(store, bo, d);
    expect(forBo.wedge).toBe("spotted_in_the_wild");
    expect(forBo.payload.text).toBe("Vietato parcheggiare");
  });

  it("price check is stable for a date and within range", async () => {
    const store = makeStore();
    const d = dateWhere((x) => wedgeForDate(x) === "price_check");
    const a = await spinForDate(store, anna, d);
    const b = await spinForDate(store, bo, d);
    expect(a.payload).toEqual(b.payload);
    expect(a.payload.euros).toBeGreaterThanOrEqual(1);
    expect(a.payload.euros).toBeLessThanOrEqual(20);
    expect([0, 10, 20, 50, 90]).toContain(a.payload.cents);
  });

  it("assurdo uses learned words and the next unseen word", async () => {
    const store = makeStore([lesson(1)]);
    const now = new Date("2026-12-01T09:00:00Z");
    for (const r of [1, 2, 3, 4]) await store.upsertCard(review(newCard("u1", r, now), "good", now));
    const d = dateWhere((x) => wedgeForDate(x) === "assurdo");
    const spin = await spinForDate(store, anna, d);
    const known = spin.payload.knownLemmas as string[];
    expect(known.length).toBe(3);
    for (const k of known) expect(["parola1", "parola2", "parola3", "parola4"]).toContain(k);
    expect(spin.payload.newLemma).toBe("parola5");
  });

  it("a played challenge scores 3, a win 5 more, once a day", async () => {
    const store = makeStore();
    expect(await playChallenge(store, anna, "2026-12-12", true)).toBe(8);
    expect(await playChallenge(store, anna, "2026-12-12", true)).toBe(0);
    expect(await store.challengesWon("u1")).toBe(1);
    expect(await playChallenge(store, bo, "2026-12-12", false)).toBe(3);
  });
});
