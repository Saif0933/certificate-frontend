import { randomUUID } from "node:crypto";
import request from "supertest";
import { expect, test } from "vitest";

test.runIf(process.env.GUEST_INTEGRATION === "1")(
  "Guest applications, tracking and payments stay with the submitting browser",
  async () => {
    if (!process.env.DATABASE_URL?.endsWith("/certify_guest_test"))
      throw Error("Use a dedicated guest test database");
    if (process.env.PAYMENT_MODE !== "demo")
      throw Error("Use simulated payments");
    const { app } = await import("./server");
    const { db, origin } = await import("./core");
    const http = request(app);
    const post = (path: string, cookie = "") =>
      http
        .post("/api" + path)
        .set("Origin", origin)
        .set("X-Portal", "1")
        .set("Cookie", cookie);
    const service = await db.certificateService.findUniqueOrThrow({
      where: { registrationPath: "UAM_MIGRATION" },
    });
    const requestId = randomUUID();
    const submit = (cookie = "") =>
      post("/registrations", cookie)
        .field("requestId", requestId)
        .field("registrationPath", "UAM_MIGRATION")
        .field("serviceId", service.id)
        .field("amount", service.fee + service.tax)
        .field(
          "fields",
          JSON.stringify({
            "Applicant name": "Test Applicant",
            "Mobile number": "9876543210",
            "Email ID": "visitor@example.test",
            State: "Bihar",
            "UAM number": "XX00A9999999",
            "Changes requested": "No",
            terms: "yes",
          }),
        );
    const response = await submit().expect(200);
    const [cookie] = response.headers["set-cookie"] as unknown as string[];
    expect(cookie).toMatch(/^portal_guest=.*HttpOnly.*SameSite=Strict/);
    const owner = cookie.split(";")[0];
    const { id, number } = response.body;
    expect((await submit(owner).expect(200)).body.id).toBe(id);
    const row = await db.certificateApplication.findUniqueOrThrow({
      where: { id },
      select: {
        user: {
          select: { active: true, userRoles: true, refreshSessions: true },
        },
      },
    });
    expect(row.user).toEqual({
      active: false,
      userRoles: [],
      refreshSessions: [],
    });
    const path = "/applications/" + id;
    await http
      .get("/api" + path)
      .set("Cookie", owner)
      .expect(200);
    await http.get("/api/me").set("Cookie", owner).expect(401);
    await http.get("/api/admin/stats").set("Cookie", owner).expect(401);
    const tracked = await post("/applications/track", owner)
      .send({ number })
      .expect(200);
    expect(tracked.body.application.id).toBe(id);
    const other = await post("/applications/track")
      .send({ number })
      .expect(200, { application: null });
    const stranger = other.headers["set-cookie"][0].split(";")[0];
    await http
      .get("/api" + path)
      .set("Cookie", stranger)
      .expect(404);
    await post(path + "/pay", stranger)
      .send({ method: "UPI" })
      .expect(404);
    await post(path + "/pay", owner)
      .send({ method: "UPI" })
      .expect(200);
    const list = await http
      .get("/api/applications")
      .set("Cookie", owner)
      .expect(200);
    expect(list.body.rows.map((row: { id: string }) => row.id)).toEqual([id]);
    const training = await db.certificateService.findUniqueOrThrow({
      where: { code: "training" },
    });
    await post("/applications", owner)
      .send({ serviceId: training.id })
      .expect(200);
    await post("/support", owner)
      .send({ subject: "Help", body: "Check status" })
      .expect(200);
    await db.$disconnect();
  },
);
