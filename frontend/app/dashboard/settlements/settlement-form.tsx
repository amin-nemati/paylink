"use client";

import { useActionState, useState, type ReactElement } from "react";
import { Landmark } from "lucide-react";
import { formatInteger } from "@/app/ui/format";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { saveSettlement } from "./actions";

export function SettlementForm({ requestId, destinations, available, trigger }: {
  requestId: string; destinations: { id: string; name: string }[]; available: string; trigger: ReactElement;
}) {
  const [error, action, pending] = useActionState(saveSettlement, "");
  const [amount, setAmount] = useState("");
  const [destination, setDestination] = useState(destinations[0].id);
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto rounded-xl border-0 p-0">
        <DialogHeader className="gap-1 px-4 pt-5 pb-3 text-start sm:px-6">
          <DialogTitle className="text-base leading-6">درخواست تسویه حساب</DialogTitle>
          <DialogDescription className="leading-6">موجودی قابل تسویه: {formatInteger(available)} تومان</DialogDescription>
        </DialogHeader>
        <form action={action} className="grid gap-4 px-4 pt-4 sm:px-6">
          <input type="hidden" name="requestId" value={requestId} />
          <input type="hidden" name="confirmed" value="yes" />
          <div className="grid gap-2">
            <Label htmlFor="settlement-amount" className="leading-[22px]">مبلغ تسویه</Label>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <Input id="settlement-amount" name="amount" inputMode="numeric" faDigits={false} dir="rtl"
                value={amount} onValueChange={setAmount} required disabled={pending}
                endContent="تومان" className="h-10 min-w-0 border-input shadow-none dark:bg-[#0F1318]" />
              <Button type="button" variant="outline" color="default" disabled={pending}
                className="h-10 border-input bg-transparent px-3 text-muted-foreground shadow-none sm:w-[113px] dark:bg-[#0F1318]"
                onClick={() => setAmount(formatInteger(available))}>
                انتخاب کل مبلغ
              </Button>
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="settlement-destination" className="leading-[22px]">حساب بانکی مقصد</Label>
            <Select name="destination" value={destination} onValueChange={setDestination} disabled={pending}>
              <SelectTrigger id="settlement-destination" className="h-10 w-full min-w-0 shadow-none dark:bg-[#0F1318]">
                <span className="flex min-w-0 items-center gap-2">
                  <Landmark aria-hidden="true" className="size-4 text-muted-foreground" />
                  <SelectValue className="truncate" />
                </span>
              </SelectTrigger>
              <SelectContent className="max-w-[calc(100vw-2rem)] animate-none!">
                {destinations.map(account => (
                  <SelectItem key={account.id} value={account.id}
                    className="min-h-[34px] rounded-lg wrap-anywhere hover:bg-muted focus:bg-muted focus:text-popover-foreground aria-selected:bg-muted">
                    {account.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="flex-row justify-end gap-3 py-4">
            <DialogClose asChild>
              <Button type="button" variant="outline" color="default"
                className="h-11 min-w-[73px] rounded-[10px] border-input bg-transparent text-muted-foreground shadow-none hover:bg-transparent dark:bg-[#0F1318] dark:hover:bg-[#0F1318]">انصراف</Button>
            </DialogClose>
            <Button type="submit" loading={pending} className="h-11 min-w-[114px] rounded-[10px]">ثبت درخواست</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
