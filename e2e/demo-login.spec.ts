import { expect, test } from "@playwright/test";

test.skip(process.env.NEXT_PUBLIC_STATIC_DEMO === "false", "Browser demo only");

test.describe("Narrow mobile preview", () => {
  test.use({
    viewport: { width: 295, height: 511 },
    deviceScaleFactor: 1.5,
    isMobile: true,
    hasTouch: true,
  });
  test("Header, menu and contact link on a phone", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window.crypto, "subtle", { value: undefined });
      Object.defineProperty(window.crypto, "randomUUID", { value: undefined });
    });
    await page.goto("/");
    const bar = page.getByRole("banner");
    const menu = bar.getByRole("button", { name: "Toggle menu" });
    const contact = bar.getByRole("link", { name: "Contact Us" });
    const faq = bar.getByRole("link", { name: "FAQs" });
    await page.evaluate(() => document.fonts.ready);
    await expect(faq).toBeHidden();
    await expect(contact).toBeVisible();
    expect((await bar.boundingBox())!.height).toBeLessThan(72);
    expect((await contact.boundingBox())!.height).toBeLessThan(48);
    expect(
      (await bar.getByRole("link", { name: "Udyamseva" }).boundingBox())!
        .width,
    ).toBeLessThan((await contact.boundingBox())!.x);
    await menu.tap();
    await expect(faq).toBeVisible();
    await expect(bar.locator('a[href="/support"]')).toHaveCount(0);
    await menu.tap();
    await contact.tap();
    await expect(page).toHaveURL("/contact");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(295);
  });
});
