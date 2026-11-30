"use client";

export default function DashboardError({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="alert alert-error justify-items-start">
      <p>اطلاعات خانه بارگذاری نشد.</p>
      <button type="button" className="btn btn-sm btn-secondary" onClick={retry}>
        تلاش دوباره
      </button>
    </div>
  );
}
