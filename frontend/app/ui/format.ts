import { toFaDigits } from "@/lib/persian";

const number = new Intl.NumberFormat("fa-IR");
const dateTime = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  timeZone: "Asia/Tehran",
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatInteger(value: string) {
  return number.format(BigInt(value));
}

export function formatTime(value: Date) {
  return dateTime.format(value);
}

export function formatMobileNumber(value: string) {
  return toFaDigits(`0${value.slice(3)}`);
}
