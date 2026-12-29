import "dotenv/config";
import { localAdminEmail } from "../backend/local-admin";
import { z } from "zod";
import { protect } from "../backend/secrets";
import { maintenanceClient } from "./maintenance";
import argon from "argon2";
import { Secret } from "otpauth";
import { readFileSync } from "node:fs";
import {
  registrationPaths,
  type RegistrationKind,
} from "../shared/registration";
import { forms } from "../app/registration-options";
const db = maintenanceClient();
async function seed() {
  for (const name of ["USER", "ADMIN", "SUPER_ADMIN", "SUPPORT_EXECUTIVE"]) {
    const role = await db.role.upsert({
      where: { name },
      create: { name },
      update: {},
    });
    for (const key of ["call", "correct"]) {
      const permission = await db.permission.upsert({
        where: { name: key },
        create: { name: key },
        update: {},
      });
      if (
        name === "SUPPORT_EXECUTIVE" &&
        role.createdAt.getTime() >= Date.now() - 10000
      )
        await db.rolePermission.createMany({
          data: [{ roleId: role.id, permissionId: permission.id }],
          skipDuplicates: true,
        });
    }
  }
  const localEmail = localAdminEmail(process.env);
  if (localEmail) {
    const email = z.string().email().max(254).parse(localEmail);
    const existing = await db.user.findUnique({
      where: { email },
      select: { userRoles: { select: { role: { select: { name: true } } } } },
    });
    if (existing) {
      if (
        existing.userRoles.length !== 1 ||
        existing.userRoles[0].role.name !== "ADMIN"
      )
        throw Error(
          "LOCAL_ADMIN_EMAIL already belongs to another account. Choose a new address.",
        );
    } else {
      const password = process.env.LOCAL_ADMIN_PASSWORD;
      if (!password || password.length < 9 || password.length > 128)
        throw Error("Set LOCAL_ADMIN_PASSWORD to 9–128 characters in .env.");
      await db.user.create({
        data: {
          name: "Local Administrator",
          mobile: "0000000000",
          email,
          password: await argon.hash(password, { type: argon.argon2id }),
          verified: true,
          userRoles: { create: { role: { connect: { name: "ADMIN" } } } },
        },
      });
    }
  }
  const {
    ADMIN_EMAIL: email,
    ADMIN_PASSWORD: pass,
    ADMIN_MFA: mfa,
    ADMIN_NAME: name,
    ADMIN_MOBILE: mobile,
  } = process.env;
  if (email && pass && mfa && name && mobile) {
    const role = z.enum(["ADMIN", "SUPER_ADMIN"]).parse(process.env.ADMIN_ROLE ?? "SUPER_ADMIN");
    if (pass.length < 12 || Secret.fromBase32(mfa).bytes.length < 16)
      throw Error("Invalid bootstrap credentials");
    await db.user.upsert({
      where: { email: email.toLowerCase() },
      create: {
        name,
        email: email.toLowerCase(),
        mobile,
        password: await argon.hash(pass),
        verified: true,
        mfa: protect(mfa),
        userRoles: { create: { role: { connect: { name: role } } } },
      },
      update: {},
    });
  }
  if (
    process.env.IMPORT_REFERENCE === "yes" &&
    process.env.NODE_ENV !== "production" &&
    !(await db.certificateService.count())
  ) {
    const category = await db.certificateCategory.create({
      data: { name: "Development catalogue" },
    });
    const template = await db.certificateTemplate.create({
      data: {
        issuer: "Development only",
        title: "Sample",
        signatory: "Preview",
        fields: [],
      },
    });
    for (const [code, title, description, fee] of JSON.parse(
      readFileSync("prisma/reference.json", "utf8"),
    )) {
      await db.certificateService.create({
        data: {
          name: title,
          code,
          description,
          fee,
          tax: 0,
          thumbnail: "",
          eligibility: "Applicants with evidence of " + code,
          processing: "Confirmed during review",
          instructions:
            "Provide supporting evidence. Development preview only.",
          active: true,
          categoryId: category.id,
          templateId: template.id,
          certificateFormFields: {
            create: [
              {
                key: "details",
                label: "Details",
                kind: "textarea",
                position: 0,
                required: true,
                options: [],
              },
              {
                key: "proof",
                label: "Supporting evidence",
                kind: "document",
                required: true,
                position: 1,
                options: [],
              },
            ],
          },
        },
      });
    }
  }
  if (
    process.env.IMPORT_REGISTRATIONS === "yes" &&
    process.env.NODE_ENV !== "production"
  ) {
    // Allow for multiple network round trips to a hosted development database.
    await db.$transaction(async (tx) => {
      const category = await tx.certificateCategory.upsert({
        where: { name: "Udyam assistance" },
        create: { name: "Udyam assistance" },
        update: {},
      });
      const issuer = "Development only";
      const title = "Udyam assistance preview";
      const template =
        (await tx.certificateTemplate.findFirst({
          where: { issuer, title },
        })) ??
        (await tx.certificateTemplate.create({
          data: { issuer, title, signatory: "Preview", fields: [] },
        }));
      for (const registrationPath of Object.keys(
        registrationPaths,
      ) as RegistrationKind[]) {
        const path = registrationPaths[registrationPath];
        const form = forms[path];
        await tx.certificateService.upsert({
          where: { registrationPath },
          update: {},
          create: {
            registrationPath,
            code: path.slice(1),
            name: form.title,
            description: form.description,
            categoryId: category.id,
            templateId: template.id,
            fee: 49900,
            tax: 0,
            active: true,
            thumbnail: "",
            eligibility: "Development accounts",
            instructions: "Use fictional details for test applications.",
            processing: "Subject to review",
          },
        });
      }
    }, { timeout: 30000 });
  }
}
seed().finally(() => db.$disconnect());
