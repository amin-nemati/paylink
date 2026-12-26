"use client";

import { useActionState, useState } from "react";
import { formatInteger } from "@/app/ui/format";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DashboardNativeSelect } from "@/app/dashboard/dashboard-native-select";
import { submitDemoRefund } from "./refund-actions";

export function RefundForm({ attemptId, requestId, remaining }: { attemptId: string; requestId: string; remaining: string }) {
  const [amount, setAmount] = useState("");
  const [state, action, pending] = useActionState(submitDemoRefund.bind(null, attemptId), {});

  return (
    <Dialog>
      <DialogTrigger asChild><Button type="button" variant="outline">ثبت استرداد آزمایشی</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>تأیید استرداد آزمایشی</DialogTitle>
          <DialogDescription>مانده قابل استرداد {formatInteger(remaining)} تومان است. هیچ وجهی جابه‌جا نمی‌شود.</DialogDescription>
        </DialogHeader>
        <form action={action} className="grid gap-4">
          <input type="hidden" name="requestId" value={state.requestId ?? requestId} />
          <div className="grid gap-1">
            <Label htmlFor="refund-amount">مبلغ استرداد (تومان)</Label>
            <Input id="refund-amount" name="amount" inputMode="numeric" required value={amount} onValueChange={setAmount}
              placeholder={formatInteger(remaining)} maxLength={24} aria-invalid={Boolean(state.error)} aria-describedby={state.error ? "refund-error" : undefined} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="refund-scenario">سناریوی استرداد</Label>
            <DashboardNativeSelect id="refund-scenario" name="scenario" defaultValue="success"
              className="h-10 rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-2 focus-visible:outline-ring">
              <option value="success">موفق</option>
              <option value="failure">ناموفق</option>
            </DashboardNativeSelect>
          </div>
          {state.error && <p id="refund-error" role="alert" className="text-sm text-destructive">{state.error}</p>}
          {state.notice && <p role="status" className="text-sm text-muted-foreground">{state.notice}</p>}
          <DialogFooter>
            <DialogClose asChild><Button type="button" variant="outline">بستن</Button></DialogClose>
            <Button type="submit" loading={pending}>تأیید و ثبت</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
