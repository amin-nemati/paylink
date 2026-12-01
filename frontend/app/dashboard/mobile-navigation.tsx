"use client";

import { useEffect, useState, type ReactNode } from "react";
import { MenuIcon, XIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

export function MobileNavigation({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    function closeOnDesktop() {
      if (desktop.matches) setOpen(false);
    }
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <div className="lg:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button type="button" variant="ghost" size="icon-lg" aria-label="باز کردن منوی پنل"
            className="text-primary-foreground hover:bg-primary-foreground/10">
            <MenuIcon className="size-5" />
          </Button>
        </SheetTrigger>
        <SheetContent side="start" showCloseButton={false} className="gap-0 overflow-y-auto bg-sidebar">
          <SheetHeader className="flex-row items-center justify-between border-b border-border">
            <SheetTitle>منوی پنل</SheetTitle>
            <SheetDescription className="sr-only">ناوبری بخش‌های پنل پی‌لینک</SheetDescription>
            <SheetClose asChild>
              <Button type="button" variant="ghost" size="icon-lg" aria-label="بستن منوی پنل">
                <XIcon className="size-5" />
              </Button>
            </SheetClose>
          </SheetHeader>
          <div onClick={(event) => {
            if (event.target instanceof Element && event.target.closest("a")) setOpen(false);
          }}>
            {children}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
