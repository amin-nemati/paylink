import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { Pool } from "pg";
import { testDatabaseUrl } from "../scripts/environment.ts";
import { readSms, testPhone } from "./sms-fixture";

test("tickets and account controls work through their normal routes", async ({ page, browser, baseURL }, testInfo) => {
  const phoneNumber = testPhone();
  const password = randomUUID();
  const headers = { origin: baseURL! };
  const db = new Pool({ connectionString: testDatabaseUrl() });
  const { viewport, isMobile, hasTouch } = testInfo.project.use;
  const guest = await browser.newContext({ baseURL, viewport, isMobile, hasTouch });
  try {
    expect((await page.request.post("/api/auth/phone-number/send-otp", { headers, data: { phoneNumber } })).ok()).toBe(true);
    expect((await page.request.post("/api/phone-signup", { headers, data: {
      name: "مالک توسعه", businessName: "فروشگاه آزمایشی", phoneNumber, password, code: await readSms(phoneNumber),
    } })).status()).toBe(204);

    await test.step("Search the help center and follow a persisted ticket", async () => {
      await page.goto("/dashboard/support");
      await page.getByRole("searchbox", { name: "جست‌وجو در راهنما" }).fill("استرداد");
      await page.getByRole("button", { name: "جست‌وجو", exact: true }).click();
      await expect(page.getByRole("link", { name: "رفتن به تسویه‌ حساب‌ها", exact: true })).toBeVisible();
      if (testInfo.project.name === "mobile") await page.getByRole("button", { name: "باز کردن منوی پنل" }).click();
      await page.getByRole("navigation", { name: "منوی پنل" }).getByRole("link", { name: "تیکت‌های من", exact: true }).click();
      await expect(page.getByRole("navigation", { name: "مسیر صفحه" }).locator('[aria-current="page"]')).toHaveText("تیکت‌های من");
      await page.getByRole("link", { name: "ثبت تیکت جدید", exact: true }).click();
      await expect(page).toHaveURL(/\/dashboard\/support\/tickets\/new$/);
      const form = page.locator("form").filter({ has: page.getByRole("button", { name: "ثبت تیکت", exact: true }) });
      if (testInfo.project.name === "mobile") {
        await form.getByRole("button", { name: "دسته تیکت", exact: true }).click();
        await page.getByRole("dialog", { name: "دسته تیکت" }).getByRole("button", { name: "تراکنش‌ها" }).click();
      } else {
        await form.getByRole("combobox", { name: "دسته تیکت" }).click();
        await page.getByRole("option", { name: "تراکنش‌ها" }).click();
      }
      await form.getByLabel("عنوان تیکت").fill("تیکت آزمون دمو");
      await expect(form.getByRole("button", { name: "انتخاب تراکنش" })).toBeVisible();
      await form.getByLabel("توضیحات (اختیاری)").fill("شرح آزمایشی تیکت.");
      await form.getByRole("button", { name: "ثبت تیکت" }).click();
      await expect(page.getByRole("heading", { name: "تیکت آزمون دمو" })).toBeVisible();
      await expect(page.getByRole("button", { name: "ثبت پاسخ آزمایشی" })).toHaveCount(0);
      await page.getByLabel("متن پاسخ").fill("پاسخ پذیرنده.");
      await page.getByRole("button", { name: "ثبت پاسخ", exact: true }).click();
      await expect(page.getByText("پاسخ پذیرنده.", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "بستن تیکت" }).click();
      await page.getByRole("dialog", { name: "بستن تیکت" }).getByRole("button", { name: "تأیید", exact: true }).click();
      await expect(page.getByRole("button", { name: "این تیکت بسته شده است" })).toBeDisabled();
      await page.reload();
      await expect(page.getByText("بسته", { exact: true })).toBeVisible();
      await page.getByRole("link", { name: "بازگشت به تیکت‌ها" }).click();
      await expect(page.getByRole("table", { name: "فهرست تیکت‌ها" }).getByText("تیکت آزمون دمو")).toBeVisible();
    });

    await test.step("Save the owner name and revoke a second session", async () => {
      expect((await guest.request.post("/api/auth/sign-in/phone-number", { headers, data: { phoneNumber, password } })).ok()).toBe(true);
      await page.goto("/dashboard/account");
      const account = page.getByRole("region", { name: "اطلاعات حساب کاربری" });
      await expect(account.getByRole("button", { name: "ذخیره تغییرات" })).toBeDisabled();
      await account.getByLabel("نام و نام خانوادگی صاحب حساب").fill("مالک ویرایش‌شده");
      await account.getByRole("button", { name: "ذخیره تغییرات" }).click();
      await expect(account.getByText("نام صاحب حساب ذخیره شد.")).toBeVisible();
      await page.reload();
      await expect(account.getByLabel("نام و نام خانوادگی صاحب حساب")).toHaveValue("مالک ویرایش‌شده");
      await expect(page.getByRole("button", { name: "خروج از حساب", exact: true })).toHaveCount(0);
      await expect(page.getByRole("table", { name: "نشست‌های فعال" })).toHaveCount(0);
      const passwordForm = page.getByRole("region", { name: "تغییر رمز عبور" });
      const savePassword = passwordForm.getByRole("button", { name: "ذخیره تغییرات" });
      await expect(savePassword).toBeDisabled();
      await passwordForm.getByLabel("رمز عبور فعلی", { exact: true }).fill("test-current-password");
      await passwordForm.getByLabel("رمز عبور جدید", { exact: true }).fill("test-next-password");
      const confirmation = passwordForm.getByLabel("تکرار رمز عبور جدید");
      await confirmation.fill("test-mismatch");
      await savePassword.click();
      await expect(confirmation).toBeFocused();
      await expect(passwordForm.getByRole("alert")).toHaveText("تکرار رمز عبور جدید باید با رمز جدید یکسان باشد.");
      await page.getByRole("link", { name: "بازگشت", exact: true }).click();
      await expect(page).toHaveURL(/\/dashboard$/);
      await page.goto("/dashboard/settings?view=security");
      const sessions = page.getByRole("table", { name: "نشست‌های فعال" });
      await sessions.getByRole("button", { name: "پایان نشست" }).click();
      await page.getByRole("dialog", { name: "پایان نشست" }).getByRole("button", { name: "پایان نشست", exact: true }).click();
      await expect(sessions.getByRole("button", { name: "پایان نشست" })).toHaveCount(0);
      expect((await guest.request.get("/dashboard/account", { maxRedirects: 0 })).status()).toBe(307);
      await expect(sessions.getByText("نشست فعلی", { exact: true })).toBeVisible();
    });
  } finally {
    await guest.close();
    try { await db.query('DELETE FROM "user" WHERE "phoneNumber" = $1', [phoneNumber]); }
    finally { await db.end(); }
  }
});
