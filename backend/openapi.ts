type Schema = Record<string, unknown>;
const text = { type: "string" },
  flag = { type: "boolean" },
  number = { type: "integer" },
  file = { type: "string", format: "binary" };
const strings = { type: "array", items: text };
const email = { type: "string", format: "email" };
const currentPassword = {
  type: "string",
  format: "password",
  minLength: 1,
  maxLength: 128,
};
const password = { ...currentPassword, minLength: 12 };
const pair = { password, confirm: password };
const contact = { name: text, mobile: text };
const fields = {
  type: "string",
  description:
    "JSON object of reviewed registration fields including terms=yes",
};
const answers = { type: "object", additionalProperties: { type: "string" } };
const form = { applicant: answers, answers };
function object(properties: Schema, optional: string[] = []) {
  const required = Object.keys(properties).filter((k) => !optional.includes(k));
  return {
    type: "object",
    properties,
    ...(required.length ? { required } : {}),
  };
}
const bodies: Record<string, Schema> = {
  "/auth/register": object({
    ...pair,
    ...contact,
    email,
    terms: { type: "boolean", enum: [true] },
  }),
  "/auth/login": object(
    { email, password: currentPassword, otp: text, adminOnly: flag },
    ["adminOnly", "otp"],
  ),
  "/auth/forgot": object({ email }),
  "/auth/verify-local-otp": object({ otp: text }),
  "/auth/verify": object({ token: text }),
  "/auth/reset": object({ ...pair, token: text }),
  "/auth/change": object({ ...pair, current: currentPassword }),
  "/me": object(contact),
  "/contact": object({ name: text, email, number: text }),
  "/applications": object({ serviceId: text }),
  "/applications/track": object({ number: text }),
  "/applications/:id/save": object(form),
  "/applications/:id/personal": object(form),
  "/applications/:id/submit": object(form),
  "/applications/:id/file": object({ key: text, file }),
  "/applications/:id/assign": object({ staffId: text }),
  "/applications/:id/call": object({
    outcome: text,
    notes: text,
    next: { type: "string", format: "date-time", nullable: true },
  }),
  "/applications/:id/status": object({ status: text, remarks: text }, [
    "remarks",
  ]),
  "/applications/:id/issue": object(
    { authority: { type: "string", enum: ["on"] }, file },
    ["file"],
  ),
  "/applications/:id/pay": object({
    method: { type: "string", enum: ["UPI", "Debit Card", "Credit Card"] },
  }),
  "/registrations": object(
    {
      serviceId: text,
      requestId: text,
      registrationPath: {
        type: "string",
        enum: ["NEW_REGISTRATION", "UAM_MIGRATION", "ASSISTED_UAM"],
      },
      amount: number,
      fields,
      file: { ...file, description: "Required only for NEW_REGISTRATION" },
    },
    ["file"],
  ),
  "/registrations/:id/correct": object({ revision: number, fields, file }, [
    "file",
  ]),
  "/payments/verify": object({
    razorpay_order_id: text,
    razorpay_payment_id: text,
    razorpay_signature: text,
  }),
  "/payments/webhook": object({ event: text, payload: { type: "object" } }),
  "/payments/:id/proof": object({ file, previousId: text }, ["previousId"]),
  "/admin/payment-proofs/:id/reject": object({
    reason: { type: "string", maxLength: 500 },
  }),
  "/support": object({ subject: text, body: text, id: text, closed: flag }, [
    "subject",
    "id",
    "closed",
  ]),
  "/admin/users/:id": object({ active: flag, role: text, mfa: text }, [
    "role",
    "mfa",
  ]),
  "/admin/permissions": object({ id: text, enabled: flag }),
  "/admin/categories": object({ id: text, name: text }, ["id"]),
  "/admin/services": object(
    {
      id: text,
      name: text,
      code: text,
      description: text,
      fee: number,
      tax: number,
      categoryId: text,
      templateId: text,
      thumbnail: text,
      eligibility: text,
      processing: text,
      instructions: text,
      active: flag,
      registrationPath: { ...text, nullable: true },
      fields: {
        type: "array",
        items: object(
          {
            label: text,
            key: text,
            kind: text,
            required: flag,
            options: strings,
            min: number,
            max: number,
          },
          ["min", "max"],
        ),
      },
    },
    ["id", "registrationPath"],
  ),
  "/admin/templates": object(
    {
      id: text,
      title: text,
      issuer: text,
      signatory: text,
      days: { ...number, nullable: true },
      fields: strings,
    },
    ["id"],
  ),
  "/admin/settings": {
    type: "object",
    properties: {
      about: text,
      privacy: text,
      terms: text,
      refunds: text,
      contact: text,
      email,
    },
  },
};
const pages: Record<string, string[]> = {
  "/applications": ["page", "q", "view", "sort", "status"],
  "/admin/users": ["page", "q", "staff"],
  "/support": ["page"],
  "/admin/records/users": ["page", "q", "status"],
  "/admin/records/payments": ["page", "q", "status"],
};
export function operation(method: string, path: string, access: string) {
  const post = method === "post",
    webhook = path === "/payments/webhook";
  const body = post ? bodies[path] : undefined;
  const multipart = !!body && "file" in (body.properties as Schema);
  const params: Schema[] = Array.from(path.matchAll(/:(\w+)/g), (m) => ({
    name: m[1],
    in: "path",
    required: true,
    schema: text,
  }));
  if (post)
    for (const name of webhook
      ? ["X-Razorpay-Signature"]
      : ["Origin", "X-Portal"])
      params.push({
        name,
        in: "header",
        required: true,
        schema: name === "X-Portal" ? { ...text, enum: ["1"] } : text,
      });
  if (!post)
    for (const name of pages[path] ?? [])
      params.push({
        name,
        in: "query",
        schema: name === "page" ? { ...number, minimum: 1, default: 1 } : text,
      });
  const success = post
    ? undefined
    : pages[path]
      ? object({
          rows: { type: "array", items: { type: "object" } },
          total: number,
        })
      : undefined;
  const binary = path.endsWith("/receipt")
    ? "application/pdf"
    : path === "/admin/export"
      ? "text/csv"
      : path === "/admin/records/uploads/:id"
        ? "application/octet-stream"
        : path === "/admin/payment-proofs/:id"
          ? "image/*"
          : null;
  const responses: Record<string, unknown> = {
    200: {
      description: "Success",
      ...(binary
        ? { content: { [binary]: { schema: file } } }
        : success
          ? {
              content: {
                "application/json": {
                  schema: success,
                  example: { total: 0, rows: [] },
                },
              },
            }
          : {}),
    },
  };
  for (const [status, message] of Object.entries({
    400: "Invalid request",
    401: "Sign in required",
    403: "Access denied",
    404: "Record unavailable",
    409: "Refresh the record",
    429: "Try again in a minute",
    500: "Service unavailable",
    503: "Service unavailable",
  })) {
    responses[status] = {
      description: message,
      content: {
        "application/json": {
          schema: object({ error: text }),
          example: { error: message },
        },
      },
    };
  }
  return {
    summary: access + " " + path,
    parameters: params,
    security:
      path === "/auth/refresh"
        ? [{ refresh: [] }]
        : access === "public"
          ? []
          : access === "applicant"
            ? [{ access: [] }, { guest: [] }]
            : [{ access: [] }],
    ...(body
      ? {
          requestBody: {
            required: true,
            content: {
              [multipart ? "multipart/form-data" : "application/json"]: {
                schema: body,
              },
            },
          },
        }
      : {}),
    responses,
  };
}
