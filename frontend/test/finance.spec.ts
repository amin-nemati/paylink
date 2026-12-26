import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { Pool } from "pg";
import { testDatabaseUrl } from "../scripts/environment.ts";
import { readSms, testPhone } from "./sms-fixture";

test("a successful test payment funds only simulated, explicit settlements", async ({ page, browser, baseURL }, testInfo) => {
  const phoneNumber = testPhone();
  const headers = { origin: baseURL! };
  const db = new Pool({ connectionString: testDatabaseUrl() });
  const checkout = await browser.newPage({ viewport: testInfo.project.use.viewport });
  try {
    expect((await page.request.post("/api/auth/phone-number/send-otp", { headers, data: { phoneNumber } })).ok()).toBe(true);
    const signup = await page.request.post("/api/phone-signup", { headers, data: {
      name: "فروشنده آزمایشی", businessName: "فروشگاه آزمایشی", phoneNumber,
      password: randomUUID(), code: await readSms(phoneNumber),
    } });
    expect(signup.status()).toBe(204);

    await page.goto("/dashboard/payment-links/new");
    await page.getByLabel("عنوان لینک").fill("پرداخت کارگاه");
    await page.getByLabel("مبلغ (تومان)").fill("۱۲۰۰");
    await page.getByRole("button", { name: "ساخت لینک پرداخت" }).click();
    await expect(page.getByRole("region", { name: "جزئیات لینک پرداخت" }).getByText("پرداخت کارگاه", { exact: true })).toBeVisible();
    await checkout.goto(await page.getByLabel("لینک پرداخت", { exact: true }).inputValue());
    await checkout.getByLabel("سناریوی آزمایشی").selectOption("success");
    await checkout.getByRole("button", { name: "شروع پرداخت آزمایشی" }).click();
    await checkout.getByRole("button", { name: "ثبت نتیجه آزمایشی" }).click();
    await expect(checkout.getByRole("heading", { name: "پرداخت آزمایشی موفق" })).toBeVisible();

    await page.goto("/dashboard/settlements");
    const dateFilter = page.getByRole("button", { name: /بازه تاریخ تسویه‌حساب‌ها/ });
    const dateChevron = dateFilter.locator(".dropdown-chevron");
    if (testInfo.project.name === "desktop") {
      await expect(dateChevron).toHaveCSS("rotate", "none");
      await dateFilter.click();
      await expect(dateChevron).toHaveCSS("rotate", "180deg");
      await dateFilter.click();
      await expect(dateChevron).toHaveCSS("rotate", "none");
    }
    const request = page.getByRole("button", { name: "درخواست تسویه حساب" });
    await request.click();
    const confirmation = page.getByRole("dialog", { name: "درخواست تسویه حساب" });
    await expect(confirmation).toContainText("۱٬۲۰۰ تومان");
    const amount = confirmation.getByLabel("مبلغ تسویه", { exact: true });
    await expect(amount).toHaveValue("");
    await amount.focus();
    await expect(amount).toHaveCSS("outline-style", "none");
    const destination = confirmation.getByRole("combobox", { name: "حساب بانکی مقصد" });
    await destination.press("ArrowDown");
    const account = page.getByRole("listbox").getByRole("option", { selected: true });
    await expect(account).toContainText("حساب تأییدشده آزمایشی");
    await expect(destination.locator(".dropdown-chevron")).toHaveCSS("rotate", "180deg");
    await account.press("Escape");
    await expect(destination).toBeFocused();
    await expect(confirmation).toBeVisible();
    await expect(destination.locator(".dropdown-chevron")).toHaveCSS("rotate", "none");
    await destination.press("ArrowDown");
    await account.press("Tab");
    await expect(destination).toHaveAttribute("aria-expanded", "false");
    await expect(confirmation.getByRole("button", { name: "انصراف" })).toBeFocused();
    await destination.click();
    await account.click();
    await expect(destination).toHaveAttribute("aria-expanded", "false");
    const cancel = confirmation.getByRole("button", { name: "انصراف" });
    await expect(cancel).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(cancel).toHaveCSS("box-shadow", /^(?:none|rgba\(0, 0, 0, 0\) 0px 0px 0px 0px(?:, rgba\(0, 0, 0, 0\) 0px 0px 0px 0px)*)$/);
    await confirmation.getByRole("button", { name: "انتخاب کل مبلغ" }).click();
    await expect(amount).toHaveValue("۱٬۲۰۰");
    const submit = confirmation.getByRole("button", { name: "ثبت درخواست" });
    await amount.fill("۱۲۰۱");
    await submit.click();
    await expect(confirmation.getByRole("alert")).toHaveText("مبلغ درخواست از موجودی قابل تسویه بیشتر است.");
    await expect(amount).toHaveValue("۱۲۰۱");
    await amount.fill("۶۰۰");
    await submit.click();
    await expect(page.getByRole("heading", { name: "رسید درخواست تسویه" })).toBeVisible();
    await expect(page.getByText("۶۰۰ تومان", { exact: true })).toBeVisible();
    await expect(page.getByText("در انتظار", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "شبیه‌سازی موفق", exact: true }).click();
    await expect(page.getByText("موفق", { exact: true })).toBeVisible();
    const receiptResponse = await page.request.get(await page.getByRole("link", { name: "ذخیره رسید" }).getAttribute("href") ?? "");
    expect(receiptResponse.ok()).toBe(true);
    expect(receiptResponse.headers()["content-type"]).toContain("application/pdf");
    await page.getByRole("link", { name: "بازگشت به تسویه‌حساب‌ها" }).click();
    const table = page.getByRole("table", { name: "فهرست تسویه‌ها" });
    await expect(table.locator("tbody tr")).toHaveCount(1);
    await request.click();
    await confirmation.getByRole("button", { name: "انتخاب کل مبلغ" }).click();
    await expect(amount).toHaveValue("۶۰۰");
    await submit.click();
    await expect(page.getByRole("heading", { name: "رسید درخواست تسویه" })).toBeVisible();
    await page.getByRole("link", { name: "بازگشت به تسویه‌حساب‌ها" }).click();
    await expect(table.locator("tbody tr")).toHaveCount(2);
    await expect(table.locator("thead th").first()).toHaveText("شناسه");
    await expect(table.locator("tbody tr td:first-child bdi")).toHaveText(["۱۰۰۱", "۱۰۰۰"]);
    await expect(request).toBeDisabled();
    await expect(page.getByText(/درخواست بعدی را فردا ثبت کنید/)).toHaveCount(0);
    await expect(page.getByText("فیلترهای پیشرفته", { exact: true })).toHaveCount(0);
    await expect(table.getByText("ناموفق", { exact: true })).toHaveCount(0);
    const mobile = testInfo.project.name === "mobile";
    await page.getByRole("button", { name: mobile ? "دریافت خروجی" : "دانلود خروجی", exact: true }).click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: mobile ? "دانلود PDF" : "نسخه PDF", exact: true }).click(),
    ]);
    expect(download.suggestedFilename()).toBe("paylink-settlements.pdf");
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width);
    await page.screenshot({ path: testInfo.outputPath("settlements.png"), fullPage: true });
  } finally {
    await checkout.close();
    try { await db.query('DELETE FROM "user" WHERE "phoneNumber" = $1', [phoneNumber]); }
    finally { await db.end(); }
  }
});
