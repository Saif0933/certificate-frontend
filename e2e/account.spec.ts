import { test, expect } from "@playwright/test";

test("Guest drafts stay in the browser used to apply", async ({
  page,
  browser,
}) => {
  test.skip(
    process.env.NEXT_PUBLIC_STATIC_DEMO === "false",
    "Browser demo only",
  );
  await page.goto("/services/graduation");
  await page.getByRole("button", { name: "Start application" }).click();
  await expect(page.getByText(/Tracking number .* DEMO-1/)).toBeVisible();
  const other = await browser.newPage();
  try {
    await other.goto("/track-application");
    await other.getByLabel("Tracking number").fill("DEMO-1");
    await other.getByRole("button", { name: "Check Status" }).click();
    await expect(other.getByRole("main").getByRole("alert")).toContainText(
      "No application found",
    );
    await other.goto(page.url());
    await expect(other.getByRole("main").getByRole("alert")).toContainText(
      "Unable to load",
    );
    await expect(other.getByLabel("Full name")).toHaveCount(0);
  } finally {
    await other.close();
  }
});
