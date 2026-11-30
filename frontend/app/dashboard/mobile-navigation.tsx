"use client";

import { Menu, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

export function MobileNavigation({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => {
      if (desktop.matches) dialog.current?.close();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        className="btn btn-ghost btn-square"
        aria-label="باز کردن منوی پنل"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <Menu size={22} aria-hidden="true" />
      </button>
      <dialog ref={dialog} className="modal modal-start" aria-labelledby="mobile-menu-title">
        <div className="modal-box min-w-64 p-0">
          <div className="flex h-16 items-center justify-between border-b border-base-300 px-4">
            <h2 id="mobile-menu-title" className="font-bold">منوی پنل</h2>
            <form method="dialog">
              <button className="btn btn-ghost btn-square" aria-label="بستن منوی پنل">
                <X size={21} aria-hidden="true" />
              </button>
            </form>
          </div>
          <div onClick={(event) => {
            if (event.target instanceof Element && event.target.closest("a")) dialog.current?.close();
          }}>
            {children}
          </div>
        </div>
        <form method="dialog" className="modal-backdrop" aria-hidden="true">
          <button tabIndex={-1} aria-label="بستن منوی پنل" />
        </form>
      </dialog>
    </div>
  );
}
