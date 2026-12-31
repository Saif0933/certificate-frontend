import {
  BusinessActivity,
  OrganisationType,
  Prisma,
  RegistrationPath,
  SocialCategory,
} from "@prisma/client";
import { z } from "zod";
import districts from "../app/districts.json";
import { registrationPaths } from "../shared/registration";
import { audit, check, db, ensureGuestOwner, id, notify, random, route, str } from "./core";
import { lock, move } from "./applications";
import { scan, upload } from "./storage";

const checkout = z.object({
  requestId: z.string().regex(/^[a-f0-9-]{32,36}$/i),
  serviceId: id,
  amount: z.coerce.number().int().positive(),
  registrationPath: z.nativeEnum(RegistrationPath),
  fields: z.string(),
});
const mobile = z.string().regex(/^[6-9]\d{9}$/);
const email = z.string().email().max(254);
const count = z
  .string()
  .regex(/^\d{1,9}$/)
  .default("0")
  .transform(Number);
const choice = str.transform((s) =>
  s.toUpperCase().replace("CO-OPERATIVE", "COOPERATIVE").replaceAll(" ", "_"),
);
const date = z
  .string()
  .regex(/^\d{2}\/\d{2}\/\d{4}$/)
  .transform((s) => s.split("/").reverse().join("-"))
  .pipe(z.string().date())
  .transform((s) => new Date(s));

function parseFields(raw: string) {
  let values: unknown;
  try {
    values = JSON.parse(raw);
  } catch {
    check(false, "Invalid form data.", 400);
  }
  const fields = z
    .record(z.string(), z.string().trim().max(12000))
    .parse(values);
  check(fields.terms === "yes", "Agree to the terms before checkout.", 400);
  return fields;
}

function applicant(fields: Record<string, string>) {
  return {
    name: fields["Applicant name"],
    mobile: fields["Mobile number"] ?? "",
    email: fields["Email ID"] ?? "",
  };
}

function registration(
  kind: RegistrationPath,
  fields: Record<string, string>,
  file?: Express.Multer.File,
) {
  const state = str.parse(fields.State);
  check(Object.hasOwn(districts, state), "Choose a state.", 400);
  const common = {
    applicantName: str.parse(fields["Applicant name"]),
    state,
    termsAcceptedAt: new Date(),
  };
  if (kind !== "NEW_REGISTRATION") check(!file, "Unexpected file.", 400);
  if (kind === "ASSISTED_UAM") {
    return {
      assistedUam: {
        create: {
          ...common,
          mobile: mobile.optional().parse(fields["Mobile number"]) ?? null,
          email: email.optional().parse(fields["Email ID"]) ?? null,
          udyamRegistrationNumber: z
            .string()
            .regex(/^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/)
            .parse(fields["Udyam registration number"]),
        },
      },
    };
  }
  const contact = {
    ...common,
    mobile: mobile.parse(fields["Mobile number"]),
    email: email.parse(fields["Email ID"]),
  };
  if (kind === "UAM_MIGRATION") {
    const changesRequested =
      z.enum(["Yes", "No"]).parse(fields["Changes requested"]) === "Yes";
    const requestedUpdates = changesRequested
      ? str
          .max(12000)
          .refine((s) => s.split(/\s+/).length <= 300, "Use up to 300 words.")
          .parse(fields["Requested updates"])
      : null;
    return {
      uamMigration: {
        create: {
          ...contact,
          uamNumber: str.parse(fields["UAM number"]),
          changesRequested,
          requestedUpdates,
        },
      },
    };
  }
  const district = str.parse(fields.District);
  check(
    (districts as Record<string, string[]>)[state].includes(district),
    "Choose the district for this state.",
    400,
  );
  const business = {
    ...contact,
    district,
    pincode: z
      .string()
      .regex(/^[1-9]\d{5}$/)
      .parse(fields.Pincode),
    officeAddress: str.parse(fields["Office address"]),
    socialCategory: choice
      .pipe(z.nativeEnum(SocialCategory))
      .parse(fields["Social category"]),
    organisationType: choice
      .pipe(z.nativeEnum(OrganisationType))
      .parse(fields["Type of organisation"]),
    businessName: str.optional().parse(fields["Business name"]) ?? null,
    commencementDate:
      date.optional().parse(fields["Date of commencement of business"]) ?? null,
    mainActivity:
      choice
        .pipe(z.nativeEnum(BusinessActivity))
        .optional()
        .parse(fields["Main business activity of enterprise"]) ?? null,
    additionalDetails:
      str
        .max(12000)
        .optional()
        .parse(fields["Additional details about business"]) ?? null,
    maleEmployees: count.parse(fields.Male),
    femaleEmployees: count.parse(fields.Female),
    otherEmployees: count.parse(fields.Other),
  };
  return { business };
}

