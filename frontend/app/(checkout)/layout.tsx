import type { Metadata } from "next";
import { PaylinkLogo } from "@/components/paylink-logo";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function CheckoutLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh bg-base-200">
      <header className="border-b border-base-300 bg-white dark:bg-background">
        <div className="mx-auto flex w-full max-w-lg items-center px-4 py-3.5 sm:px-6">
          <div className="px-2 py-1.5">
            <PaylinkLogo />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-lg px-4 py-6 sm:px-6 sm:py-9">{children}</main>
    </div>
  );
}
