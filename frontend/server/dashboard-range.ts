import { parsePersianDate } from "./transaction-date.ts";

export const dashboardPresets = [["today", "امروز", 1], ["week", "۷ روز اخیر", 7], ["month", "۳۰ روز اخیر", 30]] as const;
const dayMs = 86_400_000;
const tehranDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit",
});

export function dashboardDay(date: Date) {
  // An ISO calendar key keeps date comparisons independent of the runtime time zone.
  return tehranDay.format(date);
}

export function shiftDashboardDay(day: string, offset: number) {
  return new Date(Date.parse(day) + offset * dayMs).toISOString().slice(0, 10);
}

export function dashboardRange(params: PageParams = {}, now = new Date()) {
  const today = dashboardDay(now);
  const inputFrom = typeof params.from === "string" ? params.from.slice(0, 24) : "";
  const inputTo = typeof params.to === "string" ? params.to.slice(0, 24) : "";
  const preset = dashboardPresets.find(([key]) => key === params.period) ?? dashboardPresets[0];
  if (params.period === "custom") {
    const from = parsePersianDate(inputFrom);
    const to = parsePersianDate(inputTo);
    if (from && to && from <= to) {
      const days = (Date.parse(to) - Date.parse(from)) / dayMs + 1;
      if (days <= 366) {
        return { key: "custom", label: "بازه انتخابی", from, to, today, days, inputFrom, inputTo };
      }
    }
    return {
      key: preset[0], label: preset[1], from: shiftDashboardDay(today, 1 - preset[2]), to: today, today,
      days: preset[2], inputFrom, inputTo,
      error: "تاریخ شمسی آغاز و پایان را به‌ترتیب و در بازهٔ حداکثر ۳۶۶ روز انتخاب کنید.",
    };
  }
  return {
    key: preset[0], label: preset[1], from: shiftDashboardDay(today, 1 - preset[2]), to: today, today,
    days: preset[2], inputFrom, inputTo,
  };
}

type PageParams = Record<string, string | string[] | undefined>;
