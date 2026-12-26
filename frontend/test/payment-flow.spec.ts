import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { Pool } from "pg";
import { toFaDigits } from "../lib/persian";
import { testDatabaseUrl } from "../scripts/environment.ts";
import { readSms, testPhone } from "./sms-fixture";

const startPayment = "شروع پرداخت آزمایشی";
const settlePayment = "ثبت نتیجه آزمایشی";

async function checkLayout(page: Page) {
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "fa");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width);
}

const firstSidebarDestination: Record<string, string> = {
  تنظیمات: "اطلاعات کسب‌وکار",
  "لینک‌های پرداخت": "همه لینک‌ها",
  تراکنش‌ها: "همه تراکنش‌ها",
};

async function openMenu(page: Page, name: string, destination = firstSidebarDestination[name]) {
  const menuButton = page.getByRole("button", { name: "باز کردن منوی پنل" });
  if (await menuButton.isVisible() && await menuButton.getAttribute("aria-expanded") !== "true") {
    await menuButton.click();
  }
  const nav = page.getByRole("navigation", { name: "منوی پنل" });
  if (!destination) {
    await nav.getByRole("link", { name, exact: true }).click();
    return;
  }
  const parent = nav.getByRole("button", { name, exact: true });
  if (await parent.getAttribute("aria-expanded") !== "true") await parent.click();
  await page.getByRole("link", { name: destination, exact: true }).click();
}

async function createLink(page: Page, title: string) {
  await page.getByRole("link", { name: "ساخت لینک پرداخت" }).click();
  await page.getByLabel("عنوان لینک").fill(title);
  const amount = page.getByLabel("مبلغ (تومان)");
  await amount.fill("۱۲۳٬۰۰۰");
  await page.getByRole("button", { name: "ساخت لینک پرداخت" }).click();
  await expect(page.getByRole("region", { name: "جزئیات لینک پرداخت" }).getByText(title, { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "پیش‌نمایش صفحه پرداخت" })).toBeVisible();
  return page.getByLabel("لینک پرداخت", { exact: true }).inputValue();
}

async function confirmChange(page: Page, name: string) {
  await page.getByRole("button", { name, exact: true }).click();
  const dialog = page.getByRole("dialog", { name });
  await expect(dialog.getByRole("button", { name: "انصراف" })).toBeFocused();
  await dialog.getByRole("button", { name: "تایید" }).click();
  await expect(dialog).toBeHidden();
}

