import type { Metadata } from "next";
import { formatInteger } from "@/app/ui/format";
import { requireDashboardSeller } from "../session";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "تنظیمات | پی‌لینک" };

export default async function SettingsPage() {
  const { displayName, defaultExpiryHours } = await requireDashboardSeller();

  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 text-2xl font-extrabold lg:mb-8 lg:text-3xl">تنظیمات</h1>
      <SettingsForm displayName={displayName} expiryHours={formatInteger(String(defaultExpiryHours))} />
    </div>
  );
}
