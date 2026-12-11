import { describe, it, expect } from "vitest";
import type { ZodType } from "zod";
import { lessonBrief } from "@/src/lessons/plan";
import { topUp } from "@/src/lessons/top-up";
import type { LessonModel } from "@/src/lessons/model";
import { makeStore, words, anna, lesson } from "../domain/fixtures";

const W = (n: number) => words.filter((w) => w.rank > (n - 1) * 8 && w.rank <= n * 8);

/** A fake model: drafts are numbered; the checker answers from a script. */
function fakeModel(verdicts: boolean[]) {
  const calls: { kind: "write" | "check"; prompt: string }[] = [];
  let drafts = 0;
  const model: LessonModel = {
    async generate<T>(system: string, prompt: string, _schema: ZodType<T>): Promise<T> {
      if (system.includes("strict")) {
        calls.push({ kind: "check", prompt });
        const pass = verdicts.shift() ?? true;
        return { pass, problems: pass ? [] : ["'Io vuole' should be 'Io voglio'"] } as T;
      }
      calls.push({ kind: "write", prompt });
      drafts++;
      return { frame: "Vorrei …", drills: [`Vorrei un caffè. (${drafts})`], dialogue: `— Buongiorno! (${drafts})`, mission: null } as T;
    },
  };
  return { model, calls };
}

describe("lessonBrief", () => {
  it("follows the layers: survival, frames, café, grocery, pharmacy, then everyday topics", () => {
    expect(lessonBrief(1, []).layer).toBe("survival");
    expect(lessonBrief(8, []).layer).toBe("frames");
    expect(lessonBrief(16, [])).toMatchObject({ layer: "place", place: "cafe" });
    expect(lessonBrief(31, [])).toMatchObject({ layer: "place", place: "grocery" });
    expect(lessonBrief(60, [])).toMatchObject({ layer: "place", place: "pharmacy" });
    expect(lessonBrief(61, [])).toMatchObject({ layer: "everyday", topic: "home" });
    expect(lessonBrief(69, [])).toMatchObject({ layer: "everyday", topic: "home" });
  });
});

describe("topUp", () => {
  const now = new Date("2026-12-14T03:00:00Z");

  it("a lesson that passes the check is ready", async () => {
    const store = makeStore([]);
    const { model } = fakeModel([true]);
    const r = await topUp(store, model, now, { ahead: 0 });
    expect(r).toEqual({ written: [1], skipped: [] });
    const l = (await store.getLesson(1))!;
    expect(l).toMatchObject({ status: "ready", layer: "survival", frame: "Vorrei …" });
    expect(l.wordRanks).toEqual(W(1).map((w) => w.rank));
    expect(l.mission).toBeUndefined();
  });

  it("fails then passes: rewritten once with the checker's problems, then ready", async () => {
    const store = makeStore([]);
    const { model, calls } = fakeModel([false, true]);
    const r = await topUp(store, model, now, { ahead: 0 });
    expect(r.written).toEqual([1]);
    expect(calls.map((c) => c.kind)).toEqual(["write", "check", "write", "check"]);
    expect(calls[2].prompt).toContain("Io voglio");
    expect((await store.getLesson(1))!.dialogue).toContain("(2)");
  });

  it("fails twice: skipped", async () => {
    const store = makeStore([]);
    const { model } = fakeModel([false, false]);
    expect(await topUp(store, model, now, { ahead: 0 })).toEqual({ written: [], skipped: [1] });
    expect((await store.getLesson(1))!.status).toBe("skipped");
  });

  it("writes only missing, flagged or skipped lessons up to the furthest learner + ahead", async () => {
    const store = makeStore([lesson(1), lesson(2, "flagged"), lesson(3, "skipped")]);
    await store.saveProgress({ ...(await store.getProgress(anna.id)), position: 2 });
    const { model } = fakeModel([]);
    const r = await topUp(store, model, now, { ahead: 2 });
    expect(r.written).toEqual([2, 3, 4]);
    expect((await store.getLesson(1))!.dialogue).toBe(lesson(1).dialogue);
  });

  it("the writer is told to write in Italian directly and gets only known and new words", async () => {
    const store = makeStore([]);
    await store.saveProgress({ ...(await store.getProgress(anna.id)), position: 2 });
    const { model, calls } = fakeModel([]);
    await topUp(store, model, now, { ahead: 0 });
    const second = calls.filter((c) => c.kind === "write")[1].prompt;
    expect(second).toContain("parola9");
    expect(second).toContain("parola1");
    expect(second).not.toContain("parola17");
  });

  it("an error writing one lesson skips it and carries on", async () => {
    const store = makeStore([]);
    let n = 0;
    const model: LessonModel = {
      async generate<T>(system: string): Promise<T> {
        if (!system.includes("strict") && n++ === 0) throw new Error("refused");
        return (system.includes("strict")
          ? { pass: true, problems: [] }
          : { frame: null, drills: ["Ciao."], dialogue: "— Ciao!", mission: null }) as T;
      },
    };
    await store.saveProgress({ ...(await store.getProgress(anna.id)), position: 2 });
    expect(await topUp(store, model, now, { ahead: 0 })).toEqual({ written: [2], skipped: [1] });
  });
});
