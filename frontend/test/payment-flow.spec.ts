import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { Pool } from "pg";
import { testDatabaseUrl } from "../scripts/environment.ts";

const startPayment = "شروع پرداخت آزمایشی";
const settlePayment = "ثبت نتیجهٔ آزمایشی";

async function checkLayout(page: Page) {
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "fa");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width);
}

async function openMenu(page: Page, name: string) {
  const menuButton = page.getByRole("button", { name: "باز کردن منوی پنل" });
  if (await menuButton.isVisible()) await menuButton.click();
  await page.getByRole("navigation", { name: "منوی پنل" }).getByRole("link", { name, exact: true }).click();
}

async function createLink(page: Page, title: string) {
  await page.getByRole("link", { name: "ساخت لینک پرداخت" }).click();
  await page.getByLabel("عنوان لینک").fill(title);
  const amount = page.getByLabel("مبلغ (تومان)");
  await amount.fill("۱۲۳٬۰۰۰");
  await page.getByRole("button", { name: "ساخت لینک پرداخت" }).click();
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "پیش‌نمایش مشتری" })).toBeVisible();
  return page.getByLabel("آدرس عمومی").inputValue();
}

async function confirmChange(page: Page, name: string) {
  await page.getByRole("button", { name, exact: true }).click();
  const dialog = page.getByRole("dialog", { name });
  await expect(dialog.getByRole("button", { name: "انصراف" })).toBeFocused();
  await dialog.getByRole("button", { name: "تأیید" }).click();
  await expect(dialog).toBeHidden();
}

