export const mobilePlaceholder = "۰۹۱۲۳۴۵۶۷۸۹";

export function normalizePhone(value: string) {
  const digits = value.trim()
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\s()-]/g, "");
  const local = digits.replace(/^(?:\+98|0098|98|0)/, "");
  return /^9\d{9}$/.test(local) ? `+98${local}` : null;
}

export const demoPhone = "+989000000000";
