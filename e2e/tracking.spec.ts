import { expect, test } from "@playwright/test";
import { email, password, signIn } from "./sign-in";

test.skip(process.env.NEXT_PUBLIC_STATIC_DEMO === "false", "Browser demo only");

test("Track a saved application, recheck its status and open its details", async ({
  page,
}) => {
  await signIn(page, "/services/graduation");
  await page.getByRole("button", { name: "Start application" }).click();
  await expect(page.getByText(/Tracking number · DEMO-1/)).toBeVisible();
  const details = page.url();
  const track = page.getByRole("link", { name: "Track Application" });
  await track.click();
  await expect(page).toHaveURL("/track-application");
  const input = page.getByLabel("Tracking number");
  const submit = page.getByRole("button", { name: "Check Status" });
  const alert = page.getByRole("main").getByRole("alert");
  await input.fill("   ");
  await submit.click();
  await expect(alert).toHaveText("Enter your tracking number.");
  await input.fill("DEMO-10");
  await submit.click();
  await expect(alert).toContainText("No application found");
  await input.fill(" demo-1 ");
  await input.press("Enter");
  await expect(page.getByRole("status")).toContainText("Draft");
  await expect(alert).toHaveCount(0);
  await input.fill("DEMO-");
  await expect(page.getByRole("link", { name: "View details" })).toHaveCount(0);
  await input.fill("DEMO-1");
  await submit.click();
  await page.getByRole("link", { name: "View details" }).click();
  await expect(page).toHaveURL(details);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(
    page.getByRole("heading", { name: "Payment", exact: true }),
  ).toBeVisible();
  await track.click();
  await input.fill("DEMO-1");
  await submit.click();
  await expect(page.getByRole("status")).toContainText("Payment pending");
});

test("Guests on mobile can enter a number and sign in without losing it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await signIn(page, "/services/graduation");
  await page.getByRole("button", { name: "Start application" }).click();
  await expect(page.getByText(/Tracking number · DEMO-1/)).toBeVisible();
  await page
    .getByRole("banner")
    .getByRole("button", { name: "Logout" })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Close" }).click();
  await page.getByRole("link", { name: "Track Application" }).click();
  await expect(
    page.getByRole("heading", { name: "Track Application" }),
  ).toBeVisible();
  await page.getByLabel("Tracking number").fill("DEMO-1");
  await page.getByRole("button", { name: "Check Status" }).click();
  await dialog.locator("#login-email").fill(email);
  await dialog.locator("#login-password").fill(password);
  await dialog.getByRole("button", { name: "Login", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Draft");
  await expect(page.getByLabel("Tracking number")).toHaveValue("DEMO-1");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});
