"use client";

export default function TransactionsError({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="alert alert-error">
      <p>اطلاعات تراکنش‌ها بارگذاری نشد.</p>
      <button type="button" className="btn btn-secondary btn-sm" onClick={retry}>تلاش دوباره</button>
    </div>
  );
}
