import {
  db,
  admin,
  route,
  id,
  str,
  audit,
  check,
  profile,
  ensureGuestOwner,
  notify,
  env,
} from "./core";
import { pageSize } from "../shared/admin";
import { z } from "zod";
import { Secret } from "otpauth";
import { protect } from "./secrets";
route("get", "/notifications", "member", async (_q, u) =>
  db.notification.findMany({
    where: { userId: u.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  }),
);
route("post", "/notifications/:id", "member", async (q, u) => {
  await db.notification.update({
    where: { id: id.parse(q.params.id), userId: u.id },
    data: { read: true },
  });
});
const pageQuery = z.object({
  page: z.coerce.number().int().min(1).max(1000000).default(1),
});
route("get", "/support", "applicant", async (q, u) => {
  const { page } = pageQuery.parse(q.query);
  const where = admin(u) ? {} : { userId: u.id };
  const [total, rows] = await db.$transaction([
    db.supportTicket.count({ where }),
    db.supportTicket.findMany({
      where,
      include: { supportMessages: { orderBy: { createdAt: "asc" } } },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  return { total, rows };
});
route("post", "/support", "applicant", async (q, u) => {
  const body = str.parse(q.body.body),
    userId = u.id;
  if (!q.body.id) {
    const subject = str.parse(q.body.subject);
    await ensureGuestOwner(db, u);
    return db.supportTicket.create({
      data: {
        subject,
        userId,
        supportMessages: { create: { body, userId } },
      },
    });
  }
  const ticket = await db.supportTicket.update({
    where: {
      id: id.parse(q.body.id),
      ...(admin(u) ? {} : { userId }),
      closed: false,
    },
    data: {
      closed: q.body.closed === true,
      supportMessages: { create: { body, userId } },
    },
  });
  if (ticket.userId !== userId)
    await notify(db, ticket.userId, "Support replied · " + ticket.subject);
});
const settings = z
  .object({
    about: str,
    privacy: str,
    terms: str,
    refunds: str,
    contact: str,
    email: z.string().email(),
  })
  .partial();
route("get", "/content", "public", async () =>
  settings.parse({
    email: env.CONTACT_EMAIL || undefined,
    ...Object.fromEntries(
      (await db.systemSetting.findMany()).map((s) => [s.key, s.value]),
    ),
  }),
);
route("post", "/admin/settings", "super", async (q, u) =>
  db.$transaction(async (t) => {
    for (const [key, value] of Object.entries(settings.parse(q.body)))
      await t.systemSetting.upsert({
        where: { key },
        create: { key, value },
        update: { value },
      });
    await audit(t, u.id, "settings", "website");
  }),
);
route("get", "/admin/users", "admin", async (req) => {
  const { page, q, staff } = pageQuery
    .extend({
      q: z.string().trim().max(120).default(""),
      staff: z.literal("1").optional(),
    })
    .parse(req.query);
  const value = { contains: q, mode: "insensitive" as const };
  const where = {
    userRoles: { some: {} },
    ...(staff
      ? {
          active: true,
          userRoles: { some: { role: { name: "SUPPORT_EXECUTIVE" } } },
        }
      : {}),
    ...(q
      ? {
          OR: [
            { name: value },
            { email: value },
            { mobile: value },
            { userRoles: { some: { role: { name: value } } } },
          ],
        }
      : {}),
  };
  const [total, users] = await db.$transaction([
    db.user.count({ where }),
    db.user.findMany({
      where,
      select: {
        ...profile,
        userRoles: { select: { role: { select: { name: true } } } },
      },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: pageSize,
      skip: (page - 1) * pageSize,
    }),
  ]);
  return {
    total,
    rows: users.map(({ userRoles, ...u }) => ({
      ...u,
      role: userRoles[0]?.role.name,
    })),
  };
});
route("post", "/admin/users/:id", "admin", async (q, u) =>
  db.$transaction(async (t) => {
    const userId = id.parse(q.params.id);
    check(userId !== u.id);
    const row = await t.userRole.findFirstOrThrow({
      where: { userId },
      include: { role: true },
    });
    check(
      u.role === "SUPER_ADMIN" || (row.role.name === "USER" && !q.body.role),
    );
    const role = z
      .enum(["ADMIN", "SUPER_ADMIN", "SUPPORT_EXECUTIVE", "USER"])
      .optional()
      .parse(q.body.role);
    const active = z.boolean().parse(q.body.active);
    let mfa;
    if (role && role !== row.role.name) {
      if (role !== "USER") {
        mfa = z
          .string()
          .regex(/^[A-Z2-7]{26,64}$/)
          .parse(q.body.mfa);
        check(Secret.fromBase32(mfa).bytes.length >= 16);
        mfa = protect(mfa);
      }
      await t.userRole.update({
        where: { id: row.id },
        data: { role: { connect: { name: role } } },
      });
    }
    await t.user.update({
      where: { id: userId },
      data: {
        active,
        mfa: role === "USER" ? null : mfa,
        refreshSessions: { deleteMany: {} },
      },
    });
    await audit(
      t,
      u.id,
      "account " + (role || "") + " active=" + active,
      userId,
    );
  }),
);
route("get", "/admin/permissions", "super", async () =>
  db.permission.findMany({ include: { rolePermissions: true } }),
);
route("post", "/admin/permissions", "super", async (q, u) =>
  db.$transaction(async (t) => {
    const roleId = (
        await t.role.findUniqueOrThrow({ where: { name: "SUPPORT_EXECUTIVE" } })
      ).id,
      permissionId = id.parse(q.body.id);
    if (z.boolean().parse(q.body.enabled))
      await t.rolePermission.create({ data: { roleId, permissionId } });
    else await t.rolePermission.deleteMany({ where: { roleId, permissionId } });
    await audit(t, u.id, "permission " + q.body.enabled, permissionId);
  }),
);
route("get", "/admin/audit", "admin", async (q) =>
  db.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    skip: z.coerce
      .number()
      .int()
      .min(0)
      .parse(q.query.offset || 0),
    take: 50,
  }),
);
route("get", "/admin/export", "admin", async (_q, u, r) => {
  await audit(db, u.id, "export", "applications");
  r.type("text/csv").attachment("applications.csv");
  r.write("Application,Status,Submitted,Paise,Payment,Gateway\r\n");
  let cursor = "";
  while (!r.destroyed) {
    const batch = await db.certificateApplication.findMany({
      where: { status: { not: "DRAFT" }, id: { gt: cursor } },
      orderBy: { id: "asc" },
      take: 500,
      select: {
        id: true,
        number: true,
        status: true,
        submitted: true,
        paymentOrder: { select: { amount: true, status: true, gateway: true } },
      },
    });
    if (!batch.length) break;
    const csv = batch
      .map((a) =>
        [
          a.number,
          a.status,
          a.submitted?.toISOString(),
          a.paymentOrder?.amount,
          a.paymentOrder?.status,
          a.paymentOrder?.gateway,
        ].join(","),
      )
      .join("\r\n");
    await new Promise<void>((resolve, reject) =>
      r.write(csv + "\r\n", (error) => (error ? reject(error) : resolve())),
    );
    cursor = batch[batch.length - 1].id;
    if (batch.length < 500) break;
  }
  r.end();
});

route("get", "/admin/stats", "admin", async () => {
  const groups = await db.certificateApplication.groupBy({
    by: ["status"],
    _count: true,
    where: { status: { not: "DRAFT" } },
  });
  const counts = Object.fromEntries(groups.map((g) => [g.status, g._count]));
  const paid = await db.payment.aggregate({
    where: { status: "SUCCESS", order: { gateway: "RAZORPAY" } },
    _sum: { amount: true },
    _count: true,
  });
  const refunds = await db.refund.aggregate({
    where: { status: "PROCESSED", payment: { order: { gateway: "RAZORPAY" } } },
    _sum: { amount: true },
  });
  const trends = await db.$queryRaw`SELECT to_char(d,'DD Mon') AS "day",
(SELECT count(*)::int FROM "CertificateApplication" WHERE submitted::date=d) applications,
(SELECT count(*)::int FROM "Payment" p JOIN "PaymentOrder" o ON p."orderId"=o.id WHERE o.gateway='RAZORPAY' AND p."updatedAt"::date=d AND p.status='SUCCESS') payments,
(SELECT count(*)::int FROM "IssuedCertificate" WHERE "createdAt"::date=d) certificates
FROM generate_series(current_date-29,current_date,'1 day') d ORDER BY d`;
  return {
    trends,
    stats: {
      Users: await db.user.count({
        where: { userRoles: { some: { role: { name: "USER" } } } },
      }),
      Applications: groups.reduce((n, g) => n + g._count, 0),
      New: counts.SUBMITTED || 0,
      "Follow-ups": counts.FOLLOW_UP_PENDING || 0,
      "Payment pending": counts.PAYMENT_PENDING || 0,
      Payments: paid._count,
      "Pending approvals": counts.PAID_PENDING_APPROVAL || 0,
      Issued: await db.issuedCertificate.count(),
      Rejected: counts.REJECTED || 0,
      Revenue: paid._sum.amount || 0,
      Refunded: refunds._sum.amount || 0,
    },
  };
});
