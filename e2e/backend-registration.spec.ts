import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test.skip(
  process.env.BACKEND_E2E !== "1",
  "Requires a local API and the registration seed",
);
test.use({ baseURL: process.env.ORIGIN || "http://localhost:3108" });

test("Submit and track private assistance through the API", async ({
  page,
}) => {
  const email = randomUUID() + "@example.test";
  const password = randomUUID();
  await page.goto("/uam-migration");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Create account" }).click();
  await dialog.getByLabel("Full name").fill("Test Applicant");
  await dialog.getByLabel("Mobile number").fill("9876543210");
  await dialog.getByLabel("Email address").fill(email);
  await dialog.getByLabel("Password (12+ characters)").fill(password);
  await dialog.getByLabel("Confirm password").fill(password);
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Create account" }).click();
  await expect(dialog.locator("#login-email")).toHaveValue(email);
  await dialog.locator("#login-password").fill(password);
  await dialog.getByRole("button", { name: "Login", exact: true }).click();
  await page.getByLabel("UAM number").fill("XX00A9999999");
  await page.getByRole("combobox", { name: "State" }).selectOption("Bihar");
  await page.getByLabel("No", { exact: true }).check();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Review details" }).click();
  const response = page.waitForResponse("**/api/registrations");
  await page.getByRole("button", { name: "Continue to payment" }).click();
  const submitted = await response;
  expect(submitted.status()).toBe(200);
  await expect(page).toHaveURL(/\/dashboard\/applications\/\w+$/);
  const id = page.url().split("/").pop();
  const tracking = page.getByText(/Tracking number · APP-/);
  await expect(tracking).toBeVisible();
  const number = (await tracking.innerText()).match(/APP-[A-F0-9]{18}/)![0];
  await page.getByText("Submitted registration details").click();
  await expect(page.getByText("XX00A9999999")).toBeVisible();
  await page.getByRole("link", { name: "Track Application" }).click();
  await page.getByLabel("Tracking number").fill(number.toLowerCase());
  await page.getByRole("button", { name: "Check Status" }).click();
  await expect(page.getByRole("status")).toContainText("Payment pending");
  await expect(
    page.getByRole("link", { name: "View details" }),
  ).toHaveAttribute("href", "/dashboard/applications/" + id);

  for (const path of ["/assisted-uam", "/new-registration"]) {
    await page.goto(path);
    await page
      .getByRole("combobox", { name: "State" })
      .selectOption("Maharashtra");
    if (path === "/assisted-uam") {
      await page
        .getByLabel("Udyam registration number")
        .fill("UDYAM-MH-01-1234567");
      await page.getByLabel("Email ID").fill("");
      await page.getByLabel("Mobile number").fill("");
    } else {
      await page.getByLabel("Office address").fill("Test office");
      await page.getByLabel("Pincode").fill("411001");
      await page
        .getByRole("combobox", { name: "District" })
        .selectOption("Pune");
      await page.getByLabel("Social category").selectOption("General");
      await page
        .getByLabel("Type of organisation")
        .selectOption("Co-operative Society");
      await page.getByPlaceholder("dd/mm/yyyy").fill("28/02/2025");
      await page
        .locator("input[type=file]")
        .setInputFiles("public/samples/graduation.pdf");
    }
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Review details" }).click();
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await page.getByText("Submitted registration details").click();
    for (const value of path === "/assisted-uam"
      ? ["UDYAM-MH-01-1234567"]
      : ["graduation.pdf", "28/02/2025", "Co-operative Society"]) {
      await expect(page.getByText(value)).toBeVisible();
    }
  }
});
