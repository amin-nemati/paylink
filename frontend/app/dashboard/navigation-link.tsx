"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function NavigationLink({ href, children }: { href: string; children: ReactNode }) {
  const pathname = usePathname();
  const selected = pathname === href || (href !== "/dashboard" && pathname.startsWith(href + "/"));

  return (
    <Link
      href={href}
      aria-current={selected ? pathname === href ? "page" : "location" : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm ${selected ? "bg-primary-subtle font-semibold text-brand-800" : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"}`}
    >
      {children}
    </Link>
  );
}
