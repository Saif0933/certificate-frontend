import multer from "multer";
import sharp from "sharp";
import { audit, check, db, id, route, notify, str } from "./core";
import { lock, move } from "./applications";
import { detect, scan } from "./storage";

const screenshot = multer({
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 1 },
}).single("file");
const awaitingReview = {
  status: "PENDING",
  paidAt: { not: null },
  order: { status: "PENDING", application: { status: "PAYMENT_PENDING" } },
} as const;

route(
  "post",
  "/payments/:id/proof",
  "applicant",
  async (req, user) => {
    check(user.role === "USER");
    const paymentId = id.parse(req.params.id);
    const payment = await db.payment.findFirstOrThrow({
      where: { id: paymentId, order: { application: { userId: user.id } } },
      select: {
        order: { select: { applicationId: true } },
        paidAt: true,
        status: true,
      },
    });
    check(
      payment.paidAt && payment.status === "PENDING",
      "Payment is not awaiting a screenshot.",
      409,
    );
    const file = req.file;
    check(
      file &&
        ["image/png", "image/jpeg"].includes(file.mimetype) &&
        detect(file.buffer) === file.mimetype,
      "Choose a PNG or JPEG screenshot.",
      400,
    );
    const image = sharp(file.buffer, {
      limitInputPixels: 16000000,
      failOn: "warning",
    });
    const valid = await image.stats().then(
      () => true,
      () => false,
    );
    check(valid, "Choose a valid screenshot up to 16 megapixels.", 400);
    await scan(file, "image");
    return db.$transaction(async (t) => {
      await lock(t, payment.order.applicationId);
      const current = await t.payment.findFirst({
        where: { id: paymentId, ...awaitingReview },
        select: { proof: { select: { id: true, verifiedAt: true } } },
      });
      check(
        current &&
          !current.proof?.verifiedAt &&
          (current.proof?.id ?? "") === (req.body.previousId ?? ""),
        "Payment changed. Refresh before uploading.",
        409,
      );
      // A replacement gets a new ID so an admin cannot approve an outdated preview.
      if (current.proof)
        await t.paymentProof.delete({ where: { id: current.proof.id } });
      const proof = await t.paymentProof.create({
        data: {
          paymentId,
          image: new Uint8Array(file.buffer),
          mimeType: file.mimetype,
        },
        select: { id: true },
      });
      await t.payment.update({
        where: { id: paymentId },
        data: { proofRejection: null },
      });
      await t.paymentOrder.update({
        where: { applicationId: payment.order.applicationId },
        data: { updatedAt: new Date() },
      });
      await audit(t, user.id, "submitted payment screenshot", proof.id);
      return proof;
    });
  },
  screenshot,
);

route("get", "/admin/payment-proofs/:id", "admin", async (req, admin, res) => {
  const proof = await db.paymentProof.findUniqueOrThrow({
    where: { id: id.parse(req.params.id) },
    select: { id: true, image: true, mimeType: true },
  });
  await audit(db, admin.id, "viewed payment screenshot", proof.id);
  res.type(proof.mimeType).send(Buffer.from(proof.image));
});

route(
  "post",
  "/admin/payment-proofs/:id/verify",
  "admin",
  async (req, admin) => {
    const proofId = id.parse(req.params.id);
    const proof = await db.paymentProof.findUniqueOrThrow({
      where: { id: proofId },
      select: {
        payment: { select: { order: { select: { applicationId: true } } } },
      },
    });
    await db.$transaction(async (t) => {
      const applicationId = proof.payment.order.applicationId;
      await lock(t, applicationId);
      const payment = await t.payment.findFirst({
        where: { ...awaitingReview, proof: { id: proofId, verifiedAt: null } },
        include: { order: { include: { application: true } } },
      });
      check(
        payment,
        "This screenshot is no longer pending. Refresh the payment list.",
        409,
      );
      const { order } = payment;
      check(
        order.applicationId === applicationId &&
          order.application.userId !== admin.id,
      );
      check(
        payment.amount === order.amount &&
          order.currency === "INR" &&
          order.amount > 0,
        "Payment amount mismatch.",
        409,
      );
      await t.paymentProof.update({
        where: { id: proofId },
        data: { verifiedAt: new Date(), verifiedById: admin.id },
      });
      await t.payment.update({
        where: { id: payment.id },
        data: { status: "SUCCESS" },
      });
      await t.paymentOrder.update({
        where: { id: order.id },
        data: { status: "SUCCESS" },
      });
      await move(
        t,
        order.application,
        "PAID_PENDING_APPROVAL",
        admin.id,
        "Payment verified by admin",
      );
      await audit(t, admin.id, "verified payment screenshot", proofId);
    });
  },
);

route(
  "post",
  "/admin/payment-proofs/:id/reject",
  "admin",
  async (req, admin) => {
    const proofId = id.parse(req.params.id);
    const reason = str.max(500).parse(req.body?.reason);
    await db.$transaction(async (t) => {
      const proof = await t.paymentProof.findUniqueOrThrow({
        where: { id: proofId },
        select: {
          payment: { select: { order: { select: { applicationId: true } } } },
        },
      });
      const applicationId = proof.payment.order.applicationId;
      await lock(t, applicationId);
      const payment = await t.payment.findFirst({
        where: {
          ...awaitingReview,
          order: { ...awaitingReview.order, applicationId },
          proof: { id: proofId, verifiedAt: null },
        },
        include: { order: { include: { application: true } } },
      });
      check(payment, "Screenshot has changed. Refresh and review again.", 409);
      const a = payment.order.application;
      check(a.userId !== admin.id);
      await t.paymentProof.delete({ where: { id: proofId } });
      await t.payment.update({
        where: { id: payment.id },
        data: { proofRejection: reason },
      });
      await t.paymentOrder.update({
        where: { applicationId },
        data: { updatedAt: new Date() },
      });
      await notify(
        t,
        a.userId,
        a.number +
          " · Replace the payment screenshot. " +
          reason +
          " You do not need to pay again.",
      );
      await audit(
        t,
        admin.id,
        "rejected payment screenshot " + proofId,
        payment.id,
      );
    });
  },
);
