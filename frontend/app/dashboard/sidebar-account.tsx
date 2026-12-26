"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { LogoutIcon, MoreHorizontalIcon, UserIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";
import { signOutAndRedirect } from "@/lib/auth-client";
import { useDismissableLayer } from "@/lib/primitives/use-dismissable-layer";

export const accountPath = "/dashboard/account";

export function SidebarAccount({ name, mobileNumber }: { name: string; mobileNumber: string | null }) {
  const { isMobile, setOpenMobile } = useSidebar();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useDismissableLayer({
    ref: root,
    enabled: open,
    onDismiss(reason) {
      setOpen(false);
      if (reason === "escape") trigger.current?.focus();
    },
  });

  async function logout() {
    if (pending) return;
    setPending(true);
    setError(false);
    if (await signOutAndRedirect()) return;
    setError(true);
    setPending(false);
    trigger.current?.focus();
  }

  return (
    <div ref={root} className="relative min-w-0" onBlur={(event) => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <Button ref={trigger} type="button" variant="outline" aria-label="منوی حساب کاربری"
        aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}
        className="group/account h-auto w-full justify-start gap-2.5 px-2.5 py-2 text-start group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:py-1 dark:bg-transparent">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-subtle text-primary-subtle-foreground">
          <UserIcon aria-hidden />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5 group-data-[collapsible=icon]:hidden">
          <span className="truncate font-semibold">{name}</span>
          <span className="truncate text-xs text-muted-foreground">
            {mobileNumber ? <bdi dir="ltr">{mobileNumber}</bdi> : "شماره موبایل ثبت نشده"}
          </span>
        </span>
        <MoreHorizontalIcon aria-hidden className="size-4 rotate-90 text-muted-foreground group-data-[collapsible=icon]:hidden" />
      </Button>
      <div id={panelId} hidden={!open}
        className="absolute inset-x-0 bottom-full z-10 mb-2 rounded-lg border border-border bg-popover p-1 shadow-panel group-data-[collapsible=icon]:start-full group-data-[collapsible=icon]:end-auto group-data-[collapsible=icon]:bottom-0 group-data-[collapsible=icon]:mb-0 group-data-[collapsible=icon]:ms-2 group-data-[collapsible=icon]:w-48">
        <Button asChild size="sm" variant="ghost" className="w-full justify-start">
          <Link href={accountPath} onNavigate={() => {
            setOpen(false);
            if (isMobile) setOpenMobile(false);
          }}>
            <UserIcon aria-hidden /> مشاهده پروفایل
          </Link>
        </Button>
        <Button type="button" size="sm" variant="ghost" color="destructive" loading={pending} disabled={pending}
          className="w-full justify-start" onClick={logout}>
          {!pending && <LogoutIcon aria-hidden />} خروج از حساب
        </Button>
        {error && <p role="alert" className="px-2 py-1 text-xs text-destructive">خروج از حساب انجام نشد. دوباره تلاش کنید.</p>}
      </div>
    </div>
  );
}
