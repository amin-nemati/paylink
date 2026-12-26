import Link from "next/link";
import { ArrowRightIcon, ChevronDownIcon, SearchIcon } from "@/components/icons";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { normalizeDigits } from "@/server/payment-rules";
import { supportCategories } from "@/server/support";
import { requireDashboardSeller } from "../session";
import { SupportBreadcrumb } from "./support-breadcrumb";

const articles = [
  ["links", "چطور لینک پرداخت را بفرستم؟", "لینک مبلغ ثابت را بسازید، آدرس عمومی را کپی کنید و از کانال دلخواه ارسال کنید. لینک معتبر تنها یک بار پرداخت می‌شود.", "/dashboard/payment-links", "رفتن به بخش لینک‌های پرداخت"],
  ["transactions", "اگر پرداخت آزمایشی ناموفق شد چه کنم؟", "جزئیات تلاش را در تراکنش‌ها بررسی کنید. اگر لینک هنوز معتبر است، پرداخت را می‌توان دوباره امتحان کرد. رسید برای پرداخت موفق در دسترس است.", "/dashboard/transactions", "رفتن به تراکنش‌ها"],
  ["settlements", "موجودی قابل تسویه چگونه به دست می‌آید؟", "پرداخت‌های موفق پس از کسر استرداد موفق و تسویه‌های رزرو یا تکمیل‌شده، مانده آزمایشی را می‌سازند. وضعیت درخواست را در تاریخچه ببینید.", "/dashboard/settlements", "رفتن به تسویه‌ حساب‌ها"],
  ["account", "از کجا رمز عبور را تغییر دهیم؟", "فرم تغییر رمز عبور در صفحه حساب کاربری در دسترس است.", "/dashboard/account"],
  ["links", "مهلت پرداخت لینک را چطور تعیین کنم؟", "مهلت پرداخت را در فرم ساخت لینک وارد کنید. پس از پایان مهلت، پرداخت جدید برای آن لینک امکان‌پذیر نیست.", "/dashboard/payment-links/new", "رفتن به ساخت لینک پرداخت"],
] as const;
const normalize = (value: string) => normalizeDigits(value).replaceAll("ي", "ی").replaceAll("ك", "ک");

export default async function SupportPage({ searchParams }: PageProps<"/dashboard/support">) {
  const [, search] = await Promise.all([requireDashboardSeller(), searchParams]);
  const q = typeof search.q === "string" ? search.q.trim().slice(0, 120) : "";
  const visible = articles.filter(article => normalize(`${supportCategories[article[0]]} ${article[1]} ${article[2]}`).includes(normalize(q)));

  return (
    <div className="grid gap-[30px] sm:-mx-2">
      <SupportBreadcrumb title="سوالات متداول" />
      <section aria-labelledby="faq-title" className="grid min-w-0 gap-4 rounded-xl border border-input bg-card p-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 id="faq-title" className="font-semibold [&&]:text-lg">سوالات متداول</h1>
          <form action="/dashboard/support" role="search" className="w-full sm:w-[200px]">
            <Input id="help-search" type="search" name="q" aria-label="جست‌وجو در راهنما" placeholder="جستجو"
              defaultValue={q} maxLength={120} className="h-9 bg-transparent shadow-none dark:bg-transparent"
              startContent={<button type="submit" aria-label="جست‌وجو" className="cursor-pointer rounded text-muted-foreground hover:text-foreground">
                <SearchIcon aria-hidden className="size-5!" />
              </button>} />
          </form>
        </header>
        {visible.length ? visible.map(([category, question, answer, href, label], index) => (
          <details key={href} open={index === 0 || undefined} className="group rounded-xl border border-input">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 text-base focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
              <span className="font-medium">{supportCategories[category]} - {question}</span>
              <ChevronDownIcon aria-hidden className="size-5 shrink-0 text-muted-foreground group-open:rotate-180" />
            </summary>
            <div className="-mt-1 grid justify-items-start gap-2 px-4 pb-4">
              <p className="text-[14px] leading-normal text-muted-foreground">{answer}</p>
              <Button asChild variant="flat" color="primary" className="h-10 max-w-full whitespace-normal text-start shadow-none">
                <Link href={href}>{label ?? `رفتن به ${supportCategories[category]}`}<ArrowRightIcon aria-hidden className="rotate-180" /></Link>
              </Button>
            </div>
          </details>
        )) : <p className="text-sm text-muted-foreground">راهنمایی با این عبارت پیدا نشد.</p>}
      </section>
    </div>
  );
}
