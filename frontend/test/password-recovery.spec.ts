import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { Pool } from "pg";
import { toFaDigits } from "../lib/persian.ts";
import { testDatabaseUrl } from "../scripts/environment.ts";
import { readSms, testPhone } from "./sms-fixture";

test("a verified mobile number can recover its password and sign in with SMS", async ({ page, request, baseURL }, testInfo) => {
  const phoneNumber = testPhone();
  const password = randomUUID();
  const newPassword = randomUUID();
  const db = new Pool({ connectionString: testDatabaseUrl() });
  const headers = { origin: baseURL! };

  async function expectPlainSpelling() {
    const markedLetters = /[أۀ]|[اهە]\u0654/u;
    await expect(page).not.toHaveTitle(markedLetters);
    expect(await page.getByRole("main").ariaSnapshot()).not.toMatch(markedLetters);
  }

  async function expectMobilePlaceholder() {
    const mobile = page.getByLabel("شماره موبایل");
    await expect(mobile).toHaveAttribute("placeholder", "۰۹۱۲۳۴۵۶۷۸۹");
    await expect(mobile).toHaveCSS("text-align", "right");
    await expect(mobile).toHaveValue("");
  }

  try {
    const send = await request.post("/api/auth/phone-number/send-otp", { headers, data: { phoneNumber } });
    expect(send.ok()).toBeTruthy();
    const signupData = { name: "فروشنده آزمون", businessName: "فروشگاه آزمون", phoneNumber, password };
    const signupCode = await readSms(phoneNumber);
    const unverified = await request.post("/api/phone-signup", {
      headers, data: { ...signupData, code: signupCode === "000000" ? "111111" : "000000" },
    });
    expect(unverified.status()).toBe(422);
    expect((await request.get("/dashboard", { maxRedirects: 0 })).headers().location).toBe("/login");
    const signup = await request.post("/api/phone-signup", { headers, data: { ...signupData, code: signupCode } });
    expect(signup.status()).toBe(204);
    expect((await request.get("/dashboard", { maxRedirects: 0 })).ok()).toBeTruthy();

    await page.goto("/signup");
    await expect(page.getByRole("heading", { name: "ثبت‌نام" })).toBeVisible();
    await expectMobilePlaceholder();
    await expectPlainSpelling();
    await page.goto("/login");
    await expect(page.getByLabel("ایمیل")).toHaveCount(0);
    await expectMobilePlaceholder();
    await expectPlainSpelling();
    await page.getByRole("link", { name: "رمز عبور را فراموش کرده اید؟" }).click();
    await expect(page.getByRole("heading", { name: "فراموشی رمز عبور" })).toBeVisible();
    await expectMobilePlaceholder();
    await expectPlainSpelling();
    const recoveryBack = page.getByRole("link", { name: "بازگشت به ورود", exact: true });
    const [recoveryBackBox, recoveryIconBox] = await Promise.all([recoveryBack.boundingBox(), recoveryBack.locator("svg").boundingBox()]);
    expect(recoveryIconBox!.x).toBeGreaterThan(recoveryBackBox!.x + recoveryBackBox!.width / 2);
    const recoverySend = page.getByRole("button", { name: "ارسال کد بازیابی" });
    await expect(recoverySend).toBeDisabled();
    await page.getByLabel("شماره موبایل").fill("۰۹۱۲");
    await expect(recoverySend).toBeDisabled();
    await page.getByLabel("شماره موبایل").fill(toFaDigits(`0${phoneNumber.slice(3)}`));
    await expect(recoverySend).toBeEnabled();
    await recoverySend.click();
    await expect(page).toHaveURL(/\/otp-verify$/);
    await expect(page.getByRole("heading", { name: "تایید کد پیامکی" })).toBeFocused();
    await expectPlainSpelling();
    await expect(page.getByRole("button", { name: /ارسال دوباره/ })).toBeDisabled();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width);
    const code = await readSms(phoneNumber);
    const otp = page.getByRole("textbox", { name: "رقم ۱" });

    async function resetWith(input: string) {
      await otp.fill(input);
      await page.getByRole("button", { name: "ادامه", exact: true }).click();
      await expect(page.getByRole("heading", { name: "رمز عبور جدید" })).toBeFocused();
      await expectPlainSpelling();
      const save = page.getByRole("button", { name: "ذخیره رمز عبور جدید" });
      await expect(save).toBeDisabled();
      const newPasswordField = page.getByLabel("رمز عبور جدید", { exact: true });
      const strength = page.getByRole("meter", { name: "قدرت رمز عبور" });
      await expect(strength.locator("span")).toHaveCount(3);
      await newPasswordField.fill("x");
      await expect(strength).toHaveAttribute("aria-valuetext", "ضعیف");
      await newPasswordField.fill("12345678");
      await expect(strength).toHaveAttribute("aria-valuetext", "خوب");
      await newPasswordField.fill(newPassword);
      await expect(newPasswordField).toHaveCSS("text-align", "right");
      const [passwordBox, revealBox] = await Promise.all([
        newPasswordField.boundingBox(),
        page.getByRole("button", { name: "نمایش رمز" }).first().boundingBox(),
      ]);
      expect(revealBox!.x).toBeLessThan(passwordBox!.x);
      await expect(page.getByText("حداقل ۸ کاراکتر", { exact: true })).toHaveCount(0);
      await expect(page.getByRole("link", { name: "بازگشت به ورود", exact: true })).toHaveAttribute("href", "/login");
      await expect(save).toBeDisabled();
      const confirmation = page.getByLabel("تکرار رمز عبور جدید", { exact: true });
      await confirmation.fill(password);
      await expect(save).toBeDisabled();
      await confirmation.fill(newPassword);
      await expect(save).toBeEnabled();
      await save.click();
    }

    if (testInfo.project.name === "desktop") {
      await resetWith(code === "000000" ? "111111" : "000000");
      await expect(page.getByText("کد پیامکی نادرست است یا منقضی شده است.")).toBeVisible();
    }
    await resetWith(toFaDigits(code));
    await expect(page.getByRole("heading", { name: "رمز عبور تغییر کرد" })).toBeVisible();
    await expectPlainSpelling();

    expect((await request.get("/dashboard", { maxRedirects: 0 })).headers().location).toBe("/login");
    const replay = await request.post("/api/auth/phone-number/reset-password", {
      headers, data: { phoneNumber, otp: code, newPassword: password },
    });
    expect(replay.status()).toBe(400);
    expect((await request.post("/api/auth/sign-in/email", { headers, data: { email: "test@example.test", password } })).status()).toBe(404);
    await page.getByRole("link", { name: "ورود با رمز تازه" }).click();
    await page.getByLabel("شماره موبایل").fill(phoneNumber);
    await page.getByLabel("رمز عبور", { exact: true }).fill(password);
    await page.getByRole("button", { name: "ورود", exact: true }).click();
    await expect(page.getByText("شماره موبایل یا رمز عبور درست نیست.")).toBeVisible();
    await expectPlainSpelling();
    await page.getByLabel("رمز عبور", { exact: true }).fill(newPassword);
    await page.getByRole("button", { name: "ورود", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.goto("/dashboard/account");
    const accountDetails = page.getByRole("region", { name: "مشخصات صاحب حساب" });
    await expect(accountDetails.getByText(toFaDigits(`0${phoneNumber.slice(3)}`), { exact: true })).toBeVisible();

    const browserErrors: string[] = [];
    page.on("pageerror", (error) => browserErrors.push(error.message));
    await page.getByRole("button", { name: "خروج از حساب" }).click();
    await expect(page).toHaveURL(/\/login$/);
    const login = page.getByRole("button", { name: "ورود", exact: true });
    const phone = page.getByLabel("شماره موبایل");
    const otpLogin = page.getByRole("button", { name: "ورود با رمز یک‌بارمصرف" });
    await expect(login).toBeDisabled();
    const inactiveColor = await login.evaluate((el) => getComputedStyle(el).backgroundColor);
    await page.screenshot({ path: testInfo.outputPath("login.png") });
    await otpLogin.click();
    const otpSend = page.getByRole("button", { name: "ارسال کد", exact: true });
    await expect(otpSend).toBeDisabled();
    await expectPlainSpelling();
    await expectMobilePlaceholder();
    await expect(page.getByText("رمز عبور را بخاطر آوردید؟")).toBeVisible();
    await phone.fill("۰۹۱۲");
    await expect(phone).toHaveCSS("text-align", "right");
    await expect(otpSend).toBeDisabled();
    await phone.fill(phoneNumber);
    await expect(otpSend).toBeEnabled();
    await page.getByRole("link", { name: "بازگشت به ورود" }).click();

    await phone.fill(toFaDigits(`0${phoneNumber.slice(3)}`));
    await expect(login).toBeDisabled();
    await page.getByLabel("رمز عبور", { exact: true }).fill(newPassword);
    await expect(login).toBeEnabled();
    await expect(login).not.toHaveCSS("background-color", inactiveColor);
    await expect(login).toHaveCSS("color", "rgb(255, 255, 255)");
    await otpLogin.click();
    await expect(page.getByRole("heading", { name: "تایید شماره موبایل" })).toBeFocused();
    await expectPlainSpelling();
    await expect(page.getByText("***", { exact: false })).toBeVisible();
    await expect(page.getByRole("textbox", { name: /^رقم / })).toHaveCount(6);
    const confirmOtp = page.getByRole("button", { name: "تایید و ادامه" });
    await expect(confirmOtp).toBeDisabled();
    await expect(page.getByText("رمز عبور را بخاطر آوردید؟")).toBeVisible();
    const back = page.getByRole("link", { name: "بازگشت به ورود" });
    await expect(back).toHaveAttribute("href", "/login");
    await expect(page.getByText(/شماره اشتباه است/)).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath("login-otp.png") });
    const loginCode = await readSms(phoneNumber);
    expect((await request.post("/api/auth/phone-number/verify", {
      headers, data: { phoneNumber, code: loginCode, updatePhoneNumber: true },
    })).status()).toBe(403);
    await otp.fill(toFaDigits(loginCode));
    await confirmOtp.click();
    await expect(page).toHaveURL(/\/dashboard$/);
    expect((await request.post("/api/auth/phone-number/verify", {
      headers, data: { phoneNumber, code: loginCode },
    })).ok()).toBeFalsy();
    expect(browserErrors).toEqual([]);
  } finally {
    try {
      await db.query('DELETE FROM "user" WHERE "phoneNumber" = $1', [phoneNumber]);
    } finally {
      await db.end();
    }
  }
});
