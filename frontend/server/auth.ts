import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "../lib/password-policy.ts";
import { database } from "./db.ts";

function createAuth() {
  const baseURL = process.env.BETTER_AUTH_URL;
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!baseURL || !secret || secret.length < 32) {
    throw new Error("BETTER_AUTH_URL and a 32-character BETTER_AUTH_SECRET are required");
  }

  return betterAuth({
    appName: "Paylink",
    baseURL,
    secret,
    database: database(),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      maxPasswordLength: MAX_PASSWORD_LENGTH,
    },
    user: {
      additionalFields: {
        businessName: { type: "string", required: true, returned: false },
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const name = user.name.trim();
            const businessName = typeof user.businessName === "string" ? user.businessName.trim() : "";
            if (!name || !businessName) {
              throw new APIError("BAD_REQUEST", { message: "نام صاحب حساب و نام کسب‌وکار الزامی است." });
            }
            return { data: { ...user, name, businessName } };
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
