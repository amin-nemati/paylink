import type { Metadata } from "next";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "ورود | پی‌لینک" };

export default function Login() {
  return (
    <section className="card gap-5 border border-base-300 bg-base-100 p-5 sm:p-7">
      <h1 className="text-2xl font-extrabold">ورود</h1>
      <AuthForm mode="login" />
      {process.env.NODE_ENV === "development" && process.env.PAYLINK_DEMO_PASSWORD && (
        <form action="/api/demo-session" method="post" className="border-t border-base-300 pt-4">
          <button type="submit" className="btn btn-outline w-full">ورود به حساب نمونه</button>
        </form>
      )}
    </section>
  );
}
