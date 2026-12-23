import { Prisma } from "@prisma/client";
import { z } from "zod";
import { audit, db, id, profile, route } from "../core";
import {
  pageSize,
  type PaymentRow,
  type UserDetail,
  type Summary,
} from "../../shared/admin";
import { sections } from "../../shared/applicant";

const query = z.object({
  q: z.string().trim().max(120).default(""),
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
});
function match(term: string) {
  return {
    contains: term.replace(/[\\%_]/g, "\\$&"),
    mode: "insensitive" as const,
  };
}
function accountSearch(term: string): Prisma.UserWhereInput {
  const value = match(term);
  return {
    OR: [{ name: value }, { email: value }, { mobile: value }, { id: value }],
  };
}
const account = {
  ...profile,
  createdAt: true,
  userRoles: { select: { role: { select: { name: true } } } },
  _count: { select: { certificateApplications: true } },
} satisfies Prisma.UserSelect;

function present({
  userRoles,
  _count,
  ...user
}: Prisma.UserGetPayload<{ select: typeof account }>) {
  return {
    ...user,
    role: userRoles[0]?.role.name ?? "UNASSIGNED",
    applications: _count.certificateApplications,
  };
}
const order = {
  id: true,
  provider: true,
  gateway: true,
  status: true,
  currency: true,
  amount: true,
  createdAt: true,
  updatedAt: true,
  payments: {
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      provider: true,
      amount: true,
      status: true,
      method: true,
      paidAt: true,
      createdAt: true,
      updatedAt: true,
      failureCode: true,
      cardholderName: true,
      cardLast4: true,
      bankReference: true,
      proof: {
        select: {
          id: true,
          submittedAt: true,
          verifiedAt: true,
          verifiedBy: { select: { name: true } },
        },
      },
      refund: {
        select: {
          id: true,
          provider: true,
          status: true,
          amount: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  },
} satisfies Prisma.PaymentOrderSelect;

const paymentDetail = {
  ...order,
  application: {
    select: {
      id: true,
      number: true,
      status: true,
      service: { select: { name: true } },
      user: { select: { id: true, name: true, email: true, mobile: true } },
    },
  },
} satisfies Prisma.PaymentOrderSelect;

route(
  "get",
  "/admin/records/payments/:id",
  "admin",
  async (req): Promise<PaymentRow> =>
    db.paymentOrder.findUniqueOrThrow({
      where: { id: id.parse(req.params.id) },
      select: paymentDetail,
    }),
);

route("get", "/admin/records/summary", "admin", async (): Promise<Summary> => {
  const [users, applications, collected, pending] = await db.$transaction([
    db.user.count(),
    db.certificateApplication.count(),
    db.payment.aggregate({
      where: {
        status: "SUCCESS",
        order: { currency: "INR", gateway: "RAZORPAY" },
      },
      _sum: { amount: true },
    }),
    db.paymentOrder.count({ where: { status: "PENDING" } }),
  ]);
  return {
    users,
    applications,
    collected: collected._sum.amount ?? 0,
    pending,
  };
});

route("get", "/admin/records/users", "admin", async (req) => {
  const { page, q, status } = query
    .extend({
      status: z
        .enum(["ALL", "ACTIVE", "INACTIVE", "UNVERIFIED"])
        .default("ALL"),
    })
    .parse(req.query);
  const where: Prisma.UserWhereInput = {
    ...(q && accountSearch(q)),
    ...(status === "UNVERIFIED"
      ? { verified: false }
      : status !== "ALL"
        ? { active: status === "ACTIVE" }
        : {}),
  };
  const [total, users] = await db.$transaction([
    db.user.count({ where }),
    db.user.findMany({
      where,
      select: account,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: pageSize,
      skip: (page - 1) * pageSize,
    }),
  ]);
  return { total, rows: users.map(present) };
});

route("get", "/admin/records/payments", "admin", async (req) => {
  const { page, q, status } = query
    .extend({
      status: z
        .enum([
          "ALL",
          "PENDING",
          "SUCCESS",
          "FAILED",
          "REFUNDED",
          "REVIEW",
          "AWAITING_APPROVAL",
        ])
        .default("ALL"),
    })
    .parse(req.query);
  const value = match(q);
  const refunded = { refund: { status: "PROCESSED" } };
  const where: Prisma.PaymentOrderWhereInput = {
    ...(status === "REVIEW"
      ? {
          status: "PENDING",
          payments: {
            some: { status: "PENDING", proof: { is: { verifiedAt: null } } },
          },
        }
      : status === "AWAITING_APPROVAL"
        ? {
            status: "SUCCESS",
            application: { status: "PAID_PENDING_APPROVAL" },
            payments: { some: { status: "SUCCESS", refund: null } },
          }
        : status === "REFUNDED"
          ? { payments: { some: refunded } }
          : status !== "ALL"
            ? { status, payments: { none: refunded } }
            : {}),
    ...(q && {
      OR: [
        { provider: value },
        { id: value },
        { application: { number: value } },
        { application: { user: accountSearch(q) } },
        {
          payments: {
            some: {
              OR: [
                { provider: value },
                { id: value },
                { bankReference: value },
                { refund: { provider: value } },
              ],
            },
          },
        },
      ],
    }),
  };
  const [total, rows] = await db.$transaction([
    db.paymentOrder.count({ where }),
    db.paymentOrder.findMany({
      where,
      select: paymentDetail,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take: pageSize,
      skip: (page - 1) * pageSize,
    }),
  ]);
  return { total, rows: rows satisfies PaymentRow[] };
});

const applicantFields = sections.flatMap((s) => s.fields);
const scalar = z.union([z.string(), z.number(), z.boolean()]);
const frozen = z.object({
  name: z.string().optional(),
  fee: z.number().optional(),
  tax: z.number().optional(),
  applicant: z.record(z.string(), scalar.nullish()).optional(),
  certificateFormFields: z
    .array(z.object({ key: z.string(), label: z.string() }))
    .optional(),
});
const contact = {
  applicantName: true,
  email: true,
  mobile: true,
  state: true,
  termsAcceptedAt: true,
} as const;
route(
  "get",
  "/admin/records/users/:id",
  "admin",
  async (req, admin): Promise<UserDetail> => {
    const {
      certificateApplications,
      consent,
      lastLoginAt,
      updatedAt,
      ...user
    } = await db.user.findUniqueOrThrow({
      where: { id: id.parse(req.params.id) },
      select: {
        ...account,
        consent: true,
        lastLoginAt: true,
        updatedAt: true,
        certificateApplications: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            number: true,
            createdAt: true,
            submitted: true,
            status: true,
            snapshot: true,
            service: { select: { name: true } },
            newRegistration: {
              select: {
                ...contact,
                officeAddress: true,
                pincode: true,
                district: true,
                socialCategory: true,
                organisationType: true,
                businessName: true,
                commencementDate: true,
                mainActivity: true,
                additionalDetails: true,
                maleEmployees: true,
                femaleEmployees: true,
                otherEmployees: true,
                uploadName: true,
                uploadMimeType: true,
              },
            },
            assistedUam: {
              select: { ...contact, udyamRegistrationNumber: true },
            },
            uamMigration: {
              select: {
                ...contact,
                uamNumber: true,
                changesRequested: true,
                requestedUpdates: true,
              },
            },
            applicationFieldResponses: { select: { key: true, value: true } },
            applicationDocuments: { select: { id: true, name: true } },
            paymentOrder: { select: order },
          },
        },
      },
    });
    await audit(db, admin.id, "view account records", user.id);
    return {
      ...present(user),
      consent,
      lastLoginAt,
      updatedAt,
      records: certificateApplications.map((a) => {
        const snapshot = frozen.safeParse(a.snapshot).data;
        const form = a.newRegistration ?? a.uamMigration ?? a.assistedUam;
        const fields: [string, string][] = [];
        if (form) {
          for (const [key, value] of Object.entries(form)) {
            if (value == null) continue;
            const label = key
              .replace(/([A-Z])/g, " $1")
              .replace(/^./, (s) => s.toUpperCase())
              .replace("Uam ", "UAM ");
            const text =
              value instanceof Date
                ? value.toISOString().slice(0, 10)
                : typeof value === "boolean"
                  ? value
                    ? "Yes"
                    : "No"
                  : [
                        "organisationType",
                        "socialCategory",
                        "mainActivity",
                      ].includes(key)
                    ? String(value).replaceAll("_", " ")
                    : String(value);
            fields.push([label, text]);
          }
          const n = a.newRegistration;
          if (n)
            fields.push([
              "Total employees",
              String(n.maleEmployees + n.femaleEmployees + n.otherEmployees),
            ]);
        } else {
          for (const { key, label } of applicantFields) {
            const value = snapshot?.applicant?.[key];
            if (value != null && value !== "")
              fields.push([label, String(value)]);
          }
        }
        for (const { key, value } of a.applicationFieldResponses) {
          fields.push([
            snapshot?.certificateFormFields?.find((f) => f.key === key)
              ?.label ?? key,
            value,
          ]);
        }
        const documents = a.applicationDocuments.map((d) => ({
          name: d.name,
          path: "/documents/" + d.id,
        }));
        if (a.newRegistration)
          documents.push({
            name: a.newRegistration.uploadName,
            path: "/admin/records/uploads/" + a.id,
          });
        return {
          id: a.id,
          number: a.number,
          service: snapshot?.name ?? a.service.name,
          status: a.status,
          createdAt: a.createdAt,
          submitted: a.submitted,
          fields,
          documents,
          order: a.paymentOrder,
        };
      }),
    };
  },
);

route("get", "/admin/records/uploads/:id", "admin", async (req, admin, res) => {
  const applicationId = id.parse(req.params.id);
  const file = await db.newRegistration.findUniqueOrThrow({
    where: { applicationId },
    select: { uploadData: true },
  });
  await audit(db, admin.id, "download registration document", applicationId);
  res
    .attachment()
    .type("application/octet-stream")
    .send(Buffer.from(file.uploadData));
});
