/**
 * Writes and checks lessons so there are always ~30 ready ahead of the furthest learner.
 * Run weekly by .github/workflows/top-up.yml, or by hand: npx tsx scripts/top-up.ts
 * Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, and Anthropic credentials: `ant auth login` on your
 * computer, Workload Identity Federation in GitHub Actions, or ANTHROPIC_API_KEY.
 */
import { anthropicModel } from "../src/lessons/model";
import { topUp } from "../src/lessons/top-up";
import { loadEnv, storeFromEnv } from "./env";

async function main() {
  loadEnv();
  const ahead = process.env.TOP_UP_AHEAD ? Number(process.env.TOP_UP_AHEAD) : 30;
  const result = await topUp(storeFromEnv(), anthropicModel(), new Date(), { ahead, log: console.log });
  console.log(`Ready: ${result.written.join(", ") || "none"}. Skipped: ${result.skipped.join(", ") || "none"}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
