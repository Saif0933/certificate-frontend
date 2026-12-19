import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
test("Password-only customer login, draft, sign out and optional email verification", async ({
  page,
  request,
}) => {
  test.skip(!process.env.MAILPIT, "Requires local SMTP sink");
  const email = randomUUID() + "@example.test",
    password = randomUUID();
  await page.setViewportSize({ width: 320, height: 850 });
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Portal test");
  await page.getByLabel("Mobile number").fill("9876543210");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password (12+ characters)").fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/login\?registered=1/, { timeout: 15000 });
  await expect(page.getByLabel("Staff authenticator code")).toHaveCount(0);
  let link = "";
  await expect
    .poll(
      async () => {
        const base = "http://127.0.0.1:58025/api/v1";
        const data = await (await request.get(base + "/messages")).json();
        for (const m of data.messages.filter((m: any) =>
          m.To.some((r: any) => r.Address === email),
        )) {
          const body = await (
            await request.get(base + "/message/" + m.ID)
          ).json();
          link =
            body.Text.match(
              /http:\/\/localhost:3108\/confirm-email#[a-f0-9]+/,
            )?.[0] || "";
          if (link) return true;
        }
        return false;
      },
      { timeout: 20000 },
    )
    .toBe(true);
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  const login = page.waitForResponse("**/api/auth/login");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  expect((await login).status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible({
    timeout: 10000,
  });
  await page.goto("/services/training");
  await page.getByRole("button", { name: "Start application" }).click();
  const fullName = page.getByLabel("Full name");
  const mobile = page.getByLabel("Mobile number");
  const next = page.getByRole("button", { name: "Continue" });
  await expect(fullName).toHaveValue("Portal test");
  await expect(page.getByLabel("Email address")).toHaveValue(email);
  await fullName.fill("Test Applicant");
  await page.getByLabel("Date of birth").fill("1999-07-01");
  await page.getByLabel("Gender").selectOption("Prefer not to say");
  await page.getByLabel("Country").fill("India");
  await page.getByLabel("PIN or postal code").fill("110001");
  await page.getByLabel("Highest qualification").fill("Graduate");
  await page.getByLabel("Job title").fill("Designer");
  await page.getByLabel("Purpose of certificate").fill("Training record");
  await mobile.fill("123");
  await page.getByLabel("Details").fill("Testing a saved draft");
  await next.click();
  expect(
    await mobile.evaluate(
      (input: HTMLInputElement) => input.validity.patternMismatch,
    ),
  ).toBe(true);
  await expect(
    page.getByRole("heading", { name: "Personal information" }),
  ).toBeVisible();
  await mobile.fill("9123456789");
  await next.click();
  await expect(
    page.getByRole("heading", { name: "Upload documents" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(fullName).toHaveValue("Test Applicant");
  await page.reload();
  await expect(mobile).toHaveValue("9123456789");
  await expect(page.getByLabel("Date of birth")).toHaveValue("1999-07-01");
  await expect(page.getByLabel("PIN or postal code")).toHaveValue("110001");
  await expect(page.getByLabel("Highest qualification")).toHaveValue(
    "Graduate",
  );
  await expect(page.getByLabel("Job title")).toHaveValue("Designer");
  await expect(page.getByLabel("Purpose of certificate")).toHaveValue(
    "Training record",
  );
  await expect(fullName).toHaveValue("Test Applicant");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Details")).toHaveValue("Testing a saved draft");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "Dashboard menu" }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL("http://localhost:3108/");
  await page.goto(link);
  await page.getByRole("button", { name: "Verify email" }).click();
  await expect(page.getByText(/Account updated/)).toBeVisible();
});
