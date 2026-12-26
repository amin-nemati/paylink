import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { APIError } from "better-auth/api";

export function emailCodeFile(directory: string, address: string) {
  return join(directory, `${createHash("sha256").update(address).digest("hex")}.txt`);
}

export async function sendEmailCode(address: string, code: string) {
  const authURL = process.env.BETTER_AUTH_URL;
  const databaseURL = process.env.DATABASE_URL;
  const loopback = ["localhost", "127.0.0.1"];
  const local = authURL && databaseURL && loopback.includes(new URL(authURL).hostname) && loopback.includes(new URL(databaseURL).hostname);
  const testDatabase = local && new URL(databaseURL).pathname === "/paylink_test";
  const key = process.env.RESEND_API_KEY;
  const from = process.env.PAYLINK_EMAIL_FROM;
  if (key && from && !testDatabase) {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify({ from, to: [address], subject: "کد تأیید پی‌لینک",
          text: `کد یک‌بارمصرف پی‌لینک: ${code}\nاین کد ۵ دقیقه اعتبار دارد.` }),
        signal: AbortSignal.timeout(8000), redirect: "error", cache: "no-store",
      });
      if (response.ok) return;
    } catch {
      // Avoid recording the request or the verification code.
    }
    throw new APIError("SERVICE_UNAVAILABLE");
  }

  if (local) {
    const directory = testDatabase
      ? process.env.PAYLINK_TEST_EMAIL_DIR
      : process.env.NODE_ENV === "development" ? join(process.cwd(), ".paylink-email") : undefined;
    if (directory) {
      await mkdir(directory, { recursive: true, mode: 0o700 });
      await writeFile(emailCodeFile(directory, address), code, { mode: 0o600 });
      return;
    }
  }
  throw new APIError("SERVICE_UNAVAILABLE");
}
