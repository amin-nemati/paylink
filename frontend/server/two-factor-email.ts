import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { database, transaction } from "./db.ts";
import { sendEmailCode } from "./email-code.ts";

const emailPattern = /^[^\s@,<>]+@[a-z0-9.-]+\.[a-z0-9]+$/;
type EnrollmentSession = { userId: string; id: string };

function presentationEnrollment(session: EnrollmentSession) {
  if (process.env.NODE_ENV !== "development" || process.env.PAYLINK_PRESENTATION_OWNER_ID !== session.userId) return false;
  const auth = new URL(process.env.BETTER_AUTH_URL ?? "http://unset");
  const db = new URL(process.env.DATABASE_URL ?? "postgresql://unset");
  const loopback = ["127.0.0.1", "localhost"];
  return db.pathname === "/paylink" && loopback.includes(auth.hostname) && loopback.includes(db.hostname)
    && !(process.env.RESEND_API_KEY && process.env.PAYLINK_EMAIL_FROM);
}

function digest(session: EnrollmentSession, email: string, code: string) {
  return createHmac("sha256", process.env.BETTER_AUTH_SECRET!).update(JSON.stringify([session.userId, session.id, email, code])).digest("hex");
}

export async function beginEmailEnrollment(session: EnrollmentSession, email: string, disabling = false) {
  const address = email.trim().toLowerCase();
  if (address.length > 254 || !emailPattern.test(address) || address.endsWith("@phone.paylink.invalid")) return "invalid";
  const code = !disabling && presentationEnrollment(session) ? "123456" : String(randomInt(1_000_000)).padStart(6, "0");
  const hash = digest(session, address, code);
  const result = await database().query(
    `INSERT INTO two_factor_email_enrollment (user_id, session_id, email, code_digest, sent_at, disabling)
     SELECT u.id, s.id, $3, $4, clock_timestamp(), $5
       FROM "user" u JOIN session s ON s."userId" = u.id
       WHERE u.id = $1 AND s.id = $2 AND s."expiresAt" > clock_timestamp()
         AND CASE WHEN $5 THEN u."twoFactorEnabled" AND u."twoFactorEmail" = $3 ELSE u."twoFactorEmail" IS NULL END
     ON CONFLICT (user_id) DO UPDATE SET session_id = EXCLUDED.session_id, email = EXCLUDED.email,
       code_digest = EXCLUDED.code_digest, sent_at = EXCLUDED.sent_at, attempts = 0, disabling = EXCLUDED.disabling
     WHERE two_factor_email_enrollment.sent_at <= clock_timestamp() - interval '1 minute'`,
    [session.userId, session.id, address, hash, disabling],
  );
  if (!result.rowCount) return "unavailable";
  try {
    await sendEmailCode(address, code);
    return "sent";
  } catch {
    await database().query("DELETE FROM two_factor_email_enrollment WHERE user_id = $1 AND code_digest = $2", [session.userId, hash]);
    return "delivery";
  }
}

export async function verifyEmailEnrollment(session: EnrollmentSession, code: string, disabling = false) {
  if (!/^\d{6}$/.test(code)) return false;
  return transaction(async client => {
    const { rows: [pending] } = await client.query<{ email: string; code_digest: string }>(
      `SELECT email, code_digest FROM two_factor_email_enrollment
       WHERE user_id = $1 AND session_id = $2 AND disabling = $3 AND attempts < 5
         AND sent_at > clock_timestamp() - interval '5 minutes' FOR UPDATE`, [session.userId, session.id, disabling],
    );
    if (!pending) return false;
    const input = digest(session, pending.email, code);
    if (!timingSafeEqual(Buffer.from(input, "hex"), Buffer.from(pending.code_digest, "hex"))) {
      await client.query("UPDATE two_factor_email_enrollment SET attempts = attempts + 1 WHERE user_id = $1", [session.userId]);
      return false;
    }
    const confirmed = await client.query(
      `UPDATE "user" u SET "twoFactorEmail" = CASE WHEN $4 THEN NULL ELSE $3 END,
         "twoFactorEnabled" = NOT $4, "updatedAt" = clock_timestamp()
       WHERE u.id = $1
         AND CASE WHEN $4 THEN u."twoFactorEnabled" AND u."twoFactorEmail" = $3 ELSE u."twoFactorEmail" IS NULL END
         AND EXISTS (
         SELECT 1 FROM session WHERE id = $2 AND "userId" = u.id AND "expiresAt" > clock_timestamp()
       )`, [session.userId, session.id, pending.email, disabling],
    );
    if (!confirmed.rowCount) return false;
    await client.query('DELETE FROM "twoFactor" WHERE "userId" = $1', [session.userId]);
    await client.query("DELETE FROM two_factor_email_enrollment WHERE user_id = $1", [session.userId]);
    return true;
  });
}
