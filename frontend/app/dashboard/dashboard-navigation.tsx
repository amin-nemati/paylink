"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronDownIcon, MenuIcon, XIcon } from "@/components/icons";
import { PaylinkLogo } from "@/components/paylink-logo";
import { AppBar, AppBarActions, AppBarLeading } from "@/components/ui/app-bar";
import { Button } from "@/components/ui/button";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarMenuSub, SidebarMenuSubButton,
  SidebarMenuSubItem, SidebarProvider, SidebarTrigger, useSidebar,
} from "@/components/ui/sidebar";
import { useIsMobile } from "@/hooks/use-mobile";
import { Portal } from "@/lib/primitives/portal";
import { useDismissableLayer } from "@/lib/primitives/use-dismissable-layer";
import { useFloatingPosition } from "@/lib/primitives/use-floating-position";
import { accountPath, SidebarAccount } from "./sidebar-account";
import { DashboardHeaderActions } from "./header-actions";
import { boldSidebarPaths, DashboardSquareIcon, GearIcon, SolidSidebarIcon } from "./sidebar-icons";
import { currentSidebarView, sidebarGroups, type SidebarSection } from "./sidebar-sections";

const dashboard = { label: "داشبورد", href: "/dashboard" };
const searchPages = [dashboard, ...sidebarGroups.flatMap(({ sections }) =>
  sections.flatMap(({ label, destinations }) =>
    destinations.flatMap((destination, index) =>
      destination.href ? [{ label: index === 0 ? label : destination.label, href: destination.href }] : [],
    ),
  ),
), { label: "حساب کاربری", href: accountPath }];
const menuRow = "group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center";
const menuButton = "text-[0.8125rem] [--primary-subtle:var(--brand-100)] [--primary-subtle-foreground:var(--primary)] data-[active=true]:before:hidden group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:[&>span]:hidden dark:[--primary-subtle:var(--brand-950)] dark:[--primary-subtle-foreground:var(--brand-300)]";

export function DashboardSidebarProvider({ children }: { children: ReactNode }) {
  const belowDesktop = useIsMobile(1280);
  const [sidebar, setSidebar] = useState({ belowDesktop, open: !belowDesktop });
  if (sidebar.belowDesktop !== belowDesktop) {
    setSidebar({ belowDesktop, open: !belowDesktop });
  }
  return <SidebarProvider open={sidebar.open} onOpenChange={open => setSidebar({ belowDesktop, open })} keyboardShortcut={false}
    style={{ "--sidebar-width-icon": "56px" } as CSSProperties}>{children}</SidebarProvider>;
}

