"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SettingsForm } from "./settings-form";

type BusinessProfile = {
  ownerName: string;
  displayName: string;
  nationalId: string;
};

export function BusinessProfileForm({ initial, phone }: {
  initial: BusinessProfile; phone: string;
}) {
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const fields = [
    { name: "ownerName", label: "نام و نام خانوادگی صاحب حساب" },
    { name: "displayName", label: "نام کسب‌وکار" },
  ] as const;
  const update = (name: keyof BusinessProfile, value: string) => {
    setValues(previous => ({ ...previous, [name]: value }));
  };
  const inputStyle = "h-10 [box-shadow:none]!";
  const hasChanges = fields.some(({ name }) => values[name].trim() !== saved[name])
    || values.nationalId !== saved.nationalId;

  return <SettingsForm section="business" submit="ذخیره تغییرات" hasChanges={hasChanges} onCancel={() => setValues(saved)}
    onSaved={form => setSaved({
      ownerName: String(form.get("ownerName") ?? "").trim(),
      displayName: String(form.get("displayName") ?? "").trim(),
      nationalId: String(form.get("nationalId") ?? "").trim(),
    })}
    className="mx-auto w-full max-w-[720px] rounded-xl px-6 pt-5 pb-4 [&_button]:[box-shadow:none]! [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-ring">
    <h1 className="mb-5 font-semibold [&]:text-base sm:[&]:text-base">اطلاعات کسب‌وکار</h1>
    {fields.map(({ name, label }) => <div key={name} className="grid gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} value={values[name]} onValueChange={value => update(name, value)}
        className={inputStyle} maxLength={100} required />
    </div>)}
    <div className="grid gap-2">
      <Label htmlFor="business-phone">شماره تماس</Label>
      <Input id="business-phone" value={phone || "ثبت نشده"} readOnly dir="ltr"
        className={inputStyle} inputClassName="text-right" />
    </div>
    <div className="grid gap-2">
      <Label htmlFor="nationalId">کد ملی</Label>
      <Input id="nationalId" name="nationalId" value={values.nationalId}
        onValueChange={value => update("nationalId", value)} className={inputStyle} inputClassName="text-right"
        faDigits inputMode="numeric" dir="ltr" maxLength={10} autoComplete="off" />
    </div>
  </SettingsForm>;
}
