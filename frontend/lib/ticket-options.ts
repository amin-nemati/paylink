export const ticketOptions = {
  links: { label: "لینک‌های پرداخت", picker: "انتخاب لینک پرداخت" },
  transactions: { label: "تراکنش‌ها", picker: "انتخاب تراکنش" },
  settlements: { label: "درخواست تسویه حساب", picker: "انتخاب درخواست تسویه حساب" },
} as const;

export type TicketCategory = keyof typeof ticketOptions;
export const ticketAttachmentLimit = 750 * 1024;
export const ticketAttachmentTypes = ["image/jpeg", "image/png", "application/pdf"];
