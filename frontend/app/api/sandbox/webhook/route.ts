import { readSandboxBody, receiveSandboxWebhook } from "@/server/sandbox";

export async function POST(request: Request) {
  const body = await readSandboxBody(request);
  const headers = { "Cache-Control": "no-store" };
  if (!body) return new Response(null, { status: 400, headers });
  const accepted = await receiveSandboxWebhook(request.headers.get("x-paylink-delivery") ?? "", body,
    request.headers.get("x-paylink-signature") ?? "");
  return new Response(null, { status: accepted ? 204 : 403, headers });
}
