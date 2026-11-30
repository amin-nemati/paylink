import Link from "next/link";
import { House, Link2, ListChecks, Settings, UserRound, UsersRound } from "lucide-react";
import { MobileNavigation } from "./mobile-navigation";
import { NavigationLink } from "./navigation-link";
import { requireDashboardSeller } from "./session";

const menuItems = [
  { label: "خانه", icon: House, href: "/dashboard" },
  { label: "لینک‌های پرداخت", icon: Link2, href: "/dashboard/payment-links" },
  { label: "تراکنش‌ها", icon: ListChecks, href: "/dashboard/transactions" },
  { label: "مشتریان", icon: UsersRound, href: "/dashboard/customers" },
  { label: "تنظیمات", icon: Settings, href: "/dashboard/settings" },
  { label: "حساب کاربری", icon: UserRound, href: "/dashboard/account" },
];

function DashboardNavigation() {
  return (
    <nav aria-label="منوی پنل" className="px-4 py-5">
      <ul className="menu w-full gap-1.5 p-0">
        {menuItems.map(({ label, icon: Icon, href }) => (
          <li key={label}>
            {href ? (
              <NavigationLink href={href}>
                <Icon size={19} aria-hidden="true" />
                {label}
              </NavigationLink>
            ) : (
              <span aria-disabled="true" className="pointer-events-none min-h-11 gap-3 rounded-lg px-3.5 text-neutral">
                <Icon size={19} aria-hidden="true" />
                {label}
              </span>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const seller = await requireDashboardSeller();

  return (
    <div className="min-h-dvh bg-base-200">
      <a
        href="#dashboard-main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-3 focus:z-40 focus:rounded-lg focus:bg-base-100 focus:px-4 focus:py-2"
      >
        رفتن به محتوای اصلی
      </a>
      <header className="navbar sticky top-0 z-20 h-16 justify-between gap-4 border-b border-base-300 bg-primary px-4 text-primary-content sm:px-7">
        <div className="flex shrink-0 items-center gap-2.5">
          <MobileNavigation>
            <DashboardNavigation />
          </MobileNavigation>
          <Link href="/dashboard" className="flex items-center gap-2.5 rounded-lg text-lg font-extrabold">
            <span className="grid size-9 place-items-center rounded-xl bg-secondary text-secondary-content">
              <Link2 size={20} aria-hidden="true" />
            </span>
            پی‌لینک
          </Link>
        </div>
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="truncate text-sm font-semibold">{seller.displayName}</span>
          <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-base-100 text-secondary">
            <UserRound size={18} />
          </span>
        </div>
      </header>
      <div className="drawer lg:drawer-open">
        <input type="checkbox" className="drawer-toggle" hidden />
        <aside className="drawer-side top-16 hidden h-[calc(100dvh-4rem)] border-e border-base-300 bg-base-100 lg:block">
          <div className="w-56 xl:w-60">
            <DashboardNavigation />
          </div>
        </aside>
        <main id="dashboard-main" className="drawer-content min-h-[calc(100dvh-4rem)]" tabIndex={-1}>
          <div className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-7 lg:px-9 lg:py-10">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
