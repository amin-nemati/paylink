import type { Metadata } from "next";
import { Link2 } from "lucide-react";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function CheckoutLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh bg-base-200">
      <header className="border-b border-base-300 bg-primary text-primary-content">
        <div className="mx-auto flex w-full max-w-lg items-center justify-between gap-2 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5 text-lg font-extrabold">
            <span className="grid size-9 place-items-center rounded-xl bg-secondary text-secondary-content">
              <Link2 size={20} aria-hidden="true" />
            </span>
            پی‌لینک
          </div>
          <span className="badge badge-info">پرداخت آزمایشی</span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-lg px-4 py-6 sm:px-6 sm:py-9">{children}</main>
    </div>
  );
}
