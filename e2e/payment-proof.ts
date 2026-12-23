import { expect, type Page } from "@playwright/test";
import QRCode from "qrcode";

export async function reviewPayment(page: Page) {
  const upload = page.getByLabel("Payment screenshot", { exact: true });
  await expect(
    page.getByRole("heading", { name: "Upload payment screenshot" }),
  ).toBeVisible();
  await expect(page.getByText("Demo payment successful")).toHaveCount(0);
  await expect(page.getByText("Download PDF")).toHaveCount(0);
  await upload.setInputFiles({
    name: "invalid.png",
    mimeType: "image/png",
    buffer: Buffer.from("bad"),
  });
  await expect(
    page.getByRole("alert").filter({ hasText: "valid image" }),
  ).toBeVisible();
  await upload.setInputFiles({
    name: "payment.png",
    mimeType: "image/png",
    buffer: await QRCode.toBuffer("Test payment screenshot"),
  });
  await expect(page.getByAltText("Screenshot preview")).toBeVisible();
  await page.getByRole("button", { name: "Submit screenshot" }).click();
  const pending = page.getByRole("heading", {
    name: "Pending admin verification",
  });
  await expect(pending).toBeVisible();
  await page.reload();
  await expect(pending).toBeVisible();
  await expect(page.getByText("Download PDF")).toHaveCount(0);
  const admin = await page.context().newPage();
  await admin.goto("/admin");
  await admin.getByRole("button", { name: "Payments", exact: true }).click();
  await admin.getByLabel("Filter by status").selectOption("REVIEW");
  await admin.getByRole("button", { name: /View TEST-/ }).click();
  const panel = admin.getByRole("dialog");
  const approve = panel.getByRole("button", { name: "Approve", exact: true });
  await expect(panel.getByAltText("Payment screenshot")).toBeVisible();
  await expect(approve).toHaveCount(0);
  await expect(
    panel.getByText("Pending", { exact: true }).first(),
  ).toBeVisible();
  await panel.getByRole("checkbox").check();
  await panel.getByRole("button", { name: "Verify payment" }).click();
  await expect(panel.getByText(/Payment verified/)).toBeVisible();
  await expect(panel.getByText("Pending", { exact: true })).toHaveCount(0);
  await expect(
    panel.getByText("Success", { exact: true }).first(),
  ).toBeVisible();
  await expect(approve).toBeVisible();
  await page.bringToFront();
  await expect(page.getByText("Awaiting admin approval")).toBeVisible({
    timeout: 12000,
  });
  await expect(page.getByText("Download PDF")).toHaveCount(0);
  await admin.bringToFront();
  await approve.click();
  await expect(
    panel.getByText("Application approved", { exact: true }),
  ).toBeVisible();
  await expect(approve).toHaveCount(0);
  await admin.close();
  await page.bringToFront();
  await expect(
    page.getByText("Application approved", { exact: true }),
  ).toBeVisible({ timeout: 12000 });
  await page.reload();
  await expect(page.getByText("Demo payment successful")).toBeVisible();
  await expect(
    page.getByText("Application approved", { exact: true }),
  ).toBeVisible();
}
