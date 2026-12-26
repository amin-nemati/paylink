import Link from "next/link";

export function SupportBreadcrumb({ title }: { title: string }) {
  return (
    <nav aria-label="مسیر صفحه" className="text-sm text-muted-foreground">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <li><Link href="/dashboard" className="hover:underline">خانه</Link></li>
        <li aria-hidden="true" className="opacity-60">/</li>
        <li><Link href="/dashboard/support" className="hover:underline">پشتیبانی</Link></li>
        <li aria-hidden="true" className="opacity-60">/</li>
        <li aria-current="page" className="font-medium text-foreground">{title}</li>
      </ol>
    </nav>
  );
}
