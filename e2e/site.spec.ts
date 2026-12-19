import { test, expect } from "@playwright/test";
for (const width of [320, 390, 768, 1280]) {
  test("Responsive catalogue " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    if (await page.getByText(/Demo only\. Use fictional/).count())
      await page.getByRole("button", { name: "Close", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: /Your certificates/ }),
    ).toBeVisible();
    await expect(page.locator("article").first()).toBeVisible();
    await page.screenshot({ path: "test-results/home-" + width + ".png" });
    const footer = page.getByRole("contentinfo");
    await expect(
      footer.getByRole("link", { name: "Get support" }),
    ).toHaveAttribute("href", "/support");
    await footer.screenshot({ path: "test-results/footer-" + width + ".png" });
    await footer.getByLabel("Back to top").click();
    await expect(page.locator("#site-header")).toBeInViewport();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page
      .locator("article")
      .first()
      .getByText("Apply", { exact: true })
      .click();
    await page.getByText("Login to apply").click();
    await expect(page.getByText("Create account")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}
test("Invalid verification", async ({ page }) => {
  await page.goto("/verify");
  await page.getByLabel("Certificate number or secure code").fill("missing");
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await expect(page.getByText("NOT FOUND")).toBeVisible();
});
