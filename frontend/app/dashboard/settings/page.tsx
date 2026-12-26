import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { formatInteger, formatMobileNumber } from "@/app/ui/format";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getAuth } from "@/server/auth";
import { ActiveSessions } from "../account/active-sessions";
import { getBusinessConfiguration, getBusinessProfile } from "@/server/business-settings";
import { demoFinanceEnabled } from "@/server/demo-finance";
import { demoSettlementFee } from "@/server/settlements";
import { requireDashboardSeller } from "../session";
import { BankSettings } from "./bank-settings";
import { BusinessProfileForm } from "./business-profile-form";
import { CheckoutSettings, SettingsField, SettingsForm } from "./settings-form";

import { TwoFactorSettings } from "./two-factor-settings";

export const metadata: Metadata = { title: "تنظیمات | پی‌لینک" };

const titles = {
  bank: "حساب‌های بانکی", links: "تنظیمات لینک پرداخت", checkout: "شخصی‌سازی صفحه پرداخت",
  notifications: "تنظیمات اعلان‌ها", team: "اعضای تیم و دسترسی‌ها", security: "امنیت", fees: "کارمزدها و تعرفه‌ها",
};

const settingsPanel = "mx-auto w-full max-w-[720px] gap-6 border-input px-4 py-4 shadow-none sm:px-6 sm:py-4";
const settingsHeading = "font-semibold [&&]:text-base";
const settingsActions = "[&>button]:mt-2 [&>button]:h-11 [&>button]:min-w-28 [&>button]:justify-self-end";

export default async function SettingsPage({ searchParams }: PageProps<"/dashboard/settings">) {
  const [seller, search] = await Promise.all([requireDashboardSeller(), searchParams]);
  const view = typeof search.view === "string" && Object.hasOwn(titles, search.view) ? search.view as keyof typeof titles : "business";
  if (view === "bank") return <BankSettings seller={seller} search={search} />;
  if (view === "business") {
    const profile = await getBusinessProfile(seller);
    return <div className="grid min-w-0 gap-8">
      <nav aria-label="مسیر صفحه" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Link href="/dashboard" className="hover:underline">خانه</Link><span aria-hidden>/</span>
        <Link href="/dashboard/settings" className="hover:underline">تنظیمات</Link><span aria-hidden>/</span>
        <span aria-current="page" className="text-[#0F172B] dark:text-foreground">اطلاعات کسب‌وکار</span>
      </nav>
      <BusinessProfileForm initial={{
        ownerName: seller.name, displayName: seller.displayName,
        nationalId: profile.national_id ?? "",
      }} phone={seller.phoneNumber ? formatMobileNumber(seller.phoneNumber) : ""} />
    </div>;
  }
  const config = view === "checkout" || view === "notifications" ? await getBusinessConfiguration(seller) : null;

  const current = view === "security" ? await getAuth().api.getSession({ headers: await headers() }) : null;

  if (view === "links" || view === "notifications" || view === "security") {
    return (
      <div className="grid min-w-0 gap-[30px]">
        <nav aria-label="مسیر صفحه" className="text-sm text-muted-foreground">
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <li><Link href="/dashboard" className="hover:underline">خانه</Link></li>
            <li aria-hidden="true" className="opacity-60">/</li>
            <li><Link href="/dashboard/settings" className="hover:underline">تنظیمات</Link></li>
            <li aria-hidden="true" className="opacity-60">/</li>
            <li aria-current="page" className="font-medium text-foreground">{titles[view]}</li>
          </ol>
        </nav>
        {view === "links" && (
          <SettingsForm section="links" submit="ذخیره تغییرات" className={`${settingsPanel} ${settingsActions}`}>
            <h1 className={`${settingsHeading} mb-3.5`}>{titles[view]}</h1>
            <SettingsField label="مهلت پیش‌فرض لینک پرداخت" name="expiryHours" initial={formatInteger(String(seller.defaultExpiryHours))}
              maxLength={24} inputMode="numeric" dir="rtl" unit="ساعت" />
          </SettingsForm>
        )}
        {view === "notifications" && config && (
          <SettingsForm section="notifications" submit="ذخیره تغییرات" className={`${settingsPanel} ${settingsActions}`}>
            <h1 className={settingsHeading}>{titles[view]}</h1>
            <div className="overflow-hidden rounded-lg border border-border">
              <Table aria-label="اعلان‌های داخل پنل" layout="fixed">
                <TableHeader className="bg-subtle dark:bg-background">
                  <TableRow>
                    <TableHead scope="col">رویداد</TableHead>
                    <TableHead scope="col" align="center" className="w-32 whitespace-normal">اعلان داخل پنل</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {([
                    ["success", "پرداخت موفق", config.notify_success],
                    ["failure", "پرداخت ناموفق", config.notify_failure],
                  ] as const).map(([key, label, checked]) => (
                    <TableRow key={key} className="last:border-b-0">
                      <TableCell><label htmlFor={`notify-${key}`}>{label}</label></TableCell>
                      <TableCell align="center">
                        <Switch id={`notify-${key}`} name={key} defaultChecked={checked} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </SettingsForm>
        )}
        {view === "security" && (
          <div className="mx-auto grid w-full min-w-0 max-w-[720px] gap-5">
            <Card className={settingsPanel}>
              <h1 className={settingsHeading}>{titles[view]}</h1>
              <TwoFactorSettings initiallyEnabled={Boolean(current?.user.twoFactorEnabled)} verifiedEmail={current?.user.twoFactorEmail} />
            </Card>
            <ActiveSessions search={search} ownerId={seller.ownerId} currentId={current?.session.id} inSettings />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="grid min-w-0 max-w-3xl gap-4">
      <h1 className="text-xl font-semibold">{titles[view]}</h1>
      {view === "checkout" && config && <CheckoutSettings key={config.checkout_message} displayName={seller.displayName} message={config.checkout_message} />}
      {view === "team" && <>
        <p className="text-sm text-muted-foreground">مالک کسب‌وکار به لینک‌ها، تراکنش‌ها، تسویه‌ها، گزارش‌ها و تنظیمات همین کسب‌وکار دسترسی دارد.</p>
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <Table aria-label="اعضای کسب‌وکار" stackOnMobile layout="fixed">
            <TableHeader className="bg-subtle dark:bg-background"><TableRow>
              {["نام", "نقش", "وضعیت"].map(label => <TableHead key={label} scope="col" className="h-14">{label}</TableHead>)}
            </TableRow></TableHeader>
            <TableBody><TableRow className="hover:bg-transparent">
              <TableCell label="نام" className="wrap-anywhere whitespace-normal md:h-16">{seller.name}</TableCell>
              <TableCell label="نقش">مالک</TableCell>
              <TableCell label="وضعیت"><Badge variant="soft" color="success">فعال</Badge></TableCell>
            </TableRow></TableBody>
          </Table>
        </div>
        <p className="text-sm text-muted-foreground">دعوت عضو، نقش سفارشی و مدیریت دسترسی اعضای دیگر در مدل تک‌مالکی این نسخه در دسترس نیست.</p>
      </>}
      {view === "fees" && <Card className="gap-3 border-border p-4 shadow-none">
        {demoFinanceEnabled() && <p className="text-sm">کارمزد هر درخواست تسویه آزمایشی {formatInteger(demoSettlementFee)} تومان است.</p>}
        <p className="text-sm text-muted-foreground">تعرفه درگاه و تسویه واقعی در این محیط تعریف نشده است. کارمزد پرداخت در سوابق موجود ثبت نشده است.</p>
      </Card>}
    </div>
  );
}
