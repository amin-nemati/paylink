import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">در حال بارگذاری خانه</span>
      <Skeleton className="h-9 w-24" />
      <div className="grid gap-3 sm:grid-cols-3 lg:gap-5">
        <Skeleton className="h-24 sm:h-36" />
        <Skeleton className="h-24 sm:h-36" />
        <Skeleton className="h-24 sm:h-36" />
      </div>
      <Skeleton className="h-48" />
    </div>
  );
}
