import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import "@fontsource-variable/vazirmatn";
import "./globals.css";

export const metadata: Metadata = {
  title: "پی‌لینک",
  description: "ساخت و مدیریت لینک‌های پرداخت برای کسب‌وکارها",
};

const useIranSans = existsSync(join(process.cwd(), "public", "fonts", "iransansx", "IRANSansXV.woff2"));

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fa" dir="rtl" data-theme="paylink">
      <body className={useIranSans ? "font-iransans" : undefined}>
        {children}
      </body>
    </html>
  );
}
