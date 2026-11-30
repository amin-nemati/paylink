import type { Metadata } from "next";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "ثبت‌نام | پی‌لینک" };

export default function Signup() {
  return (
    <section className="card gap-5 border border-base-300 bg-base-100 p-5 sm:p-7">
      <h1 className="text-2xl font-extrabold">ثبت‌نام</h1>
      <AuthForm mode="signup" />
    </section>
  );
}
