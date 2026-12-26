import type { Metadata } from "next";
import { smsAvailable } from "@/server/sms";
import { RecoveryForm } from "../recovery-form";

export const metadata: Metadata = { title: "فراموشی رمز | پی‌لینک" };

export default function ForgotPassword() {
  return <RecoveryForm mode="request" available={smsAvailable()} />;
}
