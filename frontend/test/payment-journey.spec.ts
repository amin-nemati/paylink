import { expect, test } from "@playwright/test";

test.use({ launchOptions: { args: ["--enable-unsafe-swiftshader"] } });

test("the login illustration loops on desktop and skips the canvas on mobile", async ({ page }, testInfo) => {
  await page.goto("/login");
  const aside = page.getByRole("complementary", { name: "درباره پی‌لینک" });
  if (testInfo.project.name === "mobile") {
    await expect(aside).toBeHidden();
    await expect(page.locator("canvas")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "ورود", exact: true })).toBeVisible();
    return;
  }

  await expect(aside.getByText("پرداخت با یک لینک", { exact: true })).toBeVisible();
  await expect(aside.getByText("لینک پرداخت بسازید، برای مشتری بفرستید و نتیجه را در پنل ببینید.")).toBeVisible();
  const canvas = aside.locator("canvas");
  const playing = aside.locator('[data-journey="playing"] canvas');
  await expect(playing).toBeVisible();
  await expect(aside.getByRole("button")).toHaveCount(0);
  const startsAt = performance.now();
  await expect(aside.locator('[data-journey="intermission"] canvas')).toBeVisible({ timeout: 15_000 });
  const pausesAt = performance.now();
  expect(pausesAt - startsAt).toBeGreaterThan(7_500);
  const pausedFrame = await canvas.screenshot();
  expect((await canvas.screenshot()).equals(pausedFrame)).toBe(true);
  await expect(playing).toBeVisible({ timeout: 4_000 });
  expect(performance.now() - pausesAt).toBeGreaterThan(1_500);
  await expect.poll(async () => (await canvas.screenshot()).equals(pausedFrame)).toBe(false);
  await page.screenshot({ path: testInfo.outputPath("login-payment-journey.png"), animations: "disabled" });

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(aside.locator('[data-journey="complete"] canvas')).toBeVisible();
});

test("the login illustration has a static fallback without WebGL", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "The illustration is hidden on mobile.");
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        if (type !== "webgl2") return Reflect.apply(getContext, this, [type, ...args]);
        document.documentElement.dataset.webglBlocked = "true";
        return null;
      },
    });
  });
  await page.goto("/login");
  const aside = page.getByRole("complementary", { name: "درباره پی‌لینک" });
  await expect(page.locator("html")).toHaveAttribute("data-webgl-blocked", "true");
  await expect(aside.locator("svg").first()).toBeVisible();
  await expect(aside.locator("canvas")).toHaveCount(0);
});
