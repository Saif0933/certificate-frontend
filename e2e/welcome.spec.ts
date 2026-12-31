import { expect, test } from "@playwright/test";
import { createAccount, email, password } from "./sign-in";

test("Guests can close and reopen login while services remain protected", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  const dialog = page.getByRole("dialog", { name: "Login" });
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toHaveCount(0);
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "Contact Us" })).toHaveAttribute(
    "href",
    "/contact",
  );
  await expect(footer.getByRole("link", { name: "New Registration" })).toBeVisible();
  await expect(footer.getByRole("link", { name: "Privacy policy" })).toBeVisible();
  await page.getByRole("link", { name: "Get Started" }).click();
  await expect(page.locator("#registration")).toBeInViewport();
  await page
    .getByRole("main")
    .getByRole("link", { name: "New Udyam Registration", exact: true })
    .click();
  await expect(dialog).toBeVisible();
  await expect(page.locator("input[name='Applicant name']")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await page
    .getByRole("link", { name: "Print Certificate", exact: true })
    .click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Create account" }).click();
  await page
    .getByRole("dialog", { name: "Create account" })
    .getByRole("button", { name: "Close" })
    .click();
  await page.getByRole("banner").getByRole("link", { name: "Login" }).click();
  await expect(dialog).toBeVisible();
  await page.goto("/new-registration");
  await expect(dialog).toBeVisible();
  await expect(page.locator("input[name='Applicant name']")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(page).toHaveURL("/");
  await expect(dialog).toHaveCount(0);
  await page.goto("/dashboard/payments");
  await expect(dialog).toBeVisible();
  await expect(page.getByRole("link", { name: "View payments" })).toHaveCount(
    0,
  );
});

test("Registration requires signing in with the matching password before services unlock", async ({
  page,
  context,
}) => {
  test.skip(
    process.env.NEXT_PUBLIC_STATIC_DEMO === "false",
    "Requires static demo mode",
  );
  await page.goto("/");
  const dialog = page.getByRole("dialog");
  await createAccount(page);
  await dialog.locator("#login-password").fill("WrongPassword999");
  await dialog.getByRole("button", { name: "Login", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText(
    "Incorrect email or password",
  );
  await dialog.locator("#login-password").fill(password);
  await dialog.getByRole("button", { name: "Login", exact: true }).click();
  await expect(
    page.getByRole("banner").getByRole("button", { name: "Logout" }),
  ).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Logout" })).toBeVisible();
  await page.getByRole("button", { name: "Logout" }).click();
  await expect(page.getByRole("dialog", { name: "Login" })).toBeVisible();
  await page.close();
  const next = await context.newPage();
  await next.goto("/login");
  await next.locator("#login-email").fill(email);
  await next.locator("#login-password").fill(password);
  await next.getByRole("button", { name: "Login", exact: true }).click();
  await next.waitForURL("**/dashboard");
  await next.goto("/dashboard/certificates");
  await expect(next.getByText("Download PDF")).toHaveCount(3);
  const download = next.waitForEvent("download");
  await next.getByText("Download PDF").first().click();
  expect((await download).suggestedFilename()).toBe("graduation.pdf");
  await next.getByText("SAMPLE-001", { exact: true }).click();
  await expect(next.getByText("SAMPLE MATCH")).toBeVisible();
});
