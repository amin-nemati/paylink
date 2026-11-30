"use client";

export default function SettingsError({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="alert alert-error">
      <p>تنظیمات بارگذاری نشد.</p>
      <button type="button" className="btn btn-secondary btn-sm" onClick={retry}>تلاش دوباره</button>
    </div>
  );
}
