import {
  Tx,
  ensureGuestOwner,
  db,
  route,
  check,
  scope,
  can,
  admin,
  id,
  str,
  notify,
  audit,
  profile,
  random,
  paymentMode,
} from "./core";
import { include } from "./catalog";
import { registrationDetails } from "../shared/registration-details";
import { allowed } from "./state";
import { scan, put, upload, signed } from "./storage";
import { Prisma } from "@prisma/client";
import { pageSize } from "../shared/admin";
import { z } from "zod";
import { draftApplicant, completeApplicant } from "./applicant";
export async function move(
  t: Tx,
  a: { id: string; status: string; userId: string; number: string },
  status: string,
  actor: string,
  remarks = "",
) {
  check(allowed(a.status, status), "Invalid status transition", 409);
  const changed = await t.certificateApplication.updateMany({
    where: { id: a.id, status: a.status },
    data: {
      status,
      ...(status !== "FOLLOW_UP_PENDING" ? { nextCallback: null } : {}),
      ...(status === "SUBMITTED" ? { submitted: new Date() } : {}),
    },
  });
  check(changed.count, "Refresh the application", 409);
  await t.applicationStatusHistory.create({
    data: { applicationId: a.id, previous: a.status, status, actor, remarks },
  });
  await audit(t, actor, status, a.id);
  await notify(
    t,
    a.userId,
    a.number +
      " · " +
      status.replaceAll("_", " ") +
      (remarks ? " — " + remarks : ""),
  );
  if (status === "SUBMITTED")
    await t.notification.createMany({
      data: (
        await t.user.findMany({
          where: {
            active: true,
            userRoles: {
              some: { role: { name: { in: ["ADMIN", "SUPER_ADMIN"] } } },
            },
          },
        })
      ).map((u) => ({ userId: u.id, message: "Submitted · " + a.number })),
    });
}
export async function lock(t: Tx, key: string) {
  await t.$queryRaw`SELECT id FROM "CertificateApplication" WHERE id = ${key} FOR UPDATE`;
}
const docs = { select: { id: true, name: true, key: true } };
const certificates = {
  select: {
    id: true,
    number: true,
    createdAt: true,
    expires: true,
    revoked: true,
  },
};
route("post", "/applications", "applicant", async (q, u) => {
  check(u.role === "USER");
  const service = await db.certificateService.findFirstOrThrow({
    where: {
      id: id.parse(q.body.serviceId),
      active: true,
      registrationPath: null,
    },
    include,
  });
  const snapshot = {
    ...service,
    applicant: { name: u.name, email: u.email, mobile: u.mobile },
  };
  return db.$transaction(async (t) => {
    await ensureGuestOwner(t, u);
    return t.certificateApplication.create({
      data: {
        number: "APP-" + random().slice(0, 18).toUpperCase(),
        userId: u.id,
        serviceId: snapshot.id,
        snapshot,
        status: "DRAFT",
        applicationStatusHistorys: {
          create: { actor: u.id, status: "DRAFT", remarks: "" },
        },
      },
      select: { id: true },
    });
  });
});
route("get", "/applications", "applicant", async (req, u) => {
  const { page, view, q, status, sort } = z
    .object({
      page: z.coerce.number().int().min(1).max(1000000).default(1),
      view: z
        .enum([
          "overview",
          "applications",
          "callbacks",
          "payments",
          "refunds",
          "certificates",
        ])
        .default("applications"),
      q: z.string().trim().max(120).default(""),
      status: z.string().max(50).default(""),
      sort: z.enum(["asc", "desc"]).default("desc"),
    })
    .parse(req.query);
  if (view === "callbacks") check(u.role !== "USER");
  if (view === "refunds") check(admin(u));
  const base: Prisma.CertificateApplicationWhereInput = {
    ...scope(u),
    ...(u.role !== "USER" ? { status: { not: "DRAFT" } } : {}),
  };
  const where: Prisma.CertificateApplicationWhereInput = {
    AND: [
      base,
      status ? { status } : {},
      q
        ? {
            OR: [
              { number: { contains: q, mode: "insensitive" } },
              {
                snapshot: {
                  path: ["name"],
                  string_contains: q,
                  mode: "insensitive",
                },
              },
            ],
          }
        : {},
      view === "certificates"
        ? { issuedCertificates: { some: {} } }
        : view === "payments"
          ? { paymentOrder: { payments: { some: {} } } }
          : view === "refunds"
            ? {
                paymentOrder: {
                  payments: { some: { refund: { isNot: null } } },
                },
              }
            : view === "callbacks"
              ? { status: "FOLLOW_UP_PENDING", nextCallback: { not: null } }
              : {},
    ],
  };
  const take = view === "overview" ? 4 : pageSize;
  const [total, applications, groups, activeCertificates] = await Promise.all([
    db.certificateApplication.count({ where }),
    db.certificateApplication.findMany({
      where,
      orderBy: [{ updatedAt: sort }, { id: sort }],
      take,
      skip: (page - 1) * take,
      select: {
        id: true,
        number: true,
        status: true,
        submitted: true,
        snapshot: true,
        applicationFollowUps:
          u.role !== "USER"
            ? {
                select: { next: true },
                orderBy: { createdAt: "desc" },
                take: 1,
              }
            : false,
        issuedCertificates: view === "certificates" ? certificates : false,
        paymentOrder: ["payments", "refunds"].includes(view)
          ? {
              select: {
                gateway: true,
                payments: {
                  select: {
                    id: true,
                    provider: true,
                    createdAt: true,
                    amount: true,
                    status: true,
                    paidAt: true,
                    refund: true,
                    proof: { select: { id: true } },
                  },
                },
              },
            }
          : false,
      },
    }),
    db.certificateApplication.groupBy({
      by: ["status"],
      where: base,
      _count: true,
    }),
    view === "overview"
      ? db.issuedCertificate.count({
          where: { application: base, revoked: null },
        })
      : 0,
  ]);
  const counts = Object.fromEntries(groups.map((g) => [g.status, g._count]));
  const stats = {
    Applications: total,
    Pending: groups.reduce(
      (sum, g) =>
        sum +
        (["REJECTED", "CANCELLED", "APPROVED", "CERTIFICATE_ISSUED"].includes(
          g.status,
        )
          ? 0
          : g._count),
      0,
    ),
    "Payment pending": counts.PAYMENT_PENDING || 0,
    Approved: (counts.APPROVED || 0) + (counts.CERTIFICATE_ISSUED || 0),
    Certificates: activeCertificates,
  };
  return {
    total,
    statuses: Object.keys(counts).sort(),
    stats: view === "overview" ? stats : undefined,
    rows: applications.map(({ snapshot, ...row }) => {
      const { name, fee, tax } = snapshot as Prisma.JsonObject;
      return { ...row, snapshot: { name, fee, tax } };
    }),
  };
});
route("post", "/applications/track", "applicant", async (q, u) => {
  const number = z
    .string()
    .trim()
    .min(1)
    .max(64)
    .toUpperCase()
    .parse(q.body?.number);
  const application = await db.certificateApplication.findFirst({
    where: {
      number,
      ...scope(u),
      ...(u.role !== "USER" ? { status: { not: "DRAFT" } } : {}),
    },
    select: {
      id: true,
      number: true,
      status: true,
      submitted: true,
      snapshot: true,
      service: { select: { name: true } },
      paymentOrder: {
        select: {
          payments: {
            where: { status: "PENDING", paidAt: { not: null } },
            select: { proof: { select: { id: true } } },
            take: 1,
          },
        },
      },
    },
  });
  if (!application) return { application: null };
  const { service, paymentOrder, snapshot, ...summary } = application;
  const payment = paymentOrder?.payments[0];
  return {
    application: {
      ...summary,
      name:
        z.object({ name: z.string() }).safeParse(snapshot).data?.name ??
        service.name,
      proofSubmitted: payment ? !!payment.proof : null,
    },
  };
});
route("get", "/applications/:id", "applicant", async (q, u) => ({
  paymentMode,
  ...(await db.certificateApplication.findFirstOrThrow({
    where: {
      id: id.parse(q.params.id),
      ...scope(u),
      ...(u.role !== "USER" ? { status: { not: "DRAFT" } } : {}),
    },
    include: {
      ...registrationDetails,
      user: { select: profile },
      applicationFieldResponses: true,
      applicationDocuments: docs,
      applicationStatusHistorys: { orderBy: { createdAt: "asc" } },
      applicationFollowUps:
        u.role !== "USER" ? { orderBy: { createdAt: "desc" } } : false,
      issuedCertificates: certificates,
      paymentOrder: {
        include: {
          payments: {
            include: {
              refund: true,
              proof: {
                select: { id: true, submittedAt: true, verifiedAt: true },
              },
            },
          },
        },
      },
    },
  })),
}));
export function validate(f: any, v: string) {
  const n = f.kind === "number" ? Number(v) : v.length;
  return (
    Number.isFinite(n) &&
    (f.min == null || n >= f.min) &&
    (f.max == null || n <= f.max) &&
    (f.kind !== "email" || z.string().email().safeParse(v).success) &&
    (f.kind !== "mobile" || /^\+?\d{10,15}$/.test(v)) &&
    (f.kind !== "date" || z.string().date().safeParse(v).success) &&
    (!["radio", "dropdown"].includes(f.kind) || f.options.includes(v)) &&
    (f.kind !== "checkbox" || v === "yes")
  );
}
for (const action of ["save", "personal", "submit"])
  route("post", "/applications/:id/" + action, "applicant", async (q, u) =>
    db.$transaction(async (t) => {
      const applicationId = id.parse(q.params.id);
      await lock(t, applicationId);
      const a = await t.certificateApplication.findFirstOrThrow({
        where: {
          id: applicationId,
          userId: u.id,
          status: { in: ["DRAFT", "ACTION_REQUIRED"] },
        },
        include: {
          applicationDocuments: true,
          paymentOrder: true,
          user: { select: profile },
        },
      });
      const snapshot = a.snapshot as Record<string, any>;
      check(
        !snapshot.registrationPath,
        "Use the registration correction form.",
        409,
      );
      // Older clients send field responses directly. Keep their saved applicant.
      const structured = typeof q.body?.applicant === "object";
      const applicant = (
        action === "save" ? draftApplicant : completeApplicant
      ).parse(structured ? q.body.applicant : (snapshot.applicant ?? a.user));
      const data = z
        .record(z.string(), z.string().trim().max(5000))
        .parse(structured ? q.body.answers : q.body);
      const answers = [];
      for (const f of (a.snapshot as any).certificateFormFields) {
        const file = ["image", "document"].includes(f.kind),
          v = file
            ? a.applicationDocuments.find((d) => d.key === f.key)?.id
            : data[f.key];
        if (action === "submit" || (action === "personal" && !file))
          check(
            v ? file || validate(f, v) : !f.required,
            "Check " + f.label,
            400,
          );
        if (v && !file) answers.push({ applicationId, key: f.key, value: v });
      }
      await t.certificateApplication.update({
        where: { id: applicationId },
        data: { snapshot: { ...snapshot, applicant } },
      });
      await t.applicationFieldResponse.deleteMany({ where: { applicationId } });
      await t.applicationFieldResponse.createMany({ data: answers });
      if (action === "submit")
        await move(
          t,
          a,
          a.paymentOrder?.status === "SUCCESS"
            ? "PAID_PENDING_APPROVAL"
            : "SUBMITTED",
          u.id,
        );
    }),
  );
