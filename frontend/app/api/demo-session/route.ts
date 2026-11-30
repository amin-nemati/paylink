import { getAuth } from "@/server/auth";

export async function POST(request: Request) {
  const password = process.env.PAYLINK_DEMO_PASSWORD;
  const baseURL = process.env.BETTER_AUTH_URL;

  if (process.env.NODE_ENV !== "development" || !password || !baseURL) {
    return new Response(null, { status: 404 });
  }
  const url = new URL(baseURL);
  if (!["127.0.0.1", "localhost"].includes(url.hostname) || request.headers.get("host") !== url.host) {
    return new Response(null, { status: 404 });
  }
  if (request.headers.get("origin") !== url.origin) {
    return new Response(null, { status: 403 });
  }

  const signIn = await getAuth().api.signInEmail({
    body: { email: "demo@paylink.test", password },
    asResponse: true,
  });
  if (!signIn.ok) {
    return new Response("حساب نمونه آماده نیست. ابتدا دادهٔ نمونه را بسازید.", { status: 503 });
  }

  const headers = new Headers({ location: "/dashboard", "cache-control": "no-store" });
  for (const cookie of signIn.headers.getSetCookie()) headers.append("set-cookie", cookie);
  return new Response(null, { status: 303, headers });
}
