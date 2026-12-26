import { createAuthClient } from "better-auth/react";
import { phoneNumberClient, twoFactorClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [phoneNumberClient(), twoFactorClient()],
});

export function sendLoginOtp(phoneNumber: string) {
  return authClient.phoneNumber.sendOtp({ phoneNumber }, { headers: { "x-paylink-otp-purpose": "login" } });
}

export function sendSignupOtp(phoneNumber: string) {
  return authClient.phoneNumber.sendOtp({ phoneNumber }, { headers: { "x-paylink-otp-purpose": "signup" } });
}

export async function signOutAndRedirect() {
  try {
    const { error } = await authClient.signOut();
    if (error) return false;
    window.location.replace("/login");
    return true;
  } catch {
    return false;
  }
}
