import { test, expect, type Page } from "@playwright/test";
import { signIn } from "./sign-in";

async function checkLayout(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
  const header = page.getByRole("banner");
  const logo = header.getByRole("link", { name: "Udyamseva" });
  await logo.locator("img").evaluate((img: HTMLImageElement) => img.decode());
  expect((await logo.boundingBox())!.height).toBeLessThan(48);
  expect(
    (await header.getByRole("link", { name: "Dashboard" }).boundingBox())!
      .height,
  ).toBeLessThan(48);
}

for (const width of [320, 768, 1024, 1440]) {
  test("Support and What's New at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 768 ? 320 : 850 });
    await signIn(page);
    await checkLayout(page);
    const main = page.getByRole("main");
    const all = main.getByRole("link", { name: "View all updates" });
    await expect(all).toHaveAttribute("href", "/support/updates");
    const menu = page.getByRole("navigation", { name: "Main" });
    if (width <= 960) {
      const toggle = page.getByRole("button", { name: "Toggle menu" });
      await toggle.click();
      await expect(menu).toBeInViewport({ ratio: 0.99 });
      await expect(menu.getByRole("link")).toHaveText([
        "Home",
        "Registration",
        "Quick Services",
        "How It Works",
        "FAQs",
      ]);
      await expect(menu.locator('a[href="/support"]')).toHaveCount(0);
      await page.keyboard.press("Escape");
      await expect(toggle).toBeFocused();
      await expect(menu).toBeHidden();
      await page
        .getByRole("contentinfo")
        .getByRole("link", { name: "Support", exact: true })
        .click();
    } else {
      await menu.getByRole("link", { name: "Support" }).click();
    }
    await expect(page).toHaveURL(/\/support$/);
    await expect(
      main.getByRole("heading", { name: "Udyamseva support" }),
    ).toBeVisible();
    await expect(page.getByText(/MSME help desk/i)).toHaveCount(0);
    await expect(page.locator('a[href*="champions.gov.in"]')).toHaveCount(0);
    await checkLayout(page);
    await all.click();
    await expect(
      main.getByRole("heading", { level: 1, name: "What’s New" }),
    ).toBeVisible();
    await expect(main.getByText(/MSME announcements/i)).toHaveCount(0);
    await expect(main.getByRole("table")).toHaveCount(0);
    const cards = main.getByRole("listitem");
    await expect(cards).toHaveCount(4);
    await checkLayout(page);
    const positions = await cards.evaluateAll((items) =>
      items.map((item) => item.getBoundingClientRect().left),
    );
    expect(new Set(positions).size).toBe(width <= 720 ? 1 : 2);
    const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
    await crumbs.getByRole("link", { name: "Support" }).click();
    await main.getByRole("link", { name: "Support tickets" }).click();
    await expect(main.getByLabel("Subject")).toBeVisible();
    await checkLayout(page);
    await all.click();
    await crumbs.getByRole("link", { name: "Home" }).click();
    await expect(page).toHaveURL("/");
  });
}

test("Guest header shows Support only on desktop", async ({ page }) => {
  await page.goto("/login");
  await page.locator("#login-email").waitFor();
  await page.evaluate(() => document.fonts.ready);
  const header = page.getByRole("banner");
  const login = header.getByRole("link", { name: "Login" });
  const support = header.locator('a[href="/support"]');
  const toggle = header.getByRole("button", { name: "Toggle menu" });
  for (const width of [280, 295, 320, 375, 443, 768, 960, 961, 1280, 1920]) {
    await page.setViewportSize({ width, height: 766 });
    expect((await header.boundingBox())!.height).toBeLessThanOrEqual(82);
    expect((await login.boundingBox())!.height).toBeLessThan(48);
    expect(await header.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(
      true,
    );
    if (width <= 960) {
      await toggle.click();
      await expect(header.getByRole("link", { name: "FAQs" })).toBeVisible();
      await expect(support).toHaveCount(0);
      await toggle.click();
    } else {
      await expect(support).toBeVisible();
      expect((await support.boundingBox())!.height).toBeLessThan(50);
    }
  }
});
