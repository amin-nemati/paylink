import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { themeCookie } from "@/lib/theme";
import "@fontsource-variable/vazirmatn";
import "./globals.css";

export const metadata: Metadata = {
  title: "پی‌لینک",
  description: "ساخت و مدیریت لینک‌های پرداخت برای کسب‌وکارها",
};

const useIranSans = existsSync(join(process.cwd(), "public", "fonts", "iransansx", "IRANSansXV.woff2"));

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const dark = (await cookies()).get(themeCookie)?.value === "dark";
  return (
    <html lang="fa" dir="rtl" data-theme="paylink" className={dark ? "dark" : undefined}>
      <body className={useIranSans ? "font-iransans" : undefined}>
        {children}
      </body>
    </html>
  );
}
