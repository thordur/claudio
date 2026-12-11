import type { Store } from "./store";

let cached: Store | null = null;

/** The production store, configured from SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. */
export async function getStore(): Promise<Store> {
  if (cached) return cached;
  throw new Error("Supabase store not configured yet");
}