test("seller shares a one-time link and follows up on its payment", async ({ page, browser, baseURL }, testInfo) => {
  const phoneNumber = testPhone();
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
      const signup = page.getByRole("link", { name: "ثبت‌نام کنید", exact: true });
      await expect(page.getByText("حساب کاربری ندارید؟", { exact: false })).toBeVisible();
      await signup.hover();
      await expect(signup).toHaveCSS("text-decoration-line", "none");
      await signup.click();
      await expect(page.getByRole("heading", { name: "ثبت‌نام" })).toBeVisible();
      await expect(page.getByText("حساب کاربری دارید؟", { exact: false })).toBeVisible();
      await expect(page.getByText(/حداقل ۸ نویسه/)).toHaveCount(0);
      const sendCode = page.getByRole("button", { name: "ارسال کد", exact: true });
      await expect(sendCode).toBeDisabled();
      await checkLayout(page);
      const owner = page.getByLabel("نام صاحب حساب");
      await owner.focus();
      await owner.press("Tab");
      await expect(page.getByLabel("نام کسب‌وکار")).toBeFocused();
      await owner.fill("فروشنده آزمون");
      await page.getByLabel("نام کسب‌وکار").fill("فروشگاه آزمون");
      const signupPhone = page.getByLabel("شماره موبایل");
      await signupPhone.fill(phoneNumber);
      await expect(signupPhone).toHaveCSS("text-align", "right");
      await expect(signupPhone).toHaveCSS("outline-style", "none");
      const signupPassword = page.getByLabel("رمز عبور", { exact: true });
      const strength = page.getByRole("meter", { name: "قدرت رمز عبور" });
      await expect(strength.locator("span")).toHaveCount(3);
      await expect(strength).toHaveAttribute("aria-valuenow", "0");
      for (const [value, label, segments] of [
        ["123", "ضعیف", "1"],
        ["1234", "متوسط", "2"],
        ["1234567", "متوسط", "2"],
        ["12345678", "خوب", "3"],
        ["123456789", "خوب", "3"],
      ]) {
        await signupPassword.fill(value);
        await expect(strength).toHaveAttribute("aria-valuenow", segments);
        await expect(page.getByText(label, { exact: true })).toBeVisible();
        if (segments === "3") {
          await expect(sendCode).toBeEnabled();
        } else {
          await expect(sendCode).toBeDisabled();
        }
        if (segments === "1") {
          const red = await page.getByText(label, { exact: true }).evaluate((element) => getComputedStyle(element).color);
          await expect(strength.locator("span").first()).toHaveCSS("background-color", red);
        }
      }
      const goodLabel = page.getByText("خوب", { exact: true });
      const green = await goodLabel.evaluate((element) => getComputedStyle(element).color);
      for (const segment of await strength.locator("span").all()) {
        await expect(segment).toHaveCSS("background-color", green);
      }
      await signupPassword.fill(password);
      await owner.fill("");
      await expect(sendCode).toBeDisabled();
      await owner.fill("فروشنده آزمون");
      await expect(sendCode).toBeEnabled();
      await expect(sendCode).toHaveCSS("color", "rgb(255, 255, 255)");
      await sendCode.click();
      await expect(page.getByRole("heading", { name: "تایید کد پیامکی" })).toBeVisible();
      expect(await page.getByRole("main").ariaSnapshot()).not.toMatch(/[أۀ]|[اهە]\u0654/u);
      await expect(page.getByRole("link", { name: "ویرایش شماره" })).toHaveCount(0);
      await expect(page.getByRole("button", { name: /ارسال دوباره/ }).locator("..")).toHaveCSS("justify-content", "center");
      await expect(page.getByText("حساب کاربری دارید؟", { exact: false })).toBeVisible();
      await expect(page.getByRole("link", { name: "بازگشت به ورود" })).toHaveAttribute("href", "/login");
      const confirmSignup = page.getByRole("button", { name: "تایید و ثبت نام" });
      await expect(confirmSignup).toBeDisabled();
      await page.getByRole("textbox", { name: "رقم ۱" }).fill(await readSms(phoneNumber));
      await expect(confirmSignup).toBeEnabled();
      await confirmSignup.click();
      const overview = page.getByRole("heading", { name: "داشبورد", exact: true });
      await expect(overview).toBeVisible();
      await expect(overview).toHaveCSS("font-size", "18px");
      await expect(page.locator('[data-slot="page-description"]')).toHaveCount(0);
      const header = page.getByRole("banner");
      await expect(header.getByText("داشبورد", { exact: true })).toHaveCount(0);
      await expect(header.locator('[data-slot="header-actions"]')).toHaveCSS("column-gap", "8px");
      await expect(header.getByText("فروشگاه آزمون")).toHaveCount(0);
      const theme = header.getByRole("button", { name: "تم تیره" });
      const lightHeader = await header.evaluate((element) => getComputedStyle(element).backgroundColor);
      await theme.click();
      await expect(theme).toHaveAttribute("aria-pressed", "true");
      await expect(header).not.toHaveCSS("background-color", lightHeader);
      await page.reload();
      await expect(theme).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
      const recent = page.getByRole("region", { name: "آخرین تراکنش‌ها" });
      if (testInfo.project.name === "mobile") await recent.getByRole("button", { name: "باز کردن جست‌وجوی تراکنش" }).click();
      await expect(recent.getByRole("searchbox", { name: "جست‌وجوی تراکنش" }).locator(".."))
        .toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      if (testInfo.project.name === "desktop") {
        await expect(recent.getByRole("combobox", { name: "فیلتر وضعیت تراکنش" }))
          .toHaveCSS("background-color", "rgb(22, 27, 34)");
      }
      await openMenu(page, "تنظیمات");
      await expect(page.getByRole("heading", { name: "تنظیمات" })).toBeVisible();
      await expect(theme).toHaveAttribute("aria-pressed", "true");
      await checkLayout(page);
      if (testInfo.project.name === "desktop") {
        const nav = page.getByRole("navigation", { name: "منوی پنل" });
        const settingsLink = nav.getByRole("link", { name: "اطلاعات کسب‌وکار" });
        await expect(settingsLink).toHaveAttribute("aria-current", "page");
        await expect(nav.getByRole("button", { name: "تنظیمات", exact: true }).locator("svg").first())
          .toHaveAttribute("fill", "currentColor");
      }
      await openMenu(page, "داشبورد");
      const notifications = header.getByRole("button", { name: "اعلان‌ها" });
      await notifications.press("Enter");
      const notificationPanel = testInfo.project.name === "mobile"
        ? page.getByRole("dialog", { name: "اعلان‌ها" })
        : header.getByRole("region", { name: "اعلان‌ها" });
      await expect(notificationPanel.getByText("هنوز اعلانی ندارید.")).toBeVisible();
      await expect(notifications).toHaveAttribute("aria-expanded", "true");
      await page.keyboard.press("Escape");
      await expect(notificationPanel).toBeHidden();
      await expect(notifications).toBeFocused();
      const openSearch = header.getByRole("button", { name: "باز کردن جست‌وجو" });
      const searchSlot = header.locator('[data-slot="header-search"]');
      await expect(searchSlot).toHaveCSS("transition-property", "width");
      await openSearch.click();
      const headerSearch = header.getByRole("searchbox", { name: "جست‌وجوی بخش‌های پنل" });
      await expect(headerSearch).toHaveAttribute("placeholder", "جستجو");
      await expect(headerSearch).toBeFocused();
      await expect(headerSearch).toHaveCSS("outline-style", "none");
      await expect(headerSearch.locator("..")).toHaveCSS("outline-style", "solid");
      await expect(searchSlot).toHaveCSS("width", testInfo.project.name === "desktop" ? "224px" : "144px");
      await expect(openSearch).toBeHidden();
      await headerSearch.fill("تنظیم");
      await expect(header.getByRole("link", { name: "تنظیمات", exact: true })).toBeVisible();
      await headerSearch.press("Enter");
      await expect(page).toHaveURL(/\/dashboard\/settings$/);
      await openSearch.click();
      await expect(headerSearch).toBeFocused();
      await headerSearch.press("Escape");
      await expect(openSearch).toBeFocused();
      await expect(searchSlot).toHaveCSS("width", "36px");
      await openMenu(page, "داشبورد");
      await theme.click();
      await expect(theme).toHaveAttribute("aria-pressed", "false");
      await expect(header).toHaveCSS("background-color", lightHeader);
      const content = page.locator('[data-slot="dashboard-content"]');
      await expect(content).toHaveCSS("padding-top", "16px");
      await expect(content).toHaveCSS("padding-inline-start", "16px");
      if (testInfo.project.name === "desktop") {
        const nav = page.getByRole("navigation", { name: "منوی پنل" });
        const homeLink = nav.getByRole("link", { name: "داشبورد", exact: true });
        await expect(homeLink).toHaveAttribute("aria-current", "page");
        expect(await homeLink.evaluate((element) => getComputedStyle(element, "::before").display)).toBe("none");
        await expect(homeLink.locator("svg > path")).toHaveCount(4);
        const activeColor = await homeLink.evaluate((element) => getComputedStyle(element).color);
        const inactiveLink = nav.getByRole("button", { name: "لینک‌های پرداخت", exact: true });
        await expect(inactiveLink).not.toHaveCSS("color", activeColor);
        await expect(homeLink.locator("svg")).toHaveCSS("fill", activeColor);
        await expect(inactiveLink.locator("svg").first()).toHaveCSS("fill", "none");
        await expect(nav.getByRole("heading")).toHaveText(["عملیات اصلی", "پیکربندی و خدمات"]);
        const primaryGroup = nav.locator('[data-slot="sidebar-group"]').filter({ has: page.getByRole("heading", { name: "عملیات اصلی" }) });
        await expect(primaryGroup.getByRole("listitem").first().getByRole("link", { name: "داشبورد", exact: true })).toBeVisible();
        await expect(nav.getByRole("link", { name: "ساخت لینک پرداخت" })).toHaveCount(0);
        const sidebar = page.locator('[data-slot="sidebar"]');
        const sidebarBox = (await sidebar.boundingBox())!;
        const headerBox = (await header.boundingBox())!;
        expect(sidebarBox.x).toBeGreaterThanOrEqual(headerBox.x + headerBox.width - 1);
        expect(sidebarBox.y).toBe(headerBox.y);
        const sidebarHeader = sidebar.locator('[data-slot="sidebar-header"]');
        await expect(sidebarHeader).toHaveCSS("height", `${headerBox.height}px`);
        const sidebarGroup = sidebar.locator('[data-slot="sidebar-group"]').first();
        await expect(nav).toHaveCSS("padding-top", "16px");
        await expect(sidebarGroup).toHaveCSS("padding-inline-start", "12px");
        await expect(header.getByRole("button")).toHaveCount(4);
        await theme.click();
        const sidebarColor = await sidebar.locator('[data-slot="sidebar-inner"]').evaluate(element => getComputedStyle(element).backgroundColor);
        await expect(header).toHaveCSS("background-color", sidebarColor);
        await expect(sidebar.getByRole("button", { name: "منوی حساب کاربری" }))
          .toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
        await theme.click();
      }
      const emptyRecent = page.getByRole("region", { name: "آخرین تراکنش‌ها" });
      if (testInfo.project.name === "desktop") {
        await expect(emptyRecent.getByRole("columnheader")).toHaveText(["عنوان", "لینک پرداخت", "تاریخ پرداخت", "مبلغ", "وضعیت", "جزئیات"]);
        await expect(emptyRecent.locator("thead tr")).toHaveCSS("border-bottom-width", "1px");
      } else {
        await expect(emptyRecent.locator("thead")).toBeHidden();
      }
      await expect(emptyRecent.locator("tbody tr")).toHaveCount(0);
      const emptyState = page.getByRole("region", { name: "آخرین تراکنش‌ها" }).locator('[data-slot="empty-state"]');
      await expect(emptyState.getByRole("heading", { name: "هنوز تراکنشی ثبت نشده است." })).toBeVisible();
      await expect(emptyState.getByText("تلاش‌های پرداخت اینجا نمایش داده می‌شوند.")).toBeVisible();
      await expect(emptyState.locator("svg")).toBeVisible();
      await expect(emptyRecent.getByText(/۰ تراکنش.*صفحه ۱ از ۱/)).toBeVisible();
      await expect(emptyRecent.getByRole("button", { name: "صفحهٔ بعدی" })).toBeDisabled();
      await emptyRecent.screenshot({ path: testInfo.outputPath("recent-empty.png"), animations: "disabled" });
      const homeHeader = page.locator('[data-slot="page-header"]');
      const overviewSection = page.getByRole("region", { name: "داشبورد", exact: true });
      await expect(overviewSection).toHaveCSS("row-gap", "16px");
      const createPaymentLink = overviewSection.getByRole("link", { name: "ساخت لینک پرداخت" });
      await expect(createPaymentLink).toHaveCSS("height", "36px");
      await expect(createPaymentLink).toHaveCSS("font-size", "12px");
      await expect(homeHeader).toHaveCSS("flex-direction", "row");
      const totalTile = overviewSection.locator('[data-slot="stat-tile"]').filter({ hasText: "مجموع پرداخت‌های موفق" });
      await expect(totalTile.locator('[data-slot="stat-tile-value"]')).toHaveText(/۰\s*تومان/);
      await expect(totalTile.getByText("امروز", { exact: true })).toBeVisible();
      await expect(overviewSection.locator('[data-slot="stat-tile"]')).toHaveCount(4);
      await expect(homeHeader).toHaveCSS("border-bottom-width", "0px");
      await expect(homeHeader).toHaveCSS("padding-bottom", "0px");
      await expect(page.getByText("۰ لینک در انتظار پرداخت", { exact: true })).toHaveCount(0);
      await checkLayout(page);
      await page.screenshot({ path: testInfo.outputPath("dashboard.png"), animations: "disabled" });
      const skip = page.getByRole("link", { name: "رفتن به محتوای اصلی" });
      await page.keyboard.press("Tab");
      await skip.focus();
      await expect(skip).toBeFocused();
      await expect(skip).toHaveCSS("outline-style", "solid");
      await page.keyboard.press("Enter");
      await expect(page.getByRole("main")).toBeFocused();

      const menu = page.getByRole("button", { name: "باز کردن منوی پنل" });
      if (await menu.isVisible()) {
        await menu.focus();
        await menu.press("Enter");
        const dialog = page.getByRole("dialog", { name: "نوار کناری" });
        await expect(dialog).toBeVisible();
        await expect(dialog.getByRole("navigation", { name: "منوی پنل" }).getByRole("heading"))
          .toHaveText(["عملیات اصلی", "پیکربندی و خدمات"]);
        await expect(dialog.getByRole("button", { name: "بستن منوی پنل" })).toBeFocused();
        await page.keyboard.press("Shift+Tab");
        await expect(dialog.getByRole("button", { name: "منوی حساب کاربری" })).toBeFocused();
        await page.keyboard.press("Tab");
        await expect(dialog.getByRole("button", { name: "بستن منوی پنل" })).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        await expect(menu).toBeFocused();
      }
    });

    if (testInfo.project.name === "desktop") await test.step("Collapse the shared sidebar at tablet widths", async () => {
      const viewport = page.viewportSize()!;
      const sidebar = page.locator('[data-slot="sidebar"]');
      const rail = sidebar.locator('[data-slot="sidebar-container"]');
      const nav = sidebar.getByRole("navigation", { name: "منوی پنل" });
      const settings = nav.getByRole("button", { name: "تنظیمات", exact: true });
      const toggle = page.getByRole("button", { name: "باز و بسته کردن نوار کناری" });
      await expect(settings).toHaveCSS("height", "40px");
      await toggle.click();
      await expect(rail).toHaveCSS("width", "56px");
      await toggle.click();
      await expect(rail).toHaveCSS("width", "256px");
      await page.reload();

      for (const width of [768, 1024, 1279]) {
        await page.setViewportSize({ ...viewport, width });
        await expect(sidebar).toHaveAttribute("data-collapsible", "icon");
        await expect(rail).toHaveCSS("width", "56px");
        await expect(settings.locator("span")).toBeHidden();
        await expect(page.getByRole("button", { name: "باز کردن منوی پنل" })).toBeHidden();
        await checkLayout(page);
      }

      const sidebarCenter = (await rail.boundingBox())!.x + 28;
      const icon = (await settings.locator("svg").first().boundingBox())!;
      expect(Math.abs(icon.x + icon.width / 2 - sidebarCenter)).toBeLessThan(1);
      await settings.press("Enter");
      const panel = page.getByRole("group", { name: "تنظیمات", exact: true });
      await expect(panel).toBeFocused();
      const panelBox = (await panel.boundingBox())!;
      expect(panelBox.x).toBeGreaterThanOrEqual(0);
      expect(panelBox.x + panelBox.width).toBeLessThanOrEqual((await rail.boundingBox())!.x);
      await page.screenshot({ path: testInfo.outputPath("sidebar-collapsed.png"), animations: "disabled" });
      await page.keyboard.press("Escape");
      await expect(panel).toBeHidden();
      await expect(settings).toBeFocused();
      await settings.press("Space");
      await expect(panel).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(panel.getByRole("link", { name: "اطلاعات کسب‌وکار" })).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(settings).toHaveAttribute("data-active", "true");
      await expect(panel).toBeHidden();
      await expect(rail).toHaveCSS("width", "56px");

      await sidebar.getByRole("button", { name: "منوی حساب کاربری" }).click();
      await sidebar.getByRole("link", { name: "مشاهده پروفایل" }).click();
      await expect(page.getByRole("heading", { name: "اطلاعات حساب کاربری" })).toBeVisible();
      await expect(rail).toHaveCSS("width", "56px");
      await page.getByRole("link", { name: "بازگشت", exact: true }).click();
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(rail).toHaveCSS("width", "56px");

      await page.setViewportSize({ ...viewport, width: 1280 });
      await expect(rail).toHaveCSS("width", "256px");
      await expect(settings.locator("span")).toBeVisible();
      await page.setViewportSize(viewport);
      await openMenu(page, "داشبورد");
      await expect(page).toHaveURL(url => url.pathname === "/dashboard");
    });

    await test.step("Keep sidebar selection through navigation and reload", async () => {
      const previousUrl = page.url();
      await openMenu(page, "لینک‌های پرداخت");
      await expect(page).toHaveURL(/\/dashboard\/payment-links$/);
      await expect(page.getByRole("heading", { name: "لینک‌های پرداخت", exact: true })).toBeVisible();
      await page.reload();
      const mobileMenu = page.getByRole("button", { name: "باز کردن منوی پنل" });
      if (await mobileMenu.isVisible()) await mobileMenu.click();
      const nav = page.getByRole("navigation", { name: "منوی پنل" });
      const links = nav.getByRole("button", { name: "لینک‌های پرداخت", exact: true });
      await expect(links).toHaveAttribute("data-active", "true");
      await expect(links).toHaveAttribute("aria-expanded", "true");
      await expect(nav.getByRole("link", { name: "همه لینک‌ها", exact: true })).toHaveAttribute("aria-current", "page");
      await expect(nav.getByRole("link", { name: "بایگانی لینک‌ها", exact: true })).toHaveCount(0);
      await links.click();
      await expect(nav.getByRole("link", { name: "همه لینک‌ها", exact: true })).toBeHidden();
      await expect(page).toHaveURL(/\/dashboard\/payment-links$/);
      const settlements = nav.getByRole("button", { name: "تسویه‌حساب‌ها", exact: true });
      await settlements.click();
      await expect(nav.getByRole("link", { name: "نمای کلی", exact: true })).toHaveAttribute("href", "/dashboard/settlements");
      await expect(nav.getByText(/تاریخچه تسویه/)).toHaveCount(0);
      await page.goBack();
      await expect(page).toHaveURL(previousUrl);
    });

    await test.step("Show the payment links table and its empty state", async () => {
      await openMenu(page, "لینک‌های پرداخت");
      const links = page.getByRole("table", { name: "فهرست لینک‌های پرداخت" });
      if (testInfo.project.name === "desktop") {
        for (const column of ["عنوان", "مبلغ", "مهلت پرداخت", "وضعیت"]) {
          await expect(links.getByRole("columnheader", { name: column })).toBeVisible();
        }
      } else {
        await expect(links.locator("thead")).toBeHidden();
      }
      await expect(links.locator("tbody tr")).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "هیچ لینک پرداختی وجود ندارد" })).toBeVisible();
      await expect(page.getByText(/۰ لینک پرداخت.*صفحه ۱ از ۱/)).toBeVisible();
      await checkLayout(page);
      await page.screenshot({ path: testInfo.outputPath("payment-links-empty.png"), animations: "disabled" });
    });

    await test.step("Check the create form layout, validation, and navigation", async () => {
      const viewport = page.viewportSize()!;
      await page.setViewportSize({ ...viewport, height: 773 });
      const create = page.getByRole("link", { name: "ساخت لینک پرداخت" });
      await create.click();
      await expect(page.getByRole("heading", { name: "ساخت لینک پرداخت" })).toBeVisible();
      await checkLayout(page);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(773);
      await page.setViewportSize(viewport);
      await page.getByRole("link", { name: "بازگشت", exact: true }).click();
      await expect(page).toHaveURL(/\/dashboard\/payment-links$/);
      await create.click();
      const titleInput = page.getByLabel("عنوان لینک");
      await expect(titleInput).toHaveAttribute("required", "");
      await expect(page.getByLabel("مبلغ (تومان)")).toHaveAttribute("required", "");
      await expect(page.getByLabel("مهلت پرداخت (ساعت)")).toHaveCSS("text-align", "right");
      await expect(page.getByLabel("توضیحات (اختیاری)")).toHaveCSS("text-align", "right");
      await titleInput.focus();
      await expect(titleInput).toHaveCSS("outline-style", "none");
      await titleInput.fill("پیش‌نویس لینک");
      await expect(page.getByText("شناسه مرجع", { exact: true })).toHaveCount(0);
      await expect(page.getByRole("combobox", { name: "مشتری (اختیاری)" })).toHaveCount(0);
      await expect(page.getByRole("navigation", { name: "منوی پنل" }).getByRole("link", { name: "مشتریان", exact: true })).toHaveCount(0);
      await page.getByRole("button", { name: "ساخت لینک پرداخت" }).click();
      await expect(page.getByText("مبلغ را به‌صورت عدد صحیح و مثبت وارد کنید.")).toBeVisible();
      await expect(page.getByLabel("مبلغ (تومان)")).toBeFocused();
      await expect(titleInput).toHaveValue("پیش‌نویس لینک");
      await page.getByRole("link", { name: "انصراف", exact: true }).click();
      await expect(page).toHaveURL(/\/dashboard\/payment-links$/);
    });

    const title = "سفارش آزمون پرداخت";
    let publicUrl: string;
    let sellerUrl: string;
    let receiptUrl: string;
    let trackingCode: string;
    await test.step("Create and copy a link, then pay as a guest after failure and abandonment", async () => {
      publicUrl = await createLink(page, title);
      sellerUrl = page.url();
      await checkLayout(page);
      await expect(page.getByRole("link", { name: "ویرایش لینک", exact: true })).toHaveCount(0);
      await page.goto(`${sellerUrl}/edit`);
      await page.getByText("شناسه مرجع", { exact: true }).click();
      await page.getByLabel("شناسه مرجع (اختیاری)").fill("مرجع آزمون ۱۲");
      await page.getByRole("button", { name: "ذخیره تغییرات" }).click();
      await expect(page).toHaveURL(sellerUrl);
      await expect(page.getByText("مرجع آزمون ۱۲", { exact: true })).toBeVisible();
      await expect(page.getByLabel("لینک پرداخت", { exact: true })).toHaveValue(publicUrl);
      await expect(page.getByRole("button", { name: "اشتراک‌گذاری لینک" })).toHaveCount(0);
      await page.getByRole("button", { name: "کپی لینک" }).click();
      await expect(page.getByText("کپی شد.")).toBeVisible();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(publicUrl);
      await page.evaluate(async () => {
        Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
        await navigator.clipboard.writeText("");
      });
      await page.getByRole("button", { name: "اشتراک‌گذاری لینک" }).click();
      await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(publicUrl);

      await checkout.goto(publicUrl);
      await expect(checkout.getByText("مرجع آزمون ۱۲", { exact: true })).toHaveCount(0);
      await expect(checkout.getByText("پرداخت آزمایشی", { exact: true })).toHaveCSS("color", "rgb(255, 255, 255)");
      await expect(checkout.getByRole("banner")).toHaveCSS("color", "rgb(255, 255, 255)");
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
      trackingCode = code;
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

    await test.step("Paginate and filter transactions, then archive the paid link", async () => {
      await openMenu(page, "تراکنش‌ها");
      await expect(page.getByRole("heading", { name: "تراکنش‌ها" })).toBeVisible();
      const rows = page.getByRole("table", { name: "تراکنش‌ها" }).locator("tbody tr");
      await expect(rows).toHaveCount(3);
      await expect(rows.getByText("۱۲۳٬۰۰۰ تومان", { exact: true })).toHaveCount(3);
      await checkLayout(page);
      await expect(page.getByText("فیلترهای پیشرفته", { exact: true })).toHaveCount(0);
      await expect(page.getByRole("link", { name: "استردادها", exact: true })).toHaveCount(0);
      const totals = page.getByRole("region", { name: "مجموع مبالغ تراکنش‌ها" });
      await expect(totals.getByText("۱۲۳٬۰۰۰", { exact: true })).toHaveCount(3);
      const fixturePrefix = randomUUID();
      const linkId = new URL(sellerUrl).pathname.split("/").at(-1);
      await db.query(
        `INSERT INTO payment_attempt (link_id, token, scenario, state, created_at, expires_at, finished_at)
         SELECT $1::uuid, $2::text || digit, 'failure', CASE WHEN digit <= 8 THEN 'failure' ELSE 'processing' END,
           statement_timestamp(), statement_timestamp() + interval '15 minutes',
           CASE WHEN digit <= 8 THEN statement_timestamp() END
         FROM generate_series(1, 9) AS digit`,
        [linkId, fixturePrefix],
      );
      try {
        await page.reload();
        await expect(rows).toHaveCount(10);
        await page.getByRole("button", { name: "صفحهٔ بعدی" }).click();
        await expect(rows).toHaveCount(1);
        const mobile = testInfo.project.name === "mobile";
        const exportButton = page.getByRole("button", { name: mobile ? "دریافت خروجی" : "دانلود خروجی", exact: true });
        for (const format of ["CSV", "PDF"]) {
          await exportButton.click();
          const [download] = await Promise.all([
            page.waitForEvent("download"),
            page.getByRole("button", { name: `${mobile ? "دانلود" : "نسخه"} ${format}` }).click(),
          ]);
          expect(download.suggestedFilename()).toBe(`paylink-transactions.${format.toLowerCase()}`);
          const data = await readFile(await download.path(), "utf8");
          if (format === "CSV") expect(data.trim().split("\r\n")).toHaveLength(12);
          else {
            expect(data.startsWith("%PDF-")).toBe(true);
            await download.saveAs(testInfo.outputPath("paylink-transactions.pdf"));
          }
          await expect(exportButton).toHaveAttribute("aria-expanded", "false");
        }
      } finally {
        await db.query("DELETE FROM payment_attempt WHERE link_id = $1 AND token LIKE $2", [linkId, `${fixturePrefix}%`]);
      }
      await page.reload();
      for (const label of ["ناموفق", "رهاشده", "موفق"]) {
        const mobile = testInfo.project.name === "mobile";
        await page.getByRole(mobile ? "button" : "combobox", { name: "فیلتر وضعیت تراکنش" }).click();
        const statusFilters = page.getByRole(mobile ? "group" : "listbox", mobile ? { name: "دسته‌بندی" } : {});
        const role = mobile ? "button" : "option";
        await expect(statusFilters.getByRole(role, { name: /در حال پردازش/ })).toHaveCount(0);
        await statusFilters.getByRole(role, { name: label, exact: true }).click();
        if (mobile) await page.getByRole("dialog", { name: "فیلترها" }).getByRole("button", { name: "بستن" }).click();
        await expect(rows).toHaveCount(1);
        await expect(rows.getByText(label, { exact: true })).toBeVisible();
        await expect(totals.getByText("۱۲۳٬۰۰۰", { exact: true })).toHaveCount(3);
      }
      await page.getByRole("link", { name: title, exact: true }).click();
      await expect(page.getByRole("heading", { name: "جزئیات تراکنش" })).toBeVisible();
      await checkLayout(page);
      await expect(page.getByRole("link", { name: "مشاهده رسید" })).toHaveAttribute("href", new URL(receiptUrl).pathname);
      await expect(page.getByRole("link", { name: "بازگشت به تراکنش‌ها" })).toHaveAttribute("href", "/dashboard/transactions?status=success");
      const detailsUrl = page.url();
      const refunds = page.getByRole("region", { name: "استرداد آزمایشی", exact: true });
      await refunds.getByRole("button", { name: "ثبت استرداد آزمایشی" }).click();
      const refundForm = page.getByRole("dialog", { name: "تأیید استرداد آزمایشی" });
      await refundForm.getByLabel("مبلغ استرداد (تومان)").fill("۱۰٬۰۰۰");
      await refundForm.getByLabel("سناریوی استرداد").selectOption("failure");
      await refundForm.getByRole("button", { name: "تأیید و ثبت" }).click();
      await expect(refundForm.getByText("استرداد آزمایشی ناموفق ثبت شد.")).toBeVisible();
      await refundForm.getByLabel("مبلغ استرداد (تومان)").fill("۲۰٬۰۰۰");
      await refundForm.getByLabel("سناریوی استرداد").selectOption("success");
      await refundForm.getByRole("button", { name: "تأیید و ثبت" }).click();
      await expect(refundForm.getByText("استرداد آزمایشی موفق ثبت شد.")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(refunds.getByText(/مانده قابل استرداد: ۱۰۳٬۰۰۰ تومان/)).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath("transaction-refund-details.png"), fullPage: true });
      await page.goto("/dashboard/transactions?view=refunds");
      const refundRows = page.getByRole("table", { name: "استردادها" }).locator("tbody tr");
      await expect(refundRows).toHaveCount(2);
      await expect(refundRows.getByText("۲۰٬۰۰۰ تومان", { exact: true })).toBeVisible();
      await expect(refundRows.getByText("۱۰٬۰۰۰ تومان", { exact: true })).toBeVisible();
      await checkLayout(page);
      await page.screenshot({ path: testInfo.outputPath("refunds.png"), fullPage: true });
      await page.goto(detailsUrl);
      await page.getByRole("link", { name: title }).click();
      await expect(page).toHaveURL(sellerUrl);
      await openMenu(page, "لینک‌های پرداخت");
      const detailsLink = page.getByRole("link", { name: `جزئیات ${title}` });
      await expect(detailsLink).toHaveAttribute("href", new URL(sellerUrl).pathname);
      const titleLink = page.getByRole("link", { name: title, exact: true });
      const linkRow = titleLink.locator("xpath=ancestor::tr");
      await titleLink.hover();
      await expect(titleLink).toHaveCSS("text-decoration-line", "none");
      await expect(linkRow).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await expect(titleLink).toHaveCSS("color", await linkRow.evaluate(row => getComputedStyle(row).color));
      if (testInfo.project.name === "mobile") {
        const bounds = (await linkRow.boundingBox())!;
        const titleBounds = (await titleLink.boundingBox())!;
        const detailsBounds = (await detailsLink.boundingBox())!;
        const detailsInset = detailsBounds.x - bounds.x;
        const titleInset = bounds.x + bounds.width - titleBounds.x - titleBounds.width;
        expect(Math.abs(detailsInset - titleInset)).toBeLessThan(1);
      }
      await titleLink.focus();
      await expect(titleLink).toHaveCSS("text-decoration-line", "none");
      await checkLayout(page);
      await page.screenshot({ path: testInfo.outputPath("payment-links-populated.png"), animations: "disabled" });
      const mobile = testInfo.project.name === "mobile";
      const linkFilter = page.getByRole(mobile ? "button" : "combobox", { name: "فیلتر وضعیت", exact: true });
      const filterSheet = page.getByRole("dialog", { name: "فیلترها", exact: true });
      await linkFilter.click();
      const categories = mobile ? filterSheet.getByRole("group", { name: "دسته‌بندی" })
        : page.getByRole("listbox");
      const options = categories.getByRole(mobile ? "button" : "option");
      await expect(options).toHaveText([
        "همه", "در انتظار پرداخت", "پرداخت‌شده", "لغوشده",
      ]);
      await options.filter({ hasText: /^پرداخت‌شده/ }).click();
      await expect(page).toHaveURL(/status=paid/);
      if (mobile) {
        await expect(options.filter({ hasText: /^پرداخت‌شده/ })).toHaveAttribute("aria-pressed", "true");
        const highest = filterSheet.getByRole("button", { name: "بیشترین مبلغ" });
        await highest.click();
        await expect(page).toHaveURL(url => url.searchParams.get("sort") === "highest" && url.searchParams.get("status") === "paid");
        await filterSheet.getByRole("button", { name: "بستن" }).click();
        await expect(filterSheet).toBeHidden();
        await expect(linkFilter).toBeFocused();
      }
      await page.getByRole("link", { name: `جزئیات ${title}` }).click();
      await expect(page.getByRole("button", { name: "بایگانی لینک", exact: true })).toHaveCount(0);
      await db.query("UPDATE payment_link SET archived_at = now() WHERE id = $1", [sellerUrl.split("/").at(-1)]);
      await page.goto("/dashboard/payment-links?archive=archived");
      await expect(page).toHaveURL(/\/dashboard\/payment-links$/);
      const linkSearch = page.getByRole("searchbox", { name: "جست‌وجوی عنوان", exact: true });
      if (mobile) {
        const searchButton = page.getByRole("button", { name: "باز کردن جست‌وجوی عنوان" });
        await expect(searchButton).toHaveAttribute("aria-expanded", "false");
        await searchButton.click();
        await expect(linkSearch).toBeFocused();
        const tableWidth = (await page.getByRole("table", { name: "فهرست لینک‌های پرداخت" }).boundingBox())!.width;
        expect((await linkSearch.locator("..").boundingBox())!.width).toBeGreaterThan(tableWidth);
      }
      await linkSearch.fill(title);
      await expect(page).toHaveURL(url => url.searchParams.get("q") === title);
      await expect(page.getByRole("table", { name: "فهرست لینک‌های پرداخت" }).locator("tbody tr")).toHaveCount(0);
      await page.goto(sellerUrl);
      await expect(page).toHaveURL(sellerUrl);
      await expect(page.getByText("بایگانی‌شده", { exact: true })).toBeVisible();
      await expect(page.getByRole("link", { name: "مشاهده رسید" })).toHaveAttribute("href", new URL(receiptUrl).pathname);
    });

    await test.step("Block cancelled, expired, and invalid links", async () => {
      await openMenu(page, "لینک‌های پرداخت");
      const cancelled = await createLink(page, "آزمون لغو");
      await page.getByRole("button", { name: "لغو لینک", exact: true }).click();
      await page.keyboard.press("Escape");
      await expect(page.getByText("در انتظار پرداخت", { exact: true }).first()).toBeVisible();
      await checkout.goto(cancelled);
      await checkout.getByRole("button", { name: startPayment }).click();
      await expect(checkout.getByRole("button", { name: settlePayment })).toBeVisible();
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
      const mobileMenu = page.getByRole("button", { name: "باز کردن منوی پنل" });
      if (await mobileMenu.isVisible()) await mobileMenu.click();
      const nav = page.getByRole("navigation", { name: "منوی پنل" });
      await expect(nav.getByRole("link", { name: "حساب کاربری" })).toHaveCount(0);
      const accountButton = page.getByRole("button", { name: "منوی حساب کاربری" });
      await expect(accountButton.getByText("فروشنده آزمون")).toBeVisible();
      await expect(accountButton.getByText(toFaDigits(`0${phoneNumber.slice(3)}`))).toBeVisible();
      await accountButton.click();
      await page.getByRole("link", { name: "مشاهده پروفایل" }).click();
      await expect(page.getByRole("heading", { name: "اطلاعات حساب کاربری" })).toBeVisible();
      await checkLayout(page);
      await page.getByRole("link", { name: "بازگشت", exact: true }).click();
      await expect(page).toHaveURL(/\/dashboard$/);
      if (await mobileMenu.isVisible()) await mobileMenu.click();
      await accountButton.click();
      await page.locator('[data-slot="sidebar-footer"]').getByRole("button", { name: "خروج از حساب", exact: true }).click();
      await expect(page).toHaveURL(/\/login$/);
      await page.goto("/dashboard");
      await expect(page).toHaveURL(/\/login$/);
      await page.getByLabel("شماره موبایل").fill(phoneNumber);
      await page.getByLabel("رمز عبور").fill(password);
      await page.getByRole("button", { name: "ورود", exact: true }).click();
      await expect(page.getByRole("heading", { name: "داشبورد", exact: true })).toBeVisible();
      await expect(page.getByRole("link", { name: title, exact: true })).toHaveCount(3);
    });

    await test.step("Search, filter and preview recent transactions from home", async () => {
      const recent = page.getByRole("region", { name: "آخرین تراکنش‌ها" });
      const tiles = page.getByRole("region", { name: "آمار پرداخت" }).locator('[data-slot="stat-tile"]');
      await expect(tiles).toHaveCount(4);
      for (const surface of [...await tiles.all(), recent]) {
        await expect(surface).toHaveCSS("box-shadow", "none");
        await expect(surface).toHaveCSS("border-top-width", "1px");
      }
      await expect(recent.getByRole("toolbar", { name: "فیلتر وضعیت" })).toHaveCount(0);
      const mobile = testInfo.project.name === "mobile";
      const filter = recent.getByRole(mobile ? "button" : "combobox", { name: "فیلتر وضعیت تراکنش" });
      const filterSheet = page.getByRole("dialog", { name: "فیلترها" });
      async function pickStatus(label: string) {
        await filter.click();
        await (mobile ? filterSheet : page.getByRole("listbox"))
          .getByRole(mobile ? "button" : "option", { name: label, exact: true }).click();
        if (mobile) await filterSheet.getByRole("button", { name: "بستن" }).click();
      }
      await expect(page.getByRole("link", { name: "مشاهده همه تراکنش‌ها" })).toHaveCount(0);
      const sort = recent.getByRole("combobox", { name: "مرتب‌سازی تراکنش‌ها" });
      const sortLabels = ["جدیدترین", "قدیمی‌ترین", "بیشترین مبلغ", "کمترین مبلغ"];
      if (mobile) {
        await expect(sort).toHaveCount(0);
        const cards = await Promise.all((await tiles.all()).map(tile => tile.boundingBox()));
        expect(new Set(cards.map(card => card?.x)).size).toBe(1);
        expect(new Set(cards.map(card => card?.y)).size).toBe(4);
        await filter.click();
        const sortGroup = filterSheet.getByRole("group", { name: "مرتب‌سازی" });
        await expect(sortGroup.getByRole("button")).toHaveText(sortLabels);
        const lowest = sortGroup.getByRole("button", { name: "کمترین مبلغ" });
        await lowest.click();
        await expect(lowest).toHaveAttribute("aria-pressed", "true");
        await sortGroup.getByRole("button", { name: "جدیدترین" }).click();
        await filterSheet.getByRole("button", { name: "بستن" }).click();
      } else {
        await sort.press("Enter");
        await expect(page.getByRole("option")).toHaveText(sortLabels);
        await page.getByRole("listbox").screenshot({ path: testInfo.outputPath("dashboard-sort.png"), animations: "disabled" });
        await page.getByRole("option", { name: "کمترین مبلغ" }).click();
        await expect(sort).toHaveText("کمترین مبلغ");
        await sort.click();
        await page.getByRole("option", { name: "جدیدترین" }).click();
      }
      await expect(page.getByRole("region", { name: "روند دریافتی‌ها" }).getByRole("figure")).toBeVisible();
      const search = recent.getByRole("searchbox", { name: "جست‌وجوی تراکنش" });
      if (mobile) {
        await expect(search).toHaveCount(0);
        await recent.getByRole("button", { name: "باز کردن جست‌وجوی تراکنش" }).click();
        await expect(search).toBeFocused();
        const tableWidth = (await recent.locator("[data-slot=table-container]").boundingBox())!.width;
        expect((await search.locator("..").boundingBox())!.width).toBeGreaterThan(tableWidth);
      }
      await expect(search).toHaveAttribute("placeholder", "عنوان یا شناسه پرداخت");
      await expect(search).toHaveCSS("font-size", "12px");
      const placeholderFits = await search.evaluate(async (input: HTMLInputElement) => {
        await document.fonts.ready;
        const style = getComputedStyle(input, "::placeholder");
        const context = document.createElement("canvas").getContext("2d")!;
        context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        return context.measureText(input.placeholder).width <= input.clientWidth;
      });
      expect(placeholderFits).toBe(true);
      const searchField = search.locator("..");
      await expect(searchField).toHaveCSS("box-shadow", "none");
      if (!mobile) await expect(filter).toHaveCSS("box-shadow", await sort.evaluate(element => getComputedStyle(element).boxShadow));
      await search.focus();
      await expect(search).toHaveCSS("outline-style", "none");
      await expect(searchField).toHaveCSS("outline-style", "solid");
      await expect(searchField).toHaveCSS("box-shadow", "none");
      if (!mobile) {
        const searchBox = (await searchField.boundingBox())!;
        const filterBox = (await filter.boundingBox())!;
        expect(searchBox.x).toBeGreaterThanOrEqual(filterBox.x + filterBox.width);
        expect(Math.abs(searchBox.y - filterBox.y)).toBeLessThan(3);
        const titleBox = (await recent.getByRole("heading", { name: "آخرین تراکنش‌ها" }).boundingBox())!;
        expect(titleBox.x).toBeGreaterThan(searchBox.x + searchBox.width);
        expect(Math.abs(titleBox.y + titleBox.height / 2 - searchBox.y - searchBox.height / 2)).toBeLessThan(3);
      }
      await pickStatus("ناموفق");
      await expect(recent.getByRole("button", { name: "پاک کردن فیلترها" })).toHaveCount(0);
      if (!mobile) await expect(recent.getByRole("columnheader", { name: "وضعیت" })).toBeVisible();
      await expect(recent.locator("tbody tr")).toHaveCount(1);
      await expect(recent.getByText("ناموفق", { exact: true }).last()).toBeVisible();
      await search.fill("عنوان ناموجود");
      await expect(recent.getByText("نتیجه‌ای با این فیلتر پیدا نشد.")).toBeVisible();
      await recent.getByRole("button", { name: "پاک کردن جست‌وجو", exact: true }).click();
      await pickStatus("رها شده");
      await expect(recent.getByRole("link", { name: title, exact: true })).toHaveCount(1);
      await expect(recent.locator("tbody tr").filter({ hasNotText: "رهاشده" })).toHaveCount(0);
      await pickStatus("موفق");
      await expect(recent.locator("tbody tr")).toHaveCount(1);
      await expect(recent.getByRole("link", { name: title, exact: true })).toHaveCount(1);
      const paymentLinks = recent.getByRole("link", { name: "مشاهده لینک", exact: true });
      await expect(paymentLinks).toHaveCount(1);
      for (const link of await paymentLinks.all()) {
        await expect(link).toHaveAttribute("href", new URL(publicUrl).pathname);
      }
      const successfulRow = recent.getByRole("row").filter({ has: page.getByText("موفق", { exact: true }) });
      await expect(successfulRow.locator("time")).toBeVisible();
      await expect(recent.locator("tbody time")).toHaveCount(1);
      if (mobile) {
        const details = successfulRow.getByRole("link", { name: `جزئیات تراکنش ${title}` });
        const titleLink = successfulRow.getByRole("link", { name: title, exact: true });
        const row = (await successfulRow.boundingBox())!;
        const action = (await details.boundingBox())!;
        const titleBounds = (await titleLink.boundingBox())!;
        const titleInset = row.x + row.width - titleBounds.x - titleBounds.width;
        expect(Math.abs(action.x - row.x - titleInset)).toBeLessThan(1);
        await expect(details).toHaveAttribute("href", (await titleLink.getAttribute("href"))!);
        await details.click();
        await expect(page.getByRole("heading", { name: "جزئیات تراکنش" })).toBeVisible();
        await expect(page.getByRole("dialog", { name: title })).toHaveCount(0);
        await page.goBack();
      } else {
        for (const [status, suffix] of [["موفق", "success"], ["ناموفق", "failure"], ["رها شده", "abandoned"]]) {
          if (suffix !== "success") await pickStatus(status);
          const preview = recent.getByRole("button", { name: `پیش‌نمایش تراکنش ${title}`, exact: true });
          await preview.press("Enter");
          const sheet = page.getByRole("dialog", { name: title });
          await expect(sheet.getByRole("heading", { name: "تاریخچه تراکنش" })).toBeVisible();
          await expect(sheet.getByRole("region", { name: "تاریخچه تراکنش" }).getByText(status, { exact: true })).toBeVisible();
          const paymentDate = sheet.locator("[data-slot=description-list-item]").filter({ hasText: "تاریخ پرداخت" });
          if (suffix === "success") {
            await expect(paymentDate.locator("time")).toHaveAttribute("datetime", (await successfulRow.locator("time").getAttribute("datetime"))!);
          } else {
            await expect(paymentDate.getByLabel("پرداخت نشده")).toHaveText("—");
          }
          await expect(sheet.getByRole("link", { name: "مشاهده لینک" })).toHaveAttribute("href", new URL(publicUrl).pathname);
          await expect(sheet.getByText("پیش‌نمایش تراکنش", { exact: true })).toHaveCount(0);
          await expect(sheet.getByRole("link", { name: /جزئیات کامل تراکنش|جزئیات تراکنش و رسید/ })).toHaveCount(0);
          if (suffix === "success") {
            await expect(sheet.getByText(trackingCode, { exact: true })).toBeVisible();
            const download = page.waitForEvent("download");
            await sheet.getByRole("link", { name: "دانلود اطلاعات تراکنش" }).click();
            expect((await download).suggestedFilename()).toMatch(/^transaction-.*\.txt$/);
          } else {
            await expect(sheet.getByText("کد رهگیری", { exact: true })).toHaveCount(0);
          }
          await expect.poll(async () => (await sheet.boundingBox())?.x).toBe(0);
          await page.screenshot({ path: testInfo.outputPath(`dashboard-preview-${suffix}.png`), animations: "disabled" });
          await page.keyboard.press("Escape");
          await expect(sheet).not.toBeVisible();
          await expect(preview).toBeFocused();
        }
      }
      await checkLayout(page);
      await page.screenshot({ path: testInfo.outputPath("dashboard-transactions.png"), fullPage: true });
    });

    await test.step("Change the dashboard period while preserving the recent table", async () => {
      const periods = page.getByRole("navigation", { name: "بازه آمار پرداخت" });
      const openPeriods = () => page.getByLabel(/^بازه آمار پرداخت،/).click({ timeout: 5000 });
      await openPeriods();
      if (testInfo.project.name === "mobile") {
        await expect(page.getByRole("dialog", { name: "بازه آمار پرداخت" })).toContainText("۳۰ روز اخیر");
      }
      await periods.getByRole("link", { name: "۳۰ روز اخیر" }).click();
      await expect(page).toHaveURL(/period=month/);
      await openPeriods();
      await expect(periods.getByRole("link", { name: "۳۰ روز اخیر" })).toHaveAttribute("aria-current", "page");
      await periods.getByRole("button", { name: "بازه دلخواه" }).click();
      const calendar = page.getByRole("form", { name: "انتخاب بازه دلخواه" });
      if (testInfo.project.name === "mobile") {
        await expect(page.getByRole("dialog", { name: "بازه دلخواه" }).getByRole("form")).toBeVisible();
      }
      await expect(periods).toBeHidden();
      await expect(calendar.getByRole("group")).toHaveCount(2);
      const nextMonthDays = calendar.getByRole("group").nth(1).getByRole("button");
      const from = (await nextMonthDays.nth(0).getAttribute("aria-label"))!;
      const to = (await nextMonthDays.nth(1).getAttribute("aria-label"))!;
      const applyRange = calendar.getByRole("button", { name: "انتخاب بازه", exact: true });
      await expect(applyRange).toBeDisabled();
      await nextMonthDays.nth(0).click();
      await nextMonthDays.nth(1).click();
      await applyRange.click();
      await expect(page).toHaveURL(/period=custom/);
      await expect(page.getByLabel(`بازه آمار پرداخت، ${from} - ${to}`, { exact: true })).toBeVisible();
      await expect(page.getByText("در این بازه پرداخت موفقی ثبت نشده است.")).toBeVisible();
      await expect(page.getByRole("region", { name: "آمار لینک‌های پرداخت" })).toHaveCount(0);
      await expect(page.getByRole("region", { name: "آخرین تراکنش‌ها" }).locator("tbody tr").first()).toBeVisible();
      await openPeriods();
      await periods.getByRole("link", { name: "۷ روز اخیر" }).click();
      await expect(page).toHaveURL(/period=week/);
      await expect(page.getByRole("region", { name: "روند دریافتی‌ها" }).getByRole("figure")).toBeVisible();
    });

    await test.step("Paginate a full and partially full page of recent transactions", async () => {
      await db.query(`WITH fixture AS (
        INSERT INTO payment_link (business_id, token, title, amount_toman, expires_at, state)
        SELECT b.id, gen_random_uuid()::text, 'آزمون صفحه‌بندی', 1000, now() + interval '1 hour', 'pending'
        FROM business b JOIN "user" u ON u.id = b.owner_id WHERE u."phoneNumber" = $1 RETURNING id
      ) INSERT INTO payment_attempt (link_id, token, scenario, state, expires_at, finished_at)
        SELECT id, gen_random_uuid()::text, 'failure', 'failure', now() + interval '1 hour', now()
        FROM fixture CROSS JOIN generate_series(1, 8)`, [phoneNumber]);
      await page.reload();
      const recent = page.getByRole("region", { name: "آخرین تراکنش‌ها" });
      const mobile = testInfo.project.name === "mobile";
      if (mobile) await recent.getByRole("button", { name: "باز کردن جست‌وجوی تراکنش" }).click();
      await recent.getByRole("searchbox", { name: "جست‌وجوی تراکنش" }).fill("آزمون صفحه‌بندی");
      if (mobile) await recent.getByRole("button", { name: "بستن جست‌وجوی تراکنش" }).click();
      const rows = recent.locator("tbody tr");
      await expect(rows).toHaveCount(6);
      await rows.first().hover();
      await expect(rows.first()).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await expect(rows.first().getByRole("link", { name: "مشاهده لینک" })).toHaveCSS("text-decoration-line", "none");
      await recent.screenshot({ path: testInfo.outputPath("recent-full.png"), animations: "disabled" });
      const next = recent.getByRole("button", { name: "صفحهٔ بعدی" });
      await next.click();
      await expect(rows).toHaveCount(2);
      await expect(next).toBeDisabled();
      await expect(recent.getByText(/۸ تراکنش.*صفحه ۲ از ۲/)).toBeVisible();
      await recent.screenshot({ path: testInfo.outputPath("recent-two-rows.png"), animations: "disabled" });
      await recent.getByRole("button", { name: "صفحهٔ اول" }).click();
      await expect(rows).toHaveCount(6);
    });

    await test.step("Read a successful payment notification and scroll a long mobile list", async () => {
      const mobile = testInfo.project.name === "mobile";
      const trigger = page.getByRole("button", { name: "اعلان‌ها", exact: true });
      const panel = page.getByRole(mobile ? "dialog" : "region", { name: "اعلان‌ها", exact: true });
      await expect(trigger.getByRole("img", { name: "اعلان خوانده‌نشده" })).toBeVisible();
      await trigger.click();
      await expect(panel.getByText(title, { exact: true })).toBeVisible();
      if (!mobile) await panel.screenshot({ path: testInfo.outputPath("dashboard-notifications.png"), animations: "disabled" });
      await panel.getByRole("button", { name: "علامت‌گذاری به‌عنوان خوانده‌شده" }).click();
      await expect(panel.getByRole("button", { name: "همه خوانده شده" })).toBeDisabled();
      await expect(trigger.getByRole("img", { name: "اعلان خوانده‌نشده" })).toHaveCount(0);
      await page.reload();
      await trigger.click();
      await expect(panel.getByRole("button", { name: "همه خوانده شده" })).toBeDisabled();

      if (mobile) {
        await panel.getByRole("button", { name: "بستن" }).click();
        await expect(panel).toBeHidden();
        await db.query(`WITH links AS (
          INSERT INTO payment_link (business_id, token, title, amount_toman, expires_at, state)
          SELECT b.id, gen_random_uuid()::text, 'اعلان آزمایشی ' || n, 1000, now() + interval '1 hour', 'paid'
          FROM business b JOIN "user" u ON u.id = b.owner_id CROSS JOIN generate_series(1, 16) n
          WHERE u."phoneNumber" = $1 RETURNING id
        ) INSERT INTO payment_attempt (link_id, token, scenario, state, expires_at, finished_at, receipt_token, tracking_code, notify_in_panel)
          SELECT id, gen_random_uuid()::text, 'success', 'success', now() + interval '1 hour', now(),
            gen_random_uuid()::text, gen_random_uuid()::text, true FROM links`, [phoneNumber]);
        await trigger.click();
        const list = panel.getByRole("region", { name: "فهرست اعلان‌ها" });
        await expect(list.getByRole("listitem")).toHaveCount(17);
        await expect(list).toHaveCSS("height", "400px");
        await expect(panel.getByRole("link", { name: "مشاهده همه", exact: true })).toHaveCount(0);
        await list.evaluate(element => { element.scrollTop = element.scrollHeight; });
        await expect.poll(() => list.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
        await expect(panel.getByRole("heading", { name: "اعلان‌ها" })).toBeInViewport();
        await panel.getByRole("button", { name: "همه خوانده شده" }).click();
        await expect(panel.getByRole("button", { name: "علامت‌گذاری به‌عنوان خوانده‌شده" })).toHaveCount(0);
      }
    });

    await test.step("Paginate filtered payment links", async () => {
      await db.query(`INSERT INTO payment_link (business_id, token, title, amount_toman, created_at, expires_at)
        SELECT b.id, gen_random_uuid()::text, 'آزمون فهرست لینک ' || n, 1000,
          CASE WHEN n = 0 THEN now() - interval '1 day' ELSE now() - (12 - n) * interval '1 millisecond' END,
          now() + (20 - n) * interval '1 hour'
        FROM business b JOIN "user" u ON u.id = b.owner_id CROSS JOIN generate_series(0, 12) n
        WHERE u."phoneNumber" = $1`, [phoneNumber]);
      const filters = new URLSearchParams({ q: "آزمون فهرست لینک", status: "pending" });
      await page.goto(`/dashboard/payment-links?${filters}`);
      const card = page.getByRole("region", { name: "لینک‌های پرداخت", exact: true });
      const table = page.getByRole("table", { name: "فهرست لینک‌های پرداخت" });
      await expect(table.locator("tbody tr")).toHaveCount(10);
      await expect(table.locator("tbody tr").first().getByRole("link").first()).toHaveText("آزمون فهرست لینک 12");
      await expect(card.getByText(/۱۲ لینک پرداخت.*صفحه ۱ از ۲/).filter({ visible: true })).toBeVisible();
      await expect(card).toHaveCSS("padding", "16px");
      await page.getByRole("button", { name: "صفحهٔ بعدی" }).click();
      filters.set("page", "2");
      await expect(page).toHaveURL(url => url.searchParams.toString() === filters.toString());
      await expect(table.locator("tbody tr")).toHaveCount(2);
      await page.reload();
      await expect(table.locator("tbody tr")).toHaveCount(2);
      await page.getByRole("button", { name: "صفحهٔ اول" }).click();
      await expect(table.locator("tbody tr")).toHaveCount(10);
      const dateTrigger = page.getByRole("button", { name: /^بازه تاریخ ساخت لینک/ });
      await expect(dateTrigger).toHaveAttribute("aria-label", "بازه تاریخ ساخت لینک، امروز");
      await expect(page.getByText("فیلترهای پیشرفته", { exact: true })).toHaveCount(0);
      await dateTrigger.click();
      await page.getByRole("navigation", { name: "بازه تاریخ ساخت لینک" }).getByRole("link", { name: "۷ روز اخیر" }).click();
      await expect(page).toHaveURL(url => Boolean(url.searchParams.get("createdFrom") && url.searchParams.get("createdTo"))
        && url.searchParams.get("status") === "pending");
      await expect(card.getByText(/۱۳ لینک پرداخت.*صفحه ۱ از ۲/)).toBeVisible();
      await expect(table.locator("tbody tr").first().getByRole("link").first()).toHaveText("آزمون فهرست لینک 12");
      await page.getByRole("button", { name: "صفحهٔ بعدی" }).click();
      await expect(table.locator("tbody tr").last().getByRole("link").first()).toHaveText("آزمون فهرست لینک 0");
      await checkLayout(page);

      const mobileExport = testInfo.project.name === "mobile";
      const exportButton = page.getByRole("button", { name: mobileExport ? "دریافت خروجی" : "دانلود خروجی" });
      for (const format of ["CSV", "PDF"]) {
        await exportButton.focus();
        await page.keyboard.press("Enter");
        const downloadPromise = page.waitForEvent("download");
        await page.getByRole("button", { name: `${mobileExport ? "دانلود" : "نسخه"} ${format}` }).click();
        const download = await downloadPromise;
        const filename = `paylink-payment-links.${format.toLowerCase()}`;
        expect(download.suggestedFilename()).toBe(filename);
        const data = await readFile(await download.path());
        if (format === "CSV") {
          expect(data.toString().trim().split("\r\n")).toHaveLength(14);
          expect(data.toString()).toContain('"آزمون فهرست لینک 12","1000"');
        } else {
          expect(data.subarray(0, 5).toString()).toBe("%PDF-");
          await download.saveAs(testInfo.outputPath(filename));
        }
      }
      expect((await guest.request.get("/dashboard/payment-links/export?format=csv")).status()).toBe(401);

      await page.goto("/dashboard/payment-links?archive=archived&status=pending");
      await expect(page).toHaveURL(/\/dashboard\/payment-links\?status=pending$/);
      await expect(page).toHaveTitle("لینک‌های پرداخت | پی‌لینک");
      await expect(table.getByText(/آزمون فهرست لینک/).first()).toBeVisible();
    });
  } finally {
    await guest.close();
    try {
      await db.query('DELETE FROM "user" WHERE "phoneNumber" = $1', [phoneNumber]);
    } finally {
      await db.end();
    }
  }
});
