import {
  db,
  route,
  check,
  secret,
  session,
  digest,
  random,
  str,
  notify,
  origin,
  redis,
  smtp,
  config,
  claim,
} from "./core";
import { z } from "zod";
import { Response } from "express";
import jwt from "jsonwebtoken";
import argon from "argon2";
import { TOTP, Secret } from "otpauth";
import { Queue } from "bullmq";
import nodemailer from "nodemailer";
import { createLocalOtp, consumeLocalOtp, localOtp } from "./local-otp";
import { localAdminEmail } from "./local-admin";
import { reveal } from "./secrets";
const mail = redis ? new Queue("mail", { connection: redis as any }) : null;
const transport = !mail && smtp ? nodemailer.createTransport(smtp) : null;
const email = z.string().trim().email().max(254).toLowerCase();
// Only enforce the creation policy when setting a new password.
const currentPassword = z.string().min(1).max(128);
const password = currentPassword.min(12);
const contact = z.object({
  name: str.max(100),
  mobile: z.string().regex(/^\+?\d{10,15}$/),
});
const pair = z
  .object({ password, confirm: password })
  .refine((v) => v.password === v.confirm, "Passwords must match");
const cookie = {
  httpOnly: true,
  secure: origin.startsWith("https:"),
  sameSite: "strict" as const,
  path: "/api",
};
async function issue(
  r: Response,
  userId: string,
  login = false,
  previous?: string,
) {
  const raw = random(),
    maxAge = 7 * 86400000;
  const create = db.refreshSession.create({
    data: {
      userId,
      digest: digest(raw),
      expires: new Date(Date.now() + maxAge),
    },
  });
  const s = previous
    ? (
        await db.$transaction([
          db.refreshSession.delete({ where: { id: previous, userId } }),
          create,
        ])
      )[1]
    : login
      ? (
          await db.$transaction([
            create,
            db.user.update({
              where: { id: userId },
              data: { lastLoginAt: new Date() },
              select: { id: true },
            }),
          ])
        )[0]
      : await create;
  r.cookie("portal_session", "1", {
    ...cookie,
    httpOnly: false,
    path: "/",
    maxAge,
  });
  r.cookie("access", jwt.sign({ sid: s.id }, secret, { expiresIn: "15m" }), {
    ...cookie,
    maxAge: 900000,
  });
  r.cookie("refresh", raw, { ...cookie, maxAge });
  return session(s.id).then(({ name, role }) => ({ name, role }));
}
async function link(userId: string, kind: "verify" | "reset") {
  if (!mail && !transport) return;
  const raw = random(),
    data = {
      userId,
      digest: digest(raw),
      expires: new Date(Date.now() + 3600000),
    };
  if (kind === "verify") await db.emailVerificationToken.create({ data });
  else await db.passwordResetToken.create({ data });
  const message = "Open this link within one hour to " + kind +
    " your account: " + origin + "/" + (kind === "verify" ? "confirm-email" : kind) + "#" + raw;
  if (transport) {
    const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
    await transport.sendMail({
      from: config("MAIL_FROM"), to: user.email, subject: "Udyamseva account update", text: message,
    });
    return;
  }
  await mail!.add(
    "link",
    { userId, message },
    {
      attempts: 5,
      backoff: { type: "exponential", delay: 5000 },
      removeOnComplete: true,
      removeOnFail: { age: 3600 },
    },
  );
}
route("post", "/auth/register", "public", async (q) => {
  const data = contact.extend({ email, terms: z.literal(true) }).parse(q.body);
  const hash = await argon.hash(pair.parse(q.body).password);
  const u = await db.user.create({
    data: {
      name: data.name,
      email: data.email,
      mobile: data.mobile,
      password: hash,
      userRoles: { create: { role: { connect: { name: "USER" } } } },
    },
  });
  await notify(db, u.id, "Registration successful");
  await link(u.id, "verify");
});
route("post", "/auth/resend", "member", async (_q, u) => {
  const user = await db.user.findUniqueOrThrow({
    where: { id: u.id },
    select: { verified: true },
  });
  if (user.verified) return { verified: true };
  check(mail || transport, "Email delivery is unavailable.", 503);
  check(
    await claim("resend:" + u.id, 60),
    "Wait one minute before requesting another link.",
    429,
  );
  await link(u.id, "verify");
  return {
    verified: false,
    localOtp:
      localOtp && u.role === "USER" ? await createLocalOtp(u.id) : undefined,
  };
});
async function verifyLocalSignup(userId: string, otp: unknown) {
  await consumeLocalOtp(userId, otp);
  await db.user.update({
    where: {
      id: userId,
      active: true,
      userRoles: { some: { role: { name: "USER" } } },
    },
    data: { verified: true, emailVerificationTokens: { deleteMany: {} } },
  });
}
route("post", "/auth/verify-local-otp", "member", async (q, u) => {
  check(u.role === "USER");
  await verifyLocalSignup(u.id, q.body?.otp);
  return { verified: true };
});
route("post", "/auth/verify", "public", async (q) =>
  db.$transaction(async (t) => {
    const token = await t.emailVerificationToken.delete({
      where: { digest: digest(str.parse(q.body.token)) },
    });
    check(token.expires > new Date(), "Link expired", 400);
    await t.user.update({
      where: { id: token.userId },
      data: { verified: true },
    });
  }),
);
route("post", "/auth/forgot", "public", async (q) => {
  check(mail || transport, "Email delivery is unavailable.", 503);
  const u = await db.user.findUnique({
    where: { email: email.parse(q.body.email) },
  });
  if (u?.active) await link(u.id, "reset");
});
route("post", "/auth/reset", "public", async (q) => {
  const hash = await argon.hash(pair.parse(q.body).password);
  await db.$transaction(async (t) => {
    const token = await t.passwordResetToken.delete({
      where: { digest: digest(str.parse(q.body.token)) },
    });
    check(token.expires > new Date(), "Link expired", 400);
    await t.user.update({
      where: { id: token.userId },
      data: {
        password: hash,
        verified: true,
        refreshSessions: { deleteMany: {} },
        passwordResetTokens: { deleteMany: {} },
      },
    });
  });
});
route("post", "/auth/login", "public", async (q, _u, r) => {
  const supplied = currentPassword.safeParse(q.body?.password);
  check(supplied.success, "Invalid credentials", 401);
  const u = await db.user.findUnique({
    where: { email: email.parse(q.body.email) },
    include: { userRoles: { include: { role: true } } },
  });
  check(
    u?.active && (await argon.verify(u.password, supplied.data)),
    "Invalid credentials",
    401,
  );
  const role = u.userRoles[0]?.role.name;
  check(u.userRoles.length === 1 && role, "Invalid credentials", 401);
  const localAdmin =
    role === "ADMIN" &&
    u.verified &&
    !u.mfa &&
    u.email === localAdminEmail(process.env);
  if (q.body.adminOnly === true)
    check(["ADMIN", "SUPER_ADMIN"].includes(role), "Admin access required", 403);
  if (role !== "USER" && !localAdmin) {
    check(u.verified, "Check your email to verify your staff account");
    if (!q.body.otp) return { mfaRequired: true };
    check(
      u.mfa &&
        new TOTP({ secret: Secret.fromBase32(reveal(u.mfa)) }).validate({
          token: str.parse(q.body.otp),
          window: 1,
        }) !== null,
      "Invalid authenticator code",
    );
    check(
      await claim("otp:" + u.id + ":" + q.body.otp, 90),
      "Code already used",
    );
  }
  return issue(r, u.id, true);
});
route("post", "/auth/refresh", "public", async (q, _u, r) => {
  const s = await db.refreshSession.findUnique({
    where: { digest: digest(q.cookies.refresh || "") },
  });
  check(s && s.expires > new Date(), "Sign in again", 401);
  await session(s.id);
  return issue(r, s.userId, false, s.id);
});
route("post", "/auth/logout", "public", async (q, _u, r) => {
  await db.refreshSession.deleteMany({
    where: { digest: digest(q.cookies.refresh || "") },
  });
  r.clearCookie("portal_session", { ...cookie, httpOnly: false, path: "/" });
  for (const k of ["access", "refresh"]) r.clearCookie(k, cookie);
});
route(
  "get",
  "/me",
  "member",
  async (_q, { id, name, email, mobile, role, permissions, verified }) => ({
    verified,
    id,
    name,
    email,
    mobile,
    role,
    permissions,
  }),
);
route("post", "/me", "member", async (q, u) => {
  await db.user.update({ where: { id: u.id }, data: contact.parse(q.body) });
});
route("post", "/auth/change", "member", async (q, u) => {
  const row = await db.user.findUniqueOrThrow({ where: { id: u.id } });
  check(
    await argon.verify(row.password, currentPassword.parse(q.body.current)),
    "Incorrect password",
  );
  await db.user.update({
    where: { id: u.id },
    data: {
      password: await argon.hash(pair.parse(q.body).password),
      refreshSessions: { deleteMany: {} },
      passwordResetTokens: { deleteMany: {} },
    },
  });
});
