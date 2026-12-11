import type { Store } from "../store/store";
import { lessonWordRanks } from "../domain/session";
import { lessonBrief } from "./plan";
import type { LessonModel } from "./model";
import { writeLesson } from "./writer";
import { checkLesson } from "./checker";

const KNOWN_CAP = 2000; // known words passed to the writer: the core 2,000 at most

/**
 * Keeps lessons written ahead of the furthest learner. Each missing, flagged or skipped lesson
 * is written, checked, rewritten once with the checker's problems, and ends ready or skipped.
 */
export async function topUp(
  store: Store, model: LessonModel, _now: Date, opts: { ahead?: number; log?: (msg: string) => void } = {},
): Promise<{ written: number[]; skipped: number[] }> {
  const ahead = opts.ahead ?? 30;
  const log = opts.log ?? (() => {});
  const users = await store.listUsers();
  const furthest = Math.max(1, ...(await Promise.all(users.map(async (u) => (await store.getProgress(u.id)).position))));
  const todo = await store.lessonsNeedingWork(furthest + ahead);
  const written: number[] = [];
  const skipped: number[] = [];

  for (const n of todo) {
    const ranks = lessonWordRanks(n);
    const words = await store.getWords(ranks);
    if (words.length === 0) throw new Error(`No words for lesson ${n}: load the word list first (scripts/seed.ts)`);
    const brief = lessonBrief(n, words);
    const known = (await store.listWords({ advanced: false, maxRank: Math.min(ranks[0] - 1, KNOWN_CAP) })).map((w) => w.lemma);
    try {
      let draft = await writeLesson(model, brief, known);
      let verdict = await checkLesson(model, draft, brief, known);
      if (!verdict.pass) {
        log(`Lesson ${n}: rewriting (${verdict.problems.length} problems)`);
        draft = await writeLesson(model, brief, known, verdict.problems);
        verdict = await checkLesson(model, draft, brief, known);
      }
      await store.upsertLesson({ ...draft, status: verdict.pass ? "ready" : "skipped" });
      (verdict.pass ? written : skipped).push(n);
      log(`Lesson ${n}: ${verdict.pass ? "ready" : `skipped (${verdict.problems.join("; ")})`}`);
    } catch (err) {
      skipped.push(n);
      log(`Lesson ${n}: failed (${(err as Error).message})`);
    }
  }
  return { written, skipped };
}
