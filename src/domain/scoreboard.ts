import type { Store } from "../store/store";
import { utcDate } from "./session";

export interface ScoreRow {
  name: string;
  points: number;
  streak: number;
  wordsLearned: number;
}

/** Totals only: names, never links or cards. A streak counts only if the last session was today or yesterday. */
export async function scoreboard(store: Store, now: Date = new Date()): Promise<ScoreRow[]> {
  const today = utcDate(now);
  const yesterday = utcDate(new Date(now.getTime() - 86_400_000));
  const rows = await Promise.all(
    (await store.listUsers()).map(async (u) => {
      const p = await store.getProgress(u.id);
      const current = p.lastSessionDate === today || p.lastSessionDate === yesterday;
      return {
        name: u.name,
        points: await store.pointsTotal(u.id),
        streak: current ? p.streak : 0,
        wordsLearned: (await store.getCards(u.id)).filter((c) => c.learned).length,
      };
    }),
  );
  return rows.sort((a, b) => b.points - a.points);
}
