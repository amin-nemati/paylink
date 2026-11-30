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
      className={`min-h-11 gap-3 rounded-lg px-3.5 ${selected ? "bg-primary font-semibold text-primary-content" : "text-base-content"}`}
    >
      {children}
    </Link>
  );
}
