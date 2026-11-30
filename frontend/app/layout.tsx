import type { Metadata } from "next";
import "@fontsource-variable/vazirmatn";
import "./globals.css";

export const metadata: Metadata = {
  title: "پی‌لینک",
  description: "ساخت و مدیریت لینک‌های پرداخت برای کسب‌وکارها",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const useIranSans = process.env.PAYLINK_USE_IRANSANSX === "1";

  return (
    <html lang="fa" dir="rtl" data-theme="paylink">
      <body className={useIranSans ? "font-iransans" : undefined}>
        {children}
      </body>
    </html>
  );
}
