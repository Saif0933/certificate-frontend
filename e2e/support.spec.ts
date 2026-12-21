import { test, expect, type Page } from "@playwright/test";
import { signIn } from "./sign-in";

async function checkLayout(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
  const header = page.getByRole("banner");
  const logo = header.getByRole("link", { name: "CertifyOne" });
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
      await page.keyboard.press("Escape");
      await expect(toggle).toBeFocused();
      await expect(menu).toBeHidden();
      await toggle.click();
    }
    await menu.getByRole("link", { name: "Support" }).click();
    await expect(page).toHaveURL(/\/support$/);
    await expect(
      main.getByRole("link", { name: "Visit CHAMPIONS" }),
    ).toHaveAttribute("href", "https://champions.gov.in/");
    await checkLayout(page);
    await all.click();
    await expect(
      main.getByRole("heading", { level: 1, name: "What’s New" }),
    ).toBeVisible();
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

test("Login and Support stay on one line on guest screens", async ({
  page,
}) => {
  await page.goto("/login");
  await page.locator("#login-email").waitFor();
  await page.evaluate(() => document.fonts.ready);
  const header = page.getByRole("banner");
  const login = header.getByRole("link", { name: "Login" });
  const support = header.getByRole("link", { name: "Support" });
  const toggle = header.getByRole("button", { name: "Toggle menu" });
  for (const width of [280, 295, 320, 375, 443, 768, 960, 961, 1280, 1920]) {
    await page.setViewportSize({ width, height: 766 });
    expect((await header.boundingBox())!.height).toBeLessThanOrEqual(82);
    expect((await login.boundingBox())!.height).toBeLessThan(48);
    expect(await header.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(
      true,
    );
    if (width <= 960) {
      await expect(support).toBeHidden();
      await toggle.click();
    }
    await expect(support).toBeVisible();
    expect((await support.boundingBox())!.height).toBeLessThan(50);
    if (width <= 960) await toggle.click();
  }
});

test("MSME announcement dates and actions stay inside their rows", async ({
  page,
}) => {
  await page.setViewportSize({ width: 472, height: 767 });
  await signIn(page, "/support/updates");
  const table = page.getByRole("table", { name: "MSME announcements" });
  const links = table.getByRole("link");
  await expect(links).toHaveCount(6);
  await expect(links.first()).toHaveAttribute(
    "href",
    /pib\.gov\.in\/PressReleasePage\.aspx\?PRID=2140133/,
  );
  await expect(links.nth(1)).toHaveAttribute("href", /6140702\.pdf$/);
  const more = page.getByRole("button", { name: "Show more" });
  for (let i = 0; i < 4; i++) await more.click();
  await expect(more).toBeHidden();
  await expect(links).toHaveCount(38);
  for (const width of [295, 320, 443, 472, 760, 761, 1024, 1440]) {
    await page.setViewportSize({ width, height: 767 });
    await checkLayout(page);
    const fits = await table.locator("tbody tr").evaluateAll((rows) =>
      rows.every((row) => {
        const [number, title, action, date] = Array.from(
          row.querySelectorAll("td"),
        );
        const button = action.querySelector("a")!.getBoundingClientRect();
        const titleRect = title.getBoundingClientRect();
        const stacked = innerWidth <= 760;
        return (
          [number, title, action, date].every(
            (cell) =>
              cell.scrollWidth <= cell.clientWidth + 1 &&
              cell.getBoundingClientRect().right <= innerWidth,
          ) &&
          button.height >= 44 &&
          (stacked
            ? button.top >= titleRect.bottom
            : button.left >= titleRect.right)
        );
      }),
    );
    expect(fits, "Notices at " + width).toBe(true);
  }
});
