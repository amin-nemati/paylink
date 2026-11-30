"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { createCustomer, updateCustomer } from "@/server/customers";
import { requireDashboardSeller } from "../session";

export type CustomerFormState = { nameError?: string; formError?: string };

export async function saveCustomer(id: string | null, _: CustomerFormState, form: FormData): Promise<CustomerFormState> {
  const seller = await requireDashboardSeller();
  const name = form.get("name");
  const contact = form.get("contact");
  if (typeof name !== "string" || !name.trim()) return { nameError: "نام مشتری را وارد کنید." };
  const contactText = typeof contact === "string" ? contact : undefined;

  let customer;
  try {
    customer = id === null
      ? await createCustomer(seller, name, contactText)
      : await updateCustomer(seller, id, name, contactText);
  } catch (error) {
    console.error("Customer save failed", error);
    return { formError: "اطلاعات مشتری ذخیره نشد. دوباره تلاش کنید." };
  }
  if (!customer) notFound();

  const path = `/dashboard/customers/${customer.id}`;
  revalidatePath("/dashboard/customers");
  revalidatePath(path);
  revalidatePath("/dashboard/payment-links/new");
  if (id !== null) revalidatePath("/dashboard/payment-links/[id]", "page");
  redirect(path);
}