route(
  "post",
  "/applications/:id/file",
  "applicant",
  async (q, u) => {
    const applicationId = id.parse(q.params.id),
      key = str.parse(q.body.key);
    const a = await db.certificateApplication.findFirstOrThrow({
      where: {
        id: applicationId,
        userId: u.id,
        status: { in: ["DRAFT", "ACTION_REQUIRED"] },
      },
    });
    const field = (a.snapshot as any).certificateFormFields.find(
      (f: any) => f.key === key,
    );
    check(["image", "document"].includes(field?.kind));
    const file = await scan(q.file, field.kind),
      path = await put(file.buffer, file.mimetype);

    await db.$transaction(async (t) => {
      await lock(t, applicationId);
      await t.certificateApplication.findFirstOrThrow({
        where: { id: applicationId, status: a.status },
      });
      const old = await t.applicationDocument.findUnique({
        where: { applicationId_key: { applicationId, key } },
        select: { path: true },
      });
      if (old)
        await t.storageCleanup.create({
          data: { path: old.path, dueAt: new Date() },
        });
      await t.storageCleanup.delete({ where: { path } });
      const data = { applicationId, key, path, name: file.originalname };
      await t.applicationDocument.upsert({
        where: { applicationId_key: { applicationId, key } },
        create: data,
        update: data,
      });
    });
  },
  upload,
);
route("get", "/documents/:id", "applicant", async (q, u) => {
  const d = await db.applicationDocument.findFirstOrThrow({
    where: {
      id: id.parse(q.params.id),
      application: {
        ...scope(u),
        ...(u.role !== "USER" ? { status: { not: "DRAFT" } } : {}),
      },
    },
  });
  await audit(db, u.id, "document", d.id);
  return { url: await signed(d.path) };
});
route("post", "/applications/:id/assign", "admin", async (q, u) => {
  const staffId = id.parse(q.body.staffId),
    applicationId = id.parse(q.params.id);
  await db.user.findFirstOrThrow({
    where: {
      id: staffId,
      active: true,
      userRoles: { some: { role: { name: "SUPPORT_EXECUTIVE" } } },
    },
  });
  await db.certificateApplication.update({
    where: { id: applicationId, status: { not: "DRAFT" } },
    data: {
      assigneeId: staffId,
      applicationAssignments: { create: { staffId, actor: u.id } },
    },
  });
  await audit(db, u.id, "assign", applicationId);
});
export const outcomes = [
  "CALL_PENDING",
  "CALL_COMPLETED",
  "NO_RESPONSE",
  "CALLBACK_REQUESTED",
  "DOCUMENT_REQUIRED",
  "USER_INTERESTED",
  "USER_NOT_INTERESTED",
  "USER_CONFIRMED",
] as const;
route("post", "/applications/:id/call", "staff", async (q, u) =>
  db.$transaction(async (t) => {
    check(can(u, "call"));
    const applicationId = id.parse(q.params.id);
    await lock(t, applicationId);
    const a = await t.certificateApplication.findFirstOrThrow({
      where: {
        id: applicationId,
        ...scope(u),
        status: { in: ["UNDER_REVIEW", "FOLLOW_UP_PENDING"] },
      },
    });
    const input = z
      .object({
        outcome: z.enum(outcomes),
        notes: str,
        next: z.coerce.date().nullable(),
      })
      .parse(q.body);
    await t.certificateApplication.update({
      where: { id: applicationId },
      data: { nextCallback: input.next },
    });
    await t.applicationFollowUp.create({
      data: { ...input, staffId: u.id, applicationId, called: new Date() },
    });
    if (input.next)
      await notify(
        t,
        a.userId,
        "Follow-up scheduled · " + input.next.toISOString(),
      );
    if (a.status === "UNDER_REVIEW")
      await move(t, a, "FOLLOW_UP_PENDING", u.id);
    await audit(t, u.id, "call", a.id);
  }),
);
route("post", "/applications/:id/status", "applicant", async (q, u) =>
  db.$transaction(async (t) => {
    const key = id.parse(q.params.id);
    await lock(t, key);
    const a = await t.certificateApplication.findFirstOrThrow({
      where: {
        id: key,
        ...scope(u),
        ...(u.role !== "USER" ? { status: { not: "DRAFT" } } : {}),
      },
      include: {
        paymentOrder: { include: { payments: true } },
        applicationFollowUps: { take: 1, orderBy: { createdAt: "desc" } },
      },
    });
    const status = z
      .enum([
        "UNDER_REVIEW",
        "USER_CONFIRMED",
        "ACTION_REQUIRED",
        "PAYMENT_PENDING",
        "APPROVED",
        "REJECTED",
        "CANCELLED",
      ])
      .parse(q.body.status);
    const remarks = z
      .string()
      .trim()
      .max(2000)
      .parse(q.body.remarks || "");
    check(
      admin(u) ||
        (u.role === "USER" && status === "CANCELLED") ||
        (status === "UNDER_REVIEW" && can(u, "call")) ||
        (status === "ACTION_REQUIRED" && can(u, "correct") && !a.paymentOrder),
    );
    if (status === "USER_CONFIRMED")
      check(
        a.applicationFollowUps[0]?.outcome === "USER_CONFIRMED",
        "Record customer confirmation first",
        400,
      );
    if (["ACTION_REQUIRED", "REJECTED"].includes(status))
      check(remarks, "Add a reason", 400);
    const payment = a.paymentOrder?.payments.find(
      (p) => p.status === "SUCCESS",
    );
    if (status === "APPROVED")
      check(
        payment &&
          a.paymentOrder?.status === "SUCCESS" &&
          a.userId !== u.id &&
          !(await t.refund.findUnique({
            where: { paymentId: payment.id },
            select: { id: true },
          })),
        "Verified payment required",
      );
    await move(t, a, status, u.id, remarks);
    if (status === "REJECTED" && payment)
      await t.refund.create({
        data: {
          paymentId: payment.id,
          amount: payment.amount,
          status: "REQUESTED",
        },
      });
  }),
);
