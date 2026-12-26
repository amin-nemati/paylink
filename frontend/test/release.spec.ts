import { randomUUID } from "node:crypto";
import { expect, test, type Locator } from "@playwright/test";
import { Pool } from "pg";
import { testDatabaseUrl } from "../scripts/environment.ts";
import { readSms, testPhone } from "./sms-fixture";

const parents = ["لینک‌های پرداخت", "تراکنش‌ها", "تسویه‌حساب‌ها", "گزارش‌ها و تحلیل‌ها",
  "تنظیمات", "پشتیبانی"];

function textContrast(locator: Locator) {
  return locator.evaluate(element => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d")!;
    const ancestors: Element[] = [];
    for (let node: Element | null = element; node; node = node.parentElement) ancestors.unshift(node);
    for (const node of ancestors) {
      context.fillStyle = getComputedStyle(node).backgroundColor;
      context.fillRect(0, 0, 1, 1);
    }
    const luminance = () => [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map(channel => {
      const component = channel / 255;
      return component <= 0.04045 ? component / 12.92 : ((component + 0.055) / 1.055) ** 2.4;
    }).reduce((sum, component, index) => sum + component * [0.2126, 0.7152, 0.0722][index], 0);
    const background = luminance();
    context.fillStyle = getComputedStyle(element).color;
    context.fillRect(0, 0, 1, 1);
    const foreground = luminance();
    return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
  });
}

