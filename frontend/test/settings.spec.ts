import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { Pool } from "pg";
import { testDatabaseUrl } from "../scripts/environment.ts";
import { readSms, testPhone } from "./sms-fixture";

test("settings persist into checkout, bank destinations and panel notifications", async ({ page, browser, baseURL }, testInfo) => {
  const phoneNumber = testPhone();
  const headers = { origin: baseURL! };
  const db = new Pool({ connectionString: testDatabaseUrl() });
  const checkout = await browser.newPage({ viewport: testInfo.project.use.viewport });
  const path = "/dashboard/settings";
  const mobile = testInfo.project.name === "mobile";
  async function save() {
    const saveButton = page.getByRole("button", { name: "ذخیره تغییرات", exact: true });
    await saveButton.click();
    await expect(page.getByRole("status").filter({ hasText: "تنظیمات ذخیره شد." })).toBeVisible();
    await expect(saveButton).toBeDisabled();
  }
  try {
    expect((await page.request.post("/api/auth/phone-number/send-otp", { headers, data: { phoneNumber } })).ok()).toBe(true);
    expect((await page.request.post("/api/phone-signup", { headers, data: {
      name: "مالک تنظیمات", businessName: "فروشگاه ثبت‌شده", phoneNumber,
      password: randomUUID(), code: await readSms(phoneNumber),
    } })).status()).toBe(204);

    await page.goto(path);
    const businessName = page.getByLabel("نام کسب‌وکار", { exact: true });
    const saveProfile = page.getByRole("button", { name: "ذخیره تغییرات", exact: true });
    await expect(saveProfile).toBeDisabled();
    await expect(page.getByLabel("شماره تماس", { exact: true })).toHaveAttribute("readonly", "");
    await expect(page.getByText("تأیید شده", { exact: true })).toHaveCount(0);
    await expect(page.getByLabel("توضیحات (اختیاری)")).toHaveCount(0);
    await businessName.fill("نام موقت");
    await expect(saveProfile).toBeEnabled();
    await businessName.fill("فروشگاه ثبت‌شده");
    await expect(saveProfile).toBeDisabled();
    await businessName.fill("نام ذخیره‌نشده");
    await expect(saveProfile).toBeEnabled();
    await page.getByRole("button", { name: "انصراف", exact: true }).click();
    await expect(businessName).toHaveValue("فروشگاه ثبت‌شده");
    await expect(saveProfile).toBeDisabled();
    await businessName.fill("فروشگاه تغییرکرده");
    await expect(page.getByText("تغییرات ذخیره نشده‌اند.")).toHaveCount(0);
    await saveProfile.click();
    await expect(page.getByRole("status").filter({ hasText: "تنظیمات ذخیره شد." })).toBeVisible();
    await expect(saveProfile).toBeDisabled();
    await page.reload();
    await expect(businessName).toHaveValue("فروشگاه تغییرکرده");

    if (mobile) await page.getByRole("button", { name: "باز کردن منوی پنل" }).click();
    await page.getByRole("link", { name: "تنظیمات لینک پرداخت", exact: true }).click();
    await expect(page.getByRole("navigation", { name: "مسیر صفحه" }).locator('[aria-current="page"]')).toHaveText("تنظیمات لینک پرداخت");
    await page.getByLabel("مهلت پیش‌فرض لینک پرداخت").fill("۲۴");
    await save();
    await page.getByLabel("مهلت پیش‌فرض لینک پرداخت").fill("۴۸");
    await expect(page.getByRole("button", { name: "ذخیره تغییرات", exact: true })).toBeEnabled();
    await page.getByLabel("مهلت پیش‌فرض لینک پرداخت").fill("۲۴");
    await save();
    await page.goto(`${path}?view=checkout`);
    await page.getByLabel("پیام کوتاه صفحه پرداخت").fill("پیام دمو برای مشتری");
    await expect(page.getByRole("paragraph").filter({ hasText: "پیام دمو برای مشتری" })).toBeVisible();
    await page.getByRole("button", { name: "ذخیره تنظیمات", exact: true }).click();
    await expect(page.getByRole("button", { name: "بازنشانی پیام" })).toBeVisible();

    await page.goto(`${path}?view=notifications`);
    await expect(page.getByRole("table", { name: "اعلان‌های داخل پنل" })).toBeVisible();
    await page.getByRole("switch", { name: "پرداخت موفق" }).uncheck();
    await page.getByRole("switch", { name: "پرداخت ناموفق" }).check();
    await expect(page.getByText("تغییرات ذخیره نشده‌اند.")).toHaveCount(0);
    await save();
    await page.reload();
    await expect(page.getByRole("switch", { name: "پرداخت موفق" })).not.toBeChecked();
    await expect(page.getByRole("switch", { name: "پرداخت ناموفق" })).toBeChecked();

    await page.goto(`${path}?view=security`);
    await expect(page.getByRole("navigation", { name: "مسیر صفحه" }).locator('[aria-current="page"]')).toHaveText("امنیت");
    await page.getByRole("switch", { name: "تأیید دومرحله‌ای", exact: true }).click();
    const twoFactor = page.getByRole("dialog", { name: "فعالسازی تایید دو مرحله‌ای", exact: true });
    await expect(twoFactor.getByLabel("آدرس ایمیل", { exact: true })).toBeVisible();
    await expect(twoFactor.locator("input")).toHaveCount(1);
    await expect(twoFactor).toHaveAttribute("data-slot", mobile ? "sheet-content" : "dialog-content");
    await twoFactor.getByRole("button", { name: "بستن", exact: true }).click();
    await expect(page.getByRole("region", { name: "نشست‌های فعال" }).getByLabel("جست‌وجو")).toHaveCount(0);
    await expect(page.getByRole("table", { name: "نشست‌های فعال" }).getByText("نشست فعلی", { exact: true })).toBeVisible();

    await page.goto(`${path}?view=bank`);
    const addAccount = page.getByRole("button", { name: "افزودن حساب بانکی", exact: true });
    await addAccount.click();
    const bankDialog = page.getByRole("dialog", { name: "افزودن حساب بانکی" });
    await expect(bankDialog).toHaveAttribute("data-slot", mobile ? "sheet-content" : "dialog-content");
    if (mobile) {
      const footer = bankDialog.locator('[data-slot="dialog-footer"]');
      await expect(footer).toHaveCSS("column-gap", "8px");
      await expect(footer.getByRole("button")).toHaveCount(2);
      expect(await footer.evaluate(element => {
        const [cancel, save] = [...element.querySelectorAll("button")].map(button => button.getBoundingClientRect());
        return cancel.top === save.top && Math.abs(cancel.width + save.width + 8 - element.getBoundingClientRect().width) < 1;
      })).toBe(true);
    }
    const cardField = bankDialog.getByLabel("شماره کارت بانکی", { exact: true });
    await expect(cardField).toHaveValue("");
    await expect(cardField).not.toHaveAttribute("placeholder");
    await expect(bankDialog).toHaveCSS("box-shadow", "none");
    await expect(bankDialog.locator("[data-slot=input-root]")).toHaveCSS("box-shadow", "none");
    await expect(bankDialog.getByRole("button", { name: "انصراف" })).toHaveCSS("box-shadow", "none");
    await bankDialog.screenshot({ path: testInfo.outputPath("bank-modal-card.png"), animations: "disabled" });
    const registerBank = bankDialog.getByRole("button", { name: "ثبت حساب", exact: true });
    await expect(cardField).not.toHaveAttribute("name");
    await page.route("**/logos/017.svg", route => route.abort());
    await cardField.fill("۶۰۳۷");
    await expect(bankDialog.getByRole("alert")).toHaveCount(0);
    await expect(bankDialog.getByText("بانک شناسایی نشد.")).toHaveCount(0);
    await cardField.fill("۶۰۳۷۹۹");
    await expect(bankDialog.locator("svg").and(bankDialog.getByRole("img", { name: "بانک ملی ایران" }))).toBeVisible();
    await expect(bankDialog.getByText("بانک ملی ایران", { exact: true })).toHaveCount(0);
    await cardField.fill("610433");
    const mellatLogo = bankDialog.locator('img[src$="/logos/012.svg"]');
    await expect(mellatLogo).toBeVisible();
    await expect.poll(() => mellatLogo.evaluate(logo => (logo as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect(bankDialog.getByText("بانک ملی ایران")).toHaveCount(0);
    await expect(bankDialog.getByText("بانک ملت", { exact: true })).toHaveCount(0);
    await bankDialog.screenshot({ path: testInfo.outputPath("bank-card-detected.png"), animations: "disabled" });
    await cardField.fill("123456");
    await expect(registerBank).toBeDisabled();
    await cardField.fill("6219860000000002");
    await expect(bankDialog.getByRole("alert")).toHaveText("شماره کارت معتبر نیست.");
    await expect(registerBank).toBeDisabled();
    await cardField.fill("۶۲۱۹-۸۶۰۰ ۰۰۰۰ ۱۱۱۶");
    await expect(bankDialog.getByText(/فقط برای کارت‌های نمونه/)).toHaveCount(0);
    await expect(registerBank).toBeEnabled();
    await registerBank.click();
    const accounts = page.getByRole("table", { name: "حساب‌های بانکی" });
    const samanRow = accounts.getByRole("row").filter({ hasText: "بانک سامان" });
    await expect(samanRow.getByText("بانک سامان", { exact: true })).toBeVisible();
    await expect(samanRow.locator('img[src$="/logos/056.svg"]')).toBeVisible();
    await expect(samanRow.getByText(/^IR\d{24}$/)).toBeVisible();
    await expect(samanRow.getByText("آزمایشی", { exact: true })).toHaveCount(0);
    await expect(page.getByText("شماره حساب جدید با موفقیت اضافه شد.", { exact: true })).toBeVisible();
    await addAccount.click();
    await page.getByLabel("شماره شبا", { exact: true }).check();
    const shebaField = bankDialog.getByLabel("شماره شبای بانکی", { exact: true });
    await expect(shebaField).toHaveValue("");
    await expect(shebaField).not.toHaveAttribute("placeholder");
    await expect(bankDialog.getByText("IR", { exact: true })).toBeVisible();
    await expect(bankDialog.getByText("شماره شبای آزمایشی را وارد کنید.")).toHaveCount(0);
    await bankDialog.screenshot({ path: testInfo.outputPath("bank-modal-sheba.png"), animations: "disabled" });
    await shebaField.fill("IR۱۲-۰۵۶");
    await expect(bankDialog.locator('img[src$="/logos/056.svg"]')).toBeVisible();
    await expect(bankDialog.getByRole("alert")).toHaveCount(0);
    await bankDialog.screenshot({ path: testInfo.outputPath("bank-sheba-detected.png"), animations: "disabled" });
    const accountBody = "012" + "42".padStart(19, "0");
    const checksum = String(BigInt(98) - BigInt(`${accountBody}182700`) % BigInt(97)).padStart(2, "0");
    const sheba = `IR${checksum}${accountBody}`;
    await shebaField.fill(`${sheba.slice(0, -1)}9`);
    await expect(bankDialog.getByRole("alert")).toHaveText("شماره شبا معتبر نیست.");
    await expect(registerBank).toBeDisabled();
    await shebaField.fill(sheba);
    await page.getByRole("button", { name: "ثبت حساب", exact: true }).click();
    await expect(accounts.getByText("IR••••0042", { exact: true })).toBeVisible();
    await expect(accounts.getByText(sheba)).toHaveCount(0);
    const shebaRow = accounts.getByRole("row").filter({ hasText: "IR••••0042" });
    await expect(shebaRow.getByText("بانک ملت", { exact: true })).toBeVisible();
    await expect(shebaRow.locator('img[src$="/logos/012.svg"]')).toBeVisible();
    await expect(shebaRow.getByText("در انتظار تأیید", { exact: true })).toBeVisible();
    await shebaRow.getByRole("button", { name: "تأیید حساب", exact: true }).click();
    await expect(shebaRow.getByText("تأیید شده", { exact: true })).toBeVisible();
    await expect(shebaRow.getByRole("button", { name: "انتخاب پیش‌فرض" })).toHaveCount(0);
    await expect(accounts.getByText("پیش‌فرض", { exact: true })).toHaveCount(0);
    if (mobile) {
      await expect(addAccount.getByText("افزودن حساب بانکی")).toBeHidden();
      expect(await shebaRow.getByRole("cell").evaluateAll(cells => {
        const [bank, iban, status, date, actions] = cells.map(cell => cell.getBoundingClientRect());
        return Math.abs(bank.top - actions.top) < 8 && bank.bottom <= iban.top &&
          iban.bottom <= status.top && status.top === date.top;
      })).toBe(true);
      await page.getByRole("button", { name: "وضعیت", exact: true }).click();
      const filters = page.getByRole("dialog", { name: "فیلترها" });
      await expect(filters.getByRole("group", { name: "مرتب‌سازی" })).toBeVisible();
      await filters.getByRole("button", { name: "تأیید شده", exact: true }).click();
      await filters.getByRole("button", { name: "بستن", exact: true }).click();
    } else {
      await page.getByRole("combobox", { name: "وضعیت", exact: true }).click();
      await expect(page.getByRole("option")).toHaveCount(3);
      await page.getByRole("option", { name: "تأیید شده", exact: true }).click();
    }
    await expect(accounts.getByText("بانک سامان", { exact: true })).toHaveCount(0);
    await expect(shebaRow.getByText("تأیید شده", { exact: true })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width);
    await page.screenshot({ path: testInfo.outputPath("bank-settings.png"), fullPage: true });

    await page.goto("/dashboard/payment-links/new");
    await expect(page.getByLabel("مهلت پرداخت (ساعت)")).toHaveValue("۲۴");
    await page.getByLabel("عنوان لینک").fill("لینک تنظیمات");
    await page.getByLabel("مبلغ (تومان)").fill("۵۰۰");
    await page.getByRole("button", { name: "ساخت لینک پرداخت" }).click();
    const publicLink = await page.getByLabel("لینک پرداخت", { exact: true }).inputValue();
    await checkout.goto(publicLink);
    await expect(checkout.getByText("پیام دمو برای مشتری", { exact: true })).toBeVisible();
    await expect(checkout.getByText("فروشگاه تغییرکرده", { exact: true })).toBeVisible();

    await page.goto(`${path}?view=checkout`);
    await page.getByRole("button", { name: "بازنشانی پیام" }).click();
    await page.getByRole("button", { name: "تأیید بازنشانی" }).click();
    await expect(page.getByLabel("پیام کوتاه صفحه پرداخت")).toHaveValue("");
    await checkout.reload();
    await expect(checkout.getByText("پیام دمو برای مشتری")).toHaveCount(0);
    for (const scenario of ["failure", "success"]) {
      await checkout.goto(publicLink);
      await checkout.getByLabel("سناریوی آزمایشی").selectOption(scenario);
      await checkout.getByRole("button", { name: "شروع پرداخت آزمایشی" }).click();
      await checkout.getByRole("button", { name: "ثبت نتیجه آزمایشی" }).click();
    }
    await expect(checkout.getByRole("heading", { name: "پرداخت آزمایشی موفق" })).toBeVisible();
    await db.query(`UPDATE payment_attempt a SET finished_at = now() - interval '24 hours'
      FROM payment_link l JOIN business b ON b.id = l.business_id JOIN "user" u ON u.id = b.owner_id
      WHERE a.link_id = l.id AND a.state = 'success' AND u."phoneNumber" = $1`, [phoneNumber]);
    await page.goto("/dashboard/settlements");
    await page.getByRole("button", { name: "درخواست تسویه حساب" }).click();
    await expect(page.getByRole("dialog").getByRole("combobox", { name: "حساب بانکی مقصد" })).toContainText("بانک ملت · ۰۰۴۲");
    await page.getByRole("button", { name: "انصراف" }).click();
    await page.getByRole("button", { name: "اعلان‌ها", exact: true }).click();
    const panel = page.getByRole(mobile ? "dialog" : "region", { name: "اعلان‌ها", exact: true });
    await expect(panel.getByText("پرداخت ناموفق", { exact: true })).toBeVisible();
    await expect(panel.getByText("پرداخت موفق", { exact: true })).toHaveCount(0);
  } finally {
    await checkout.close();
    try { await db.query('DELETE FROM "user" WHERE "phoneNumber" = $1', [phoneNumber]); }
    finally { await db.end(); }
  }
});
