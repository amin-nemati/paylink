import {
  BarChartIcon, LinkIcon, SwapIcon, WalletIcon,
} from "@/components/icons";
import { Headset } from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { GearIcon } from "./sidebar-icons";

type Destination = { label: string } & ({ href: string; phase?: never } | { href?: never; phase: string });

type SidebarSection = {
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  destinations: Destination[];
};

export const sidebarGroups: { label: string; sections: SidebarSection[] }[] = [
  {
    label: "عملیات اصلی",
    sections: [
      { label: "لینک‌های پرداخت", icon: LinkIcon, destinations: [
        { label: "همه لینک‌ها", href: "/dashboard/payment-links" },
      ] },
      { label: "تراکنش‌ها", icon: SwapIcon, destinations: [
        { label: "همه تراکنش‌ها", href: "/dashboard/transactions" },
      ] },
      { label: "تسویه‌حساب‌ها", icon: WalletIcon, destinations: [
        { label: "نمای کلی", href: "/dashboard/settlements" },
      ] },
      { label: "گزارش‌ها و تحلیل‌ها", icon: BarChartIcon, destinations: [
        { label: "گزارش درآمد", href: "/dashboard/reports/revenue" },
        { label: "گزارش تراکنش‌ها", href: "/dashboard/reports/transactions" },
        { label: "گزارش تسویه‌ها", href: "/dashboard/reports/settlements" },
        { label: "عملکرد لینک‌ها", href: "/dashboard/reports/links" },
      ] },
    ],
  },
  {
    label: "پیکربندی و خدمات",
    sections: [
      { label: "تنظیمات", icon: GearIcon, destinations: [
        { label: "اطلاعات کسب‌وکار", href: "/dashboard/settings" },
        { label: "حساب‌های بانکی", href: "/dashboard/settings?view=bank" },
        { label: "تنظیمات لینک پرداخت", href: "/dashboard/settings?view=links" },
        { label: "اعلان‌ها", href: "/dashboard/settings?view=notifications" },
        { label: "امنیت", href: "/dashboard/settings?view=security" },
      ] },
      { label: "پشتیبانی", icon: Headset, destinations: [
        { label: "سوالات متداول", href: "/dashboard/support" },
        { label: "تیکت‌های من", href: "/dashboard/support/tickets" },
      ] },
    ],
  },
];

export function currentSidebarView(pathname: string, view: string | null) {
  const paymentLinks = "/dashboard/payment-links";
  if (pathname.startsWith(`${paymentLinks}/`)) return paymentLinks;
  if (pathname.startsWith("/dashboard/transactions/")) return "/dashboard/transactions";
  if (pathname.startsWith("/dashboard/settlements/")) return "/dashboard/settlements";
  if (pathname === "/dashboard/settings" && view && ["bank", "links", "checkout", "notifications", "team", "security", "fees"].includes(view)) {
    return `${pathname}?view=${view}`;
  }
  if (pathname.startsWith("/dashboard/support/tickets/")) return "/dashboard/support/tickets";
  return pathname;
}

export type { SidebarSection };



