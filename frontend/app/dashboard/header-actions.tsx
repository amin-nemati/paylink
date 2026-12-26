"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MoonIcon, SearchIcon, SunIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import { useSidebar } from "@/components/ui/sidebar";
import { interactionEase } from "@/lib/primitives/interaction";
import { useDismissableLayer } from "@/lib/primitives/use-dismissable-layer";
import { toSearchKey } from "@/lib/persian";
import { themeCookie } from "@/lib/theme";
import { HeaderNotifications } from "./header-notifications";

export function DashboardHeaderActions({ initialDark, initialHasUnread, searchPages }: {
  initialDark: boolean;
  initialHasUnread: boolean;
  searchPages: { label: string; href: string }[];
}) {
  const [dark, setDark] = useState(initialDark);
  const [open, setOpen] = useState<"search" | "notifications" | null>(null);
  const [query, setQuery] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const searchTrigger = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const notificationTrigger = useRef<HTMLButtonElement>(null);
  const { isMobile } = useSidebar();
  const router = useRouter();
  const searchKey = toSearchKey(query);
  const searchOpen = open === "search";
  const notificationSheetOpen = isMobile && open === "notifications";
  const matches = searchKey ? searchPages.filter(({ label }) => toSearchKey(label).includes(searchKey)) : [];

  useEffect(() => {
    if (open === "search") searchInput.current?.focus();
  }, [open]);

  useDismissableLayer({
    ref: root,
    enabled: open !== null && !notificationSheetOpen,
    onDismiss(reason) {
      setOpen(null);
      if (reason === "escape") {
        const trigger = open === "search" ? searchTrigger : notificationTrigger;
        requestAnimationFrame(() => trigger.current?.focus());
      }
    },
  });

  function toggleTheme() {
    const nextDark = !dark;
    document.documentElement.classList.toggle("dark", nextDark);
    document.cookie = `${themeCookie}=${nextDark ? "dark" : "light"}; path=/; max-age=31536000; SameSite=Lax`;
    setDark(nextDark);
  }

  return (
    <div ref={root} data-slot="header-actions" className="flex items-center gap-2" onBlur={(event) => {
      if (!notificationSheetOpen && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(null);
    }}>
      <div data-slot="header-search" className={`relative h-9 transition-[width] duration-300 motion-reduce:transition-none ${interactionEase} ${searchOpen ? "w-36 sm:w-56" : "w-9"}`}>
        <Button ref={searchTrigger} type="button" variant="ghost" size="icon" aria-label="باز کردن جست‌وجو"
          hidden={searchOpen} onClick={() => {
            setQuery("");
            setOpen("search");
          }}>
          <SearchIcon aria-hidden />
        </Button>
        <div inert={!searchOpen} aria-hidden={!searchOpen}
          className={`absolute inset-0 overflow-hidden rounded-lg transition-opacity duration-200 motion-reduce:transition-none ${searchOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}>
          <SearchField ref={searchInput} className="w-full" aria-label="جست‌وجوی بخش‌های پنل"
            placeholder="جستجو" value={query} onValueChange={setQuery}
            clearOnEscape={false} onSearch={() => {
              if (!matches.length) return;
              setOpen(null);
              router.push(matches[0].href);
            }} />
        </div>
        {searchOpen && searchKey && (
          <div className="absolute start-0 top-full mt-2 w-full min-w-36 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-panel">
            {matches.map(({ label, href }) => (
              <Button key={href} asChild size="sm" variant="ghost" className="w-full justify-start">
                <Link href={href} onNavigate={() => setOpen(null)}>{label}</Link>
              </Button>
            ))}
            {matches.length === 0 && <p role="status" className="p-2 text-xs text-muted-foreground">بخشی پیدا نشد.</p>}
          </div>
        )}
      </div>
      <Button type="button" variant="ghost" size="icon" aria-label="تم تیره" aria-pressed={dark} onClick={toggleTheme}>
        {dark ? <SunIcon aria-hidden /> : <MoonIcon aria-hidden />}
      </Button>
      <HeaderNotifications open={open === "notifications"} onOpenChange={next => setOpen(next ? "notifications" : null)}
        mobile={isMobile} trigger={notificationTrigger} initialHasUnread={initialHasUnread} />
    </div>
  );
}
