"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, FilterIcon, SearchIcon, XIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { DashboardTablePagination } from "../../dashboard-table-pagination";
import { ToolbarSelect } from "../../dashboard-table-toolbar";

const path = "/dashboard/support/tickets";
const all = ["all", "همه"] as const;
const sortOptions = [["newest", "جدیدترین"], ["oldest", "قدیمی‌ترین"], ["other", "آخرین پیام"]] as const;

export function TicketFilters({ children, query, categories, statuses }: {
  children: ReactNode; query: string; categories: Record<string, string>; statuses: Record<string, string>;
}) {
  const router = useRouter();
  const mobile = useIsMobile();
  const [searchOpen, setSearchOpen] = useState(false);
  const searchId = useId();
  const searchInput = useRef<HTMLInputElement>(null);
  const searchTrigger = useRef<HTMLButtonElement>(null);
  const params = new URLSearchParams(query);
  const q = params.get("q") ?? "";
  const filterActive = params.has("filter") || params.has("category") || params.has("sort");
  const outlineClass = "border-border bg-transparent dark:bg-transparent";

  useEffect(() => {
    if (mobile && searchOpen) searchInput.current?.focus();
  }, [mobile, searchOpen]);

  function change(key: string, value: string) {
    const next = new URLSearchParams(query);
    if (!value || value === "all" || value === "newest") next.delete(key);
    else next.set(key, value);
    next.delete("page");
    router.replace(next.size ? `${path}?${next}` : path, { scroll: false });
  }

  const categoryFilter = { key: "filter", label: "دسته‌بندی", value: params.get("filter") ?? "all", options: [all, ...Object.entries(categories)] };
  const statusFilter = { key: "category", label: "وضعیت", value: params.get("category") ?? "all", options: [all, ...Object.entries(statuses)] };
  const sortFilter = { key: "sort", label: "مرتب‌سازی", value: params.get("sort") ?? "newest", options: sortOptions };
  const search = (compact: boolean) => (
    <form className={compact ? "w-full" : "w-50"} onSubmit={event => {
        event.preventDefault();
        change("q", String(new FormData(event.currentTarget).get("q") ?? "").trim());
      }} onKeyDown={event => {
        if (compact && event.key === "Escape") {
          setSearchOpen(false);
          searchTrigger.current?.focus();
        }
      }}>
        <Input ref={compact ? searchInput : undefined} key={q} type="search" name="q" aria-label="جست‌وجوی تیکت‌ها" placeholder="جستجو" defaultValue={q} maxLength={120}
          className="h-9 bg-transparent shadow-none dark:bg-transparent"
          startContent={<button type="submit" aria-label="جست‌وجو" className="cursor-pointer rounded text-muted-foreground hover:text-foreground">
            <SearchIcon aria-hidden className="size-5!" />
          </button>} />
    </form>
  );
  return (
    <header className="mb-4 grid gap-3">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        {children}
        <div className="hidden min-w-0 flex-wrap items-center gap-2 md:flex">
          {search(false)}
          {[categoryFilter, sortFilter, statusFilter].map(({ key, ...filter }) => (
            <ToolbarSelect key={key} {...filter} onChange={value => change(key, value)} height="h-9" />
          ))}
        </div>
        <div className="flex shrink-0 items-center gap-2 md:hidden">
          <Button ref={searchTrigger} type="button" size="icon" variant={q && !searchOpen ? "flat" : "outline"}
            className={`shadow-none ${q && !searchOpen ? "" : outlineClass}`} aria-label={searchOpen ? "بستن جست‌وجو" : "جست‌وجوی تیکت‌ها"}
            aria-expanded={searchOpen} aria-controls={searchId} onClick={() => setSearchOpen(!searchOpen)}>
            {searchOpen ? <XIcon aria-hidden /> : <SearchIcon aria-hidden />}
          </Button>
          <Sheet>
            <SheetTrigger asChild>
              <Button type="button" size="icon" variant={filterActive ? "flat" : "outline"}
                className={`shadow-none ${filterActive ? "" : outlineClass}`} aria-label="فیلترهای تیکت">
                <FilterIcon aria-hidden />
              </Button>
            </SheetTrigger>
            {mobile && <SheetContent side="bottom" aria-describedby={undefined}
              className="max-h-[85dvh] gap-0 rounded-t-2xl">
              <SheetHeader className="h-[53px] shrink-0 justify-center border-b border-input px-4 py-0 pe-14 text-start">
                <SheetTitle className="text-sm font-semibold">فیلترها</SheetTitle>
              </SheetHeader>
              <div className="min-h-0 divide-y divide-border overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
                {[categoryFilter, statusFilter, sortFilter].map(filter => (
                  <div key={filter.key} role="group" aria-label={filter.label} className="grid px-4 py-3">
                    <p className="mb-2 text-xs text-muted-foreground">{filter.label}</p>
                    {filter.options.map(([value, label]) => {
                      const selected = filter.value === value;
                      return <Button key={value} type="button" variant={selected ? "flat" : "ghost"}
                        className="h-[34px] w-full justify-between px-2 py-0 text-xs font-normal shadow-none has-[>svg]:px-2"
                        aria-pressed={selected} onClick={() => change(filter.key, value)}>
                        {value === "settlements" ? "تسویه حساب" : label}
                        {selected && <CheckIcon aria-hidden className="size-4 text-muted-foreground" />}
                      </Button>;
                    })}
                  </div>
                ))}
              </div>
            </SheetContent>}
          </Sheet>
        </div>
      </div>
      <div id={searchId} className="md:hidden" hidden={!searchOpen}>{searchOpen && search(true)}</div>
    </header>
  );
}

export function TicketPagination({ query, count, page, pages }: { query: string; count: number; page: number; pages: number }) {
  const router = useRouter();
  return <DashboardTablePagination count={count} currentPage={page} pageCount={pages} itemLabel="تیکت"
    currentPageClassName="border-input bg-transparent dark:bg-transparent"
    onPageChange={next => {
      const params = new URLSearchParams(query);
      if (next === 1) params.delete("page");
      else params.set("page", String(next));
      router.replace(params.size ? `${path}?${params}` : path, { scroll: false });
    }} />;
}
