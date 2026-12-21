import { expect, test, type Page } from "@playwright/test";

async function openForm(page: Page, title: string, width: number) {
  await page.setViewportSize({ width, height: 800 });
  await page.goto("/");
  await page
    .getByRole("main")
    .getByRole("link", { name: title, exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: title, exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(width);
  await page.getByLabel("Applicant name").fill("Test Applicant");
  await page.getByLabel("Mobile number").fill("9876543210");
  await page.getByLabel("Email ID").fill("applicant@example.test");
}

test("Registration validates fields, resets district and retains the file during review", async ({
  page,
}) => {
  await openForm(page, "New Registration", 390);
  await page.getByLabel("Office address").fill("Test office");
  await page.getByLabel("Pincode").fill("411001");
  const district = page.getByRole("combobox", { name: "District" });
  await expect(district).toBeDisabled();
  const state = page.getByRole("combobox", { name: "State" });
  await state.selectOption("Bihar");
  await district.selectOption("Patna");
  await state.selectOption("Maharashtra");
  await expect(district).toHaveValue("");
  await district.selectOption("Pune");
  await page.getByLabel("Social category").selectOption("General");
  await page.getByLabel("Type of organisation").selectOption("Partnership");
  await page.getByLabel("Business name").fill("Example enterprise");
  const date = page.getByPlaceholder("dd/mm/yyyy");
  await date.fill("31/02/2025");
  expect(await date.evaluate((el) => el.matches(":invalid"))).toBe(true);
  await date.fill("28/02/2025");
  await page.getByLabel("Main business activity").selectOption("Services");
  await page.getByLabel("Additional details").fill("Consulting");
  for (const [name, count] of [
    ["Male", "2"],
    ["Female", "5"],
    ["Other", "1"],
  ]) {
    await page.getByRole("textbox", { name, exact: true }).fill(count);
  }
  await expect(page.getByLabel("Total")).toHaveValue("8");
  const review = page.getByRole("button", { name: "Review details" });
  await review.click();
  expect(
    await page
      .locator("input[type=file]")
      .evaluate((el) => el.matches(":invalid")),
  ).toBe(true);
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "example.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("Test file"),
    });
  await review.click();
  expect(
    await page.getByRole("checkbox").evaluate((el) => el.matches(":invalid")),
  ).toBe(true);
  await page.getByRole("button", { name: /Terms of Service/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("checkbox").check();
  await review.click();
  await expect(page.locator("dl")).toContainText("example.pdf");
  await expect(page.locator("dl")).toContainText("Pune");
  await expect(
    page.getByRole("link", { name: "Open official portal" }),
  ).toHaveAttribute(
    "href",
    "https://udyamregistration.gov.in/UdyamRegistration.aspx",
  );
  await page.getByRole("button", { name: "Edit details" }).click();
  await expect(district).toHaveValue("Pune");
  await expect(page.locator("input[type=file]")).toHaveValue(/example\.pdf/);
});

test("Migration limits typed and pasted updates, hides the hint on focus and omits changes for No", async ({
  page,
}) => {
  await openForm(page, "UAM Migration", 320);
  await page.getByLabel("UAM number").fill("XX00A0000000");
  await page
    .getByRole("combobox", { name: "State" })
    .selectOption("West Bengal");
  const box = page.getByPlaceholder(
    "Please share the details to be updated on your Certificate.",
  );
  await expect(box).toHaveCount(0);
  await page.getByLabel("Yes", { exact: true }).check();
  const opacity = () =>
    box.evaluate((el) => getComputedStyle(el, "::placeholder").opacity);
  expect(await opacity()).toBe("0.5");
  await box.focus();
  expect(await opacity()).toBe("0");
  await box.fill("    ");
  expect(await box.evaluate((el) => el.matches(":invalid"))).toBe(true);
  const words = Array.from({ length: 300 }, (_, i) => "word" + i).join(" ");
  await box.fill(words + "\nextra");
  await expect(box).toHaveValue(words);
  await expect(page.getByRole("status")).toContainText("300 / 300 words");
  await box.press("End");
  await box.pressSequentially(" extra");
  expect((await box.inputValue()).trim()).toBe(words);
  await box.fill("Change business name");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Review details" }).click();
  await expect(page.locator("dl")).toContainText("Change business name");
  await page.getByRole("button", { name: "Edit details" }).click();
  await page.getByLabel("No", { exact: true }).check();
  await expect(box).toHaveCount(0);
  await page.getByRole("button", { name: "Review details" }).click();
  await expect(page.locator("dl")).not.toContainText("Change business name");
  await expect(
    page.getByRole("link", { name: "Open official portal" }),
  ).toHaveAttribute(
    "href",
    "https://udyamregistration.gov.in/UdyamRegistrationExist.aspx",
  );
});
