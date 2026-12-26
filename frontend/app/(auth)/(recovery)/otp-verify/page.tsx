import type { Metadata } from "next";
import { localSignupCode, smsAvailable } from "@/server/sms";
import { RecoveryForm } from "../recovery-form";

export const metadata: Metadata = { title: "تایید کد پیامکی | پی‌لینک" };

export default async function VerifyOtp({ searchParams }: PageProps<"/otp-verify">) {
  const { login } = await searchParams;
  return <RecoveryForm mode="verify" available={smsAvailable()} loginEntry={login === "1"} signupExample={localSignupCode()} />;
}
