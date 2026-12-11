import { handleMcpRequest } from "@/src/mcp/http";
import { getStore } from "@/src/store/get-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handler(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return handleMcpRequest(req, token, await getStore());
}

export { handler as GET, handler as POST, handler as DELETE };
