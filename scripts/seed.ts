/**
 * Loads content/words.json, content/advanced-words.json and content/sayings.json into Supabase.
 * Safe to run again: everything is upserted.
 * Run: npx tsx scripts/seed.ts
 */
import fs from "node:fs";
import type { Saying, Word } from "../src/domain/types";
import { loadEnv, storeFromEnv } from "./env";

function read<T>(path: string): T[] {
  if (!fs.existsSync(path)) {
    console.warn(`${path} not found, skipping (run the "Build word list" workflow first)`);
    return [];
  }
  return JSON.parse(fs.readFileSync(path, "utf8")) as T[];
}

async function main() {
  loadEnv();
  const words = [...read<Word>("content/words.json"), ...read<Word>("content/advanced-words.json")];
  const sayings = read<Saying>("content/sayings.json");
  await storeFromEnv().seed({ words, lessons: [], sayings });
  console.log(`Seeded ${words.length} words and ${sayings.length} sayings.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
