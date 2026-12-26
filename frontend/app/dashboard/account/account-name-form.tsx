"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PanelActionState } from "../panel-form";
import { saveAccountName } from "./profile-actions";

export function AccountNameForm({ initialName }: { initialName: string }) {
  const [name, setName] = useState(initialName);
  const [savedName, setSavedName] = useState(initialName);
  const [state, dispatch, pending] = useActionState(async (previous: PanelActionState, form: FormData) => {
    const result = await saveAccountName(previous, form);
    if (result.success) {
      const submittedName = String(form.get("ownerName")).trim();
      setName(submittedName);
      setSavedName(submittedName);
    }
    return result;
  }, {});
  const edited = name.trim() !== savedName;

  return (
    <form action={dispatch} className="grid gap-2">
      <Label htmlFor="ownerName" className="font-normal">نام و نام خانوادگی صاحب حساب</Label>
      <Input id="ownerName" name="ownerName" value={name} onValueChange={setName}
        autoComplete="name" maxLength={100} required readOnly={pending}
        aria-invalid={Boolean(state.error)} aria-describedby={state.error ? "owner-name-error" : undefined}
        className="h-10 border-input shadow-none" />
      {state.error && <p id="owner-name-error" role="alert" className="text-sm text-destructive">{state.error}</p>}
      {state.success && !edited && <p role="status" className="text-sm text-success">{state.success}</p>}
      <Button type="submit" disabled={!edited || !name.trim()} loading={pending}
        className="mt-6 h-11 min-w-28 justify-self-end disabled:bg-[#B1B1B7] disabled:text-white dark:disabled:bg-muted dark:disabled:text-muted-foreground">
        ذخیره تغییرات
      </Button>
    </form>
  );
}
