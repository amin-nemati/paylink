import Link from "next/link";
import { HomeIcon, LinkIcon, ReceiptIcon, SettingsIcon, UserIcon, UsersIcon } from "@/components/icons";
import { AppBar, AppBarActions, AppBarLeading } from "@/components/ui/app-bar";
import { MobileNavigation } from "./mobile-navigation";
import { NavigationLink } from "./navigation-link";
import { requireDashboardSeller } from "./session";

const menuItems = [
  { label: "خانه", icon: HomeIcon, href: "/dashboard" },
  { label: "لینک‌های پرداخت", icon: LinkIcon, href: "/dashboard/payment-links" },
  { label: "تراکنش‌ها", icon: ReceiptIcon, href: "/dashboard/transactions" },
  { label: "مشتریان", icon: UsersIcon, href: "/dashboard/customers" },
  { label: "تنظیمات", icon: SettingsIcon, href: "/dashboard/settings" },
  { label: "حساب کاربری", icon: UserIcon, href: "/dashboard/account" },
];

function DashboardNavigation() {
  return (
    <nav aria-label="منوی پنل" className="px-4 py-5">
      <ul className="grid gap-1">
        {menuItems.map(({ label, icon: Icon, href }) => (
          <li key={label}>
            <NavigationLink href={href}>
              <Icon className="size-5 shrink-0" />
              {label}
            </NavigationLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const seller = await requireDashboardSeller();

  return (
    <div className="min-h-dvh bg-muted">
      <a
        href="#dashboard-main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-3 focus:z-40 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2"
      >
        رفتن به محتوای اصلی
      </a>
      <AppBar sticky className="h-16 gap-4 bg-primary text-primary-foreground sm:px-7">
        <AppBarLeading className="gap-2">
          <MobileNavigation>
            <DashboardNavigation />
          </MobileNavigation>
          <Link href="/dashboard" className="flex items-center gap-2.5 rounded-lg text-lg font-extrabold">
            <span className="grid size-9 place-items-center rounded-xl bg-primary-foreground text-primary">
              <LinkIcon className="size-5" />
            </span>
            پی‌لینک
          </Link>
        </AppBarLeading>
        <AppBarActions className="min-w-0 shrink gap-2.5">
          <span className="truncate text-sm font-semibold">{seller.displayName}</span>
          <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-card text-brand-700">
            <UserIcon className="size-5" />
          </span>
        </AppBarActions>
      </AppBar>
      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="sticky top-16 hidden h-[calc(100dvh-4rem)] self-start overflow-y-auto border-e border-border bg-sidebar lg:block">
          <DashboardNavigation />
        </aside>
        <main id="dashboard-main" className="min-h-[calc(100dvh-4rem)] min-w-0" tabIndex={-1}>
          <div className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-7 lg:px-9 lg:py-10">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
