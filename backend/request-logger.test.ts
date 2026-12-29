import cookieParser from "cookie-parser";
import express from "express";
import request from "supertest";
import { afterEach, expect, test, vi } from "vitest";
import { requestLogger } from "./request-logger";

afterEach(() => vi.restoreAllMocks());

test("development skips routine requests but keeps actionable failures", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const app = express();
  app.use(requestLogger("development"), cookieParser());
  app.get("/api/services", (_req, res) => res.sendStatus(200));
  app.get("/api/me", (_req, res) => res.sendStatus(401));
  app.get("/api/admin/users", (_req, res) => res.sendStatus(401));
  app.post("/api/auth/refresh", (_req, res) => res.sendStatus(401));
  app.post("/api/auth/login", (_req, res) => res.sendStatus(401));
  app.get("/api/documents/:id", (_req, res) => res.sendStatus(500));
  const api = request(app);

  await api.get("/api/services").expect(200);
  await api.get("/api/me").set("Cookie", "access=expired").expect(401);
  await api.get("/api/admin/users").expect(401);
  await api.post("/api/auth/refresh").expect(401);
  expect(warn).not.toHaveBeenCalled();
  expect(error).not.toHaveBeenCalled();

  await api.post("/api/auth/login").send({ password: "private" }).expect(401);
  await api.get("/api/admin/users").set("Cookie", "access=invalid").expect(401);
  await api.get("/unknown/private").expect(404);
  await api.get("/api/documents/private?token=secret").expect(500);
  expect(warn.mock.calls).toEqual([
    [expect.stringMatching(/^WARN 401 POST \/api\/auth\/login \(\d+ms\)$/)],
    [expect.stringMatching(/^WARN 401 GET \/api\/admin\/users \(\d+ms\)$/)],
    [expect.stringMatching(/^WARN 404 GET \(unmatched route\) \(\d+ms\)$/)],
  ]);
  expect(error.mock.calls).toEqual([
    [expect.stringMatching(/^ERROR 500 GET \/api\/documents\/:id \(\d+ms\)$/)],
  ]);
});
