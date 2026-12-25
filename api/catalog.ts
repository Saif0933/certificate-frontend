import { route, db, str, id, audit, paymentMode } from "./core";
import { z } from "zod";
import { RegistrationPath } from "@prisma/client";
export const include = {
  category: true,
  template: true,
  certificateFormFields: { orderBy: { position: "asc" as const } },
};
export const kinds = [
  "text",
  "number",
  "email",
  "mobile",
  "date",
  "dropdown",
  "radio",
  "checkbox",
  "textarea",
  "address",
  "document",
  "image",
] as const;
const field = z
  .object({
    key: z
      .string()
      .regex(/^[A-Za-z][a-zA-Z0-9_]{0,49}$/)
      .refine((k) => !(k in {})),
    label: str,
    kind: z.enum(kinds),
    required: z.boolean(),
    options: z.array(str).max(100),
    min: z.coerce.number().int().nullish(),
    max: z.coerce.number().int().nullish(),
  })
  .refine(
    (f) => !["dropdown", "radio"].includes(f.kind) || f.options.length > 0,
    "Add choices",
  );
const amount = z.coerce.number().int().nonnegative().max(999999999);
const service = z.object({
  registrationPath: z.nativeEnum(RegistrationPath).nullish(),
  name: str,
  code: z.string().regex(/^[a-zA-Z0-9-]{1,50}$/),
  categoryId: id,
  templateId: id,
  description: str,
  thumbnail: z.union([z.literal(""), z.string().url().startsWith("https://")]),
  eligibility: str,
  processing: str,
  instructions: str,
  fee: amount.min(100),
  tax: amount,
  active: z.boolean(),
  fields: z.array(field).max(80),
});
route("get", "/services", "public", async () =>
  (
    await db.certificateService.findMany({
      where: { active: true },
      include: { category: true },
      orderBy: { createdAt: "asc" },
    })
  ).map((service) => ({ ...service, paymentMode })),
);
route("get", "/services/:code", "public", async (q) =>
  db.certificateService.findFirstOrThrow({
    where: { code: str.parse(q.params.code), active: true },
    include,
  }),
);
route("get", "/admin/catalog", "admin", async () => ({
  categories: await db.certificateCategory.findMany(),
  templates: await db.certificateTemplate.findMany(),
  services: await db.certificateService.findMany({ include }),
  kinds,
}));
route("post", "/admin/services", "admin", async (q, u) => {
  const { fields, ...data } = service.parse(q.body);
  const create = fields.map((f, position) => ({ ...f, position }));
  return db.$transaction(async (t) => {
    const s = q.body.id
      ? await t.certificateService.update({
          where: { id: id.parse(q.body.id) },
          data: { ...data, certificateFormFields: { deleteMany: {}, create } },
        })
      : await t.certificateService.create({
          data: { ...data, certificateFormFields: { create } },
        });
    await audit(t, u.id, "service", s.id);
    return s;
  });
});
route("post", "/admin/categories", "admin", async (q, u) => {
  const data = { name: str.parse(q.body.name) };
  const c = await db.certificateCategory.upsert({
    where: { id: id.optional().parse(q.body.id) || "" },
    create: data,
    update: data,
  });
  await audit(db, u.id, "category", c.id);
});
route("post", "/admin/templates", "admin", async (q, u) => {
  const data = z
    .object({
      title: str,
      issuer: str,
      signatory: str,
      days: z.coerce.number().int().min(1).max(36500).nullable(),
      fields: z.array(str),
    })
    .parse(q.body);
  const c = await db.certificateTemplate.upsert({
    where: { id: id.optional().parse(q.body.id) || "" },
    create: data,
    update: data,
  });
  await audit(db, u.id, "template", c.id);
});
