"use client";

import { useActionState, useId, type ReactNode } from "react";
import { CopyValue } from "@/app/ui/copy-value";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { SheetContent } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

export type PanelActionState = { error?: string; success?: string; secret?: string };
type Action = (previous: PanelActionState, form: FormData) => Promise<PanelActionState>;

export function PanelForm({ action, submit, children, confirm, confirmLabel = "تأیید", compact = false, destructive = false, triggerClassName, cancelClassName, mobileSheet = false, submitClassName }: {
  action: Action; submit: string; children?: ReactNode; confirm?: string; compact?: boolean; destructive?: boolean;
  confirmLabel?: string; triggerClassName?: string; cancelClassName?: string; mobileSheet?: boolean; submitClassName?: string;
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  const id = useId();
  const isMobile = useIsMobile();
  const showSheet = mobileSheet && isMobile;
  const actionClassName = mobileSheet ? "h-10 shadow-none" : undefined;
  const confirmation = confirm && <>
    <DialogHeader className={mobileSheet ? "text-start" : undefined}>
      <DialogTitle className={showSheet ? "flex min-h-7 items-center pe-10" : undefined}>{submit}</DialogTitle>
      <DialogDescription>{confirm}</DialogDescription>
    </DialogHeader>
    <DialogFooter className={showSheet ? "flex-row [&>button]:flex-1" : undefined}>
      <DialogClose asChild><Button type="button" variant="outline" className={cn(cancelClassName, actionClassName)}>انصراف</Button></DialogClose>
      <DialogClose asChild><Button type="submit" form={id} color={destructive ? "destructive" : undefined} className={actionClassName}>{confirmLabel}</Button></DialogClose>
    </DialogFooter>
  </>;
  return <form id={id} action={dispatch} className={compact ? "grid min-w-0 gap-1" : "grid gap-3 rounded-xl border border-border bg-card p-4"}>
    {children}
    {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
    {state.success && <p role="status" className="text-sm text-success">{state.success}</p>}
    {state.secret && <CopyValue value={state.secret} label="کلید آزمایشی یک‌بارنمایش" button="کپی کلید" />}
    {confirm ? <Dialog>
      <DialogTrigger asChild><Button type="button" size="sm" disabled={pending} variant="outline" color={destructive ? "destructive" : undefined}
        className={`justify-self-start ${triggerClassName ?? ""}`}>{submit}</Button></DialogTrigger>
      {showSheet ? (
        <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-2xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {confirmation}
        </SheetContent>
      ) : <DialogContent>{confirmation}</DialogContent>}
    </Dialog> : <Button type="submit" size="sm" loading={pending} className={cn("justify-self-start", submitClassName)}>{submit}</Button>}
  </form>;
}
