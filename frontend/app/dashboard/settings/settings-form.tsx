"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { saveSettings, type SettingsFormState } from "./actions";

export function SettingsForm({ section, children, submit = "ذخیره تنظیمات", inline = false, id, className, onCancel, hasChanges, onSaved }: {
  section: string; children: ReactNode; submit?: string; inline?: boolean; id?: string; className?: string;
  onCancel?: () => void; hasChanges?: boolean; onSaved?: (form: FormData) => void;
}) {
  const [state, action, pending] = useActionState(onSaved ? async (previous: SettingsFormState, form: FormData) => {
    const result = await saveSettings(section, previous, form);
    if (result.saved) onSaved(form);
    return result;
  } : saveSettings.bind(null, section), {});
  const [dirty, setDirty] = useState(false);
  const changed = hasChanges ?? dirty;
  const unsaved = changed && !pending;
  const noChanges = (section === "links" || section === "notifications") && !changed && !state.error;

  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  return (
    <form id={id} action={action} onChange={() => setDirty(true)} onSubmit={event => {
      if (hasChanges === false || noChanges || pending) event.preventDefault();
      else setDirty(false);
    }} className={cn(inline
      ? "grid gap-1" : "grid gap-4 rounded-xl border border-border bg-card p-4 sm:p-6", className)}>
      {children}
      {unsaved && !inline && section !== "business" && section !== "notifications" && <p className="text-xs text-muted-foreground">تغییرات ذخیره نشده‌اند.</p>}
      {state.error && hasChanges !== false && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      {state.saved && !changed && !inline && <p role="status" className="text-sm text-success">تنظیمات ذخیره شد.</p>}
      {submit && (onCancel ? <div className="mt-4 flex justify-end gap-3">
        <Button type="button" variant="outline" className="h-11" disabled={pending}
          onClick={() => { onCancel(); setDirty(false); }}>انصراف</Button>
        <Button type="submit" className="h-11" disabled={hasChanges === false} loading={pending}>{submit}</Button>
      </div> : <Button className="justify-self-start" type="submit" loading={pending} disabled={noChanges}>{submit}</Button>)}
    </form>
  );
}

export function SettingsField({ name, label, initial = "", maxLength, inputMode, dir, unit }: {
  name: string; label: string; initial?: string; maxLength: number; inputMode?: "numeric"; dir?: "ltr" | "rtl"; unit?: string;
}) {
  const [value, setValue] = useState(initial);
  return <div className="grid gap-2">
    <Label htmlFor={name}>{label}</Label>
    <Input id={name} name={name} value={value} onValueChange={setValue} maxLength={maxLength} inputMode={inputMode} dir={dir}
      className={unit ? "h-10 shadow-none" : undefined}
      endContent={unit && <span id={`${name}-unit`} className="text-xs">{unit}</span>}
      aria-describedby={unit ? `${name}-unit` : undefined} required />
  </div>;
}

export function CheckoutSettings({ displayName, message }: { displayName: string; message: string }) {
  const [draft, setDraft] = useState(message);
  return (
    <div className="grid gap-4">
      <SettingsForm section="checkout">
        <div className="grid gap-2">
          <Label htmlFor="checkout-message">پیام کوتاه صفحه پرداخت</Label>
          <Textarea id="checkout-message" name="message" value={draft} maxLength={180} onChange={event => setDraft(event.target.value)} />
        </div>
      </SettingsForm>
      <Card className="gap-2 border-border p-4 shadow-none">
        <h2 className="text-sm font-semibold">پیش‌نمایش پیام در صفحه پرداخت</h2>
        <p className="wrap-anywhere text-sm text-muted-foreground">{displayName}</p>
        <p className="wrap-anywhere whitespace-pre-wrap text-sm">{draft || "پیامی برای نمایش وارد نشده است."}</p>
      </Card>
      {message && <SettingsForm section="checkout" id="checkout-reset" submit="" inline>
        <input type="hidden" name="intent" value="reset" />
        <Dialog>
          <DialogTrigger asChild><Button type="button" variant="outline" className="justify-self-start">بازنشانی پیام</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>بازنشانی پیام صفحه پرداخت</DialogTitle>
              <DialogDescription>پیام سفارشی از صفحه پرداخت حذف می‌شود.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild><Button type="button" variant="outline">انصراف</Button></DialogClose>
              <DialogClose asChild><Button type="submit" form="checkout-reset">تأیید بازنشانی</Button></DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </SettingsForm>}
    </div>
  );
}
