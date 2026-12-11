export { fnv1a } from "./hash";

export const POINTS = {
  session: 10,
  review: 1,
  wordOfTheDay: 3,
  challengePlayed: 3,
  challengeWon: 5,
  spotted: 5,
  streakCap: 10,
} as const;
