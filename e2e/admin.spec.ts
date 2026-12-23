import { test, expect } from "@playwright/test";

test.skip(
  process.env.NEXT_PUBLIC_STATIC_DEMO === "false",
  "Fictional preview only",
);

for (const width of [320, 1280]) {
  test("Admin preview and drill-down at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 805 });
    const requests: string[] = [];
    page.on("request", (req) => {
      if (new URL(req.url()).pathname.startsWith("/api/"))
        requests.push(req.url());
    });
    await page.goto("/admin");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await expect(page.getByText(/fictional users/)).toBeVisible();
    await expect(button("View Ananya Sharma")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await button("Next page").click();
    await button("View Zoya Ali").click();
    const drawer = page.getByRole("dialog");
    await expect(drawer).toContainText("No applications yet");
    await page.keyboard.press("Escape");
    const search = page.getByRole("searchbox");
    await search.fill("rohan.mehta");
    await button("View Rohan Mehta").click();
    await expect(drawer).toContainText("UAM Migration");
    await expect(drawer).toContainText("XX00A0000000");
    await button("Close details").click();
    await button("Payments").click();
    await search.fill("PAY-1056");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await button("View ORD-1056").click();
    await expect(drawer).toContainText("PAYMENT_DECLINED");
    await button("View user").click();
    await expect(drawer).toContainText("New Registration");
    await expect(drawer).toContainText("Nila Studio");
    expect(
      await drawer.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    await page.keyboard.press("Escape");
    await search.clear();
    await page.getByLabel("Filter by status").selectOption("REFUNDED");
    await button("View ORD-1053").click();
    await expect(drawer).toContainText("REF-1053");
    await page.keyboard.press("Escape");
    await search.fill("no such payment");
    await button("Reset filters").click();
    await expect(page.locator("tbody tr")).toHaveCount(10);
    await page.getByLabel("Filter by status").selectOption("AWAITING_APPROVAL");
    await button("View ORD-1059").click();
    await button("View user").click();
    await button("Approve").click();
    await expect(
      drawer.getByText("Application approved", { exact: true }),
    ).toBeVisible();
    await expect(
      drawer.getByRole("button", { name: "Approve", exact: true }),
    ).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(button("View ORD-1059")).toHaveCount(0);
    await page.getByLabel("Filter by status").selectOption("SUCCESS");
    await button("View ORD-1059").click();
    await expect(
      drawer.getByText("Application approved", { exact: true }),
    ).toBeVisible();
    expect(requests).toEqual([]);
  });
}
