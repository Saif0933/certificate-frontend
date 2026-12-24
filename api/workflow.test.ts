import { test, expect, vi } from "vitest";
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
    for (const path of [
      "summary",
      "users",
      "payments",
      "payments/" + user.id,
      "users/" + user.id,
      "uploads/" + user.id,
    ]) {
      await http.get("/api/admin/records/" + path).expect(401);
      await http
        .get("/api/admin/records/" + path)
        .set("Cookie", owner)
        .expect(403);
    }
    const records = (path: string) =>
      http.get("/api/admin/records/" + path).set("Cookie", admin);
    await records("summary").expect(200);
    await records("users?page=0").expect(400);
    const accounts = await records("users").query({ q: email }).expect(200);
    expect(accounts.body.total).toBe(1);
    expect(accounts.body.rows[0].id).toBe(user.id);
    expect(accounts.text).not.toMatch(/"password"|"mfa"|"refreshSessions"/);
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
    const tracking = { number: " " + draft.body.number.toLowerCase() + " " };
    await post("/applications/track").send(tracking).expect(401);
    await post("/applications/track", admin)
      .send(tracking)
      .expect(200, { application: null });
    const tracked = await post("/applications/track", owner)
      .send(tracking)
      .expect(200);
    expect(tracked.body.application).toEqual({
      id: a.id,
      name: s.name,
      number: draft.body.number,
      status: "DRAFT",
      submitted: null,
      proofSubmitted: null,
    });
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
              method: "upi",
              acquirer_data: { rrn: "123456789012" },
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
    const pending = await db.payment.findUniqueOrThrow({
      where: { provider: payment },
    });
    expect(pending.status).toBe("PENDING");
    expect(pending.paidAt).toBeTruthy();
    expect(pending.bankReference).toBe("123456789012");
    expect(pending.method).toBe("UPI");
    await http
      .get("/api/payments/" + pending.id + "/receipt")
      .set("Cookie", owner)
      .expect(404);
    await status("APPROVED").expect(403);
    await post(base + "/order", owner)
      .send({})
      .expect(409);
    const proofPath = "/payments/" + pending.id + "/proof";
    const png = await (await import("qrcode")).toBuffer("Test payment");
    const otherUser = await db.user.create({
      data: {
        name: "Other applicant",
        email: random() + "@example.test",
        password: user.password,
        mobile,
        verified: true,
        userRoles: { create: { role: { connect: { name: "USER" } } } },
      },
    });
    const other = await login(otherUser.email);
    await post(proofPath, other).attach("file", png, "test.png").expect(404);
    await post(proofPath, support).attach("file", png, "test.png").expect(403);
    await post(proofPath, owner)
      .attach("file", Buffer.from("fake"), "test.png")
      .expect(400);
    // The isolated CI stack does not have ClamAV. Still run the actual image decoder.
    const scanner =
      env.FILE_TEST !== "1"
        ? vi
            .spyOn(await import("./storage"), "scan")
            .mockImplementation(async (file) => file!)
        : null;
    const first = await post(proofPath, owner)
      .attach("file", png, "test.png")
      .expect(200);
    await post(proofPath, owner)
      .attach("file", png, "duplicate.png")
      .expect(409);
    const second = await post(proofPath, owner)
      .field("previousId", first.body.id)
      .attach("file", png, "updated.png")
      .expect(200);
    scanner?.mockRestore();
    const proof = "/admin/payment-proofs/" + second.body.id;
    await http
      .get("/api" + proof)
      .set("Cookie", owner)
      .expect(403);
    await http
      .get("/api" + proof)
      .set("Cookie", support)
      .expect(403);
    const image = await http
      .get("/api" + proof)
      .set("Cookie", admin)
      .expect(200);
    expect(image.body).toEqual(png);
    await post("/admin/payment-proofs/" + first.body.id + "/verify", admin)
      .send({})
      .expect(404);
    await post(proof + "/verify", owner)
      .send({})
      .expect(403);
    await post(proof + "/verify", support)
      .send({})
      .expect(403);
    const review = await records("payments")
      .query({ status: "REVIEW", q: payment })
      .expect(200);
    expect(review.body.rows[0].status).toBe("PENDING");
    expect(review.text).not.toContain('"image"');
    const drawer = await records("payments/" + order.id).expect(200);
    expect(
      drawer.body.payments.find((p: { id: string }) => p.id === pending.id)
        .proof.id,
    ).toBe(second.body.id);
    expect(drawer.text).not.toContain('"image"');
    await send({ ...event("captured"), retry: 1 }).expect(200);
    await send(event("failed")).expect(200);
    await status("APPROVED").expect(403);
    const checks = await Promise.all([
      post(proof + "/verify", admin).send({}),
      post(proof + "/verify", admin).send({}),
    ]);
    expect(checks.map((c) => c.status).sort()).toEqual([200, 409]);
    expect(
      (
        await db.paymentProof.findUniqueOrThrow({
          where: { id: second.body.id },
        })
      ).verifiedById,
    ).toBeTruthy();
    await post(proofPath, owner).attach("file", png, "test.png").expect(409);
    expect(
      await db.payment.count({
        where: { orderId: order.id, status: "SUCCESS" },
      }),
    ).toBe(1);
    const awaiting = await records("payments")
      .query({ status: "AWAITING_APPROVAL", q: payment })
      .expect(200);
    expect(awaiting.body.total).toBe(1);
    for (const cookie of [owner, support]) {
      await post(base + "/status", cookie)
        .send({ status: "APPROVED" })
        .expect(403);
    }
    const approvals = await Promise.all([
      status("APPROVED"),
      status("APPROVED"),
    ]);
    expect(approvals.map((r) => r.status).sort()).toEqual([200, 409]);
    const approved = await http
      .get("/api" + base)
      .set("Cookie", owner)
      .expect(200);
    expect(approved.body.status).toBe("APPROVED");
    expect(
      approved.body.applicationStatusHistorys.filter(
        (h: { status: string }) => h.status === "APPROVED",
      ),
    ).toHaveLength(1);
    expect(
      (
        await records("payments").query({
          status: "AWAITING_APPROVAL",
          q: payment,
        })
      ).body.total,
    ).toBe(0);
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
    const payments = await records("payments")
      .query({ status: "REFUNDED", q: payment })
      .expect(200);
    expect(payments.body.total).toBe(1);
    expect(payments.body.rows[0].application.user.id).toBe(user.id);
    expect(payments.body.rows[0].payments).toHaveLength(2);
    const successful = await records("payments")
      .query({ status: "SUCCESS", q: payment })
      .expect(200);
    expect(successful.body.total).toBe(0);
    const common = {
      "Applicant name": "Test business owner",
      "Email ID": email,
      "Mobile number": "9876543210",
      State: "Maharashtra",
      terms: "yes",
    };
    const registrations = {
      NEW_REGISTRATION: {
        "Office address": "Test office",
        District: "Pune",
        Pincode: "411001",
        "Type of organisation": "Partnership",
        "Social category": "General",
        Male: "2",
        Female: "3",
      },
      UAM_MIGRATION: {
        "UAM number": "XX00A0000000",
        "Changes requested": "Yes",
        "Requested updates": "Update address",
      },
      ASSISTED_UAM: { "Udyam registration number": "UDYAM-XX-00-0000000" },
    };
    let registrationId = "";
    const documentScan =
      env.FILE_TEST !== "1"
        ? vi
            .spyOn(await import("./storage"), "scan")
            .mockImplementation(async (file) => file!)
        : null;
    try {
      for (const registrationPath of Object.keys(
        registrations,
      ) as (keyof typeof registrations)[]) {
        await db.certificateService.update({
          where: { id: s.id },
          data: { registrationPath },
        });
        const requestId = crypto.randomUUID();
        function submit(amount = s.fee + s.tax) {
          const form = post("/registrations", owner).field({
            registrationPath,
            requestId,
            serviceId: s.id,
            amount: String(amount),
            fields: JSON.stringify({
              ...common,
              ...registrations[registrationPath],
            }),
          });
          return registrationPath === "NEW_REGISTRATION"
            ? form.attach("file", png, "proof.png")
            : form;
        }
        await submit(1).expect(400);
        const [added, simultaneous] = await Promise.all([
          submit().expect(200),
          submit().expect(200),
        ]);
        expect(simultaneous.body).toEqual(added.body);
        expect((await submit().expect(200)).body.id).toBe(added.body.id);
        const item = await db.certificateApplication.findUniqueOrThrow({
          where: { id: added.body.id },
        });
        expect(item.userId).toBe(user.id);
        expect(item.status).toBe("PAYMENT_PENDING");
        expect(added.body.number).toBe(item.number);
        await post("/applications/track", other)
          .send({ number: item.number })
          .expect(200, { application: null });
        const detail = "/applications/" + item.id;
        const correction = "/registrations/" + item.id + "/correct";
        const correctedFields = {
          ...common,
          ...registrations[registrationPath],
          "Applicant name": "Updated owner",
        };
        const correct = (cookie: string, revision = "0") =>
          post(correction, cookie).field({
            revision,
            fields: JSON.stringify(correctedFields),
          });
        await correct(owner).expect(409);
        await correct(other).expect(404);
        await http
          .get("/api" + detail)
          .set("Cookie", other)
          .expect(404);
        const amount = s.fee + s.tax;
        await db.certificateApplication.update({
          where: { id: item.id },
          data: {
            status: "PAID_PENDING_APPROVAL",
            paymentOrder: {
              create: {
                status: "SUCCESS",
                amount,
                provider: random(),
                payments: {
                  create: {
                    provider: random(),
                    amount,
                    status: "SUCCESS",
                    paidAt: new Date(),
                  },
                },
              },
            },
          },
        });
        const requestChanges = () =>
          post(detail + "/status", admin)
            .send({ status: "ACTION_REQUIRED", remarks: "Check name" })
            .expect(200);
        await requestChanges();
        await post(detail + "/submit", owner)
          .send({})
          .expect(409);
        const results = await Promise.all([correct(owner), correct(owner)]);
        expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
        const updated = await http
          .get("/api" + detail)
          .set("Cookie", owner)
          .expect(200);
        expect(updated.text).not.toContain('"uploadData"');
        expect(updated.body).toMatchObject({
          status: "PAID_PENDING_APPROVAL",
          registrationRevision: 1,
          number: item.number,
          snapshot: { applicant: { name: "Updated owner" } },
        });
        expect(updated.body.paymentOrder.payments).toHaveLength(1);
        const form =
          updated.body.newRegistration ??
          updated.body.uamMigration ??
          updated.body.assistedUam;
        expect(form.applicantName).toBe("Updated owner");
        await requestChanges();
        await correct(owner).expect(409);
        await correct(owner, "1").expect(200);
        if (registrationPath === "NEW_REGISTRATION") registrationId = item.id;
        if (registrationPath === "UAM_MIGRATION")
          expect(
            (
              await db.uamMigration.findUniqueOrThrow({
                where: { applicationId: item.id },
              })
            ).requestedUpdates,
          ).toBe("Update address");
        if (registrationPath === "ASSISTED_UAM")
          expect(
            (
              await db.assistedUam.findUniqueOrThrow({
                where: { applicationId: item.id },
              })
            ).udyamRegistrationNumber,
          ).toBe("UDYAM-XX-00-0000000");
      }
    } finally {
      documentScan?.mockRestore();
      await db.certificateService.update({
        where: { id: s.id },
        data: { registrationPath: s.registrationPath },
      });
    }
    const account = await records("users/" + user.id).expect(200);
    expect(account.body.lastLoginAt).toBeTruthy();
    expect(account.text).not.toMatch(/"password"|"mfa"|"uploadData"|"digest"/);
    const item = account.body.records.find(
      (row: { id: string }) => row.id === registrationId,
    );
    expect(item.fields).toContainEqual(["Total employees", "5"]);
    expect(item.documents[0].name).toBe("proof.png");
    const file = await records("uploads/" + registrationId).expect(200);
    expect(file.body).toEqual(png);
    await db.$disconnect();
    redis.disconnect();
  },
);
