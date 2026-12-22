import { signIn } from "./sign-in";
import { test, expect } from "@playwright/test";

const portal = "https://udyamregistration.gov.in/";
const login = portal + "Udyam_Login.aspx";
const printUam = portal + "UA/PrintAcknowledgement_Pub.aspx";
const actions = {
  "New Registration": "/new-registration",
  "UAM Migration": "/uam-migration",
  "Assisted UAM": "/assisted-uam",
  "UAP Registration": "https://udyamassist.gov.in/",
  "Print Certificate": login,
  "Print UAM Certificate": printUam,
  "Print UAM Application": printUam,
  "Forgot UAM Number": portal + "ForgotRegNo.aspx",
  "Update/Cancel Registration": login,
};

for (const width of [320, 390, 768, 1280]) {
  test("Responsive Udyam services " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await signIn(page, "/");
    await expect(
      page.getByRole("heading", { name: /Udyam Registration Certificate/ }),
    ).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(
      page.getByText(/Our Certificate Services|Demo only\. Use fictional/),
    ).toHaveCount(0);
    const main = page.getByRole("main");
    for (const [name, url] of Object.entries(actions)) {
      const link = main.getByRole("link", { name, exact: true });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", url);
    }
    const quick = page.getByRole("region", { name: "Quick Services" });
    const links = quick.getByRole("link");
    await expect(links).toHaveCount(5);
    const header = await page.getByRole("banner").boundingBox();
    expect((await quick.boundingBox())!.y).toBeCloseTo(
      header!.y + header!.height,
      0,
    );
    const tops = await links.evaluateAll((items) =>
      items.map((item) => item.getBoundingClientRect().top),
    );
    expect(new Set(tops).size).toBe(1);
    if (width <= 680) {
      const next = quick.getByRole("button", { name: "Next quick services" });
      const prev = quick.getByRole("button", {
        name: "Previous quick services",
      });
      await expect(prev).toBeDisabled();
      await next.click();
      await expect(prev).toBeEnabled();
      if (width === 320) {
        await expect(links.nth(3)).toBeInViewport({ ratio: 0.95 });
        await next.click();
      }
      await expect(links.last()).toBeInViewport({ ratio: 0.95 });
      await expect(next).toBeDisabled();
      await prev.click();
      if (width === 320) {
        await expect(links.nth(1)).toBeInViewport({ ratio: 0.95 });
        await prev.click();
      }
      await expect(links.first()).toBeInViewport({ ratio: 0.95 });
    } else {
      for (const link of await links.all())
        await expect(link).toBeInViewport({ ratio: 0.99 });
    }
    await page.screenshot({ path: "test-results/home-" + width + ".png" });
    await main.getByRole("link", { name: "Get Started" }).click();
    await expect(page.locator("#registration")).toBeInViewport();
    const footer = page.getByRole("contentinfo");
    await expect(page).toHaveTitle(/^Udyamseva/);
    await expect(
      footer.getByRole("link", { name: "Udyamseva" }),
    ).toHaveAttribute("href", "/");
    await expect(
      footer.getByRole("link", { name: "Get support" }),
    ).toHaveAttribute("href", "/dashboard/support");
    await footer.getByLabel("Back to top").click();
    await expect(page.locator("#site-header")).toBeInViewport();
    if (width <= 960)
      await page.getByRole("button", { name: "Toggle menu" }).click();
    await page
      .getByRole("navigation")
      .getByRole("link", { name: "Quick Services" })
      .click();
    await expect(page).toHaveURL(/#quick-services$/);
    await expect(page.locator("#quick-services")).toBeInViewport();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}

test("Services page uses the same registration options", async ({ page }) => {
  await signIn(page, "/services");
  await expect(
    page
      .getByRole("region", { name: "Registration Options" })
      .getByRole("heading", { level: 3 }),
  ).toHaveCount(4);
  await expect(
    page.getByRole("region", { name: "Quick Services" }).getByRole("link"),
  ).toHaveCount(5);
});

test("Invalid verification", async ({ page }) => {
  await signIn(page, "/verify");
  await page.getByLabel("Certificate number or secure code").fill("missing");
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await expect(page.getByText("NOT FOUND")).toBeVisible();
});
