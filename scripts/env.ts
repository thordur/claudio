import { createClient } from "@supabase/supabase-js";
import { SupabaseStore } from "../src/store/supabase";

/** Loads .env if present (local runs). In GitHub Actions the variables come from secrets. */
export function loadEnv() {
  try {
    process.loadEnvFile(".env");
  } catch {
    // no .env file: fine
  }
}

export function storeFromEnv(): SupabaseStore {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see .env.example)");
  return new SupabaseStore(createClient(url, key, { auth: { persistSession: false } }));
}
