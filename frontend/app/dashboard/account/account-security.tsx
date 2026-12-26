"use client";

import { CircleCheck } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/password-policy";

const passwordFields = [
  { name: "current", label: "رمز عبور فعلی", autoComplete: "current-password" },
  { name: "next", label: "رمز عبور جدید", autoComplete: "new-password" },
  { name: "confirmation", label: "تکرار رمز عبور جدید", autoComplete: "new-password" },
] as const;
type PasswordErrors = Partial<Record<(typeof passwordFields)[number]["name"] | "form", string>>;

export function AccountSecurity() {
  const [pending, setPending] = useState(false);
  const [canSubmit, setCanSubmit] = useState(false);
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [changed, setChanged] = useState(false);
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

    setPending(true);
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
        setCanSubmit(false);
        setChanged(true);
      }
    } catch {
      setErrors({ form: "رمز عبور تغییر نکرد. دوباره تلاش کنید." });
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-labelledby="change-password-title">
      <Card className="gap-6 border-input px-4 pt-5 pb-4 shadow-none sm:gap-9 sm:px-6 sm:pt-6">
        <h2 id="change-password-title" className="text-base font-semibold">تغییر رمز عبور</h2>
        <form ref={formRef} method="post" onSubmit={changePassword} onChange={event => {
          const data = new FormData(event.currentTarget);
          setCanSubmit(passwordFields.every(({ name }) => Boolean(data.get(name))));
          setChanged(false);
        }} noValidate className="grid gap-4">
          {passwordFields.map(({ name, label, autoComplete }) => {
            const id = `password-${name}`;
            const error = errors[name];
            const descriptions = [error && `${id}-error`, name === "next" && "password-length"].filter(Boolean).join(" ");
            return (
              <div key={name} className="grid gap-2">
                <Label htmlFor={id} className="font-normal">{label}</Label>
                <Input id={id} name={name} type="password" autoComplete={autoComplete} required
                  dir="ltr" readOnly={pending} maxLength={MAX_PASSWORD_LENGTH}
                  aria-invalid={Boolean(error)} aria-describedby={descriptions || undefined}
                  className="h-10 border-input shadow-none" />
                {error && <p role="alert" id={`${id}-error`} className="text-sm text-destructive">{error}</p>}
                {name === "next" && <p id="password-length" className="sr-only">{lengthHint}</p>}
              </div>
            );
          })}
          {errors.form && <p role="alert" className="alert alert-error text-sm">{errors.form}</p>}
          {changed && (
            <p role="status" className="alert alert-success text-sm">
              <CircleCheck size={18} aria-hidden="true" /> رمز عبور تغییر کرد و دیگر نشست‌ها پایان یافتند.
            </p>
          )}
          <Button type="submit" disabled={!canSubmit} loading={pending}
            className="mt-4 h-11 min-w-28 justify-self-end disabled:bg-[#B1B1B7] disabled:text-white dark:disabled:bg-muted dark:disabled:text-muted-foreground">
            ذخیره تغییرات
          </Button>
        </form>
      </Card>
    </section>
  );
}
