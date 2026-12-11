import { describe, it, expect } from "vitest";
import { newCard, review, dueForToday } from "@/src/domain/scheduler";

const now = new Date("2026-12-12T09:00:00Z");
const DAY = 86_400_000;

describe("scheduler", () => {
  it("a good answer on a new word schedules it later and marks it learned", () => {
    const c = review(newCard("u1", 1, now), "good", now);
    expect(c.fsrs.due.getTime()).toBeGreaterThan(now.getTime());
    expect(c.learned).toBe(true);
  });

  it("'again' on a new word keeps it unlearned and brings it back within 10 minutes", () => {
    const c = review(newCard("u1", 1, now), "again", now);
    expect(c.learned).toBe(false);
    expect(c.fsrs.due.getTime() - now.getTime()).toBeLessThanOrEqual(10 * 60_000);
  });

  it("never unlearns a word", () => {
    const learned = review(newCard("u1", 1, now), "good", now);
    expect(review(learned, "again", new Date(now.getTime() + 5 * DAY)).learned).toBe(true);
  });

  it("caps a backlog at 20, most overdue first", () => {
    const cards = Array.from({ length: 150 }, (_, i) => {
      const reviewedAt = new Date(now.getTime() - (20 + (i % 10)) * DAY);
      return review(newCard("u1", i + 1, reviewedAt), "good", reviewedAt);
    });
    const due = dueForToday(cards, now);
    expect(due).toHaveLength(20);
    const oldest = Math.min(...cards.map((c) => c.fsrs.last_review!.getTime()));
    expect(due[0].fsrs.last_review!.getTime()).toBe(oldest);
  });

  it("leaves out cards that are not due yet", () => {
    const c = review(newCard("u1", 1, now), "good", now);
    expect(dueForToday([c], now)).toEqual([]);
  });
});
