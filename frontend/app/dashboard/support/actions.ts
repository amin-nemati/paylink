"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { changeTicket, createTicket, listTicketReferences } from "@/server/support";
import { ticketAttachmentLimit, ticketAttachmentTypes, ticketOptions, type TicketCategory } from "@/lib/ticket-options";
import type { PanelActionState } from "../panel-form";
import { requireDashboardSeller } from "../session";

async function readAttachment(file: FormDataEntryValue | null) {
  if (file instanceof File && file.size) {
    if (file.size > ticketAttachmentLimit || !ticketAttachmentTypes.includes(file.type)) {
      return { error: "پیوست باید JPG، PNG یا PDF و حداکثر ۷۵۰ کیلوبایت باشد." };
    }
    const content = Buffer.from(await file.arrayBuffer());
    const signatures = { "image/jpeg": "ffd8ff", "image/png": "89504e470d0a1a0a", "application/pdf": "255044462d" };
    if (!content.subarray(0, 8).toString("hex").startsWith(signatures[file.type as keyof typeof signatures])) {
      return { error: "محتوای فایل با قالب آن مطابقت ندارد." };
    }
    return { attachment: { name: file.name.slice(0, 180).toWellFormed(), content } };
  }
  return {};
}

export async function registerTicket(_: PanelActionState, form: FormData): Promise<PanelActionState> {
  const seller = await requireDashboardSeller();
  const read = (key: string) => String(form.get(key) ?? "").trim();
  const { attachment, error } = await readAttachment(form.get("attachment"));
  if (error) return { error };
  const id = await createTicket(seller, read("subject"), read("category"), read("body"), read("reference"), attachment).catch(() => null);
  if (!id) return { error: "عنوان و موضوع تیکت را بررسی کنید. سقف ثبت ۲۰۰ تیکت است." };
  revalidatePath("/dashboard/support/tickets");
  redirect(`/dashboard/support/tickets/${id}`);
}

export async function loadTicketReferences(category: TicketCategory, page: number) {
  const seller = await requireDashboardSeller();
  if (!Object.hasOwn(ticketOptions, category) || !Number.isSafeInteger(page) || page < 1 || page > 1_000_000) {
    return { rows: [], pages: 0 };
  }
  return listTicketReferences(seller, category, page);
}

export async function updateTicket(id: string, operation: string, _: PanelActionState, form: FormData): Promise<PanelActionState> {
  const seller = await requireDashboardSeller();
  const { attachment, error } = await readAttachment(form.get("attachment"));
  if (error) return { error };
  const done = await changeTicket(seller, id, operation, String(form.get("body") ?? "").trim(), attachment).catch(() => false);
  if (!done) return { error: "عملیات برای وضعیت فعلی تیکت یا متن واردشده مجاز نیست." };
  revalidatePath("/dashboard/support/tickets");
  revalidatePath(`/dashboard/support/tickets/${id}`);
  return { success: "گفتگوی تیکت به‌روز شد." };
}
