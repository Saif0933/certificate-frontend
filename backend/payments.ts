import {
  db,
  route,
  config,
  id,
  str,
  check,
  notify,
  audit,
  digest,
  random,
  paymentMode,
} from "./core";
import { lock } from "./applications";

import crypto from "node:crypto";
import { z } from "zod";
import PDF from "pdfkit";
import { buffer } from "node:stream/consumers";
export function valid(body: string | Buffer, signature: string, key: string) {
  const expected = crypto.createHmac("sha256", key).update(body).digest();
  return (
    /^[a-f0-9]{64}$/.test(signature) &&
    crypto.timingSafeEqual(expected, Buffer.from(signature, "hex"))
  );
}
async function gateway(
  path: string,
  data?: object,
  headers: Record<string, string> = {},
) {
  check(paymentMode === "razorpay", "Live gateway is disabled.", 409);
  const auth = Buffer.from(
    config("RAZORPAY_ID") + ":" + config("RAZORPAY_SECRET"),
  ).toString("base64");
  const r = await fetch("https://api.razorpay.com/v1/" + path, {
    method: data ? "POST" : "GET",
    headers: {
      Authorization: "Basic " + auth,
      "Content-Type": "application/json",
      ...headers,
    },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(10000),
  });
  check(r.ok, "Gateway unavailable", 502);
  return (await r.json()) as any;
}
function checkoutKey() {
  check(
    process.env.RAZORPAY_ID &&
      process.env.RAZORPAY_SECRET &&
      process.env.RAZORPAY_WEBHOOK_SECRET,
    "Online payment is unavailable. Your application is saved. Please try again later.",
    503,
  );
  check(paymentMode === "razorpay", "Live gateway is disabled.", 409);
  return process.env.RAZORPAY_ID;
}
// A demo attempt never uses client pricing or gateway credentials.
route("post", "/applications/:id/pay", "applicant", async (q, u) => {
  check(paymentMode === "demo" && u.role === "USER");
  const { method } = z
    .object({ method: z.enum(["UPI", "Debit Card", "Credit Card"]) })
    .strict()
    .parse(q.body);
  const applicationId = id.parse(q.params.id);
  return db.$transaction(async (t) => {
    await lock(t, applicationId);
    const a = await t.certificateApplication.findFirstOrThrow({
      where: { id: applicationId, userId: u.id, status: "PAYMENT_PENDING" },
      select: {
        snapshot: true,
        number: true,
        paymentOrder: {
          select: { gateway: true, payments: { select: { id: true } } },
        },
      },
    });
    if (a.paymentOrder) {
      check(
        a.paymentOrder.gateway === "DEMO" &&
          a.paymentOrder.payments.length === 1,
        "An order already exists.",
        409,
      );
      return a.paymentOrder.payments[0];
    }
    const { fee, tax } = z
      .object({
        fee: z.number().int().positive(),
        tax: z.number().int().nonnegative(),
      })
      .parse(a.snapshot);
    const amount = fee + tax;
    const order = await t.paymentOrder.create({
      data: {
        applicationId,
        gateway: "DEMO",
        amount,
        provider: "demo_order_" + random().slice(0, 20),
        payments: {
          create: {
            provider: "demo_pay_" + random().slice(0, 20),
            amount,
            status: "PENDING",
            paidAt: new Date(),
            method:
              method === "UPI"
                ? "UPI"
                : method === "Debit Card"
                  ? "DEBIT_CARD"
                  : "CREDIT_CARD",
          },
        },
      },
      select: { payments: { select: { id: true } } },
    });
    const payment = order.payments[0];
    await audit(t, u.id, "simulated payment", payment.id);
    await notify(
      t,
      u.id,
      a.number +
        " · Demo checkout complete. Upload a test screenshot. No money was charged.",
    );
    return payment;
  });
});
route("post", "/applications/:id/order", "applicant", async (q, u) =>
  db.$transaction(
    async (t) => {
      const applicationId = id.parse(q.params.id);
      await lock(t, applicationId);
      const a = await t.certificateApplication.findFirstOrThrow({
        where: { id: applicationId, userId: u.id, status: "PAYMENT_PENDING" },
        include: {
          paymentOrder: {
            include: {
              payments: {
                where: { paidAt: { not: null } },
                select: { id: true },
              },
            },
          },
        },
      });
      const s = a.snapshot as any,
        amount = s.fee + s.tax;
      if (a.paymentOrder) {
        const { payments, ...order } = a.paymentOrder;
        check(
          !payments.length && order.status !== "SUCCESS",
          "Payment already received. Refresh to upload the screenshot.",
          409,
        );
        check(order.gateway === "RAZORPAY", "This order is simulated.", 409);
        return { ...order, key: checkoutKey() };
      }
      const key = checkoutKey();
      const order = await gateway("orders", {
        amount,
        currency: "INR",
        receipt: a.number,
      });
      check(order.amount === amount && order.currency === "INR");
      return {
        ...(await t.paymentOrder.create({
          data: {
            provider: str.parse(order.id),
            applicationId,
            amount,
            status: "PENDING",
          },
        })),
        key,
      };
    },
    { timeout: 15000 },
  ),
);
route("post", "/payments/verify", "applicant", async (q, u) => {
  const order = await db.paymentOrder.findFirstOrThrow({
    where: {
      gateway: "RAZORPAY",
      provider: str.parse(q.body.razorpay_order_id),
      application: { userId: u.id },
    },
  });
  check(paymentMode === "razorpay");
  check(
    valid(
      order.provider + "|" + str.parse(q.body.razorpay_payment_id),
      str.parse(q.body.razorpay_signature),
      config("RAZORPAY_SECRET"),
    ),
  );
  await audit(db, u.id, "checkout signature verified", order.id);
  return { status: order.status };
});
const payload = z.object({
  method: z.string().nullish(),
  acquirer_data: z
    .object({ rrn: str.max(80).nullish() })
    .nullish()
    .catch(null),
  error_code: str.max(100).nullish().catch(null),
  card: z
    .object({
      type: z.string().nullish(),
      last4: z
        .string()
        .regex(/^\d{4}$/)
        .optional()
        .catch(undefined),
    })
    .nullish()
    .catch(null),
  id: str,
  order_id: str,
  amount: z.number().int(),
  currency: z.literal("INR"),
  status: z.enum(["captured", "failed"]),
});
export async function settle(raw: unknown, event: string) {
  const p = payload.parse(raw);
  await db.$transaction(async (t) => {
    const row = await t.paymentOrder.findUniqueOrThrow({
      where: { provider: p.order_id, gateway: "RAZORPAY" },
    });
    await lock(t, row.applicationId);
    const order = await t.paymentOrder.findUniqueOrThrow({
      where: { id: row.id },
      include: { application: true },
    });
    check(order.amount === p.amount, "Amount mismatch", 400);
    if (await t.paymentWebhookEvent.findUnique({ where: { event } })) return;
    await t.paymentWebhookEvent.create({ data: { event, kind: p.status } });
    if (order.status === "SUCCESS") return;
    // Capture records funds received. Only admin screenshot review can settle the order.
    if (
      await t.payment.findFirst({
        where: { orderId: order.id, paidAt: { not: null } },
      })
    )
      return;
    const captured = p.status === "captured";
    const status = captured ? "PENDING" : "FAILED";
    const attempt = await t.payment.findUnique({ where: { provider: p.id } });
    if (attempt) {
      check(attempt.orderId === order.id);
      if (attempt.status === status && !captured) return;
    }
    const method =
      p.method === "upi"
        ? "UPI"
        : p.card?.type === "debit"
          ? "DEBIT_CARD"
          : p.card?.type === "credit"
            ? "CREDIT_CARD"
            : undefined;
    const details = {
      status,
      paidAt: captured ? new Date() : null,
      bankReference: p.acquirer_data?.rrn ?? null,
      failureCode: captured ? null : p.error_code,
      method,
      cardLast4: p.card?.last4,
    } as const;
    await t.payment.upsert({
      where: { provider: p.id },
      create: {
        orderId: order.id,
        provider: p.id,
        amount: p.amount,
        ...details,
      },
      update: details,
    });
    await t.paymentOrder.update({ where: { id: order.id }, data: { status } });
    if (captured)
      await notify(
        t,
        order.application.userId,
        order.application.number +
          " · Payment received. Upload a screenshot for admin verification.",
      );
    else
      await notify(
        t,
        order.application.userId,
        "Payment failed · " + order.application.number + " · Please retry.",
      );
    await audit(t, "razorpay", status, order.id);
  });
}
route("post", "/payments/webhook", "public", async (q) => {
  check(process.env.RAZORPAY_WEBHOOK_SECRET, "Webhook unavailable", 403);
  const raw = (q as any).raw;
  check(
    raw &&
      valid(
        raw,
        q.get("x-razorpay-signature") || "",
        config("RAZORPAY_WEBHOOK_SECRET"),
      ),
  );
  const event = digest(raw.toString("utf8")),
    kind = str.parse(q.body.event);
  if (["payment.failed", "payment.captured"].includes(kind)) {
    const p = payload.parse(q.body.payload?.payment?.entity);
    check(kind === "payment." + p.status);
    await settle(p, event);
  }
  if (kind === "refund.processed" || kind === "refund.failed") {
    const p = z
      .object({
        id: str,
        payment_id: str,
        amount: z.number().int(),
        currency: z.literal("INR"),
      })
      .parse(q.body.payload?.refund?.entity);
    await db.$transaction(async (t) => {
      const refund = await t.refund.findFirstOrThrow({
        where: {
          provider: p.id,
          payment: { provider: p.payment_id, order: { gateway: "RAZORPAY" } },
          amount: p.amount,
        },
        include: {
          payment: { include: { order: { include: { application: true } } } },
        },
      });
      if (
        refund.status === "PROCESSED" ||
        (await t.paymentWebhookEvent.findUnique({ where: { event } }))
      )
        return;
      await t.paymentWebhookEvent.create({ data: { event, kind } });
      const changed = await t.refund.updateMany({
        where: { id: refund.id, provider: p.id, status: { not: "PROCESSED" } },
        data: { status: kind === "refund.processed" ? "PROCESSED" : "FAILED" },
      });
      if (!changed.count) return;
      await notify(
        t,
        refund.payment.order.application.userId,
        kind.replace(".", " "),
      );
      await audit(t, "razorpay", kind, refund.id);
    });
  }
});
route("post", "/applications/:id/reconcile", "admin", async (q, u) => {
  const order = await db.paymentOrder.findUniqueOrThrow({
    where: { applicationId: id.parse(q.params.id), gateway: "RAZORPAY" },
  });
  const result = await gateway("orders/" + order.provider + "/payments");
  for (const p of result.items)
    if (
      p.order_id === order.provider &&
      ["captured", "failed"].includes(p.status)
    )
      await settle(p, "sync-" + p.id + "-" + p.status);
  await audit(db, u.id, "reconcile", order.id);
});
// Persist the attempt before contacting the gateway. A timeout can be retried
// with the same idempotency key. Only a confirmed failure starts a new attempt.
route("post", "/refunds/:id", "admin", async (q, u) => {
  const key = id.parse(q.params.id);
  const row = await db.$transaction(async (t) => {
    const refund = await t.refund.findUniqueOrThrow({
      where: { id: key },
      include: {
        payment: { include: { order: { include: { application: true } } } },
      },
    });
    const { payment } = refund;
    const { order } = payment;
    check(
      payment.status === "SUCCESS" &&
        payment.amount === refund.amount &&
        order.application.status === "REJECTED",
      "Refund unavailable.",
      409,
    );
    if (refund.status === "PROCESSED") return;
    if (order.gateway === "DEMO") {
      const changed = await t.refund.updateMany({
        where: { id: key, status: { in: ["REQUESTED", "FAILED"] } },
        data: {
          provider: "demo_refund_" + key,
          status: "PROCESSED",
          attempt: { increment: 1 },
        },
      });
      check(changed.count, "Refund already handled.", 409);
      await audit(t, u.id, "simulated refund", key);
      await notify(
        t,
        order.application.userId,
        order.application.number + " · Demo refund completed. No money moved.",
      );
      return;
    }
    check(paymentMode === "razorpay", "Live gateway is disabled.", 409);
    if (refund.status === "PROCESSING") return refund;
    check(
      ["REQUESTED", "FAILED"].includes(refund.status),
      "Refresh refund status.",
      409,
    );
    const next = await t.refund.update({
      where: { id: key, status: refund.status, attempt: refund.attempt },
      data: { status: "PROCESSING", attempt: { increment: 1 }, provider: null },
    });
    await audit(t, u.id, "refund attempt " + next.attempt, key);
    return { ...refund, ...next };
  });
  if (!row) return;
  const receipt = key + "-" + row.attempt;
  const result = row.provider
    ? await gateway("refunds/" + row.provider)
    : await gateway(
        "payments/" + row.payment.provider + "/refund",
        { amount: row.amount, receipt },
        { "X-Refund-Idempotency": receipt },
      );
  const provider = str.parse(result.id);
  check(
    (!row.provider || row.provider === provider) &&
      result.payment_id === row.payment.provider &&
      result.amount === row.amount &&
      result.currency === "INR",
    "Refund mismatch.",
    409,
  );
  const status =
    result.status === "processed"
      ? "PROCESSED"
      : result.status === "failed"
        ? "FAILED"
        : "PROCESSING";
  await db.$transaction(async (t) => {
    const changed = await t.refund.updateMany({
      where: {
        id: key,
        attempt: row.attempt,
        status: "PROCESSING",
        provider: row.provider,
      },
      data: { provider, status },
    });
    if (!changed.count) return;
    await audit(t, u.id, "refund " + status, key);
    if (status !== "PROCESSING")
      await notify(
        t,
        row.payment.order.application.userId,
        "Refund " + status.toLowerCase(),
      );
  });
});
route("get", "/payments/:id/receipt", "applicant", async (q, u, res) => {
  const p = await db.payment.findFirstOrThrow({
    where: {
      id: id.parse(q.params.id),
      status: "SUCCESS",
      order: { application: { userId: u.id } },
    },
    include: { order: { include: { application: true } } },
  });
  const doc = new PDF(),
    bytes = buffer(doc);
  doc
    .fontSize(22)
    .text(
      p.order.gateway === "DEMO"
        ? "DEMO receipt - No money was charged"
        : "Payment receipt",
    )
    .moveDown()
    .fontSize(14)
    .text(
      [
        p.order.application.number,
        p.provider,
        p.updatedAt.toISOString(),
        "INR " + (p.amount / 100).toFixed(2),
      ].join("\n"),
    );
  doc.end();
  res
    .attachment("receipt.pdf")
    .type("application/pdf")
    .send(await bytes);
});
