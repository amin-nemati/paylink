import { isAPIError } from "better-auth/api";
import { demoPhone, normalizePhone } from "@/lib/phone-number";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/password-policy";
import { getAuth } from "@/server/auth";
import { smsAvailable } from "@/server/sms";

export async function POST(request: Request) {
  const configuredOrigin = process.env.BETTER_AUTH_URL;
  if (!configuredOrigin || request.headers.get("origin") !== new URL(configuredOrigin).origin) {
    return new Response(null, { status: 403 });
  }
  if (!smsAvailable()) return new Response(null, { status: 503 });

  const data = await request.json().catch(() => null);
  const name = typeof data?.name === "string" ? data.name.trim() : "";
  const businessName = typeof data?.businessName === "string" ? data.businessName.trim() : "";
  const password = typeof data?.password === "string" ? data.password : "";
  const code = typeof data?.code === "string" ? data.code : "";
  const phoneNumber = typeof data?.phoneNumber === "string" ? normalizePhone(data.phoneNumber) : null;
  if (!name || name.length > 120 || !businessName || businessName.length > 120 ||
      password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH ||
      !phoneNumber || phoneNumber === demoPhone || !/^\d{6}$/.test(code)) {
    return new Response(null, { status: 400 });
  }

  const auth = getAuth();
  try {
    await auth.api.consumePhoneNumberOTP({ body: { phoneNumber, code } });
  } catch (error) {
    if (isAPIError(error) && error.statusCode < 500) return new Response(null, { status: 422 });
    throw error;
  }

  try {
    const created = await auth.api.signUpEmail({
      body: { email: `${phoneNumber}@phone.paylink.invalid`, name, businessName, password },
      headers: request.headers,
      asResponse: true,
    });
    if (!created.ok) {
      const error = await created.json().catch(() => null);
      return new Response(null, {
        status: error?.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" ? 409 : 503,
      });
    }
    const headers = new Headers({ "cache-control": "no-store" });
    for (const cookie of created.headers.getSetCookie()) headers.append("set-cookie", cookie);
    return new Response(null, { status: 204, headers });
  } catch (error) {
    if (isAPIError(error) && error.body?.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") {
      return new Response(null, { status: 409 });
    }
    throw error;
  }
}
