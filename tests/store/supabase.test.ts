import { describe, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { SupabaseStore } from "@/src/store/supabase";
import { contractSeed, runStoreContract } from "./contract";
import { isLocalUrl } from "./local-only";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Table → a column that is never null, used to delete every row between tests.
const TABLES: [string, string][] = [
  ["points", "date"], ["challenge_results", "date"], ["spotted", "id"], ["review_log", "id"], ["cards", "user_id"],
  ["progress", "user_id"], ["lesson_flags", "id"], ["spins", "date"], ["lessons", "number"], ["sayings", "id"],
  ["words", "rank"], ["users", "id"],
];

if (!url || !key || !isLocalUrl(url)) {
  // These tests delete every row, so they never run against a hosted project.
  describe("supabase store contract", () => {
    it.skip("needs a local SUPABASE_URL (127.0.0.1 or localhost) and SUPABASE_SERVICE_ROLE_KEY (run `supabase start`)", () => {});
  });
} else {
  const db = createClient(url, key, { auth: { persistSession: false } });
  runStoreContract("supabase", async () => {
    for (const [table, col] of TABLES) {
      const { error } = await db.from(table).delete().not(col, "is", null);
      if (error) throw new Error(`${table}: ${error.message}`);
    }
    const store = new SupabaseStore(db);
    await store.seed(contractSeed);
    await store.addUser("Anna", "t-anna");
    return store;
  });
}
