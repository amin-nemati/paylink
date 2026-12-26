import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import ExcelJS from "exceljs";
import { Pool } from "pg";
import { testDatabaseUrl } from "../scripts/environment.ts";
import { readSms, testPhone } from "./sms-fixture";

test("reports open from the sidebar and download the complete filtered dataset", async ({ page, browser, baseURL }, testInfo) => {
  const phoneNumber = testPhone();
  const headers = { origin: baseURL! };
  const db = new Pool({ connectionString: testDatabaseUrl() });
  const guest = await browser.newContext();
  try {
    expect((await guest.request.get(`${baseURL}/dashboard/reports/links/export?format=csv`)).status()).toBe(401);
    expect((await page.request.post("/api/auth/phone-number/send-otp", { headers, data: { phoneNumber } })).ok()).toBe(true);
    expect((await page.request.post("/api/phone-signup", { headers, data: {
      name: "فروشنده گزارش", businessName: "فروشگاه گزارش", phoneNumber,
      password: randomUUID(), code: await readSms(phoneNumber),
    } })).status()).toBe(204);
    await db.query(
      `INSERT INTO payment_link (business_id, token, title, amount_toman, expires_at)
       SELECT b.id, gen_random_uuid()::text, '=لینک نمونه گزارش ' || n, 300, now() + interval '1 day'
       FROM business b JOIN "user" u ON u.id = b.owner_id CROSS JOIN generate_series(1, 11) n
       WHERE u."phoneNumber" = $1`, [phoneNumber],
    );
    await page.goto("/dashboard");
    if (testInfo.project.name === "mobile") await page.getByRole("button", { name: "باز کردن منوی پنل" }).click();
    await page.getByRole("button", { name: "گزارش‌ها و تحلیل‌ها", exact: true }).click();
    await page.getByRole("link", { name: "عملکرد لینک‌ها", exact: true }).click();
    await expect(page.getByRole("heading", { name: "عملکرد لینک‌ها" })).toBeVisible();
    await page.getByRole("searchbox", { name: "جست‌وجو", exact: true }).fill("نمونه گزارش");
    await page.getByLabel("دسته‌بندی", { exact: true }).selectOption("pending");
    await page.getByRole("button", { name: "اعمال", exact: true }).click();
    const table = page.getByRole("table", { name: "عملکرد لینک‌ها" });
    await expect(table.getByRole("link", { name: /نمونه گزارش/ })).toHaveCount(10);
    await page.getByRole("link", { name: "صفحهٔ بعدی" }).click();
    await expect(table.getByRole("link", { name: /نمونه گزارش/ })).toHaveCount(1);

    const [csv] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "دانلود CSV" }).click()]);
    const text = await readFile((await csv.path())!, "utf8");
    expect(text.split("\r\n")).toHaveLength(12);
    expect(text).toContain('"\'=لینک نمونه گزارش');
    const [xlsx] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "دانلود Excel" }).click()]);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile((await xlsx.path())!);
    expect(workbook.worksheets[0].rowCount).toBe(12);
    expect(workbook.worksheets[0].getCell("A2").value).toMatch(/^=لینک نمونه گزارش/u);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width);
    await page.screenshot({ path: testInfo.outputPath("reports.png"), fullPage: true });

    for (const [kind, title] of [["revenue", "گزارش درآمد"], ["transactions", "گزارش تراکنش‌ها"],
      ["settlements", "گزارش تسویه‌ها"]]) {
      await page.goto(`/dashboard/reports/${kind}`);
      await expect(page.getByRole("heading", { name: title })).toBeVisible();
      await expect(page.getByText("در این بازه داده‌ای برای گزارش وجود ندارد.")).toBeVisible();
    }
  } finally {
    await guest.close();
    try { await db.query('DELETE FROM "user" WHERE "phoneNumber" = $1', [phoneNumber]); }
    finally { await db.end(); }
  }
});


