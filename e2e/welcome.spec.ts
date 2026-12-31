import { expect, test } from "@playwright/test";

test("Visitors can apply directly with no signup or login prompts", async ({
  page,
}) => {
  const auth: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/auth/")) auth.push(request.url());
  });
  await page.goto("/");
  const header = page.getByRole("banner");
  await expect(
    header.getByRole("link", { name: "Contact Us" }),
  ).toHaveAttribute("href", "/contact");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText(/^(Login|Create account|Sign in)$/i)).toHaveCount(
    0,
  );
  await page.getByRole("link", { name: "New Udyam Registration" }).click();
  await expect(page.getByLabel("Applicant name")).toBeEditable();
  await expect(page.getByLabel("Email ID")).toHaveValue("");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  for (const route of ["/login", "/register"]) {
    await page.goto(route);
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  for (const title of ["Print Certificate", "My Applications"]) {
    await page
      .getByRole("region", { name: "Quick Services" })
      .getByRole("link", { name: title })
      .click();
    await expect(page.getByText("No records found.")).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Profile" })).toHaveCount(0);
  }
  expect(auth).toEqual([]);
});
