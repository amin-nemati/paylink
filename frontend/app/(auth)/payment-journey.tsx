"use client";

import { useEffect, useRef } from "react";
import { ChevronEndIcon, CreditCardIcon, LinkIcon, ReceiptIcon } from "@/components/icons";

export function PaymentJourney() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const desktop = window.matchMedia("(min-width: 64rem)");
    let dispose: (() => void) | undefined;
    let generation = 0;

    function sync() {
      const current = ++generation;
      dispose?.();
      dispose = undefined;
      if (!desktop.matches) return;
      import("./payment-journey-scene").then(({ mountPaymentJourney }) => {
        if (current === generation) dispose = mountPaymentJourney(element!);
      }).catch(() => {
        // The illustration stays visible if WebGL or its bundle is unavailable.
      });
    }

    sync();
    desktop.addEventListener("change", sync);
    return () => {
      generation++;
      desktop.removeEventListener("change", sync);
      dispose?.();
    };
  }, []);

  return (
    <div ref={host} aria-hidden="true"
      className="group/journey pointer-events-none relative min-h-72 flex-1 bg-[radial-gradient(ellipse_at_center,var(--brand-800),transparent_68%)]">
      <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center gap-3 text-brand-100 group-data-[journey]/journey:invisible">
        <span className="grid size-16 place-items-center rounded-2xl border border-brand-600 bg-brand-800"><LinkIcon className="size-8" /></span>
        <ChevronEndIcon className="size-4 text-brand-300" />
        <span className="grid size-20 place-items-center rounded-2xl border border-brand-500 bg-brand-700"><CreditCardIcon className="size-10" /></span>
        <ChevronEndIcon className="size-4 text-brand-300" />
        <span className="grid size-16 place-items-center rounded-2xl border border-brand-300 bg-brand-100 text-brand-900"><ReceiptIcon className="size-8" /></span>
      </div>
    </div>
  );
}
