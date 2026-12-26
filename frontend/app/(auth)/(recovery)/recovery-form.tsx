"use client";

import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRightIcon } from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Link } from "@/components/ui/link";
import { PasswordField } from "@/components/ui/password-field";
import { Stepper, StepperItem, StepperTitle } from "@/components/ui/stepper";
import { TextField } from "@/components/ui/text-field";
import { authClient, sendLoginOtp, sendSignupOtp } from "@/lib/auth-client";
import { toFaDigits } from "@/lib/persian";
import { mobilePlaceholder, normalizePhone } from "@/lib/phone-number";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/password-policy";
import { useRecoveryRequest } from "./recovery-provider";

const resendDelay = 60;
const positions = [0, 1, 2, 3, 4, 5];
const failure = "درخواست انجام نشد. دوباره تلاش کنید.";
const throttled = "تعداد تلاش‌ها زیاد است. کمی بعد دوباره امتحان کنید.";
const passwordHint = `حداقل ${MIN_PASSWORD_LENGTH.toLocaleString("fa-IR")} کاراکتر`;

export function RecoveryForm({ mode, available, loginEntry = false, signupExample }: {
  mode: "request" | "verify"; available: boolean; loginEntry?: boolean; signupExample?: string | null;
}) {
  const router = useRouter();
  const { request: activeRequest, setRequest } = useRecoveryRequest();
  const request = loginEntry === (activeRequest?.kind === "login") ? activeRequest : null;
  const [code, setCode] = useState("");
  const [phone, setPhone] = useState(request?.phoneNumber ?? "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [enterPassword, setEnterPassword] = useState(false);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState<{ field: string; message: string }>();
  const [seconds, setSeconds] = useState(resendDelay);
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const signup = mode === "verify" && request?.kind === "signup";
  const step = mode === "request" || (loginEntry && !request) ? 0 : enterPassword ? 2 : 1;

  useEffect(() => {
    if (!request || step !== 1) return;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((request.resendAt - Date.now()) / 1000));
      setSeconds(remaining);
      if (!remaining) window.clearInterval(timer);
    }, 250);
    return () => window.clearInterval(timer);
  }, [request, step]);

  useEffect(() => {
    if (fieldError) form.current?.querySelector<HTMLElement>("input[aria-invalid=true]")?.focus();
  }, [fieldError]);

  useEffect(() => {
    if (mode === "verify") heading.current?.focus();
  }, [mode, step, done]);

  async function sendCode(phoneNumber: string) {
    setError("");
    setFieldError(undefined);
    setPending(true);
    try {
      const { error } = loginEntry
        ? await sendLoginOtp(phoneNumber)
        : signup
        ? await sendSignupOtp(phoneNumber)
        : await authClient.phoneNumber.requestPasswordReset({ phoneNumber });
      if (error) {
        setError(error.status === 429 ? throttled : failure);
        return;
      }
      const resendAt = Date.now() + resendDelay * 1000;
      setRequest(signup
        ? { ...request, resendAt }
        : { kind: loginEntry ? "login" : "reset", phoneNumber, resendAt });
      setCode("");
      setSeconds(resendDelay);
      if (mode === "request") router.push("/otp-verify");
    } catch {
      setError(failure);
    } finally {
      setPending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    if (step === 0) {
      const phoneNumber = normalizePhone(String(data.get("phoneNumber") ?? ""));
      if (!phoneNumber) {
        setFieldError({ field: "phoneNumber", message: "یک شماره موبایل معتبر وارد کنید." });
        return;
      }
      await sendCode(phoneNumber);
      return;
    }
    if (!request || code.length !== positions.length) return;
    if (request.kind === "reset" && step === 1) {
      setNewPassword("");
      setConfirmation("");
      setEnterPassword(true);
      setError("");
      return;
    }
    const password = String(data.get("password") ?? "");
    if (step === 2 && password.length < MIN_PASSWORD_LENGTH) {
      setFieldError({ field: "password", message: passwordHint });
      return;
    }
    if (step === 2 && password !== data.get("confirmation")) {
      setFieldError({ field: "confirmation", message: "تکرار رمز با رمز عبور جدید یکسان نیست." });
      return;
    }

    setError("");
    setFieldError(undefined);
    setPending(true);
    try {
      if (request.kind === "login") {
        const { error } = await authClient.phoneNumber.verify({ phoneNumber: request.phoneNumber, code });
        if (error) {
          setError(error.code === "PASSWORD_SIGN_IN_REQUIRED" ? "برای این حساب، از صفحه ورود با رمز عبور وارد شوید و مرحلهٔ دوم را انجام دهید."
            : error.status === 429 ? throttled : error.status >= 500 ? failure
            : "با این شماره و کد امکان ورود نیست. شماره و کد پیامکی را بررسی کنید.");
          return;
        }
        setRequest(null);
        window.location.replace("/dashboard");
        return;
      }

      if (request.kind === "signup") {
        const response = await fetch("/api/phone-signup", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({
            phoneNumber: request.phoneNumber, code, name: request.name,
            businessName: request.businessName, password: request.password,
          }),
        });
        if (response.ok) {
          setRequest(null);
          window.location.replace("/dashboard");
          return;
        }
        setError(response.status === 409 ? "این شماره قبلاً ثبت شده است. وارد حساب شوید یا رمز را بازیابی کنید."
          : response.status === 422 ? "کد پیامکی نادرست است یا منقضی شده است." : failure);
        return;
      }

      const { error } = await authClient.phoneNumber.resetPassword({
        phoneNumber: request.phoneNumber, otp: code, newPassword: password,
      });
      if (error) {
        setError(error.status === 429 ? throttled : error.status >= 500 ? failure : "کد پیامکی نادرست است یا منقضی شده است.");
        if (error.status < 429) {
          setCode("");
          setEnterPassword(false);
        }
        return;
      }
      setCode("");
      setRequest(null);
      setDone(true);
    } catch {
      setError(failure);
    } finally {
      setPending(false);
    }
  }

  const title = loginEntry
    ? step === 0 ? "ورود با رمز یک‌بارمصرف" : "تایید شماره موبایل"
    : done ? "رمز عبور تغییر کرد" : ["فراموشی رمز عبور", "تایید کد پیامکی", "رمز عبور جدید"][step];
  const submitDisabled = [
    !normalizePhone(phone),
    code.length !== positions.length,
    newPassword.length < MIN_PASSWORD_LENGTH || newPassword !== confirmation,
  ][step];
  const blocked = !available || (step !== 0 && !request);
  const resend = request && step === 1 && (
    <Button type="button" variant="link" size="sm" disabled={pending || seconds > 0}
      className="text-brand-800 hover:no-underline" onClick={() => void sendCode(request.phoneNumber)}>
      {seconds > 0
        ? <>ارسال دوباره تا <bdi dir="ltr" className="tabular-nums text-foreground">{toFaDigits(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`)}</bdi></>
        : "ارسال دوباره کد"}
    </Button>
  );

  return (
    <>
      <header className="space-y-2 text-center">
        <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold">{title}</h1>
        {!blocked && !done && (
          <p className="text-sm leading-loose text-muted-foreground">
            {step === 0 && (loginEntry ? "شماره موبایل حسابتان را وارد کنید." : "شماره موبایل حساب را وارد کنید تا کد بازیابی پیامک شود.")}
            {step === 1 && request && (signup && signupExample ? (
              <>کد آزمایشی ثبت‌نام <bdi dir="ltr" className="font-semibold">{signupExample}</bdi> را وارد کنید.</>
            ) : loginEntry ? (
              <>کد ۶ رقمی پیامک‌شده به <bdi dir="ltr" className="font-semibold">{toFaDigits(`0${request.phoneNumber.slice(3, 6)} *** ${request.phoneNumber.slice(-4)}`)}</bdi> را وارد کنید.</>
            ) : (
              <>کد ۶ رقمی {signup ? "تایید" : "بازیابی"} برای شماره <bdi dir="ltr" className="font-semibold">{toFaDigits(`0${request.phoneNumber.slice(3)}`)}</bdi> را وارد کنید.</>
            ))}
            {step === 2 && "رمز عبور جدید را وارد کنید و یک‌بار دیگر آن را بنویسید."}
          </p>
        )}
      </header>

      {done ? (
        <Button asChild><NextLink href="/login">ورود با رمز تازه</NextLink></Button>
      ) : blocked ? (
        <p role="status" className="text-center text-sm text-muted-foreground">
          {!available
            ? "ارسال پیامک در این محیط در دسترس نیست."
            : <Link asChild><NextLink href="/forgot-password">برای دریافت کد، شماره موبایل را وارد کنید.</NextLink></Link>}
        </p>
      ) : (
        <>
          {!signup && !loginEntry && <Stepper value={step} aria-label="مراحل بازیابی رمز" className="w-full">
            <StepperItem><StepperTitle>شماره موبایل</StepperTitle></StepperItem>
            <StepperItem><StepperTitle>کد تایید</StepperTitle></StepperItem>
            <StepperItem><StepperTitle>رمز عبور جدید</StepperTitle></StepperItem>
          </Stepper>}
          <form ref={form} method="post" noValidate onSubmit={submit}
            className={`grid ${loginEntry && step === 1 ? "gap-8 pt-3" : "gap-4"}`}>
            {step === 0 && <TextField label="شماره موبایل" name="phoneNumber" type="tel" dir="ltr" autoComplete="tel"
              classNames={{ field: "dark:bg-[#0F1318]" }}
              placeholder={mobilePlaceholder}
              value={phone} onValueChange={setPhone} required readOnly={pending} maxLength={30}
              invalid={fieldError?.field === "phoneNumber"} errorMessage={fieldError?.message} />}
            {step === 1 && (
              <InputOTP aria-label="کد تایید" value={code} onValueChange={(value) => { setCode(value); setError(""); }}
                invalid={Boolean(error)} readOnly={pending} className="mx-auto w-full max-w-83">
                <InputOTPGroup className="w-full justify-center">
                  {positions.map((index) => (
                    <InputOTPSlot key={index} index={index} className="min-w-0 max-w-12 flex-1"
                      aria-label={`رقم ${(index + 1).toLocaleString("fa-IR")}`} />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            )}
            {step === 2 && (
              <>
                <PasswordField label="رمز عبور جدید" name="password" dir="rtl" normalizeArabic={false} autoComplete="new-password"
                  classNames={{ field: "dark:bg-[#0F1318]" }}
                  strength
                  value={newPassword} onValueChange={setNewPassword}
                  required readOnly={pending} maxLength={MAX_PASSWORD_LENGTH}
                  invalid={fieldError?.field === "password"} errorMessage={fieldError?.field === "password" && fieldError.message} />
                <PasswordField label="تکرار رمز عبور جدید" name="confirmation" dir="rtl" normalizeArabic={false} autoComplete="new-password"
                  classNames={{ field: "dark:bg-[#0F1318]" }}
                  value={confirmation} onValueChange={setConfirmation}
                  required readOnly={pending} maxLength={MAX_PASSWORD_LENGTH}
                  invalid={fieldError?.field === "confirmation"} errorMessage={fieldError?.field === "confirmation" && fieldError.message} />
              </>
            )}
            {loginEntry && step === 1 && <div className="flex justify-center">{resend}</div>}
            {error && <Alert role="alert" color="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
            <Button type="submit" loading={pending} disabled={submitDisabled}>
              {loginEntry ? (step === 0 ? "ارسال کد" : "تایید و ادامه")
                : ["ارسال کد بازیابی", signup ? "تایید و ثبت نام" : "ادامه", "ذخیره رمز عبور جدید"][step]}
            </Button>
          </form>
          {step === 1 && request && !loginEntry && (
            <div className={`flex flex-wrap items-center gap-2 text-sm ${signup ? "justify-center" : "justify-between"}`}>
              {!signup && <Link asChild size="sm"><NextLink href="/forgot-password">ویرایش شماره</NextLink></Link>}
              {resend}
            </div>
          )}
        </>
      )}
      {!done && (
        <p className="text-center text-sm text-foreground">
          {signup && <>حساب کاربری دارید؟{" "}</>}
          {(loginEntry || (step === 2 && !blocked)) && <>رمز عبور را بخاطر آوردید؟{" "}</>}
          <Link asChild className={loginEntry || signup ? "text-brand-800" : undefined} size="sm">
            <NextLink href="/login" onClick={() => setRequest(null)}>
              {step === 0 && !loginEntry && <ArrowRightIcon className="size-5" />}
              بازگشت به ورود
            </NextLink>
          </Link>
        </p>
      )}
    </>
  );
}
