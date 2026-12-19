import "dotenv/config";
import { protect } from "../api/secrets";
import { PrismaClient } from "@prisma/client";
import argon from "argon2";
import { Secret } from "otpauth";
import { readFileSync } from "node:fs";
const db = new PrismaClient();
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
  const {
    ADMIN_EMAIL: email,
    ADMIN_PASSWORD: pass,
    ADMIN_MFA: mfa,
    ADMIN_NAME: name,
    ADMIN_MOBILE: mobile,
  } = process.env;
  if (email && pass && mfa && name && mobile) {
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
        userRoles: { create: { role: { connect: { name: "SUPER_ADMIN" } } } },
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
}
seed().finally(() => db.$disconnect());
