import { createMcpHandler } from "mcp-handler";
import type { Store } from "../store/store";
import { registerClaudioTools } from "./server";
import { CLAUDIO_INSTRUCTIONS } from "./instructions";

/** Serves one learner's MCP endpoint. The token in the link is the learner's password. */
export async function handleMcpRequest(
  req: Request, token: string, store: Store, now: () => Date = () => new Date(),
): Promise<Response> {
  const user = await store.userByToken(token);
  if (!user) return new Response("Unauthorized", { status: 401 });
  const handler = createMcpHandler((server) => registerClaudioTools(server, { store, user, now }), {
    serverInfo: { name: "claudio", version: "1.0.0" },
    instructions: CLAUDIO_INSTRUCTIONS,
  });
  return handler(req);
}
