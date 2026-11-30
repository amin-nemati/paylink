"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/password-policy";

const ownerFields = [
  { name: "name", label: "نام صاحب حساب", type: "text", autoComplete: "name" },
  { name: "businessName", label: "نام کسب‌وکار", type: "text", autoComplete: "organization" },
] as const;

type AuthErrors = Partial<Record<"name" | "businessName" | "email" | "password" | "form", string>>;

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const signup = mode === "signup";
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<AuthErrors>({});
  const [pending, setPending] = useState(false);
  const hint = `حداقل ${MIN_PASSWORD_LENGTH.toLocaleString("fa-IR")} نویسه وارد کنید.`;
  const fields = [
    ...(signup ? ownerFields : []),
    { name: "email", label: "ایمیل", type: "email", autoComplete: "username" },
    { name: "password", label: "رمز عبور", type: "password", autoComplete: signup ? "new-password" : "current-password" },
  ] as const;

  useEffect(() => {
    if (Object.keys(errors).length) {
      const form = formRef.current;
      (form?.querySelector<HTMLElement>("[aria-invalid=true]") ?? form?.querySelector<HTMLElement>("[role=alert]"))?.focus();
    }
  }, [errors]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const businessName = String(data.get("businessName") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const issues: AuthErrors = {};
    if (signup && !name) issues.name = "نام صاحب حساب را وارد کنید.";
    if (signup && !businessName) issues.businessName = "نام کسب‌وکار را وارد کنید.";
    const emailInput = form.elements.namedItem("email") as HTMLInputElement;
    if (emailInput.validity.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      issues.email = "یک ایمیل معتبر وارد کنید.";
    }
    if (!password) issues.password = "رمز عبور را وارد کنید.";
    else if (signup && password.length < MIN_PASSWORD_LENGTH) issues.password = hint;
    else if (password.length > MAX_PASSWORD_LENGTH) issues.password = "رمز عبور بیش از حد طولانی است.";
    setErrors(issues);
    if (Object.keys(issues).length) return;

    setPending(true);
    const failure = signup ? "ثبت‌نام انجام نشد. دوباره تلاش کنید." : "ورود انجام نشد. دوباره تلاش کنید.";
    try {
      const { error } = signup
        ? await authClient.signUp.email({ name, businessName, email, password })
        : await authClient.signIn.email({ email, password });

      if (!error) {
        window.location.replace("/dashboard");
        return;
      }
      if (signup && error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") {
        setErrors({ email: "با این ایمیل قبلاً حساب ساخته شده است." });
      } else if (!signup && error.code === "INVALID_EMAIL_OR_PASSWORD") {
        setErrors({ form: "ایمیل یا رمز عبور درست نیست." });
      } else if (error.code === "INVALID_EMAIL") {
        setErrors({ email: "یک ایمیل معتبر وارد کنید." });
      } else {
        setErrors({ form: error.status === 429 ? "تعداد تلاش‌ها زیاد است. کمی بعد دوباره امتحان کنید." : failure });
      }
    } catch {
      setErrors({ form: failure });
    }
    setPending(false);
  }

  return (
    <>
      <form ref={formRef} method="post" noValidate onSubmit={submit} className="grid gap-4">
        {fields.map(({ name, label, type, autoComplete }) => {
          const id = `auth-${name}`;
          const error = errors[name];
          const help = signup && name === "password";
          return (
            <div key={name}>
              <label htmlFor={id} className="mb-2 block text-sm font-semibold">{label}</label>
              <input id={id} name={name} type={type} autoComplete={autoComplete} required readOnly={pending}
                dir={type === "text" ? "auto" : "ltr"}
                maxLength={type === "password" ? MAX_PASSWORD_LENGTH : undefined}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? `${id}-error` : help ? "auth-password-hint" : undefined}
                className={`input w-full ${error ? "input-error border-error-content" : "border-neutral/65"}`} />
              {error && <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-error-content">{error}</p>}
              {help && !error && <p id="auth-password-hint" className="mt-2 text-xs text-neutral">{hint}</p>}
            </div>
          );
        })}
        {errors.form && <p role="alert" tabIndex={-1} className="alert alert-error text-sm">{errors.form}</p>}
        <button type="submit" className="btn btn-secondary w-full" disabled={pending}>
          {pending && <span className="loading loading-spinner loading-xs" aria-hidden="true" />}
          {signup ? "ساخت حساب" : "ورود به پنل"}
        </button>
      </form>
      <p className="text-center text-sm text-neutral">
        {signup ? "حساب داری؟" : "حساب نداری؟"}{" "}
        <Link href={signup ? "/login" : "/signup"} className="link link-secondary font-semibold">
          {signup ? "وارد شو" : "ثبت‌نام"}
        </Link>
      </p>
    </>
  );
}