export function DashboardSidebar({ ownerName, mobileNumber }: { ownerName: string; mobileNumber: string | null }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const view = currentSidebarView(pathname, search.get("view"));
  const { isMobile, setOpenMobile } = useSidebar();

  return (
    <Sidebar side="start" collapsible="icon" className="border-sidebar-border">
      <SidebarHeader className="h-14 shrink-0 flex-row items-center justify-between border-b border-sidebar-border px-3 py-0 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
        {isMobile && (
          <Button type="button" variant="ghost" size="icon" aria-label="بستن منوی پنل"
            className="order-last" onClick={() => setOpenMobile(false)}>
            <XIcon aria-hidden />
          </Button>
        )}
        <Link href="/dashboard" aria-label="پی‌لینک" onNavigate={() => isMobile && setOpenMobile(false)}
          className="inline-flex shrink-0 rounded-lg px-1 py-1.5">
          <span className="flex justify-start overflow-hidden group-data-[collapsible=icon]:w-7">
            <PaylinkLogo alt="" />
          </span>
        </Link>
      </SidebarHeader>
      <SidebarContent className="group-data-[collapsible=icon]:overflow-y-auto">
        <nav aria-label="منوی پنل" className="py-4">
          {sidebarGroups.map(({ label, sections }, index) => (
            <SidebarGroup key={label} className="px-3 pb-0 pt-3 first:pt-0 group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:not-first:pt-6">
              <SidebarGroupLabel asChild className="group-data-[collapsible=icon]:hidden"><h2>{label}</h2></SidebarGroupLabel>
              <SidebarMenu className="group-data-[collapsible=icon]:gap-2">
                {index === 0 && (
                  <SidebarMenuItem className={menuRow}>
                    <SidebarMenuButton asChild isActive={view === dashboard.href} tooltip={dashboard.label} className={menuButton}>
                      <Link href={dashboard.href} aria-label={dashboard.label}
                        aria-current={view === dashboard.href ? "page" : undefined}
                        onNavigate={() => isMobile && setOpenMobile(false)}>
                        <DashboardSquareIcon fill={view === dashboard.href ? "currentColor" : "none"} />
                        <span>{dashboard.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
                {sections.map(section => {
                  const active = section.destinations.find(destination => destination.href === view)?.href;
                  return <SidebarSectionItem key={`${section.label}:${active ?? ""}`} section={section} active={active}
                    exactPage={pathname === view.split("?")[0]} />;
                })}
              </SidebarMenu>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
      <SidebarFooter className="p-3 group-data-[collapsible=icon]:px-2">
        <SidebarAccount name={ownerName} mobileNumber={mobileNumber} />
      </SidebarFooter>
    </Sidebar>
  );
}

function SidebarSectionItem({ section, active, exactPage }: {
  section: SidebarSection;
  active?: string;
  exactPage: boolean;
}) {
  const { isMobile, state, setOpenMobile } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;
  const [expanded, setExpanded] = useState(Boolean(active));
  const [flyout, setFlyout] = useState(false);
  const flyoutOpen = collapsed && flyout;
  const open = collapsed ? flyoutOpen : expanded;
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const position = useFloatingPosition(trigger, panel, flyoutOpen, { side: "right", align: "start", sideOffset: 12 });
  const positioned = position !== null;

  useEffect(() => {
    if (flyoutOpen && positioned) panel.current?.focus({ preventScroll: true });
  }, [flyoutOpen, positioned]);

  useDismissableLayer({
    ref: panel,
    ignoreRef: trigger,
    enabled: flyoutOpen,
    onDismiss(reason) {
      setFlyout(false);
      if (reason === "escape") trigger.current?.focus();
    },
  });

  const destinations = section.destinations.map(({ label, href, phase }) => (
    <SidebarMenuSubItem key={label}>
      {href ? (
        <SidebarMenuSubButton asChild isActive={href === active}>
          <Link href={href} aria-current={href === active ? (exactPage ? "page" : "location") : undefined}
            onNavigate={() => {
              setFlyout(false);
              if (isMobile) setOpenMobile(false);
            }}>
            {label}
          </Link>
        </SidebarMenuSubButton>
      ) : (
        <span className="flex min-h-9 items-center justify-between gap-2 rounded-lg px-3 py-1 text-xs text-muted-foreground">
          {label}<span className="shrink-0">فاز {phase}</span>
        </span>
      )}
    </SidebarMenuSubItem>
  ));
  const Icon = section.icon;

  const activeIcon = {
    "/dashboard/payment-links": <SolidSidebarIcon path={boldSidebarPaths.link} />,
    "/dashboard/settlements": <SolidSidebarIcon path={boldSidebarPaths.wallet} />,
    "/dashboard/settings": <GearIcon fill="currentColor" stroke="none" />,
  }[section.destinations[0].href ?? ""];

  return (
    <SidebarMenuItem className={menuRow}>
      <SidebarMenuButton ref={trigger} type="button" isActive={Boolean(active)}
        tooltip={{ children: section.label, hidden: !collapsed || flyoutOpen }}
        className={menuButton} aria-label={section.label} aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => collapsed ? setFlyout(!flyout) : setExpanded(!expanded)}>
        {active && activeIcon ? activeIcon : <Icon aria-hidden />}
        <span className="min-w-0 flex-1 truncate">{section.label}</span>
        <ChevronDownIcon className="dropdown-chevron ms-auto size-4! group-data-[collapsible=icon]:hidden" />
      </SidebarMenuButton>
      {!collapsed && open && <SidebarMenuSub id={id}>{destinations}</SidebarMenuSub>}
      <Portal>
        {flyoutOpen && (
          <div id={id} ref={panel} tabIndex={-1} role="group" aria-label={section.label}
            className="fixed z-50 max-h-[calc(100dvh-1rem)] w-60 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-panel outline-none"
            style={{ top: position?.y, left: position?.x, visibility: positioned ? undefined : "hidden" }}
            onBlur={event => {
              const next = event.relatedTarget;
              if (!event.currentTarget.contains(next) && next !== trigger.current) setFlyout(false);
            }}>
            <p className="px-3 py-2 text-sm font-medium">{section.label}</p>
            <SidebarMenu>{destinations}</SidebarMenu>
          </div>
        )}
      </Portal>
    </SidebarMenuItem>
  );
}

export function DashboardHeader({ initialDark, initialHasUnread }: { initialDark: boolean; initialHasUnread: boolean }) {
  const { openMobile, setOpenMobile } = useSidebar();

  return (
    <AppBar sticky className="h-(--dashboard-header-height) [--dashboard-header-height:--spacing(14)] dark:bg-sidebar">
      <AppBarLeading className="hidden md:flex">
        <SidebarTrigger className="size-9" />
      </AppBarLeading>
      <AppBarLeading className="md:hidden">
        <Button type="button" variant="ghost" size="icon" aria-label="باز کردن منوی پنل"
          aria-expanded={openMobile} aria-haspopup="dialog" onClick={() => setOpenMobile(true)}>
          <MenuIcon aria-hidden />
        </Button>
      </AppBarLeading>
      <AppBarActions>
        <DashboardHeaderActions initialDark={initialDark} initialHasUnread={initialHasUnread} searchPages={searchPages} />
      </AppBarActions>
    </AppBar>
  );
}
