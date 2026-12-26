"use client";

export default function AccountError({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="alert alert-error rounded-xl">
      <p>حساب کاربری بارگذاری نشد.</p>
      <button type="button" className="btn btn-secondary btn-sm" onClick={retry}>تلاش دوباره</button>
    </div>
  );
}
