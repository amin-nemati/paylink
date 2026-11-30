"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { SubmitButton } from "@/app/ui/submit-button";
import { saveCustomer } from "./actions";

export function CustomerForm({ customer }: {
  customer?: { id: string; name: string; contact: string | null };
}) {
  const [errors, action] = useActionState(saveCustomer.bind(null, customer?.id ?? null), {});
  const [name, setName] = useState(customer?.name ?? "");
  const [contact, setContact] = useState(customer?.contact ?? "");
  const nameInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (errors.nameError) nameInput.current?.focus();
  }, [errors]);

  return (
    <form action={action} noValidate className="card gap-4 border border-base-300 bg-base-100 p-4 sm:p-6">
      <div>
        <label htmlFor="customer-name" className="mb-2 block text-sm font-semibold">نام مشتری</label>
        <input id="customer-name" ref={nameInput} name="name" required value={name}
          onChange={event => setName(event.target.value)}
          aria-invalid={Boolean(errors.nameError)} aria-describedby={errors.nameError ? "customer-name-error" : undefined}
          className={`input w-full ${errors.nameError ? "input-error border-error-content" : "border-neutral/65"}`} />
        {errors.nameError && <p id="customer-name-error" role="alert" className="mt-2 text-sm text-error-content">{errors.nameError}</p>}
      </div>
      <div>
        <label htmlFor="customer-contact" className="mb-2 block text-sm font-semibold">اطلاعات تماس (اختیاری)</label>
        <input id="customer-contact" name="contact" dir="auto" value={contact}
          onChange={event => setContact(event.target.value)} className="input w-full border-neutral/65" />
      </div>
      {errors.formError && <p role="alert" className="alert alert-error text-sm">{errors.formError}</p>}
      <div className="flex flex-wrap gap-2">
        <SubmitButton>{customer ? "ذخیرهٔ تغییرات" : "ثبت مشتری"}</SubmitButton>
        <Link className="btn btn-ghost"
          href={customer ? `/dashboard/customers/${customer.id}` : "/dashboard/customers"}>انصراف</Link>
      </div>
    </form>
  );
}
