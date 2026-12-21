import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  const login = page
    .getByRole("banner")
    .getByRole("button", { name: "Login", exact: true });
  test.skip(!(await login.count()), "Requires static demo mode");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await login.click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("Account dialog opens on demand and stays dismissed on reload", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const dialog = page.getByRole("dialog");
  expect(
    await dialog.evaluate((box) => box.scrollWidth <= box.clientWidth),
  ).toBe(true);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.locator("#registration")).toBeVisible();
  await expect(dialog).toBeHidden();
});

test("Create an account, sign in and check a sample certificate", async ({
  page,
  context,
}) => {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Create account" }).click();
  const email = "sample@example.test";
  const password = "ExampleOnly1234";
  await dialog.getByLabel("Full name").fill("Demo Visitor");
  await dialog.getByLabel("Mobile number").fill("9000000000");
  await dialog.getByLabel("Email address").fill(email);
  await dialog.getByLabel("Password (12+ characters)").fill(password);
  await dialog.getByLabel("Confirm password").fill(password);
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Create account" }).click();
  await expect(dialog.getByText("Account created")).toBeVisible();
  await expect(dialog.locator("#login-email")).toHaveValue(email);
  await dialog.locator("#login-password").fill(password);
  await dialog.getByRole("button", { name: "Login" }).click();
  await page.waitForURL("**/dashboard");
  await page.goto("/dashboard/certificates");
  await expect(page.getByText("Download PDF")).toHaveCount(3);
  const download = page.waitForEvent("download");
  await page.getByText("Download PDF").first().click();
  expect((await download).suggestedFilename()).toBe("graduation.pdf");
  await page.getByText("SAMPLE-001", { exact: true }).click();
  await expect(page.getByText("SAMPLE MATCH")).toBeVisible();
  await page.close();
  const next = await context.newPage();
  await next.goto("/login");
  await next.locator("#login-email").fill(email);
  await next.locator("#login-password").fill(password);
  await next.getByRole("button", { name: "Login", exact: true }).click();
  await next.waitForURL("**/dashboard");
});
