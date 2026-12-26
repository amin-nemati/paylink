"use client";

import { Bell } from "lucide-react";
import { useId, useState, useTransition, type RefObject } from "react";
import { formatTime } from "@/app/ui/format";
import { ReceiptIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { listNotifications, markNotificationsRead, type PaymentNotification } from "./notification-actions";

const relativeTime = new Intl.RelativeTimeFormat("fa", { numeric: "auto" });

function notificationTime(date: Date) {
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60_000));
  if (minutes < 60) return relativeTime.format(-minutes, "minute");
  if (minutes < 1440) return relativeTime.format(-Math.floor(minutes / 60), "hour");
  return formatTime(date);
}

export function HeaderNotifications({ open, onOpenChange, mobile, trigger, initialHasUnread }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mobile: boolean;
  trigger: RefObject<HTMLButtonElement | null>;
  initialHasUnread: boolean;
}) {
  const id = useId();
  const [notifications, setNotifications] = useState<PaymentNotification[] | null>(null);
  const [error, setError] = useState("");
  const [marking, startMarking] = useTransition();
  const unreadIds = notifications?.filter(item => !item.read).map(item => item.id) ?? [];
  const hasUnread = notifications === null ? initialHasUnread : unreadIds.length > 0;

  async function load() {
    setError("");
    try {
      setNotifications(await listNotifications());
    } catch {
      setError("اعلان‌ها بارگذاری نشدند.");
    }
  }

  function markRead(ids: string[]) {
    setError("");
    startMarking(async () => {
      try {
        const marked = new Set(await markNotificationsRead(ids));
        setNotifications(current => current?.map(item => marked.has(item.id) ? { ...item, read: true } : item) ?? null);
        if (marked.size === ids.length) return;
      } catch {
        // Keep the item unread so the action can be retried.
      }
      setError("وضعیت اعلان تغییر نکرد. دوباره تلاش کنید.");
    });
  }

  const markAll = (
    <Button type="button" variant="ghost" className="h-9 shrink-0 gap-1 px-2 text-xs text-muted-foreground"
      disabled={marking || unreadIds.length === 0} onClick={() => markRead(unreadIds)}>
      همه خوانده شده
    </Button>
  );
  const content = (
    <>
      {error && <p role="alert" className="p-4 text-sm text-destructive">{error}</p>}
      {notifications === null ? (
        error ? <Button type="button" variant="outline" size="sm" className="m-4" onClick={load}>تلاش دوباره</Button>
          : <p role="status" className="p-4 text-sm text-muted-foreground">در حال بارگذاری اعلان‌ها…</p>
      ) : notifications.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">هنوز اعلانی ندارید.</p>
      ) : (
        <ul className="divide-y divide-border">
          {notifications.map(item => (
            <li key={item.id} className={`relative flex h-20 items-start gap-3 px-4 py-3 hover:bg-muted focus-within:bg-muted ${item.read ? "" : "bg-subtle"}`}>
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary dark:text-brand-300">
                <ReceiptIcon aria-hidden className="size-5" />
              </span>
              <div className="min-w-0 flex-1 space-y-0.5 pe-4 wrap-anywhere">
                <p className="text-sm leading-5 font-medium">{item.state === "success" ? "پرداخت موفق" : "پرداخت ناموفق"}</p>
                <p className="truncate text-xs leading-4 text-muted-foreground" title={item.title}>{item.title}</p>
                <time dateTime={item.finishedAt.toISOString()} className="block text-xs leading-4 text-muted-foreground">{notificationTime(item.finishedAt)}</time>
              </div>
              {item.read ? <span className="sr-only">خوانده‌شده</span> : (
                <Button type="button" variant="ghost" className="absolute inset-0 h-full w-full justify-end rounded-none px-4 hover:bg-transparent focus-visible:-outline-offset-2"
                  aria-label="علامت‌گذاری به‌عنوان خوانده‌شده" disabled={marking} onClick={(event) => {
                    if (document.activeElement === event.currentTarget && !mobile) trigger.current?.focus();
                    markRead([item.id]);
                  }}>
                  <span className="mt-4 size-2 self-start rounded-full bg-primary" aria-hidden />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );

  return (
    <div>
      <Button ref={trigger} type="button" variant="ghost" size="icon" aria-label="اعلان‌ها"
        aria-expanded={open} aria-haspopup={mobile ? "dialog" : undefined} aria-controls={open ? id : undefined}
        onClick={() => {
          onOpenChange(!open);
          if (!open) void load();
        }}>
        <span className="relative">
          <Bell aria-hidden />
          {hasUnread && <span role="img" aria-label="اعلان خوانده‌نشده"
            className="absolute -end-0.5 -top-0.5 size-2 rounded-full bg-primary ring-1 ring-background" />}
        </span>
      </Button>
      {mobile ? (
        <Sheet open={open} onOpenChange={onOpenChange}>
          <SheetContent id={id} side="bottom" aria-describedby={undefined} className="max-h-dvh gap-0 border-0 pb-[env(safe-area-inset-bottom)] motion-reduce:animate-none">
            <SheetHeader className="shrink-0 flex-row items-center justify-between border-b border-border pe-14">
              <SheetTitle>اعلان‌ها</SheetTitle>
              {markAll}
            </SheetHeader>
            <div role="region" aria-label="فهرست اعلان‌ها" tabIndex={0} className="min-h-0 max-h-100 overflow-y-auto overscroll-contain focus-visible:-outline-offset-2">
              {content}
            </div>
          </SheetContent>
        </Sheet>
      ) : open && (
        <section id={id} aria-label="اعلان‌ها" className="absolute end-4 top-[calc(var(--dashboard-header-height)+4px)] w-[400px] overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-panel">
          <div className="flex min-h-[52px] items-center justify-between border-b border-border px-4">
            <h2 className="text-sm font-semibold">اعلان‌ها</h2>
            {markAll}
          </div>
          <div role="region" aria-label="فهرست اعلان‌ها" tabIndex={0}
            className="max-h-[min(25rem,calc(100dvh-8rem))] overflow-y-auto overscroll-contain focus-visible:-outline-offset-2">{content}</div>
        </section>
      )}
    </div>
  );
}
