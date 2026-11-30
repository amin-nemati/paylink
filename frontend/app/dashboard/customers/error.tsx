"use client";

export default function CustomersError({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="alert alert-error">
      <p>اطلاعات مشتریان بارگذاری نشد.</p>
      <button type="button" className="btn btn-secondary btn-sm" onClick={retry}>تلاش دوباره</button>
    </div>
  );
}
