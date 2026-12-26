import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { PaylinkLogo } from "@/components/paylink-logo";
import { ControlSizeProvider } from "@/components/ui/control-size";
import { getSeller } from "@/server/seller";
import RecoveryProvider from "./(recovery)/recovery-provider";
import { PaymentJourney } from "./payment-journey";

export default async function AuthLayout({ children }: { children: ReactNode }) {
  if (await getSeller(await headers())) redirect("/dashboard");

  return (
    <main className="auth-page grid min-h-svh gap-4 bg-background p-4 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col items-center px-2 py-8 sm:px-4 lg:py-12">
        <ControlSizeProvider size="xl" className="flex w-full max-w-sm flex-1 flex-col justify-center gap-6">
          <div className="self-center px-2 py-1.5">
            <PaylinkLogo />
          </div>
          <RecoveryProvider>{children}</RecoveryProvider>
        </ControlSizeProvider>
      </div>
      <aside aria-label="درباره پی‌لینک" className="relative hidden min-h-0 flex-col justify-end overflow-hidden rounded-xl bg-brand-900 p-12 text-white lg:flex">
        <PaymentJourney />
        <div className="relative max-w-sm rounded-xl bg-brand-900 px-2 py-4">
          <p className="text-2xl font-bold leading-loose">پرداخت با یک لینک</p>
          <p className="mt-2 leading-loose text-white">لینک پرداخت بسازید، برای مشتری بفرستید و نتیجه را در پنل ببینید.</p>
        </div>
      </aside>
    </main>
  );
}
