import "dotenv/config";
import QRCode from "qrcode";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test.skip(
  process.env.BACKEND_E2E !== "1",
  "Requires a local API and the registration seed",
);
test.use({ baseURL: process.env.ORIGIN || "http://localhost:3108" });

test("Submit and track private assistance through the API", async ({
  page,
  browser,
}) => {
  test.setTimeout(120000);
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

  await page.goto("/dashboard/applications/" + id);
  await expect(
    page.getByText("Test payment only. No money will be charged."),
  ).toBeVisible();
  await page.getByRole("radio", { name: /UPI/ }).check();
  await page.getByText("On the same device? Show demo code").click();
  const code = await page
    .locator("details p")
    .filter({ hasText: /^\d{6}$/ })
    .innerText();
  await page.getByLabel("Demo code", { exact: true }).fill(code);
  await page.getByRole("button", { name: /Pay .* via UPI/ }).click();
  await page
    .getByLabel("Payment screenshot")
    .setInputFiles({
      name: "test.png",
      mimeType: "image/png",
      buffer: await QRCode.toBuffer("Fictional payment"),
    });
  await page.getByRole("button", { name: "Submit screenshot" }).click();
  await expect(
    page.getByRole("heading", { name: "Pending admin verification" }),
  ).toBeVisible({ timeout: 35000 });
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Pending admin verification" }),
  ).toBeVisible();
  if (process.env.START_E2E_SERVERS === "1") {
    const target = new URL(process.env.DATABASE_URL!);
    expect(target.host).toBe("127.0.0.1:55438");
    expect(target.pathname).toBe("/certify_e2e");
    const { PrismaClient } = await import("@prisma/client");
    const db = new PrismaClient();
    const { TOTP } = await import("otpauth");
    const otp = new TOTP();
    const staff = randomUUID() + "@example.test";
    const admin = await browser.newPage({ baseURL: process.env.ORIGIN });
    try {
      await db.user.create({
        data: {
          name: "Test reviewer",
          mobile: "9000000000",
          email: staff,
          verified: true,
          password: await (await import("argon2")).hash(password),
          mfa: (await import("../api/secrets")).protect(otp.secret.base32),
          userRoles: { create: { role: { connect: { name: "ADMIN" } } } },
        },
      });
      await admin.goto("/login");
      await admin.locator("#login-email").fill(staff);
      await admin.locator("#login-password").fill(password);
      const login = admin.getByRole("button", { name: "Login", exact: true });
      await login.click();
      await admin.locator("#login-otp").fill(otp.generate());
      await login.click();
      await admin
        .getByRole("button", { name: "Payments", exact: true })
        .click();
      await admin.getByLabel("Search records").fill(number);
      await admin
        .getByRole("row")
        .filter({ hasText: email })
        .getByRole("button", { name: /View demo_order_/ })
        .click();
      const panel = admin.getByRole("dialog");
      await expect(panel.getByAltText("Payment screenshot")).toBeVisible();
      await panel.getByText("Request a new screenshot").click();
      await panel
        .getByLabel("Reason visible to applicant")
        .fill("Try a clearer image");
      await panel
        .getByRole("button", { name: "Reject screenshot and notify" })
        .click();
      await expect(panel.getByText(/Replacement requested/)).toBeVisible();
      await page.reload();
      await expect(page.getByText(/Try a clearer image/)).toBeVisible();
      await page
        .getByLabel("Payment screenshot")
        .setInputFiles({
          name: "new.png",
          mimeType: "image/png",
          buffer: await QRCode.toBuffer("Replacement"),
        });
      await page.getByRole("button", { name: "Submit screenshot" }).click();
      await expect(
        page.getByRole("heading", { name: "Pending admin verification" }),
      ).toBeVisible({ timeout: 35000 });
      await admin.reload();
      await admin
        .getByRole("button", { name: "Payments", exact: true })
        .click();
      await admin.getByLabel("Search records").fill(number);
      await admin
        .getByRole("row")
        .filter({ hasText: email })
        .getByRole("button", { name: /View demo_order_/ })
        .click();
      await panel.getByRole("checkbox").check();
      await panel.getByRole("button", { name: "Verify payment" }).click();
      await panel.getByRole("button", { name: "Approve", exact: true }).click();
      await expect(
        panel.getByText("Application approved", { exact: true }),
      ).toBeVisible();
      await page.reload();
      await expect(
        page.getByText("Application approved", { exact: true }),
      ).toBeVisible();
    } finally {
      await admin.close();
      await db.user.updateMany({
        where: { email: staff },
        data: { active: false },
      });
      await db.$disconnect();
    }
  }
  await page.goto("/dashboard/payments");
  await expect(page.getByText(/demo_pay_/)).toBeVisible();
  await page.goto("/dashboard/support");
  await page.getByLabel("Subject").fill("Test support");
  await page.getByLabel("Message", { exact: true }).fill("Please review");
  await page.getByRole("button", { name: "Open ticket" }).click();
  await expect(
    page.getByRole("heading", { name: "Test support" }),
  ).toBeVisible();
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

test("A visitor can use a verification link without logging in", async ({
  page,
}) => {
  await page.goto("/verify?code=unknown");
  await expect(page.getByRole("heading", { name: "NOT FOUND" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
