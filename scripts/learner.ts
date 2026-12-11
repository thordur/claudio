/**
 * Manage learners. Each learner's link is their password: send it privately.
 *   npx tsx scripts/learner.ts add <name>
 *   npx tsx scripts/learner.ts rotate <name>   (new link; the old one stops working)
 *   npx tsx scripts/learner.ts remove <name>   (deletes the learner and all their progress)
 * Needs SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and APP_URL (e.g. https://your-app.vercel.app).
 */
import { randomBytes } from "node:crypto";
import type { Store } from "../src/store/store";

const newToken = () => randomBytes(32).toString("hex");
const link = (baseUrl: string, token: string) => `${baseUrl.replace(/\/+$/, "")}/u/${token}/mcp`;

export async function addLearner(store: Store, name: string, baseUrl: string): Promise<string> {
  const token = newToken();
  await store.addUser(name, token);
  return link(baseUrl, token);
}

export async function rotateLearner(store: Store, name: string, baseUrl: string): Promise<string> {
  const token = newToken();
  await store.setToken(name, token);
  return link(baseUrl, token);
}

export async function removeLearner(store: Store, name: string): Promise<void> {
  await store.removeUser(name);
}

async function main() {
  const { loadEnv, storeFromEnv } = await import("./env");
  loadEnv();
  const [command, name] = process.argv.slice(2);
  const baseUrl = process.env.APP_URL;
  if (!command || !name) throw new Error("Usage: learner.ts add|rotate|remove <name>");
  const store = storeFromEnv();
  if (command === "remove") {
    await removeLearner(store, name);
    console.log(`Removed ${name}.`);
    return;
  }
  if (!baseUrl) throw new Error("Set APP_URL (e.g. https://your-app.vercel.app)");
  if (command === "add") console.log(`${name}'s private link:\n${await addLearner(store, name, baseUrl)}`);
  else if (command === "rotate") console.log(`${name}'s new private link:\n${await rotateLearner(store, name, baseUrl)}`);
  else throw new Error(`Unknown command "${command}"`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
