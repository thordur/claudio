import { MemoryStore } from "@/src/store/memory";
import type { Lesson, Saying, User, Word } from "@/src/domain/types";

export const anna: User = { id: "u1", name: "Anna", token: "t-anna", pace: 1 };
export const bo: User = { id: "u2", name: "Bo", token: "t-bo", pace: 1 };

export const words: Word[] = [
  ...Array.from({ length: 40 }, (_, i) => ({ rank: i + 1, lemma: `parola${i + 1}`, pos: "noun", gloss: `word ${i + 1}` })),
  { rank: 100001, lemma: "parcheggio", pos: "noun", gloss: "car park", advanced: true },
  { rank: 100002, lemma: "lavatrice", pos: "noun", gloss: "washing machine", advanced: true },
];

export const lesson = (n: number, status: Lesson["status"] = "ready"): Lesson => ({
  number: n,
  layer: "survival",
  wordRanks: Array.from({ length: 8 }, (_, i) => (n - 1) * 8 + i + 1),
  frame: "Vorrei …",
  drills: ["Vorrei un caffè."],
  dialogue: "— Buongiorno! — Buongiorno, vorrei un caffè.",
  status,
});

export const sayings: Saying[] = [
  { id: 1, italian: "In bocca al lupo", literal: "In the wolf's mouth", meaning: "Good luck" },
];

export const makeStore = (lessons: Lesson[] = [lesson(1), lesson(2), lesson(3)], users = [anna, bo]) =>
  new MemoryStore({ users, words, lessons, sayings });
