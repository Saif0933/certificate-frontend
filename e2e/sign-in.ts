import { expect, type Page } from "@playwright/test";

export const email = "visitor@example.test";
export const password = "TestAccount1234";

export async function createAccount(page: Page) {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Create account" }).click();
  await dialog.getByLabel("Full name").fill("Demo Visitor");
  await dialog.getByLabel("Mobile number").fill("9000000000");
  await dialog.getByLabel("Email address").fill(email);
  await dialog.getByLabel("Password (12+ characters)").fill(password);
  await dialog.getByLabel("Confirm password").fill(password);
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Create account" }).click();
  await expect(dialog.getByText("Account created")).toBeVisible();
  await expect(dialog.locator("#login-email")).toHaveValue(email);
}

export async function signIn(page: Page, path = "/") {
  await page.goto(path);
  await createAccount(page);
  const dialog = page.getByRole("dialog");
  await dialog.locator("#login-password").fill(password);
  await dialog.getByRole("button", { name: "Login", exact: true }).click();
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Dashboard" }),
  ).toBeVisible({ timeout: 15000 });
}
