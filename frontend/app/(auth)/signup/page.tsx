import type { Metadata } from "next";
import { smsAvailable } from "@/server/sms";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "ثبت‌نام | پی‌لینک" };

export default function Signup() {
  return (
    <>
      <header className="space-y-2 text-center">
        <h1 className="text-2xl font-bold">ثبت‌نام</h1>
        <p className="text-sm text-muted-foreground">برای ساخت لینک پرداخت، حساب کسب‌وکارتان را بسازید.</p>
      </header>
      <AuthForm mode="signup" smsEnabled={smsAvailable()} />
    </>
  );
}
