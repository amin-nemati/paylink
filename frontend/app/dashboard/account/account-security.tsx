"use client";

import { CircleCheck, LogOut } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/password-policy";

const passwordFields = [
  { name: "current", label: "رمز عبور فعلی", autoComplete: "current-password" },
  { name: "next", label: "رمز عبور جدید", autoComplete: "new-password" },
  { name: "confirmation", label: "تکرار رمز عبور جدید", autoComplete: "new-password" },
] as const;
type PasswordErrors = Partial<Record<(typeof passwordFields)[number]["name"] | "form", string>>;

export function AccountSecurity() {
  const [pending, setPending] = useState<"password" | "logout" | null>(null);
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [changed, setChanged] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const lengthHint = `حداقل ${MIN_PASSWORD_LENGTH.toLocaleString("fa-IR")} نویسه وارد کنید.`;

  useEffect(() => {
    if (Object.keys(errors).length) formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [errors]);

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const current = String(data.get("current") ?? "");
    const next = String(data.get("next") ?? "");
    const confirmation = String(data.get("confirmation") ?? "");
    const issues: PasswordErrors = {};
    if (!current) issues.current = "رمز عبور فعلی را وارد کنید.";
    if (next.length < MIN_PASSWORD_LENGTH) issues.next = lengthHint;
    if (next.length > MAX_PASSWORD_LENGTH) issues.next = "رمز عبور جدید بیش از حد طولانی است.";
    if (confirmation !== next || !confirmation) issues.confirmation = "تکرار رمز عبور جدید باید با رمز جدید یکسان باشد.";
    setChanged(false);
    setErrors(issues);
    if (Object.keys(issues).length) return;

    setPending("password");
    try {
      const { error } = await authClient.changePassword({
        currentPassword: current,
        newPassword: next,
        revokeOtherSessions: true,
      });
      if (error?.code === "INVALID_PASSWORD") {
        setErrors({ current: "رمز عبور فعلی درست نیست." });
      } else if (error?.status === 401) {
        window.location.replace("/login");
      } else if (error) {
        setErrors({ form: "رمز عبور تغییر نکرد. دوباره تلاش کنید." });
      } else {
        form.reset();
        setChanged(true);
      }
    } catch {
      setErrors({ form: "رمز عبور تغییر نکرد. دوباره تلاش کنید." });
    } finally {
      setPending(null);
    }
  }

  async function logout() {
    if (pending) return;
    setPending("logout");
    setLogoutError("");
    try {
      const { error } = await authClient.signOut();
      if (!error) {
        window.location.replace("/login");
        return;
      }
    } catch {
      // The session may still be active, so keep the user on the account page.
    }
    setLogoutError("خروج از حساب انجام نشد. دوباره تلاش کنید.");
    setPending(null);
  }

  return (
    <div className="space-y-5">
      <section aria-labelledby="change-password-title" className="card gap-4 border border-base-300 bg-base-100 p-4 sm:p-6">
        <h2 id="change-password-title" className="text-lg font-bold">تغییر رمز عبور</h2>
        <form ref={formRef} method="post" onSubmit={changePassword} onChange={() => setChanged(false)} noValidate className="grid gap-4">
          {passwordFields.map(({ name, label, autoComplete }) => {
            const id = `password-${name}`;
            const error = errors[name];
            const descriptions = [error && `${id}-error`, name === "next" && "password-length"].filter(Boolean).join(" ");
            return (
              <div key={name}>
                <label htmlFor={id} className="mb-2 block text-sm font-semibold">{label}</label>
                <input id={id} name={name} type="password" autoComplete={autoComplete} required
                  readOnly={pending !== null} maxLength={MAX_PASSWORD_LENGTH}
                  aria-invalid={Boolean(error)} aria-describedby={descriptions || undefined}
                  className={`input w-full ${error ? "input-error border-error-content" : "border-neutral/65"}`} />
                {error && <p role="alert" id={`${id}-error`} className="mt-2 text-sm text-error-content">{error}</p>}
                {name === "next" && <p id="password-length" className="mt-2 text-xs text-neutral">{lengthHint}</p>}
              </div>
            );
          })}
          {errors.form && <p role="alert" className="alert alert-error text-sm">{errors.form}</p>}
          {changed && (
            <p role="status" className="alert alert-success text-sm">
              <CircleCheck size={18} aria-hidden="true" /> رمز عبور تغییر کرد و دیگر نشست‌ها پایان یافتند.
            </p>
          )}
          <button type="submit" className="btn btn-secondary justify-self-start" disabled={pending !== null}>
            {pending === "password" && <span className="loading loading-spinner loading-xs" aria-hidden="true" />}
            تغییر رمز عبور
          </button>
        </form>
      </section>
      <section aria-label="خروج از حساب کاربری" className="card gap-3 border border-base-300 bg-base-100 p-4 sm:p-6">
        {logoutError && <p role="alert" className="alert alert-error text-sm">{logoutError}</p>}
        <button type="button" onClick={logout} disabled={pending !== null}
          className="btn btn-outline w-fit border-error-content text-error-content hover:bg-error">
          {pending === "logout"
            ? <span className="loading loading-spinner loading-xs" aria-hidden="true" />
            : <LogOut size={17} aria-hidden="true" />}
          خروج از حساب
        </button>
      </section>
    </div>
  );
}
