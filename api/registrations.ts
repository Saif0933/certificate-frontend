import {
  BusinessActivity,
  OrganisationType,
  RegistrationPath,
  SocialCategory,
} from "@prisma/client";
import { z } from "zod";
import districts from "../app/districts.json";
import { registrationPaths } from "../shared/registration";
import { check, db, id, random, route, str } from "./core";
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

async function registration(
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
          mobile: mobile.optional().parse(fields["Mobile number"]),
          email: email.optional().parse(fields["Email ID"]),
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
    businessName: str.optional().parse(fields["Business name"]),
    commencementDate: date
      .optional()
      .parse(fields["Date of commencement of business"]),
    mainActivity: choice
      .pipe(z.nativeEnum(BusinessActivity))
      .optional()
      .parse(fields["Main business activity of enterprise"]),
    additionalDetails: str
      .max(12000)
      .optional()
      .parse(fields["Additional details about business"]),
    maleEmployees: count.parse(fields.Male),
    femaleEmployees: count.parse(fields.Female),
    otherEmployees: count.parse(fields.Other),
  };
  const document = await scan(file, "document");
  return {
    newRegistration: {
      create: {
        ...business,
        uploadName: document.originalname,
        uploadMimeType: document.mimetype,
        uploadData: new Uint8Array(document.buffer),
      },
    },
  };
}

route(
  "post",
  "/registrations",
  "member",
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
    const existing = await db.certificateApplication.findUnique({
      where: { userId_requestId: { userId, requestId } },
      select: { id: true, serviceId: true },
    });
    if (existing) {
      check(existing.serviceId === serviceId, "Checkout service changed.", 409);
      return { id: existing.id };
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
    const details = await registration(registrationPath, fields, req.file);
    const status = "PAYMENT_PENDING";
    return db.certificateApplication.create({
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
          applicant: {
            name: fields["Applicant name"],
            mobile: fields["Mobile number"] ?? "",
            email: fields["Email ID"] ?? "",
          },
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
      select: { id: true },
    });
  },
  upload,
);
