import { formatInteger } from "@/app/ui/format";
import { Card } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { getDashboard } from "@/server/dashboard";

type Summary = Awaited<ReturnType<typeof getDashboard>>;

const shortDay = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  timeZone: "UTC", month: "short", day: "numeric",
});
const fullDay = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  timeZone: "UTC", year: "numeric", month: "long", day: "numeric",
});

function dayLabel(day: string, formatter = fullDay) {
  return formatter.format(new Date(day));
}

export function DashboardRevenue({ revenue, previousTotal, totals }: Pick<Summary, "revenue" | "previousTotal" | "totals">) {
  const zero = BigInt(0);
  const maximum = revenue.reduce((max, point) => {
    const amount = BigInt(point.amount);
    return amount > max ? amount : max;
  }, zero);
  const difference = BigInt(totals.success_total) - BigInt(previousTotal);

  return (
    <Card role="region" aria-labelledby="dashboard-income" className="min-w-0 gap-4 border-sidebar-border p-4 shadow-none">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="dashboard-income" className="text-base font-semibold">روند دریافتی‌ها</h2>
          <p className="mt-1 text-xs text-muted-foreground">مبلغ ناخالص پرداخت‌های موفق، به تومان</p>
        </div>
      </div>
      {maximum > zero ? (
        <figure aria-label="نمودار دریافتی‌های موفق" className="overflow-x-auto pb-2">
          <div dir="ltr" className="grid grid-flow-col auto-cols-fr" style={{ minWidth: `${revenue.length * 22}px` }}>
            {revenue.map(({ from, to, amount }, index) => {
              const label = from === to ? dayLabel(from) : `${dayLabel(from)} تا ${dayLabel(to)}`;
              const value = `${formatInteger(amount)} تومان`;
              const height = amount === "0" ? 0 : Math.max(2, Number(BigInt(amount) * BigInt(100) / maximum));
              const showDate = index === 0 || index === revenue.length - 1 || index % Math.ceil(revenue.length / 7) === 0;
              return (
                <div key={from} className="min-w-0 text-center">
                  <div className="relative flex h-28 items-end border-b border-border">
                    <Tooltip>
                      <TooltipTrigger aria-label={`${label}، ${value}`}
                        className="group relative flex min-h-px w-full px-0.5 before:absolute before:inset-x-0 before:bottom-0 before:h-28 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                        style={{ height: `${height}%` }}>
                        {height > 0 && <span className="mx-auto w-full max-w-7 rounded-t bg-primary group-hover:opacity-75" />}
                      </TooltipTrigger>
                      <TooltipContent dir="rtl" className="pointer-events-none">{label}، {value}</TooltipContent>
                    </Tooltip>
                  </div>
                  <span dir="rtl" className="mt-1 block min-h-4 truncate text-[0.6875rem] text-muted-foreground" aria-hidden>
                    {showDate ? dayLabel(from, shortDay) : ""}
                  </span>
                </div>
              );
            })}
          </div>
        </figure>
      ) : (
        <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
          در این بازه پرداخت موفقی ثبت نشده است.
        </p>
      )}
      {previousTotal !== "0" && (
        <p className="text-xs text-muted-foreground">
          دوره قبل {formatInteger(previousTotal)} تومان
          <span aria-hidden> · </span>
          {difference === zero ? "بدون تغییر" : `${formatInteger(String(difference < zero ? -difference : difference))} تومان ${difference < zero ? "کاهش" : "افزایش"}`}
        </p>
      )}
    </Card>
  );
}