async function uploadFields(file?: Express.Multer.File) {
  const document = await scan(file, "document");
  return {
    uploadName: document.originalname,
    uploadMimeType: document.mimetype,
    uploadData: new Uint8Array(document.buffer),
  };
}

route(
  "post",
  "/registrations",
  "applicant",
  async (req, user) => {
    check(user.role === "USER");
    const {
      requestId,
      serviceId,
      registrationPath,
      amount,
      fields: raw,
    } = checkout.parse(req.body);
    const userId = user.id;
    const findExisting = () =>
      db.certificateApplication.findUnique({
        where: { userId_requestId: { userId, requestId } },
        select: { id: true, serviceId: true, number: true },
      });
    const existing = await findExisting();
    if (existing) {
      check(existing.serviceId === serviceId, "Checkout service changed.", 409);
      return { id: existing.id, number: existing.number };
    }
    const service = await db.certificateService.findFirstOrThrow({
      where: { id: serviceId, registrationPath, active: true },
      include: { template: true },
    });
    check(
      amount === service.fee + service.tax,
      "The fee changed. Reload the form and review the amount.",
      400,
    );
    const fields = parseFields(raw);
    const parsed = registration(registrationPath, fields, req.file);
    const details = parsed.business
      ? {
          newRegistration: {
            create: { ...parsed.business, ...(await uploadFields(req.file)) },
          },
        }
      : parsed;
    const status = "PAYMENT_PENDING";
    try {
      return await db.$transaction(async (t) => {
        await ensureGuestOwner(t, user);
        const created = await t.certificateApplication.create({
          data: {
            userId,
            serviceId,
            requestId,
            number: "APP-" + random().slice(0, 18).toUpperCase(),
            status,
            submitted: new Date(),
            snapshot: {
              ...service,
              registrationPath: registrationPaths[registrationPath],
              certificateFormFields: [],
              applicant: applicant(fields),
            },
            ...details,
            applicationStatusHistorys: {
              create: {
                actor: userId,
                status,
                remarks: "Submitted for private assistance",
              },
            },
          },
          select: { id: true, number: true },
        });
        await audit(t, userId, "submitted registration", created.id);
        await notify(
          t,
          userId,
          "Application received · Tracking number " + created.number,
        );
        return created;
      });
    } catch (error) {
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        error.code !== "P2002"
      )
        throw error;
      const retry = await findExisting();
      if (retry?.serviceId !== serviceId) throw error;
      return { id: retry.id, number: retry.number };
    }
  },
  upload,
);

route(
  "post",
  "/registrations/:id/correct",
  "applicant",
  async (req, user) => {
    check(user.role === "USER");
    const applicationId = id.parse(req.params.id);
    const { revision, fields: raw } = z
      .object({
        revision: z
          .string()
          .regex(/^\d{1,9}$/)
          .transform(Number),
        fields: z.string(),
      })
      .parse(req.body);
    const where = { id: applicationId, userId: user.id };
    const current = await db.certificateApplication.findFirstOrThrow({
      where,
      select: { snapshot: true, status: true, registrationRevision: true },
    });
    const snapshot = current.snapshot as Prisma.JsonObject;
    const kind = z
      .nativeEnum(RegistrationPath)
      .options.find((k) => registrationPaths[k] === snapshot.registrationPath);
    check(
      kind &&
        current.status === "ACTION_REQUIRED" &&
        current.registrationRevision === revision,
      "Refresh the application before editing.",
      409,
    );
    const fields = parseFields(raw);
    const parsed = registration(kind, fields, req.file);
    const changes = parsed.business
      ? {
          newRegistration: {
            update: {
              ...parsed.business,
              ...(req.file ? await uploadFields(req.file) : {}),
            },
          },
        }
      : parsed.assistedUam
        ? { assistedUam: { update: parsed.assistedUam.create } }
        : { uamMigration: { update: parsed.uamMigration.create } };
    return db.$transaction(async (t) => {
      await lock(t, applicationId);
      const app = await t.certificateApplication.findFirstOrThrow({
        where,
        include: { paymentOrder: { select: { status: true } } },
      });
      check(
        app.status === "ACTION_REQUIRED" &&
          app.registrationRevision === revision &&
          app.paymentOrder?.status === "SUCCESS",
        "Application changed. Refresh before submitting.",
        409,
      );
      await t.certificateApplication.update({
        where: { id: applicationId },
        data: {
          ...changes,
          registrationRevision: { increment: 1 },
          snapshot: { ...snapshot, applicant: applicant(fields) },
        },
      });
      await move(
        t,
        app,
        "PAID_PENDING_APPROVAL",
        user.id,
        "Registration details corrected",
      );
      return { id: app.id, number: app.number };
    });
  },
  upload,
);
