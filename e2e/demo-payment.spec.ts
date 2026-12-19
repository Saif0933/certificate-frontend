import { test, expect } from "@playwright/test";

import QRCode from "qrcode";

for (const method of ["UPI", "Debit Card", "Credit Card"]) {
  test("Demo checkout using " + method, async ({ page }) => {
    if (method === "Debit Card")
      await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/login");
    test.skip(
      !(await page.getByText(/Demo only\. Use fictional/).count()),
      "Requires static demo mode",
    );
    await page.locator("#login-email").fill("demo@example.com");
    await page.locator("#login-password").fill("DemoPass1234");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await button("Login").click();
    await page.waitForURL("**/dashboard");
    await page.goto("/services/graduation");
    await button("Start application").click();
    await button("Continue").click();
    await button("Continue to payment").click();
    await expect(button("Pay ₹499")).toBeDisabled();
    if (method === "UPI") {
      await page.getByText("Pay later").click();
      await page
        .getByText(/View details/)
        .first()
        .click();
    }
    await expect(page.getByRole("radio")).toHaveCount(3);
    await page.getByRole("radio", { name: method }).check();
    const pay = button("Pay ₹499 via " + method);
    await pay.click();
    await expect(
      page.getByRole("heading", { name: "Payment", exact: true }),
    ).toBeVisible();
    if (method === "UPI") {
      const qr = page.getByRole("img", { name: "UPI demo QR code" });
      await expect(qr).toBeVisible();
      await page.getByText(/On the same device/).click();
      const code = await page.locator("form details p").innerText();
      const expected = QRCode.create(
        [
          "CertifyOne UPI demo",
          "DEMO-1",
          "INR 499.00",
          "Demo code " + code,
          "No money will be charged.",
        ].join("\n"),
      ).modules;
      const pixels = await qr.evaluate((element, size) => {
        const canvas = element as HTMLCanvasElement;
        const ctx = canvas.getContext("2d")!;
        const scale = canvas.width / (size + 8);
        return Array.from({ length: size * size }, (_, i) =>
          Number(
            ctx.getImageData(
              ((i % size) + 4.5) * scale,
              (Math.floor(i / size) + 4.5) * scale,
              1,
              1,
            ).data[0] === 0,
          ),
        );
      }, expected.size);
      expect(pixels).toEqual(Array.from(expected.data));
      const input = page.getByLabel("Demo code", { exact: true });
      await input.fill("000000");
      await pay.click();
      await expect(qr).toBeVisible();
      await input.fill(code);
    } else {
      const card = page.getByLabel("Card number");
      await page.getByLabel("Cardholder name").fill("Demo User");
      await card.fill("0000000000000000");
      await page.getByLabel("Expiry (MM/YY)").fill("1235");
      await page.getByLabel("CVV").fill("123");
      await pay.click();
      await expect(card).toBeVisible();
      await card.fill(
        method === "Debit Card" ? "4000056655665556" : "4242 4242 4242 4242",
      );
    }
    await pay.click();
    await expect(page.getByText("Demo payment successful")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Demo payment successful")).toBeVisible();
    await expect(page.getByRole("radio")).toHaveCount(0);
    await expect(page.getByText("Download PDF")).toHaveAttribute(
      "href",
      "/samples/graduation.pdf",
    );
    await page.getByText("View payments").click();
    await expect(page.getByText(/Demo reference/)).toHaveCount(1);
    await expect(
      page.getByText(new RegExp(method + ".*SUCCESS")),
    ).toBeVisible();
  });
}
