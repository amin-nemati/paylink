import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Link2 } from "lucide-react";
import { getSeller } from "@/server/seller";

export default async function AuthLayout({ children }: { children: ReactNode }) {
  if (await getSeller(await headers())) redirect("/dashboard");

  return (
    <main className="grid min-h-dvh place-items-center bg-base-200 px-4 py-8">
      <div className="w-full max-w-md">
        <div className="mb-5 flex items-center gap-2.5 text-xl font-extrabold">
          <span className="grid size-10 place-items-center rounded-xl bg-secondary text-secondary-content">
            <Link2 size={21} aria-hidden="true" />
          </span>
          پی‌لینک
        </div>
        {children}
      </div>
    </main>
  );
}
