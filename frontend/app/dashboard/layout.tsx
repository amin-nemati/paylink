import { cookies } from "next/headers";
import { formatMobileNumber } from "@/app/ui/format";
import { SidebarInset } from "@/components/ui/sidebar";
import { themeCookie } from "@/lib/theme";
import { DashboardHeader, DashboardSidebar, DashboardSidebarProvider } from "./dashboard-navigation";
import { hasUnreadNotifications } from "./notification-actions";
import { requireDashboardSeller } from "./session";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const [seller, cookieStore, initialHasUnread] = await Promise.all([
    requireDashboardSeller(), cookies(), hasUnreadNotifications(),
  ]);

  return (
    <DashboardSidebarProvider>
      <a
        href="#dashboard-main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-3 focus:z-40 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2"
      >
        رفتن به محتوای اصلی
      </a>
      <DashboardSidebar ownerName={seller.name} mobileNumber={seller.phoneNumber ? formatMobileNumber(seller.phoneNumber) : null} />
      <SidebarInset asChild className="dashboard-surface min-w-0 bg-muted">
        <div>
          <DashboardHeader initialDark={cookieStore.get(themeCookie)?.value === "dark"} initialHasUnread={initialHasUnread} />
          <main id="dashboard-main" className="min-w-0 flex-1 scroll-mt-14 dark:[--dashboard-action-text:var(--brand-300)] [&_h1]:text-xl sm:[&_h1]:text-2xl" tabIndex={-1}>
            <div data-slot="dashboard-content" className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 [&:has(:is(#dashboard-overview,#payment-links-title))]:p-4">
              {children}
            </div>
          </main>
        </div>
      </SidebarInset>
    </DashboardSidebarProvider>
  );
}
