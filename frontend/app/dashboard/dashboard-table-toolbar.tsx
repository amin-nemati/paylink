"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { CheckIcon, FilterIcon, SearchIcon, XIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ControlSizeProvider } from "@/components/ui/control-size";
import { SearchField, type SearchFieldProps } from "@/components/ui/search-field";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

export function DashboardTableToolbar({
  heading, search, openSearchLabel, closeSearchLabel, filterLabel, status, options, onStatusChange, sort, desktopActions,
  mobileActions, mobileOutlineClassName,
}: {
  heading: ReactNode;
  search?: Pick<SearchFieldProps, "aria-label" | "placeholder" | "value" | "onValueChange" | "onSearch">;
  openSearchLabel?: string;
  closeSearchLabel?: string;
  filterLabel: string;
  status: string;
  options: readonly (readonly [value: string, label: string])[];
  onStatusChange: (status: string, query: string) => void;
  desktopActions?: ReactNode;
  mobileActions?: ReactNode;
  mobileOutlineClassName?: string;
  sort?: {
    label: string;
    value: string | undefined;
    options: readonly (readonly [string, string])[];
    onChange: (value: string) => void;
  };
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [needsCompact, setNeedsCompact] = useState(true);
  const compact = useIsMobile() || needsCompact;
  const searchId = useId();
  const searchInput = useRef<HTMLInputElement>(null);
  const searchTrigger = useRef<HTMLButtonElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const searchVariant = search?.value && !searchOpen ? "flat" : "outline";
  const height = sort ? "h-9" : "h-10";

  useLayoutEffect(() => {
    const toolbar = row.current;
    const heading = title.current;
    const group = controls.current;
    if (!toolbar || !heading || !group) return;

    const measure = () => {
      const available = toolbar.getBoundingClientRect().width - heading.getBoundingClientRect().width;
      setNeedsCompact(available - group.getBoundingClientRect().width <= 24);
    };

    measure();
    const observer = new ResizeObserver(measure);
    for (const element of [toolbar, heading, group]) observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (compact && searchOpen) searchInput.current?.focus({ preventScroll: true });
  }, [compact, searchOpen]);

  function selectStatus(value: string) {
    if (!sort) setFilterOpen(false);
    onStatusChange(value, String(search?.value ?? ""));
  }

  return (
    <ControlSizeProvider size="default" className="mb-4">
      <div ref={row} className="relative flex min-w-0 items-center justify-between gap-6">
        <div ref={title} className="w-max shrink-0">{heading}</div>
        <div inert={compact} className={compact ? "invisible absolute inset-0 overflow-hidden" : undefined}>
          <div ref={controls} className="flex w-max shrink-0 items-center gap-2 whitespace-nowrap">
            {search && <SearchField {...search} className="w-50 shrink-0"
              classNames={{ field: cn(height, "[box-shadow:none]! dark:bg-transparent"), input: "text-xs" }}
              clearButtonLabel="پاک کردن جست‌وجو" />}
            <ToolbarSelect key={compact ? "compact-status" : "status"} label={filterLabel} value={status}
              options={options} onChange={selectStatus} height={height} />
            {sort && <ToolbarSelect key={compact ? "compact-sort" : "sort"} {...sort} height={height} />}
            {desktopActions}
          </div>
        </div>
        {compact && <div className="flex shrink-0 items-center gap-2">
          {search && <Button ref={searchTrigger} type="button" size={sort ? "icon" : "icon-lg"} variant={searchVariant}
            className={cn("shadow-none", searchVariant === "outline" && mobileOutlineClassName)}
            aria-label={searchOpen ? closeSearchLabel : openSearchLabel} aria-expanded={searchOpen} aria-controls={searchId}
            onClick={() => setSearchOpen(!searchOpen)}>
            {searchOpen ? <XIcon aria-hidden /> : <SearchIcon aria-hidden />}
          </Button>}
          <Button type="button" size={sort ? "icon" : "icon-lg"} variant={status === "all" ? "outline" : "flat"}
            className={cn("shadow-none", status === "all" && mobileOutlineClassName)}
            aria-label={filterLabel} aria-haspopup="dialog" aria-expanded={filterOpen} onClick={() => setFilterOpen(true)}>
            <FilterIcon aria-hidden />
          </Button>
          {mobileActions}
        </div>}
      </div>
      {compact && search && <div id={searchId} hidden={!searchOpen} className="pt-3">
        <SearchField ref={searchInput} {...search}
          classNames={{ field: cn(height, "[box-shadow:none]! dark:bg-transparent"), input: "text-xs" }}
          clearButtonLabel="پاک کردن جست‌وجو" clearOnEscape={false}
          onKeyDown={event => {
            if (event.key === "Escape") {
              setSearchOpen(false);
              searchTrigger.current?.focus();
            }
          }}
        />
      </div>}
      {compact && <Sheet open={filterOpen} onOpenChange={setFilterOpen}>
        <SheetContent side="bottom" aria-describedby={undefined} className="max-h-[85dvh] gap-0 rounded-t-xl">
          <SheetHeader className="shrink-0 border-b border-border pe-14"><SheetTitle>{sort ? "فیلترها" : filterLabel}</SheetTitle></SheetHeader>
          <div className={`min-h-0 overflow-y-auto overscroll-contain ${sort ? "pb-[env(safe-area-inset-bottom)]" : "pb-[max(1rem,env(safe-area-inset-bottom))]"}`}>
            <div role={sort ? "group" : undefined} aria-label={sort ? "دسته‌بندی" : undefined}
              className={sort ? "grid px-4 py-3" : "grid gap-1 px-4 pt-4"}>
              {sort && <p className="mb-2 text-xs text-muted-foreground">دسته‌بندی</p>}
              {options.map(([value, label]) => (
                <Button key={value} type="button" variant={status === value ? "flat" : "ghost"} aria-pressed={status === value}
                  className={sort ? "h-[34px] w-full justify-between rounded-lg px-2.5 text-xs" : "w-full justify-between"}
                  onClick={() => selectStatus(value)}>
                  {label}
                  {status === value && <CheckIcon aria-hidden />}
                </Button>
              ))}
            </div>
            {sort && (
              <div role="group" aria-label="مرتب‌سازی" className="grid border-t border-border px-4 py-3">
                <p className="mb-2 text-xs text-muted-foreground">مرتب‌سازی</p>
                {sort.options.map(([value, label]) => (
                  <Button key={value} type="button" variant={sort.value === value ? "flat" : "ghost"} aria-pressed={sort.value === value}
                    className="h-[34px] w-full justify-between rounded-lg px-2.5 text-xs" onClick={() => sort.onChange(value)}>
                    {label}{sort.value === value && <CheckIcon aria-hidden />}
                  </Button>
                ))}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>}
    </ControlSizeProvider>
  );
}

export function ToolbarSelect({ label, value, options, onChange, height }: {
  label: string;
  value: string | undefined;
  options: readonly (readonly [string, string])[];
  onChange: (value: string) => void;
  height: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className={cn(height, "gap-1 px-2.5 text-xs shadow-none transition-none hover:border-input hover:brightness-100 dark:bg-[#161B22] dark:hover:brightness-100")}>
        <span>{options.find(([key]) => key === value)?.[1]}</span>
      </SelectTrigger>
      <SelectContent align="end" className="min-w-36 animate-none!">
        {options.map(([key, text]) => <SelectItem key={key} value={key}
          className="h-[34px] rounded-lg hover:bg-muted focus:bg-muted focus:text-popover-foreground aria-selected:bg-muted">{text}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
