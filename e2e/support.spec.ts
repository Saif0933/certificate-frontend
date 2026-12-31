import { test, expect, type Page } from "@playwright/test";

test("Home offers floating contact links and a public contact form", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const whatsapp = page.getByRole("link", { name: "WhatsApp" });
  const call = page.getByRole("link", { name: "Call us" });
  await expect(whatsapp).toHaveAttribute("href", "https://wa.me/917783889294");
  await expect(whatsapp).toHaveAttribute("target", "_blank");
  await expect(call).toHaveAttribute("href", "tel:+917783889294");
  for (const link of [whatsapp, call]) {
    await expect(link).toBeInViewport({ ratio: 1 });
    await link.click({ trial: true });
  }
  await page.evaluate(() => window.scrollBy(0, 400));
  await expect(call).toBeInViewport({ ratio: 1 });
  await page.goto("/contact");
  await expect(call).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByLabel("Name", { exact: true }).fill("Test Visitor");
  await page.getByLabel("Email", { exact: true }).fill("visitor@example.test");
  await page.getByLabel("Number", { exact: true }).fill("123");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "10 to 15 digits",
  );
});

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
    (await header.getByRole("link", { name: "Contact Us" }).boundingBox())!
      .height,
  ).toBeLessThan(48);
}

for (const width of [320, 768, 1024, 1440]) {
  test("Contact and What's New at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 768 ? 320 : 850 });
    await page.goto("/");
    await checkLayout(page);
    const main = page.getByRole("main");
    const all = main.getByRole("link", { name: "View all updates" });
    await expect(all).toHaveAttribute("href", "/updates");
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
    }
    await page
      .getByRole("banner")
      .getByRole("link", { name: "Contact Us" })
      .click();
    await expect(page).toHaveURL("/contact");
    await expect(
      main.getByRole("heading", { name: "Get in touch" }),
    ).toBeVisible();
    await expect(
      main.getByRole("link", { name: /info@dummy.in/ }),
    ).toHaveAttribute("href", "mailto:info@dummy.in");
    await expect(main.getByRole("button", { name: "Send" })).toBeVisible();
    await checkLayout(page);
    await page.goto("/");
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

    await crumbs.getByRole("link", { name: "Home" }).click();
    await expect(page).toHaveURL("/");
  });
}

test("Guest header offers Contact Us at all sizes", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Login" })).toHaveCount(0);
  const contact = header.locator('a[href="/contact"]');
  const toggle = header.getByRole("button", { name: "Toggle menu" });
  for (const width of [280, 295, 320, 375, 443, 768, 960, 961, 1280, 1920]) {
    await page.setViewportSize({ width, height: 766 });
    expect((await header.boundingBox())!.height).toBeLessThanOrEqual(82);
    await expect(contact).toHaveCount(1);
    await expect(contact).toBeVisible();
    expect((await contact.boundingBox())!.height).toBeLessThan(48);
    expect(await header.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(
      true,
    );
    if (width <= 960) {
      await toggle.click();
      await expect(header.getByRole("link", { name: "FAQs" })).toBeVisible();
      await expect(contact).toBeVisible();
      await toggle.click();
    } else {
      await expect(contact).toBeVisible();
      expect((await contact.boundingBox())!.height).toBeLessThan(50);
    }
  }
});
