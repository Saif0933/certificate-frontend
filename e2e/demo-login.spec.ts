import { expect, test } from "@playwright/test";

test.skip(process.env.NEXT_PUBLIC_STATIC_DEMO === "false", "Browser demo only");

test("Built-in login works in a fresh browser without registering", async ({
  page,
}) => {
  await page.goto("/new-registration");
  const dialog = page.getByRole("dialog");
  const submit = dialog.getByRole("button", { name: "Login", exact: true });
  await dialog.getByLabel("Email address").fill("DEMO@example.com");
  await dialog.locator("#login-password").fill("InvalidPass1234");
  await submit.click();
  await expect(dialog.getByRole("alert")).toContainText(
    "Incorrect email or password",
  );
  await dialog.locator("#login-password").fill("DemoPass1234");
  await submit.click();
  await expect(page.getByLabel(/Applicant name/i)).toHaveValue("Demo User");
  await page.reload();
  await expect(page.getByLabel(/Email ID/i)).toHaveValue("demo@example.com");
  await page
    .getByRole("banner")
    .getByRole("button", { name: "Logout" })
    .click();
  await expect(dialog).toBeVisible();
  await page.goto("/login");
  await page.getByRole("button", { name: "Fill demo details" }).click();
  await expect(page.locator("#login-email")).toHaveValue("demo@example.com");
  await expect(page.locator("#login-password")).toHaveValue("DemoPass1234");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await expect(page).toHaveURL("/dashboard");
  await page.goto("/dashboard/profile");
  await expect(page.getByText(/demo password is fixed/i)).toBeVisible();
  await expect(page.getByLabel("Current password")).toHaveCount(0);
});

test.describe("Narrow mobile preview", () => {
  test.use({
    viewport: { width: 295, height: 511 },
    deviceScaleFactor: 1.5,
    isMobile: true,
    hasTouch: true,
  });
  test("Header, menu and demo sign-in on a phone", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window.crypto, "subtle", { value: undefined });
      Object.defineProperty(window.crypto, "randomUUID", { value: undefined });
    });
    await page.goto("/");
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Close" }).tap();
    const bar = page.getByRole("banner");
    const menu = bar.getByRole("button", { name: "Toggle menu" });
    const login = bar.getByRole("link", { name: "Login" });
    const faq = bar.getByRole("link", { name: "FAQs" });
    await page.evaluate(() => document.fonts.ready);
    await expect(faq).toBeHidden();
    await expect(login).toBeVisible();
    expect((await bar.boundingBox())!.height).toBeLessThan(72);
    expect((await login.boundingBox())!.height).toBeLessThan(48);
    expect(
      (await bar.getByRole("link", { name: "Udyamseva" }).boundingBox())!
        .width,
    ).toBeLessThan((await login.boundingBox())!.x);
    await menu.tap();
    await expect(faq).toBeVisible();
    await expect(bar.locator('a[href="/support"]')).toHaveCount(0);
    await menu.tap();
    await login.tap();
    await dialog.getByRole("button", { name: "Fill demo details" }).tap();
    const submit = dialog.getByRole("button", { name: "Login", exact: true });
    await expect(submit).toBeInViewport({ ratio: 0.99 });
    await submit.tap();
    await expect(bar.getByRole("button", { name: "Logout" })).toBeVisible();
    await expect(bar.getByRole("link", { name: "Dashboard" })).toHaveCount(0);
    await expect(dialog).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(295);
  });
});
