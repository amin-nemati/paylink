"use client";

import { jalaaliMonthLength, toJalaali } from "jalaali-js";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { CalendarIcon, CheckIcon, ChevronDownIcon, ChevronEndIcon, ChevronStartIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { toFaDigits } from "@/lib/persian";
import { useDismissableLayer } from "@/lib/primitives/use-dismissable-layer";
import { dashboardPresets, shiftDashboardDay, type dashboardRange } from "@/server/dashboard-range";
import { parsePersianDate } from "@/server/transaction-date";

const months = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
const weekdays = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
const weekdayLetters = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
const dashboardRangeOptions = dashboardPresets.map(([key, text]) =>
  [key, text, key === "today" ? "/dashboard" : `/dashboard?period=${key}`] as const,
);
type RangeOption = readonly [key: string, label: string, href: string];

function persianDay(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  return toJalaali(year, month, date);
}

export function dateLabel(day: string) {
  const { jy, jm, jd } = persianDay(day);
  return toFaDigits(`${jy}/${String(jm).padStart(2, "0")}/${String(jd).padStart(2, "0")}`);
}

function RangeDates({ start, end }: { start: string; end: string }) {
  return (
    <span dir="rtl" className="inline-flex items-center gap-1">
      <bdi dir="ltr">{dateLabel(start)}</bdi>
      <span>-</span>
      <bdi dir="ltr">{dateLabel(end)}</bdi>
    </span>
  );
}

export function DashboardRangePicker({
  range, title = "بازه آمار پرداخت", options = dashboardRangeOptions, trailingOption, onCustomRange,
}: {
  range: Omit<ReturnType<typeof dashboardRange>, "key"> & { key: string };
  title?: string;
  options?: readonly RangeOption[];
  trailingOption?: RangeOption;
  onCustomRange?: (from: string, to: string) => void;
}) {
  const mobile = useIsMobile();
  const { jy, jm } = persianDay(range.today);
  const [month, setMonth] = useState(jy * 12 + jm - 1);
  const [panel, setPanel] = useState<"presets" | "calendar" | null>(range.error ? "calendar" : null);
  const [start, setStart] = useState(range.key === "custom" ? range.from : "");
  const [end, setEnd] = useState(range.key === "custom" ? range.to : "");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const firstPreset = useRef<HTMLAnchorElement>(null);
  const panelId = useId();
  const custom = range.key === "custom";
  const label = custom ? `${dateLabel(range.from)} - ${dateLabel(range.to)}` : range.label;
  const tooLong = Boolean(start && end && shiftDashboardDay(start, 365) < end);

  useDismissableLayer({
    ref: root,
    enabled: !mobile && panel !== null,
    onDismiss(reason) {
      setPanel(null);
      if (reason === "escape") trigger.current?.focus();
    },
  });

  useEffect(() => {
    if (panel === "calendar") back.current?.focus({ preventScroll: true });
    if (mobile && panel === "presets") firstPreset.current?.focus({ preventScroll: true });
  }, [mobile, panel]);

  function chooseDay(day: string) {
    if (!start || end) {
      setStart(day);
      setEnd("");
      return;
    }

    setStart(day < start ? day : start);
    setEnd(day < start ? start : day);
  }

  function renderOption([key, text, href]: RangeOption, index?: number) {
    return (
      <Button asChild key={key} variant="ghost" color="default" className="justify-between px-3 transition-none hover:bg-muted aria-[current=page]:bg-muted">
        <Link ref={index === 0 ? firstPreset : undefined} href={href}
          aria-current={range.key === key && !range.error ? "page" : undefined} scroll={false} onClick={() => setPanel(null)}>
          {text}
          {range.key === key && !range.error && <CheckIcon aria-hidden />}
        </Link>
      </Button>
    );
  }

  const panelContent = panel === "presets" ? (
      <nav aria-label={title} className="grid min-w-36 gap-1">
        {options.map(renderOption)}
        <Button type="button" variant="ghost" color="default"
          className={`justify-between px-3 text-start transition-none hover:bg-muted ${custom ? "bg-muted" : ""}`}
          onClick={() => {
            setMonth(jy * 12 + jm - 1);
            setStart(custom ? range.from : "");
            setEnd(custom ? range.to : "");
            setPanel("calendar");
          }}>
          بازه دلخواه
          {custom && <CheckIcon aria-hidden />}
        </Button>
        {trailingOption && renderOption(trailingOption)}
      </nav>
    ) : panel === "calendar" ? (
      <form action="/dashboard" aria-label="انتخاب بازه دلخواه" className="grid w-full gap-3 md:w-[34rem] md:max-w-[calc(100vw-3.125rem)] md:p-1"
        onSubmit={onCustomRange && (event => {
          event.preventDefault();
          if (!start || !end || tooLong) return;
          onCustomRange(dateLabel(start), dateLabel(end));
          setPanel(null);
          if (!mobile) trigger.current?.focus();
        })}>
        <input type="hidden" name="period" value="custom" />
        <input type="hidden" name="from" value={start ? dateLabel(start) : ""} />
        <input type="hidden" name="to" value={end ? dateLabel(end) : ""} />
        <div className="flex items-center justify-between gap-2">
          <Button ref={back} type="button" variant="ghost" color="default" onClick={() => {
            setPanel("presets");
            if (!mobile) trigger.current?.focus();
          }}>بازگشت به بازه‌ها</Button>
          <div className="flex items-center gap-1">
            <Button type="button" variant="outline" size="icon-sm" aria-label="ماه قبل" onClick={() => setMonth(month - 1)}>
              <ChevronStartIcon aria-hidden />
            </Button>
            <Button type="button" variant="outline" size="icon-sm" aria-label="ماه بعد" onClick={() => setMonth(month + 1)}>
              <ChevronEndIcon aria-hidden />
            </Button>
          </div>
        </div>
        <div className="grid max-h-[45dvh] grid-cols-1 gap-4 overflow-y-auto overscroll-contain md:max-h-[50dvh] md:grid-cols-2">
          {[month, month + 1].map(index => {
            const year = Math.floor(index / 12);
            const number = index % 12 + 1;
            const first = parsePersianDate(`${year}/${number}/1`)!;
            const offset = (new Date(first).getUTCDay() + 1) % 7;
            const title = `${months[number - 1]} ${toFaDigits(String(year))}`;

            return (
              <fieldset key={index} className="min-w-0">
                <legend className="mb-2 w-full text-center text-sm font-semibold">{title}</legend>
                <div className="grid grid-cols-7 gap-y-1 text-center">
                  {weekdays.map((day, i) => <abbr key={day} title={day} className="py-1 text-xs text-muted-foreground no-underline">{weekdayLetters[i]}</abbr>)}
                  {Array.from({ length: offset }, (_, i) => <span key={`offset-${i}`} />)}
                  {Array.from({ length: jalaaliMonthLength(year, number) }, (_, i) => {
                    const day = shiftDashboardDay(first, i);
                    const endpoint = day === start || day === end;
                    const inRange = end && day > start && day < end;

                    return (
                      <Button key={day} type="button" size="icon" color={endpoint ? "primary" : "default"}
                        variant={endpoint ? "default" : "ghost"} aria-label={dateLabel(day)} aria-pressed={Boolean(endpoint || inRange)}
                        aria-current={day === range.today ? "date" : undefined}
                        className={`w-full rounded-md text-xs ${inRange ? "bg-muted" : ""}`}
                        onClick={() => chooseDay(day)}>
                        {toFaDigits(String(i + 1))}
                      </Button>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <span aria-live="polite" className="text-xs text-muted-foreground">
            {start && end ? <RangeDates start={start} end={end} />
              : start ? "تاریخ پایان را انتخاب کنید" : "تاریخ شروع را انتخاب کنید"}
          </span>
          <Button type="submit" disabled={!end || tooLong}>انتخاب بازه</Button>
        </div>
        {(tooLong || range.error) && <p role="alert" className="text-xs text-destructive">
          {tooLong ? "بازه می‌تواند حداکثر ۳۶۶ روز باشد." : range.error}
        </p>}
      </form>
    ) : null;

  return (
    <div ref={root} className="md:relative">
      <Button ref={trigger} type="button" variant="outline" aria-label={`${title}، ${label}`}
        aria-haspopup={mobile ? "dialog" : undefined} aria-expanded={panel !== null}
        aria-controls={panel ? panelId : undefined} title={label}
        className="h-9 gap-2 px-2.5 text-xs text-black shadow-none transition-none hover:border-border hover:bg-background not-dark:border-[#CAD5E2] not-dark:hover:border-[#CAD5E2] max-md:w-9 max-md:px-0 dark:bg-[#161B22] dark:text-foreground dark:hover:bg-[#161B22] dark:hover:brightness-100"
        onClick={() => setPanel(panel ? null : "presets")}>
        <CalendarIcon aria-hidden />
        <span className="hidden md:inline-flex">{custom ? <RangeDates start={range.from} end={range.to} /> : label}</span>
        <ChevronDownIcon aria-hidden className="dropdown-chevron hidden md:block" />
      </Button>

      {mobile ? (
        <Sheet open={panel !== null} onOpenChange={open => { if (!open) setPanel(null); }}>
          <SheetContent id={panelId} side="bottom" aria-describedby={undefined} className="max-h-[85dvh] gap-0 rounded-t-xl">
            <SheetHeader className="shrink-0 border-b border-border pe-14">
              <SheetTitle>{panel === "calendar" ? "بازه دلخواه" : title}</SheetTitle>
            </SheetHeader>
            <div className="min-h-0 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {panelContent}
            </div>
          </SheetContent>
        </Sheet>
      ) : panel && (
        <div id={panelId} className="absolute end-0 top-full z-20 mt-1 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-popover p-2 text-popover-foreground shadow-panel">
          {panelContent}
        </div>
      )}
    </div>
  );
}
