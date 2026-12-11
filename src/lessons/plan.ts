import type { Lesson, Word } from "../domain/types";

export interface LessonBrief {
  number: number;
  layer: Lesson["layer"];
  place?: "cafe" | "grocery" | "pharmacy";
  topic?: string;
  words: Word[];
}

const EVERYDAY_TOPICS = ["home", "transport", "weather", "food", "health", "work", "family", "free time"];

/** What lesson N is about. The path: survival, phrase frames, three places, then everyday topics forever. */
export function lessonBrief(n: number, words: Word[]): LessonBrief {
  if (n <= 7) return { number: n, layer: "survival", words };
  if (n <= 14) return { number: n, layer: "frames", words };
  if (n <= 30) return { number: n, layer: "place", place: "cafe", words };
  if (n <= 45) return { number: n, layer: "place", place: "grocery", words };
  if (n <= 60) return { number: n, layer: "place", place: "pharmacy", words };
  return { number: n, layer: "everyday", topic: EVERYDAY_TOPICS[(n - 61) % EVERYDAY_TOPICS.length], words };
}
