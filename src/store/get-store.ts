import { createClient } from "@supabase/supabase-js";
import type { Store } from "./store";
import { SupabaseStore } from "./supabase";

let cached: Store | null = null;

/** The production store, configured from SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. */
export async function getStore(): Promise<Store> {
  if (cached) return cached;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  cached = new SupabaseStore(createClient(url, key, { auth: { persistSession: false } }));
  return cached;
}
