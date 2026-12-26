"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { TextField } from "@/components/ui/text-field";
import { useIsMobile } from "@/hooks/use-mobile";
import { toEnDigits } from "@/lib/persian";
import { saveTwoFactor } from "./two-factor-actions";

export function TwoFactorSettings({ initiallyEnabled, verifiedEmail }: { initiallyEnabled: boolean; verifiedEmail?: string | null }) {
  const [open, setOpen] = useState(false);
  const [intent, setIntent] = useState<"enable" | "disable">("enable");
  const [pendingEmail, setPendingEmail] = useState<string>();
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const compact = useIsMobile(1024);
  const disabling = intent === "disable";
  const title = disabling ? "غیرفعال‌سازی تأیید دومرحله‌ای" : "فعالسازی تایید دو مرحله‌ای";

  async function submit(action: "send" | "verify", form: FormData) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const result = await saveTwoFactor(action, intent, form);
      if (result.error) setError(result.error);
      else if (result.email) {
        setPendingEmail(result.email);
        setCode("");
      }
      else if (result.verified) setOpen(false);
    } catch {
      setError("درخواست انجام نشد. دوباره تلاش کنید.");
    } finally {
      setPending(false);
    }
  }

  function submitStep(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(pendingEmail ? "verify" : "send", new FormData(event.currentTarget));
  }

  const content = (
    <>
      <DialogTitle className="pe-8">{title}</DialogTitle>
      <DialogDescription>
        {pendingEmail ? <>کد ارسال شده به <bdi dir="ltr" className="wrap-anywhere">{pendingEmail}</bdi> را وارد نمایید.</>
          : disabling ? "مطمئن هستید؟ برای تأیید، کدی به ایمیل تأییدشدهٔ شما می‌فرستیم."
            : "آدرس ایمیلی را وارد کنید که به آن دسترسی دارید."}
      </DialogDescription>
      <form className="grid gap-4" onSubmit={submitStep}>
        {pendingEmail ? (
          <TextField key="code" name="code" label="کد تأیید ایمیل" autoComplete="one-time-code"
            classNames={{ field: "bg-transparent dark:bg-transparent", label: "after:content-none" }}
            value={code} onValueChange={value => { setCode(value); setError(""); }}
            autoFocus inputMode="numeric" dir="ltr" maxLength={6} required invalid={Boolean(error)} readOnly={pending} />
        ) : !disabling && (
          <TextField key="email" name="email" label="آدرس ایمیل" type="email" autoComplete="email"
            classNames={{ field: "bg-transparent dark:bg-transparent", label: "after:content-none" }}
            autoFocus dir="ltr" maxLength={254} required readOnly={pending} />
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap justify-end gap-[8px] max-lg:[&>button]:min-w-max max-lg:[&>button]:flex-1">
          {pendingEmail && <Button type="button" variant="outline" className="shadow-none dark:bg-[#0F1318]" disabled={pending} onClick={() => {
            const form = new FormData();
            form.set("email", pendingEmail);
            void submit("send", form);
          }}>ارسال مجدد کد</Button>}
          {disabling && !pendingEmail && <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>انصراف</Button>}
          <Button type="submit" loading={pending} disabled={Boolean(pendingEmail) && !/^\d{6}$/.test(toEnDigits(code))}>
            {pendingEmail ? (disabling ? "تأیید و غیرفعال‌سازی" : "تایید و فعال‌سازی") : disabling ? "تأیید و ارسال کد" : "ارسال کد"}
          </Button>
        </div>
      </form>
    </>
  );
  const onOpenChange = (next: boolean) => { if (!pending) setOpen(next); };

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="two-factor-label" className="font-semibold">تأیید دومرحله‌ای</h2>
        <Switch aria-labelledby="two-factor-label" aria-haspopup="dialog" checked={initiallyEnabled}
          className="dark:not-checked:bg-[url('/settings/switch-off-dark.svg')]"
          onChange={() => {
            setIntent(verifiedEmail ? "disable" : "enable");
            setPendingEmail(undefined);
            setCode("");
            setError("");
            setOpen(true);
          }} />
      </div>
      <p className="text-sm text-muted-foreground">
        پس از فعال‌سازی، برای ورود علاوه بر رمز عبور، کد یک‌بارمصرفی را وارد می‌کنید که به ایمیل تأییدشدهٔ شما فرستاده می‌شود.
      </p>
      {verifiedEmail && <p className="text-sm">ایمیل تأییدشده <bdi dir="ltr" className="wrap-anywhere">{verifiedEmail}</bdi></p>}
      {compact ? (
        <Sheet open={open} onOpenChange={onOpenChange}>
          <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-2xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {content}
          </SheetContent>
        </Sheet>
      ) : (
        <Dialog open={open} onOpenChange={onOpenChange}>
          <DialogContent>{content}</DialogContent>
        </Dialog>
      )}
    </div>
  );
}