test("seller shares a one-time link and follows up on its payment", async ({ page, browser, baseURL }, testInfo) => {
  const email = `e2e-${randomUUID()}@paylink.test`;
  const password = randomUUID();
  const db = new Pool({ connectionString: testDatabaseUrl() });
  const guest = await browser.newContext({
    baseURL,
    viewport: testInfo.project.use.viewport,
    isMobile: testInfo.project.use.isMobile,
    hasTouch: testInfo.project.use.hasTouch,
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const checkout = await guest.newPage();

  try {
    await test.step("Sign up, validate input, and navigate with the keyboard", async () => {
      await page.goto("/login");
      await page.getByRole("link", { name: "ثبت‌نام" }).click();
      await expect(page.getByRole("heading", { name: "ثبت‌نام" })).toBeVisible();
      await checkLayout(page);
      await page.getByRole("button", { name: "ساخت حساب" }).click();
      const owner = page.getByLabel("نام صاحب حساب");
      await expect(owner).toBeFocused();
      await expect(owner).toHaveAttribute("aria-invalid", "true");
      await owner.press("Tab");
      await expect(page.getByLabel("نام کسب‌وکار")).toBeFocused();
      await owner.fill("فروشندهٔ آزمون");
      await page.getByLabel("نام کسب‌وکار").fill("فروشگاه آزمون");
      await page.getByLabel("ایمیل").fill(email);
      await page.getByLabel("رمز عبور").fill(password);
      await page.getByRole("button", { name: "ساخت حساب" }).click();
      await expect(page.getByRole("heading", { name: "خانه", exact: true })).toBeVisible();
      await expect(page.getByText("هنوز تراکنشی ثبت نشده است.")).toBeVisible();
      await checkLayout(page);
      await page.screenshot({ path: testInfo.outputPath("dashboard.png") });
      await page.keyboard.press("Tab");
      const skip = page.getByRole("link", { name: "رفتن به محتوای اصلی" });
      await expect(skip).toBeFocused();
      await expect(skip).toHaveCSS("outline-style", "solid");
      await page.keyboard.press("Enter");
      await expect(page.getByRole("main")).toBeFocused();

      const menu = page.getByRole("button", { name: "باز کردن منوی پنل" });
      if (await menu.isVisible()) {
        await menu.focus();
        await menu.press("Enter");
        const dialog = page.getByRole("dialog", { name: "منوی پنل" });
        await expect(dialog).toBeVisible();
        await expect(dialog.getByRole("button", { name: "بستن منوی پنل" })).toBeFocused();
        await page.keyboard.press("Shift+Tab");
        await expect(dialog.getByRole("link", { name: "حساب کاربری" })).toBeFocused();
        await page.keyboard.press("Tab");
        await expect(dialog.getByRole("button", { name: "بستن منوی پنل" })).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        await expect(menu).toBeFocused();
      }
    });

    const title = "سفارش آزمون پرداخت";
    let publicUrl: string;
    let sellerUrl: string;
    let receiptUrl: string;
    await test.step("Create and copy a link, then pay as a guest after failure and abandonment", async () => {
      publicUrl = await createLink(page, title);
      sellerUrl = page.url();
      await checkLayout(page);
      await page.getByRole("button", { name: "کپی لینک" }).click();
      await expect(page.getByText("کپی شد.")).toBeVisible();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(publicUrl);

      await checkout.goto(publicUrl);
      await expect(checkout.getByText("پرداخت آزمایشی", { exact: true })).toBeVisible();
      await expect(checkout.getByText("فروشگاه آزمون", { exact: true })).toBeVisible();
      await expect(checkout.getByText("۱۲۳٬۰۰۰", { exact: true })).toBeVisible();
      await expect(checkout.getByText("تومان", { exact: true })).toBeVisible();
      await checkLayout(checkout);
      await checkout.screenshot({ path: testInfo.outputPath("checkout.png") });
      for (const [scenario, submit, outcome] of [
        ["failure", settlePayment, "پرداخت آزمایشی ناموفق بود."],
        ["abandon", "رها کردن پرداخت", "این تلاش رها شده است."],
      ]) {
        await checkout.getByLabel("سناریوی آزمایشی").selectOption(scenario);
        await checkout.getByRole("button", { name: startPayment }).click();
        await checkout.getByRole("button", { name: submit }).click();
        await expect(checkout.getByRole("status")).toHaveText(outcome);
        await checkout.getByRole("link", { name: "بازگشت به لینک پرداخت" }).click();
      }
      await checkout.getByLabel("سناریوی آزمایشی").selectOption("success");
      await checkout.getByRole("button", { name: startPayment }).click();
      await expect(checkout.getByRole("heading", { name: "درگاه پرداخت آزمایشی" })).toBeVisible();
      const attemptUrl = checkout.url();
      await checkout.getByRole("button", { name: settlePayment }).click();
      await expect(checkout.getByRole("heading", { name: "پرداخت آزمایشی موفق" })).toBeVisible();
      await checkLayout(checkout);
      receiptUrl = checkout.url();
      const code = await checkout.getByLabel("کد رهگیری").inputValue();
      expect(code).not.toBe("");
      await checkout.getByRole("button", { name: "کپی کد رهگیری" }).click();
      await expect(checkout.getByText("کپی شد.")).toBeVisible();
      expect(await checkout.evaluate(() => navigator.clipboard.readText())).toBe(code);
      await checkout.goto(attemptUrl);
      await expect(checkout).toHaveURL(receiptUrl);
      await checkout.goto(publicUrl);
      await expect(checkout.getByText("این لینک قبلاً پرداخت شده است.")).toBeVisible();
      await expect(checkout.getByRole("button", { name: startPayment })).toHaveCount(0);
    });

    await test.step("Filter transactions by status and Tehran date, then archive the paid link", async () => {
      await openMenu(page, "تراکنش‌ها");
      await expect(page.getByRole("heading", { name: "تراکنش‌ها" })).toBeVisible();
      await expect(page.getByRole("row")).toHaveCount(4);
      await expect(page.getByRole("cell", { name: "۱۲۳٬۰۰۰ تومان", exact: true })).toHaveCount(3);
      await checkLayout(page);
      const today = new Intl.DateTimeFormat("fa-IR", {
        timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit",
      }).format();
      await page.getByLabel("از تاریخ (شمسی)").fill(today);
      await page.getByLabel("تا تاریخ (شمسی)").fill(today);
      for (const [status, label] of [["failure", "ناموفق"], ["abandoned", "رهاشده"], ["success", "موفق"]]) {
        await page.getByLabel("وضعیت", { exact: true }).selectOption(status);
        await page.getByRole("button", { name: "اعمال فیلتر" }).click();
        await expect(page.getByRole("row")).toHaveCount(2);
        await expect(page.getByRole("cell", { name: label, exact: true })).toBeVisible();
      }
      await page.getByRole("link", { name: title }).click();
      await expect(page.getByRole("heading", { name: "جزئیات تراکنش" })).toBeVisible();
      await checkLayout(page);
      await expect(page.getByRole("link", { name: "مشاهدهٔ رسید" })).toHaveAttribute("href", new URL(receiptUrl).pathname);
      await page.getByRole("link", { name: title }).click();
      await expect(page).toHaveURL(sellerUrl);
      await confirmChange(page, "بایگانی لینک");
      await openMenu(page, "لینک‌های پرداخت");
      await page.getByLabel("جست‌وجوی عنوان").fill(title);
      await page.getByLabel("بایگانی").selectOption("archived");
      await page.getByRole("button", { name: "اعمال فیلتر" }).click();
      await expect(page.getByRole("cell", { name: "۱۲۳٬۰۰۰ تومان", exact: true })).toBeVisible();
      await page.getByRole("link", { name: title }).click();
      await expect(page).toHaveURL(sellerUrl);
      await expect(page.getByText("بایگانی‌شده", { exact: true })).toBeVisible();
      await expect(page.getByRole("link", { name: "مشاهدهٔ رسید" })).toHaveAttribute("href", new URL(receiptUrl).pathname);
    });

    await test.step("Block cancelled, expired, and invalid links", async () => {
      await openMenu(page, "لینک‌های پرداخت");
      const cancelled = await createLink(page, "آزمون لغو");
      await page.getByRole("button", { name: "لغو لینک", exact: true }).click();
      await page.keyboard.press("Escape");
      await expect(page.getByText("در انتظار پرداخت", { exact: true }).first()).toBeVisible();
      await confirmChange(page, "لغو لینک");
      await checkout.goto(cancelled);
      await expect(checkout.getByText("فروشنده این لینک را لغو کرده است.")).toBeVisible();
      await expect(checkout.getByRole("button", { name: startPayment })).toHaveCount(0);

      await openMenu(page, "لینک‌های پرداخت");
      const expired = await createLink(page, "آزمون انقضا");
      await checkout.goto(expired);
      await checkout.getByRole("button", { name: startPayment }).click();
      await expect(checkout.getByRole("button", { name: settlePayment })).toBeVisible();
      // The form accepts whole hours. Expire this test link server-side without waiting an hour.
      const result = await db.query(
        "UPDATE payment_link SET created_at = now() - interval '1 hour', expires_at = now() WHERE token = $1",
        [new URL(expired).pathname.split("/").pop()],
      );
      expect(result.rowCount).toBe(1);
      await checkout.getByRole("button", { name: settlePayment }).click();
      await expect(checkout.getByRole("status")).toHaveText("این تلاش رها شده است.");
      await checkout.getByRole("link", { name: "بازگشت به لینک پرداخت" }).click();
      await expect(checkout.getByText("مهلت پرداخت این لینک به پایان رسیده است.")).toBeVisible();
      await expect(checkout.getByRole("button", { name: startPayment })).toHaveCount(0);
      await checkout.goto("/pay/invalid-test-token");
      await expect(checkout.getByRole("heading", { name: "لینک معتبر نیست." })).toBeVisible();
      await expect(checkout.getByRole("button", { name: startPayment })).toHaveCount(0);
    });

    await test.step("Sign out, verify protection, and sign in again", async () => {
      await openMenu(page, "حساب کاربری");
      await checkLayout(page);
      await page.getByRole("button", { name: "خروج از حساب", exact: true }).click();
      await expect(page).toHaveURL(/\/login$/);
      await page.goto("/dashboard");
      await expect(page).toHaveURL(/\/login$/);
      await page.getByLabel("ایمیل").fill(email);
      await page.getByLabel("رمز عبور").fill(password);
      await page.getByRole("button", { name: "ورود به پنل" }).click();
      await expect(page.getByRole("heading", { name: "خانه", exact: true })).toBeVisible();
      await expect(page.getByRole("link", { name: title, exact: true })).toHaveCount(3);
    });
  } finally {
    await guest.close();
    try {
      await db.query('DELETE FROM "user" WHERE email = $1', [email]);
    } finally {
      await db.end();
    }
  }
});
