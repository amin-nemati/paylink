import { readSandboxBody, sandboxRequest } from "@/server/sandbox";

const headers = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const start = performance.now();
  const raw = new URL(request.url).searchParams.get("offset") ?? "0";
  if (!/^\d{1,3}$/.test(raw) || Number(raw) > 500) return Response.json({ error: "invalid_offset" }, { status: 400, headers });
  const result = await sandboxRequest("GET", request.headers.get("authorization"), null, Number(raw), start);
  return Response.json(result.data, { status: result.status, headers });
}

export async function POST(request: Request) {
  const start = performance.now();
  let payload: unknown;
  try { payload = JSON.parse(await readSandboxBody(request)); } catch { payload = null; }
  const result = await sandboxRequest("POST", request.headers.get("authorization"), payload, 0, start);
  return Response.json(result.data, { status: result.status, headers });
}
