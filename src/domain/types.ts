import type { Card } from "ts-fsrs";

export type Rating = "again" | "hard" | "good" | "easy";

export interface Word {
  rank: number;
  lemma: string;
  pos: string;
  gloss: string;
  example?: string;
  advanced?: boolean;
}

export interface Lesson {
  number: number;
  layer: "survival" | "frames" | "slots" | "place" | "everyday";
  place?: string;
  wordRanks: number[];
  frame?: string;
  drills: string[];
  dialogue: string;
  mission?: string;
  status: "ready" | "flagged" | "skipped";
}

export interface User {
  id: string;
  name: string;
  token: string;
  pace: 1 | 2;
}

export interface Progress {
  userId: string;
  position: number;
  streak: number;
  lastSessionDate: string | null;
  startedDate: string | null;
  lastLessons: number[];
}

export interface CardRow {
  userId: string;
  wordRank: number;
  fsrs: Card;
  learned: boolean;
}

export type Wedge =
  | "price_check"
  | "speed_swap"
  | "listen_and_pick"
  | "saying"
  | "real_world_mission"
  | "spotted_in_the_wild"
  | "assurdo";

export interface Spin {
  date: string;
  wedge: Wedge;
  payload: Record<string, unknown>;
}

export interface Spotted {
  id: string;
  userId: string;
  text: string;
  sourceUrl: string;
  createdAt: string;
}

export interface Saying {
  id: number;
  italian: string;
  literal: string;
  meaning: string;
}
