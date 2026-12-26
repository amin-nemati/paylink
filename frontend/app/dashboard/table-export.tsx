"use client";

import { useId, useRef, useState } from "react";
import { ChevronDownIcon, DownloadIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useDismissableLayer } from "@/lib/primitives/use-dismissable-layer";

export function TableExport({ resource, query, mobile = false }: {
  resource: "payment-links" | "transactions" | "settlements";
  query?: string;
  mobile?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useDismissableLayer({
    ref: root,
    enabled: open && !mobile,
    onDismiss(reason) {
      setOpen(false);
      if (reason === "escape") trigger.current?.focus();
    },
  });

  async function download(format: "csv" | "pdf") {
    setPending(true);
    setError("");
    try {
      const params = new URLSearchParams(query);
      params.set("format", format);
      const response = await fetch(`/dashboard/${resource}/export?${params}`);
      if (!response.ok) {
        setError(response.status === 413 ? "تعداد لینک‌ها زیاد است. بازه یا فیلترها را محدود کنید."
          : response.status === 401 ? "برای دریافت خروجی دوباره وارد شوید." : "دریافت خروجی انجام نشد.");
        return;
      }
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `paylink-${resource}.${format}`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setOpen(false);
      if (!mobile) trigger.current?.focus();
    } catch {
      setError("دریافت خروجی انجام نشد. دوباره تلاش کنید.");
    } finally {
      setPending(false);
    }
  }

  const label = mobile ? "دریافت خروجی" : "دانلود خروجی";
  const formats = mobile ? ["pdf", "csv"] as const : ["csv", "pdf"] as const;
  const actions = (
    <>
      {formats.map(format => (
        <Button key={format} type="button" size={mobile ? "default" : "sm"} variant="ghost"
          className="justify-start" disabled={pending} onClick={() => download(format)}>
          {mobile ? "دانلود" : "نسخه"} {format.toUpperCase()}
        </Button>
      ))}
      {pending && <p role="status" className="px-2 text-xs text-muted-foreground">در حال آماده‌سازی…</p>}
      {error && <p role="alert" className="px-2 text-xs text-destructive">{error}</p>}
    </>
  );

  return (
    <div ref={root} className="relative" onBlur={event => {
      if (!mobile && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <Button ref={trigger} type="button" variant="outline" color="default" aria-label={label} title={label}
        aria-haspopup={mobile ? "dialog" : undefined} aria-expanded={open} aria-controls={open ? panelId : undefined}
        className={`h-9 gap-1.5 border-input text-xs shadow-none transition-none hover:bg-background hover:text-foreground dark:bg-[#161B22] dark:hover:border-foreground/25 dark:hover:bg-[#161B22] dark:hover:brightness-100 ${mobile ? "w-9 px-0" : "px-2.5"}`}
        onClick={() => setOpen(!open)}>
        {mobile ? <DownloadIcon aria-hidden /> : <><span>{label}</span><ChevronDownIcon aria-hidden className="dropdown-chevron" /></>}
      </Button>
      {mobile ? (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent id={panelId} side="bottom" aria-describedby={undefined} className="max-h-[85dvh] gap-0 rounded-t-xl">
            <SheetHeader className="shrink-0 border-b border-border pe-14">
              <SheetTitle className="text-base">{label}</SheetTitle>
            </SheetHeader>
            <div className="grid min-h-0 gap-1 overflow-y-auto overscroll-contain px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {actions}
            </div>
          </SheetContent>
        </Sheet>
      ) : open && (
        <div id={panelId} className="absolute end-0 top-full z-30 mt-1 grid w-40 gap-1 rounded-xl border border-border bg-popover p-2 text-popover-foreground shadow-panel">
          {actions}
        </div>
      )}
    </div>
  );
}
