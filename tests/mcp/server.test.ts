import { describe, it, expect } from "vitest";
import { handleMcpRequest } from "@/src/mcp/http";
import { anna, bo, makeStore } from "../domain/fixtures";
import type { Store } from "@/src/store/store";

const now = () => new Date("2026-12-12T09:00:00Z");
let id = 0;

async function rpc(store: Store, token: string, method: string, params: Record<string, unknown> = {}) {
  const req = new Request(`http://localhost/u/${token}/mcp`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2025-06-18",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }),
  });
  const res = await handleMcpRequest(req, token, store, now);
  if (res.status !== 200) return { status: res.status, body: null as any };
  const text = await res.text();
  const data = text.includes("data: ") ? text.split("data: ")[1].split("\n")[0] : text;
  return { status: res.status, body: JSON.parse(data).result };
}

const call = (store: Store, token: string, name: string, args: Record<string, unknown> = {}) =>
  rpc(store, token, "tools/call", { name, arguments: args });
const json = (r: { body: any }) => JSON.parse(r.body.content[0].text);

describe("Claudio MCP endpoint", () => {
  it("rejects an unknown link with 401", async () => {
    expect((await rpc(makeStore(), "nope", "tools/list")).status).toBe(401);
  });

  it("lists exactly the 11 tools", async () => {
    const r = await rpc(makeStore(), anna.token, "tools/list");
    expect(r.body.tools.map((t: { name: string }) => t.name).sort()).toEqual([
      "add_word", "finish_session", "flag_lesson", "get_scoreboard", "post_spotted", "record_challenge",
      "record_review", "set_pace", "spin_wheel", "start_today", "use_word_of_the_day",
    ]);
  });

  it("one learner's answers never touch another learner's cards", async () => {
    const store = makeStore();
    await call(store, bo.token, "start_today");
    const before = JSON.stringify(await store.getCards(bo.id));
    await call(store, anna.token, "start_today");
    await call(store, anna.token, "record_review", { rank: 1, rating: "good" });
    expect(JSON.stringify(await store.getCards(bo.id))).toBe(before);
  });

  it("a review for a word without a card is a clear error, not a crash", async () => {
    const r = await call(makeStore(), anna.token, "record_review", { rank: 99999, rating: "good" });
    expect(r.body.isError).toBe(true);
    expect(r.body.content[0].text).toContain("No card for that word");
  });

  it("start, review, finish gives a streak of 1 and today's points", async () => {
    const store = makeStore();
    const today = json(await call(store, anna.token, "start_today"));
    expect(today.lessons[0].number).toBe(1);
    const rev = json(await call(store, anna.token, "record_review", { rank: 1, rating: "good" }));
    expect(rev.rank).toBe(1);
    const done = json(await call(store, anna.token, "finish_session"));
    expect(done).toEqual({ streak: 1, position: 2, pointsToday: 12 });
  });

  it("add_word refuses words outside the list", async () => {
    const store = makeStore();
    const r = await call(store, anna.token, "add_word", { lemma: "astronave" });
    expect(r.body.isError).toBe(true);
    expect(r.body.content[0].text).toContain("Not in the word list yet");
    expect(json(await call(store, anna.token, "add_word", { lemma: "Parcheggio" }))).toEqual({ rank: 100001 });
  });
});
