"use client";

import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Link } from "@/components/ui/link";
import { PasswordField } from "@/components/ui/password-field";
import { Separator } from "@/components/ui/separator";
import { TextField } from "@/components/ui/text-field";
import { authClient, sendLoginOtp, sendSignupOtp } from "@/lib/auth-client";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/password-policy";
import { mobilePlaceholder, normalizePhone } from "@/lib/phone-number";
import { toEnDigits } from "@/lib/persian";
import { useRecoveryRequest } from "./(recovery)/recovery-provider";

const ownerFields = [
  { name: "name", label: "نام صاحب حساب", type: "text", autoComplete: "name" },
  { name: "businessName", label: "نام کسب‌وکار", type: "text", autoComplete: "organization" },
] as const;

type AuthErrors = Partial<Record<"name" | "businessName" | "phoneNumber" | "password" | "form", string>>;

export function AuthForm({ mode, smsEnabled = false, demo = false }: {
  mode: "login" | "signup";
  smsEnabled?: boolean;
  demo?: boolean;
}) {
  const router = useRouter();
  const { setRequest } = useRecoveryRequest();
  const signup = mode === "signup";
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<AuthErrors>({});
  const [pending, setPending] = useState(false);
  const [otpPending, setOtpPending] = useState(false);
  const [ownerName, setOwnerName] = useState("");
  const [business, setBusiness] = useState("");
  const [phone, setPhone] = useState(demo ? "09123456789" : "");
  const [passwordInput, setPasswordInput] = useState(demo ? "12345678" : "");
  const [remember, setRemember] = useState(false);
  const [secondFactor, setSecondFactor] = useState<"email" | "legacy" | null>(null);
  const [emailSent, setEmailSent] = useState(false);
  const setFieldValue = { name: setOwnerName, businessName: setBusiness, phoneNumber: setPhone };
  const signupReady = ownerName.trim() && business.trim() && passwordInput.length >= MIN_PASSWORD_LENGTH;
  const fields = [
    ...(signup ? ownerFields : []),
    { name: "phoneNumber", label: "شماره موبایل", type: "tel", autoComplete: "tel" },
  ] as const;

  useEffect(() => {
    if (Object.keys(errors).length) {
      const form = formRef.current;
      (form?.querySelector<HTMLElement>("[aria-invalid=true]") ?? form?.querySelector<HTMLElement>("[role=alert]"))?.focus();
    }
  }, [errors]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || otpPending) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const businessName = String(data.get("businessName") ?? "").trim();
    const phoneNumber = normalizePhone(String(data.get("phoneNumber") ?? ""));
    const password = String(data.get("password") ?? "");
    const issues: AuthErrors = {};
    if (signup && !name) issues.name = "نام صاحب حساب را وارد کنید.";
    if (signup && !businessName) issues.businessName = "نام کسب‌وکار را وارد کنید.";
    if (!phoneNumber) issues.phoneNumber = "یک شماره موبایل معتبر وارد کنید.";
    if (!password) issues.password = "رمز عبور را وارد کنید.";
    else if (signup && password.length < MIN_PASSWORD_LENGTH) {
      issues.password = `رمز عبور باید دست‌کم ${MIN_PASSWORD_LENGTH.toLocaleString("fa-IR")} کاراکتر داشته باشد.`;
    }
    else if (password.length > MAX_PASSWORD_LENGTH) issues.password = "رمز عبور بیش از حد طولانی است.";
    setErrors(issues);
    if (Object.keys(issues).length || !phoneNumber) return;
    if (signup && !smsEnabled) {
      setErrors({ form: "ارسال پیامک در این محیط در دسترس نیست." });
      return;
    }

    setPending(true);
    const failure = signup ? "ثبت‌نام انجام نشد. دوباره تلاش کنید." : "ورود انجام نشد. دوباره تلاش کنید.";
    try {
      const { data: result, error } = signup
        ? await sendSignupOtp(phoneNumber)
        : await authClient.signIn.phoneNumber({ phoneNumber, password, rememberMe: remember });

      if (!error) {
        if (signup) {
          setRequest({ kind: "signup", phoneNumber, name, businessName, password, resendAt: Date.now() + 60_000 });
          router.push("/otp-verify");
          setPending(false);
          return;
        }
        if (result && "twoFactorRedirect" in result && result.twoFactorRedirect) {
          setPasswordInput("");
          setSecondFactor("twoFactorMethods" in result && Array.isArray(result.twoFactorMethods) && result.twoFactorMethods.includes("totp") ? "legacy" : "email");
          setPending(false);
          return;
        }
        window.location.replace("/dashboard");
        return;
      }
      if (!signup && error.status === 401) {
        setErrors({ form: "شماره موبایل یا رمز عبور درست نیست." });
      } else {
        setErrors({ form: signup && error.status === 409 ? "این شماره قبلاً ثبت شده است. وارد حساب شوید یا رمز را بازیابی کنید."
          : error.status === 429 ? "تعداد تلاش‌ها زیاد است. کمی بعد دوباره امتحان کنید." : failure });
      }
    } catch {
      setErrors({ form: failure });
    }
    setPending(false);
  }

  async function verifySecondFactor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const code = toEnDigits(String(new FormData(event.currentTarget).get("code") ?? "")).trim();
    if (!/^\d{6}$/.test(code)) {
      setErrors({ form: "کد را بررسی و دوباره وارد کنید." });
      return;
    }
    setPending(true);
    setErrors({});
    try {
      const { error } = secondFactor === "email"
        ? await authClient.twoFactor.verifyOtp({ code })
        : await authClient.twoFactor.verifyTotp({ code });
      if (!error) {
        window.location.replace("/dashboard");
        return;
      }
      setErrors({ form: error.status === 429 ? "تعداد تلاش‌ها زیاد است. کمی بعد دوباره امتحان کنید."
        : "کد پذیرفته نشد. اگر مهلت ورود تمام شده، دوباره با رمز عبور وارد شوید." });
    } catch {
      setErrors({ form: "بررسی کد انجام نشد. دوباره تلاش کنید." });
    }
    setPending(false);
  }

  async function sendSecondFactorEmail() {
    if (pending) return;
    setPending(true);
    setErrors({});
    try {
      const { error } = await authClient.twoFactor.sendOtp();
      if (error) {
        setErrors({ form: "ارسال کد انجام نشد. کمی صبر کنید یا دوباره وارد شوید." });
      } else {
        setEmailSent(true);
      }
    } catch {
      setErrors({ form: "ارسال کد انجام نشد. دوباره تلاش کنید." });
    } finally {
      setPending(false);
    }
  }

  async function openOtpLogin() {
    setRequest(null);
    const phoneNumber = normalizePhone(phone);
    if (!smsEnabled || !phoneNumber) {
      router.push("/otp-verify?login=1");
      return;
    }

    setErrors({});
    setOtpPending(true);
    try {
      const { error } = await sendLoginOtp(phoneNumber);
      if (error) {
        setErrors({ form: error.status === 429 ? "تعداد تلاش‌ها زیاد است. کمی بعد دوباره امتحان کنید." : "ارسال کد انجام نشد. دوباره تلاش کنید." });
        return;
      }
      setRequest({ kind: "login", phoneNumber, resendAt: Date.now() + 60_000 });
      router.push("/otp-verify?login=1");
    } catch {
      setErrors({ form: "ارسال کد انجام نشد. دوباره تلاش کنید." });
    } finally {
      setOtpPending(false);
    }
  }

  const fieldClassNames = {
    field: "dark:bg-[#0F1318]",
    label: signup ? undefined : "after:content-none",
  };

  if (secondFactor) return (
    <form ref={formRef} onSubmit={verifySecondFactor} className="grid gap-4">
      <h2 className="font-semibold">تأیید دومرحله‌ای</h2>
      <p className="text-sm text-muted-foreground">{secondFactor === "legacy"
        ? "برای حسابی که پیش‌تر تنظیم شده است، کد برنامه احراز هویت را وارد کنید."
        : emailSent ? "کد را در ایمیل تأییدشدهٔ خود بررسی کنید."
          : "برای ادامه، کد یک‌بارمصرف را به ایمیل تأییدشدهٔ خود بفرستید."}</p>
      {(secondFactor === "legacy" || emailSent) && (
        <TextField name="code" label={secondFactor === "legacy" ? "کد برنامه احراز هویت" : "کد تأیید ایمیل"}
          autoFocus autoComplete="one-time-code" dir="ltr" inputMode="numeric" maxLength={6} required readOnly={pending} />
      )}
      {errors.form && <Alert role="alert" tabIndex={-1} color="destructive"><AlertDescription>{errors.form}</AlertDescription></Alert>}
      {(secondFactor === "legacy" || emailSent) && <Button type="submit" loading={pending}>تأیید و ورود</Button>}
      {secondFactor === "email" && <Button type="button" variant={emailSent ? "outline" : "default"} disabled={pending}
        onClick={sendSecondFactorEmail}>{emailSent ? "ارسال دوبارهٔ کد" : "ارسال کد به ایمیل"}</Button>}
      <Button type="button" variant="ghost" disabled={pending} onClick={() => {
        setSecondFactor(null);
        setEmailSent(false);
        setErrors({});
      }}>بازگشت به ورود</Button>
    </form>
  );

  return (
    <>
      {!signup && (
        <div className="grid gap-4">
          <Button type="button" variant="outline" color="default" className="dark:bg-[#0F1318]"
            loading={otpPending} disabled={pending} onClick={openOtpLogin}>
            ورود با رمز یک‌بارمصرف
          </Button>
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <Separator className="flex-1" />
            یا
            <Separator className="flex-1" />
          </div>
        </div>
      )}
      <form ref={formRef} method="post" noValidate onSubmit={submit} className="grid gap-4">
        {fields.map(({ name, label, type, autoComplete }) => (
          <TextField key={name} label={label} name={name} type={type} autoComplete={autoComplete}
            classNames={fieldClassNames}
            placeholder={type === "tel" ? mobilePlaceholder : undefined}
            required readOnly={pending || otpPending} dir={type === "text" ? "auto" : "ltr"}
            maxLength={type === "text" ? 120 : 30}
            defaultValue={name === "phoneNumber" ? phone : undefined}
            onValueChange={setFieldValue[name]}
            invalid={Boolean(errors[name])} errorMessage={errors[name]} />
        ))}
        <PasswordField label="رمز عبور" name="password" dir="rtl" normalizeArabic={false} required readOnly={pending || otpPending}
          classNames={fieldClassNames}
          strength={signup}
          autoComplete={signup ? "new-password" : "current-password"} maxLength={MAX_PASSWORD_LENGTH}
          defaultValue={passwordInput}
          onValueChange={setPasswordInput}
          invalid={Boolean(errors.password)} errorMessage={errors.password} />
        {!signup && (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <div className="flex items-center gap-2">
              <Checkbox id="remember-login" checked={remember} onCheckedChange={(checked) => setRemember(checked === true)} />
              <Label htmlFor="remember-login">مرا به خاطر بسپار</Label>
            </div>
            <Link asChild size="sm" className="text-brand-800"><NextLink href="/forgot-password">رمز عبور را فراموش کرده اید؟</NextLink></Link>
          </div>
        )}
        {errors.form && <Alert role="alert" tabIndex={-1} color="destructive"><AlertDescription>{errors.form}</AlertDescription></Alert>}
        <Button type="submit" className={signup ? "w-full" : "mt-4 w-full"} loading={pending}
          disabled={otpPending || !normalizePhone(phone) || (signup ? !signupReady : !passwordInput)}>
          {signup ? "ارسال کد" : "ورود"}
        </Button>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        {signup ? "حساب کاربری دارید؟" : "حساب کاربری ندارید؟"}{" "}
        <Link asChild size="sm"><NextLink href={signup ? "/login" : "/signup"}>
          {signup ? "وارد شوید" : "ثبت‌نام کنید"}
        </NextLink></Link>
      </p>
    </>
  );
}
