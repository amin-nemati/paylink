import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { phoneNumber } from "better-auth/plugins/phone-number";
import { twoFactor } from "better-auth/plugins/two-factor";
import { after } from "next/server.js";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "../lib/password-policy.ts";
import { database } from "./db.ts";
import { sendEmailCode } from "./email-code.ts";
import { localSignupCode, sendSmsCode } from "./sms.ts";

function createAuth() {
  const baseURL = process.env.BETTER_AUTH_URL;
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!baseURL || !secret || secret.length < 32) {
    throw new Error("BETTER_AUTH_URL and a 32-character BETTER_AUTH_SECRET are required");
  }
  const databaseURL = new URL(process.env.DATABASE_URL ?? "postgresql://unset");
  const demoCode = localSignupCode();

  return betterAuth({
    appName: "Paylink",
    baseURL,
    secret,
    database: database(),
    advanced: {
      cookiePrefix: "paylink-copy",
      backgroundTasks: databaseURL.pathname === "/paylink_test" ? undefined : { handler: after },
    },
    plugins: [twoFactor({
      otpOptions: {
        period: 5,
        storeOTP: "encrypted",
        async sendOTP({ user, otp }) {
          if (!("twoFactorEmail" in user) || typeof user.twoFactorEmail !== "string") {
            throw new APIError("FORBIDDEN");
          }
          await sendEmailCode(user.twoFactorEmail, otp);
        },
      },
    }), phoneNumber({
      sendOTP: sendSmsCode,
      sendPasswordResetOTP: sendSmsCode,
      phoneNumberValidator: (number) => /^\+989[0-9]{9}$/.test(number),
      requireVerification: true,
      expiresIn: 300,
      allowedAttempts: 3,
      callbackOnVerification: async ({ user }) => {
        // SMS-only sign-in cannot satisfy the password requirement of 2FA.
        if ("twoFactorEnabled" in user && user.twoFactorEnabled) {
          throw new APIError("FORBIDDEN", { code: "PASSWORD_SIGN_IN_REQUIRED" });
        }
      },
    })],
    disabledPaths: [
      "/sign-up/email", "/sign-in/email", "/request-password-reset", "/reset-password",
      "/send-verification-email", "/verify-email", "/change-email",
      "/update-user",
      "/two-factor/enable", "/two-factor/disable", "/two-factor/get-totp-uri",
      "/two-factor/generate-backup-codes", "/two-factor/verify-backup-code",
    ],
    hooks: {
      before: createAuthMiddleware(async (context) => {
        if (context.path === "/phone-number/verify" && context.body?.updatePhoneNumber) {
          throw new APIError("FORBIDDEN");
        }
        if (["/two-factor/send-otp", "/two-factor/verify-otp", "/two-factor/verify-totp"].includes(context.path)
          && (context.body?.trustDevice || await getSessionFromCtx(context))) {
          throw new APIError("FORBIDDEN");
        }
      }),
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      maxPasswordLength: MAX_PASSWORD_LENGTH,
      revokeSessionsOnPasswordReset: true,
    },
    user: {
      additionalFields: {
        businessName: { type: "string", required: true, returned: false },
        twoFactorEmail: { type: "string", required: false, input: false },
      },
    },
    databaseHooks: {
      verification: {
        create: {
          before: async (verification, context) => {
            if (!demoCode || context?.path !== "/phone-number/send-otp") return;
            const purpose = context.headers?.get("x-paylink-otp-purpose");
            if (purpose !== "login" && purpose !== "signup") return;

            const user = await context.context.adapter.findOne({
              model: "user",
              where: [{ field: "phoneNumber", value: context.body.phoneNumber }],
            });
            if (purpose === "signup" && user) throw new APIError("CONFLICT");
            if (purpose === "signup" || user) return { data: { ...verification, value: `${demoCode}:0` } };
          },
        },
      },
      user: {
        create: {
          before: async (user) => {
            const name = user.name.trim();
            const businessName = typeof user.businessName === "string" ? user.businessName.trim() : "";
            if (!name || !businessName) {
              throw new APIError("BAD_REQUEST", { message: "نام صاحب حساب و نام کسب‌وکار الزامی است." });
            }
            const phone = /^([+]989[0-9]{9})@phone\.paylink\.invalid$/.exec(user.email)?.[1];
            return { data: {
              ...user, name, businessName,
              ...(phone && { phoneNumber: phone, phoneNumberVerified: true }),
            } };
          },
        },
      },
    },
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  return (auth ??= createAuth());
}
