import { test, expect } from "vitest";
import { allowed } from "./state";
test("approval requires paid review", () => {
  expect(allowed("SUBMITTED", "APPROVED")).toBe(false);
  expect(allowed("PAID_PENDING_APPROVAL", "APPROVED")).toBe(true);
});
