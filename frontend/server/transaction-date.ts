import { isValidJalaaliDate, toGregorian } from "jalaali-js";
import { normalizeDigits } from "./payment-rules.ts";

export function parsePersianDate(input: string): string | null {
  const match = /^(\d{4})([/-])(\d{1,2})\2(\d{1,2})$/.exec(normalizeDigits(input.trim()));
  if (!match) return null;
  const [, year, , month, day] = match;
  const [jy, jm, jd] = [Number(year), Number(month), Number(day)];
  if (!jy || !isValidJalaaliDate(jy, jm, jd)) return null;

  const { gy, gm, gd } = toGregorian(jy, jm, jd);
  return [String(gy).padStart(4, "0"), String(gm).padStart(2, "0"), String(gd).padStart(2, "0")].join("-");
}