test("release navigation reaches every subsection and keeps the selected theme", async ({ page, baseURL }, testInfo) => {
  const phoneNumber = testPhone();
  const headers = { origin: baseURL! };
  const db = new Pool({ connectionString: testDatabaseUrl() });
  const mobile = testInfo.project.name === "mobile";
  const nav = page.getByRole("navigation", { name: "منوی پنل" });
  const content = page.locator("#dashboard-main");
  const openMenu = page.getByRole("button", { name: "باز کردن منوی پنل" });
  const closeMenu = page.getByRole("button", { name: "بستن منوی پنل" });
  const theme = page.getByRole("button", { name: "تم تیره" });
  const createLink = { name: "ساخت لینک پرداخت", exact: true } as const;

  try {
    expect((await page.request.post("/api/auth/phone-number/send-otp", { headers, data: { phoneNumber } })).ok()).toBe(true);
    expect((await page.request.post("/api/phone-signup", { headers, data: {
      name: "مالک بررسی تحویل", businessName: "فروشگاه بررسی تحویل", phoneNumber,
      password: randomUUID(), code: await readSms(phoneNumber),
    } })).status()).toBe(204);

    await page.goto("/dashboard");
    await expect(content.getByRole("link", createLink)).toBeVisible();
    expect((await page.request.get("/dashboard/invoices")).status()).toBe(404);
    for (const path of ["/dashboard/customers", "/dashboard/customers/new", "/dashboard/reports/customers/export?format=csv"]) {
      expect((await page.request.get(path)).status(), path).toBe(404);
    }
    for (const path of ["/dashboard/reports/customers", "/dashboard/developers/docs"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: "404", exact: true })).toBeVisible();
    }
    await page.goto("/dashboard");
    if (!mobile) {
      const toggle = page.getByRole("button", { name: "باز و بسته کردن نوار کناری" });
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      await page.setViewportSize({ width: 1024, height: 900 });
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      await expect(nav.getByRole("link", { name: "داشبورد" })).toBeVisible();
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      await page.setViewportSize({ width: 1440, height: 900 });
      await expect(nav.getByRole("heading").first()).toBeVisible();
      await page.setViewportSize({ width: 1024, height: 900 });
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      await page.setViewportSize({ width: 1440, height: 900 });
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
    }
    if (mobile) await openMenu.click();
    await expect(nav.getByRole("heading")).toHaveText(["عملیات اصلی", "پیکربندی و خدمات"]);
    await expect(nav.getByRole("link").first()).toHaveAttribute("href", "/dashboard");
    await expect(nav.getByRole("link", createLink)).toHaveCount(0);
    await expect(nav.getByRole("button", { name: "فاکتورها", exact: true })).toHaveCount(0);
    await expect(nav.getByRole("button", { name: "توسعه‌دهندگان", exact: true })).toHaveCount(0);
    for (const name of parents) {
      const parent = nav.getByRole("button", { name, exact: true });
      await parent.click();
      await expect(parent).toHaveAttribute("aria-expanded", "true");
    }
    const destinations = await nav.getByRole("link").evaluateAll(links => links.map(link => link.getAttribute("href")!));
    expect(new Set(destinations).size).toBe(18);

    for (const path of destinations) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      await expect(content.getByRole("heading", { level: 1 }), path).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), { message: path }).toBe(page.viewportSize()!.width);
      if (mobile) await openMenu.click();
      await expect(nav.locator('a[aria-current="page"]'), path).toHaveAttribute("href", path);
    }
    await page.goto("/dashboard/payment-links");
    if (!mobile) {
      const title = content.getByRole("heading", { name: "لینک‌های پرداخت", exact: true });
      const toolbar = title.locator("../..");
      const status = content.getByRole("combobox", { name: "فیلتر وضعیت" });
      await status.press("Enter");
      await expect(page.getByRole("option")).toHaveText(["همه", "در انتظار پرداخت", "پرداخت‌شده", "لغوشده"]);
      await page.keyboard.press("Escape");

      const titleWidth = (await title.locator("..").boundingBox())!.width;
      const controlsWidth = (await status.locator("..").boundingBox())!.width;
      const widthAt = (gap: number) => toolbar.evaluate((row, width) => { row.style.width = `${width}px`; }, titleWidth + controlsWidth + gap);
      await widthAt(25);
      await expect(status).toBeVisible();
      await widthAt(24);
      await expect(status).toHaveCount(0);
      await expect(content.getByRole("button", { name: "فیلتر وضعیت", exact: true })).toBeVisible();
      await expect(content.getByRole("button", { name: "دریافت خروجی" })).toBeVisible();
      await widthAt(25);
      await expect(status).toBeVisible();
      await toolbar.evaluate(row => row.style.removeProperty("width"));
    }
    await theme.click();
    await expect(theme).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await page.reload();
    await expect(theme).toHaveAttribute("aria-pressed", "true");
    await expect(content.getByRole("heading", { level: 1 })).toBeVisible();
    if (mobile) {
      await content.getByRole("button", { name: "فیلتر وضعیت", exact: true }).click();
      const filters = page.getByRole("dialog", { name: "فیلترها" });
      expect(await textContrast(filters.getByRole("button", { name: "جدیدترین", exact: true }))).toBeGreaterThanOrEqual(4.5);
      await filters.getByRole("button", { name: "بستن" }).click();
    } else {
      expect(await textContrast(content.getByRole("combobox", { name: "مرتب‌سازی لینک‌ها" }))).toBeGreaterThanOrEqual(4.5);
      expect(await textContrast(content.getByRole("link", createLink))).toBeGreaterThanOrEqual(4.5);
    }
    await page.screenshot({ path: testInfo.outputPath("payment-links-dark.png"), fullPage: true });
    await theme.click();
    await expect(theme).toHaveAttribute("aria-pressed", "false");
    await page.screenshot({ path: testInfo.outputPath("payment-links-light.png"), fullPage: true });

    if (mobile) await openMenu.click();
    await page.getByRole("button", { name: "منوی حساب کاربری" }).click();
    await page.getByRole("link", { name: "مشاهده پروفایل" }).click();
    if (mobile) await expect(closeMenu).toBeHidden();
    await expect(content.getByRole("heading", { name: "اطلاعات حساب کاربری" })).toBeVisible();
  } finally {
    try { await db.query('DELETE FROM "user" WHERE "phoneNumber" = $1', [phoneNumber]); }
    finally { await db.end(); }
  }
});
