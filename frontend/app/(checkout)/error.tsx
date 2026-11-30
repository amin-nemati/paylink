"use client";

export default function CheckoutError({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="alert alert-error">
      <p>اطلاعات پرداخت بارگذاری نشد.</p>
      <button onClick={retry} type="button" className="btn btn-secondary btn-sm">تلاش دوباره</button>
    </div>
  );
}
