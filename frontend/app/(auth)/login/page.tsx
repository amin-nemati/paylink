import type { Metadata } from "next";
import { smsAvailable } from "@/server/sms";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "ورود | پی‌لینک" };

export default function Login() {
  return (
    <>
      <header className="space-y-2 text-center">
        <h1 className="text-2xl font-bold">ورود به حساب</h1>
        <p className="text-sm text-muted-foreground">شماره موبایل و رمز عبور حساب پی‌لینک را وارد کنید.</p>
      </header>
      <AuthForm mode="login" smsEnabled={smsAvailable()} demo={process.env.PAYLINK_DEMO_LOGIN === "true"} />
    </>
  );
}
