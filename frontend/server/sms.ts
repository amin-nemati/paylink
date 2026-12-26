import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { APIError } from "better-auth/api";

export function localSignupCode() {
  const base = process.env.BETTER_AUTH_URL;
  const database = process.env.DATABASE_URL;
  const loopback = ["127.0.0.1", "localhost"];
  return process.env.NODE_ENV === "development" && base && database
    && loopback.includes(new URL(base).hostname) && loopback.includes(new URL(database).hostname)
    ? "123456" : null;
}

function localOutbox() {
  const base = process.env.BETTER_AUTH_URL;
  if (!base || !["127.0.0.1", "localhost"].includes(new URL(base).hostname)) return null;
  if (process.env.NODE_ENV === "development") return join(process.cwd(), ".paylink-sms");
  const url = process.env.DATABASE_URL;
  return url && new URL(url).pathname === "/paylink_test" ? process.env.PAYLINK_TEST_SMS_DIR || null : null;
}

export function smsAvailable() {
  return Boolean(localOutbox() || (process.env.KAVENEGAR_API_KEY && process.env.KAVENEGAR_VERIFY_TEMPLATE));
}

export async function sendSmsCode({ phoneNumber, code }: { phoneNumber: string; code: string }) {
  if (!/^\+989[0-9]{9}$/.test(phoneNumber)) throw new APIError("BAD_REQUEST");
  const outbox = localOutbox();
  if (outbox) {
    await mkdir(outbox, { recursive: true, mode: 0o700 });
    await writeFile(join(outbox, `0${phoneNumber.slice(3)}.txt`), code, { mode: 0o600 });
    return;
  }
  const key = process.env.KAVENEGAR_API_KEY;
  const template = process.env.KAVENEGAR_VERIFY_TEMPLATE;
  if (!key || !template) throw new APIError("SERVICE_UNAVAILABLE");

  const query = new URLSearchParams({ receptor: `0${phoneNumber.slice(3)}`, token: code, template, type: "sms" });
  try {
    const response = await fetch(`https://api.kavenegar.com/v1/${encodeURIComponent(key)}/verify/lookup.json?${query}`, {
      signal: AbortSignal.timeout(8000), redirect: "error", cache: "no-store",
    });
    if (response.ok && (await response.json()).return?.status === 200) return;
  } catch {
    // The provider URL contains a credential and verification code.
  }
  console.error("Paylink SMS delivery failed");
  throw new APIError("SERVICE_UNAVAILABLE");
}
