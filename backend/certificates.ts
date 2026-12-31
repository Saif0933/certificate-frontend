import { db, route, id, check, audit, random, origin, config } from "./core";
import { move, lock } from "./applications";
import { upload, scan, put, signed } from "./storage";
import { buffer } from "node:stream/consumers";
import PDF from "pdfkit";
import QR from "qrcode";
import { z } from "zod";
export async function generate(
  a: any,
  number: string,
  code: string,
  issued: Date,
  expires: Date | null,
) {
  const t = a.snapshot.template,
    link = origin + "/verify?code=" + code;
  const doc = new PDF({ size: "A4", layout: "landscape", margin: 55 }),
    bytes = buffer(doc);
  doc
    .rect(24, 24, 794, 547)
    .lineWidth(3)
    .stroke("#143579")
    .rect(32, 32, 778, 531)
    .lineWidth(1)
    .stroke("#03a980");
  const center = { align: "center" as const };
  doc
    .fillColor("#143579")
    .font("Helvetica-Bold")
    .fontSize(19)
    .text(t.issuer, center)
    .moveDown()
    .fontSize(32)
    .text(t.title, center)
    .moveDown(0.5)
    .fontSize(16)
    .font("Helvetica")
    .text("Issued to", center)
    .moveDown(0.5)
    .fontSize(27)
    .text(a.snapshot.applicant?.name || a.user.name, center)
    .moveDown(0.5)
    .fontSize(13);
  for (const f of a.applicationFieldResponses)
    if (t.fields.includes(f.key)) doc.text(f.key + " · " + f.value, center);
  doc
    .moveDown()
    .text(
      number +
        "   |   Issued " +
        issued.toISOString().slice(0, 10) +
        (expires
          ? "   |   Valid through " + expires.toISOString().slice(0, 10)
          : ""),
      center,
    );
  check(doc.y < 370, "Template text exceeds available space", 400);
  doc
    .image(await QR.toBuffer(link), 70, 381, { width: 120 })
    .fontSize(16)
    .text(t.signatory, 420, 427, { align: "right" })
    .fontSize(11)
    .text("Authorized signatory", 420, 451, { align: "right" })
    .fontSize(9)
    .text(link, 70, 512);
  doc.end();
  return bytes;
}
route(
  "post",
  "/applications/:id/issue",
  "admin",
  async (q, u) => {
    const applicationId = id.parse(q.params.id);
    check(q.body.authority === "on", "Confirm authority");
    const a = await db.certificateApplication.findFirstOrThrow({
      where: {
        id: applicationId,
        status: { in: ["APPROVED", "CERTIFICATE_ISSUED"] },
        paymentOrder: { status: "SUCCESS", gateway: "RAZORPAY" },
      },
      include: {
        user: { select: { name: true } },
        applicationFieldResponses: true,
        issuedCertificates: true,
      },
    });
    const template = (a.snapshot as any).template;
    check(
      config("AUTHORIZED_ISSUERS").split("|").includes(template.issuer),
      "Issuer has not been authorized",
    );
    const number = "CO-" + random().slice(0, 24).toUpperCase(),
      code = random(),
      createdAt = new Date(),
      expires = template.days
        ? new Date(Date.now() + template.days * 86400000)
        : null;
    const data = q.file
      ? (await scan(q.file, "pdf")).buffer
      : await generate(a, number, code, createdAt, expires);
    const path = await put(data);
    await db.$transaction(async (t) => {
      await lock(t, applicationId);
      const current = await t.certificateApplication.findUniqueOrThrow({
        where: { id: applicationId },
      });
      check(
        current.updatedAt.getTime() === a.updatedAt.getTime(),
        "Application changed",
        409,
      );
      await move(t, a, "CERTIFICATE_PROCESSING", u.id);
      await t.issuedCertificate.updateMany({
        where: { activeKey: applicationId },
        data: { activeKey: null, revoked: new Date() },
      });
      await t.storageCleanup.delete({ where: { path } });
      await t.issuedCertificate.create({
        data: {
          applicationId,
          number,
          code,
          path,
          activeKey: applicationId,
          expires,
          createdAt,
        },
      });
      await move(
        t,
        { ...a, status: "CERTIFICATE_PROCESSING" },
        "CERTIFICATE_ISSUED",
        u.id,
        number,
      );
    });
  },
  upload,
);
route("post", "/certificates/:id/revoke", "admin", async (q, u) =>
  db.$transaction(async (t) => {
    const c = await t.issuedCertificate.update({
      where: { id: id.parse(q.params.id), revoked: null },
      data: { revoked: new Date(), activeKey: null },
    });
    await audit(t, u.id, "revoked", c.id);
  }),
);
route("get", "/certificates/:id", "applicant", async (q, u) => {
  const c = await db.issuedCertificate.findFirstOrThrow({
    where: {
      id: id.parse(q.params.id),
      application: { userId: u.id },
      revoked: null,
    },
  });
  const url = await signed(c.path, q.query.view === "1");
  await db.certificateDownloadLog.create({
    data: { userId: u.id, certificateId: c.id },
  });
  return { url };
});
route("get", "/verify/:code", "public", async (q) => {
  const value = z.string().trim().min(1).max(100).parse(q.params.code);
  const c = await db.issuedCertificate.findFirst({
    where: { OR: [{ number: value.toUpperCase() }, { code: value }] },
    include: { application: { select: { snapshot: true } } },
  });
  if (!c) return { status: "NOT_FOUND" };
  const s = c.application.snapshot as any;
  return {
    status: c.revoked
      ? "REVOKED"
      : c.expires && c.expires < new Date()
        ? "EXPIRED"
        : "VALID",
    number: c.number,
    type: s.name,
    issuer: s.template.issuer,
    issued: c.createdAt,
  };
});
