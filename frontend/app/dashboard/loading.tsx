import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">در حال بارگذاری داشبورد</span>
      <Skeleton className="h-9 w-24" />
      <Skeleton className="h-20" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Skeleton className="h-24 sm:h-36" />
        <Skeleton className="h-24 sm:h-36" />
        <Skeleton className="h-24 sm:h-36" />
        <Skeleton className="h-24 sm:h-36" />
      </div>
      <Skeleton className="h-48" />
      <Skeleton className="h-36" />
    </div>
  );
}
