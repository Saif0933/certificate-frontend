import { test, expect } from "vitest";
import request from "supertest";
import crypto from "node:crypto";
import argon from "argon2";
import { TOTP } from "otpauth";
import "dotenv/config";
test.runIf(process.env.INTEGRATION === "1")(
  "Database workflow and signed webhook boundaries",
  async () => {
    const env = process.env;
    if (!env.DATABASE_URL?.endsWith("/certify_test"))
      throw Error("Dedicated test database required");
    env.RAZORPAY_WEBHOOK_SECRET = crypto.randomUUID();
    env.AUTHORIZED_ISSUERS = "Development only";
    const { app, db, origin, random, redis } = await import("./core");
    await import("./server");
    const http = request(app);
    const post = (path: string, cookie = "") =>
      http
        .post("/api" + path)
        .set("Origin", origin)
        .set("X-Portal", "1")
        .set("Cookie", cookie);
    const password = random(),
      email = random() + "@example.test",
      mobile = "1234567890";
    await http.get("/api/applications").expect(401);
    await http.post("/api/auth/register").send({}).expect(403);
    await post("/auth/register")
      .send({
        name: "Test applicant",
        mobile,
        email,
        password,
        confirm: password,
        terms: true,
        role: "ADMIN",
      })
      .expect(200);
    const user = await db.user.findUniqueOrThrow({
      where: { email },
      include: { userRoles: { include: { role: true } } },
    });
    expect(user.userRoles[0].role.name).toEqual("USER");
    const { Queue } = await import("bullmq");
    const queue = new Queue("mail", { connection: redis as any });
    const job = (await queue.getWaiting()).find(
      (j) => j.data.userId === user.id,
    );
    const token = job!.data.message.split("#").pop();
    await post("/auth/verify").send({ token }).expect(200);
    await job!.remove();
    await queue.close();
    const totp = new TOTP(),
      staff = random() + "@example.test";
    await db.user.create({
      data: {
        name: "Reviewer",
        mobile,
        email: staff,
        verified: true,
        password: await argon.hash(password),
        mfa: (await import("./secrets")).protect(totp.secret.base32),
        userRoles: { create: { role: { connect: { name: "ADMIN" } } } },
      },
    });
    async function login(email: string, otp?: string) {
      const r = await post("/auth/login")
        .send({ email, password, otp })
        .expect(200);
      return (r.headers["set-cookie"] as unknown as string[])
        .map((v) => v.split(";")[0])
        .join("; ");
    }
    const challenge = await post("/auth/login")
      .send({ email: staff, password })
      .expect(200);
    expect(challenge.body.mfaRequired).toBe(true);
    expect(challenge.headers["set-cookie"]).toBeUndefined();
    const owner = await login(email),
      admin = await login(staff, totp.generate());
    await http.get("/api/admin/stats").set("Cookie", owner).expect(403);
    await http.get("/api/admin/stats").set("Cookie", admin).expect(200);
    const s = await db.certificateService.findUniqueOrThrow({
      where: { code: "training" },
    });
    const a = (
      await post("/applications", owner).send({ serviceId: s.id }).expect(200)
    ).body;
    const base = "/applications/" + a.id;
    const applicant = {
      name: "Applicant Name",
      email,
      mobile,
      birthDate: "2000-04-09",
      country: "India",
      postal: "110001",
      employer: "Example",
    };
    for (const extra of [
      { birthDate: "2099-01-01" },
      { postal: "000" },
      { workStart: "2022-01-01", workEnd: "2020-01-01" },
    ]) {
      await post(base + "/personal", owner)
        .send({
          applicant: { ...applicant, ...extra },
          answers: { details: "Test" },
        })
        .expect(400);
    }
    const answers = { details: "Test" };
    await post(base + "/personal", owner)
      .send({ applicant: { ...applicant, mobile: "123" }, answers })
      .expect(400);
    await post(base + "/personal", owner)
      .send({ applicant, answers: {} })
      .expect(400);
    await post(base + "/personal", owner)
      .send({ applicant, answers })
      .expect(200);
    const draft = await http
      .get("/api" + base)
      .set("Cookie", owner)
      .expect(200);
    expect(draft.body.snapshot.applicant).toEqual(applicant);
    expect(draft.body.user.name).toBe("Test applicant");
    expect(draft.body.status).toBe("DRAFT");
    await post(base + "/order", owner)
      .send({ amount: 1 })
      .expect(404);
    await post(base + "/submit", owner)
      .send({ details: "Test" })
      .expect(400);
    await post(base + "/file", owner)
      .field("key", "proof")
      .attach("file", Buffer.from("wrong signature"), "proof.pdf")
      .expect(400);
    if (env.FILE_TEST === "1") {
      const QR = await import("qrcode");
      await post(base + "/file", owner)
        .field("key", "proof")
        .attach("file", await QR.toBuffer("sample"), "proof.png")
        .expect(200);
    } else
      await db.applicationDocument.create({
        data: {
          applicationId: a.id,
          key: "proof",
          path: random(),
          name: "fixture.pdf",
        },
      });
    await post(base + "/submit", owner)
      .send({ details: "Test" })
      .expect(200);
    const { protect } = await import("./secrets");
    const supportCode = new TOTP();
    const agent = await db.user.create({
      data: {
        name: "Support",
        email: random() + "@example.test",
        password: user.password,
        mobile,
        verified: true,
        mfa: protect(supportCode.secret.base32),
        userRoles: {
          create: { role: { connect: { name: "SUPPORT_EXECUTIVE" } } },
        },
      },
    });
    const support = await login(agent.email, supportCode.generate());
    await http
      .get("/api" + base)
      .set("Cookie", support)
      .expect(404);
    await post(base + "/assign", admin)
      .send({ staffId: agent.id })
      .expect(200);
    await http
      .get("/api" + base)
      .set("Cookie", support)
      .expect(200);
    await post(base + "/status", support)
      .send({ status: "PAYMENT_PENDING" })
      .expect(403);
    const status = (status: string) =>
      post(base + "/status", admin).send({ status, remarks: "Reviewed" });
    await status("APPROVED").expect(403);
    await status("PAYMENT_PENDING").expect(409);
    await status("UNDER_REVIEW").expect(200);
    await status("USER_CONFIRMED").expect(400);
    await post(base + "/call", support)
      .send({ outcome: "USER_CONFIRMED", notes: "Private", next: null })
      .expect(200);
    const detail = await http
      .get("/api" + base)
      .set("Cookie", owner)
      .expect(200);
    expect(detail.body).not.toHaveProperty("applicationFollowUps");
    expect(detail.body.snapshot.fee).toEqual(s.fee);
    await status("USER_CONFIRMED").expect(200);
    await status("PAYMENT_PENDING").expect(200);
    const order = await db.paymentOrder.create({
      data: {
        provider: random(),
        amount: s.fee + s.tax,
        status: "PENDING",
        applicationId: a.id,
      },
    });
    const payment = random();
    function send(body: object, invalid = false) {
      const signature = crypto
        .createHmac("sha256", env.RAZORPAY_WEBHOOK_SECRET!)
        .update(JSON.stringify(body))
        .digest("hex");
      return http
        .post("/api/payments/webhook")
        .set("x-razorpay-signature", invalid ? "bad" : signature)
        .send(body);
    }
    function event(status: string, amount = order.amount) {
      return {
        event: "payment." + status,
        payload: {
          payment: {
            entity: {
              id: status === "failed" ? random() : payment,
              order_id: order.provider,
              status,
              currency: "INR",
              amount,
            },
          },
        },
      };
    }
    await send(event("captured"), true).expect(403);
    await send(event("captured", 1)).expect(400);
    await send(event("failed")).expect(200);
    await Promise.all([
      send(event("captured")).expect(200),
      send(event("captured")).expect(200),
    ]);
    expect(
      await db.payment.count({
        where: { orderId: order.id, status: "SUCCESS" },
      }),
    ).toBe(1);
    await status("APPROVED").expect(200);
    if (env.FILE_TEST === "1")
      await post(base + "/issue", admin)
        .field("authority", "on")
        .expect(200);
    else {
      const { generate } = await import("./certificates");
      const pdf = await generate(
        {
          snapshot: {
            template: {
              issuer: "Test",
              title: "Test",
              fields: [],
              signatory: "Test",
            },
          },
          user,
          applicationFieldResponses: [],
        },
        random(),
        random(),
        new Date(),
        null,
      );
      expect(pdf.toString("ascii", 0, 4)).toBe("%PDF");
      await db.issuedCertificate.create({
        data: {
          applicationId: a.id,
          number: random().toUpperCase(),
          code: random(),
          path: random(),
        },
      });
    }
    const cert = await db.issuedCertificate.findFirstOrThrow({
      where: { applicationId: a.id },
    });
    await http
      .get("/api/certificates/" + cert.id)
      .set("Cookie", admin)
      .expect(404);
    if (env.FILE_TEST === "1") {
      const link = await http
        .get("/api/certificates/" + cert.id)
        .set("Cookie", owner)
        .expect(200);
      expect((await fetch(link.body.url)).ok).toBe(true);
    }
    const result = await http.get("/api/verify/" + cert.code).expect(200);
    expect(result.body.status).toBe("VALID");
    expect(result.body).not.toHaveProperty("user");
    await post("/certificates/" + cert.id + "/revoke", admin)
      .send({})
      .expect(200);
    expect((await http.get("/api/verify/" + cert.number)).body.status).toBe(
      "REVOKED",
    );
    const refund = await db.refund.create({
      data: {
        provider: random(),
        status: "PROCESSING",
        amount: order.amount,
        payment: { connect: { provider: payment } },
      },
    });
    await send({
      event: "refund.processed",
      payload: {
        refund: {
          entity: {
            id: refund.provider,
            payment_id: payment,
            amount: order.amount,
            currency: "INR",
          },
        },
      },
    }).expect(200);
    expect(
      (await db.refund.findUniqueOrThrow({ where: { id: refund.id } })).status,
    ).toBe("PROCESSED");
    await db.$disconnect();
    redis.disconnect();
  },
);
