export default function DashboardLoading() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">در حال بارگذاری خانه</span>
      <div className="skeleton h-9 w-24" />
      <div className="grid gap-3 sm:grid-cols-3 lg:gap-5">
        <div className="skeleton h-24 sm:h-36" />
        <div className="skeleton h-24 sm:h-36" />
        <div className="skeleton h-24 sm:h-36" />
      </div>
      <div className="skeleton h-48" />
    </div>
  );
}
