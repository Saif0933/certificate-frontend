import nodemailer from "nodemailer";
import { contactEmail, contactForm, contactMessage } from "../shared/contact";
import { digest, env, limit, route, db } from "./core";

const mail = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null;

route(
  "post",
  "/contact",
  "public",
  async (req) => {
    const data = contactForm.parse(req.body);
    // Public form: associate a valid session, never a caller-supplied account.
    const session = req.cookies.refresh
      ? await db.refreshSession.findFirst({
          where: {
            digest: digest(req.cookies.refresh),
            expires: { gt: new Date() },
            user: { active: true },
          },
          select: { userId: true },
        })
      : null;
    const request = await db.contactRequest.create({
      data: { ...data, userId: session?.userId },
      select: { id: true },
    });

    // Email is secondary. A delivery failure must not prompt a duplicate submission.
    const saved = { ok: true, emailed: false };
    if (!mail || !env.MAIL_FROM) return saved;
    try {
      const configured = await db.systemSetting.findUnique({
        where: { key: "email" },
      });
      const to =
        configured?.value ||
        env.CONTACT_EMAIL ||
        (env.NODE_ENV !== "production" ? contactEmail : undefined);
      if (!to) return saved;
      const result = await mail.sendMail({
        from: env.MAIL_FROM,
        to,
        replyTo: data.email,
        subject: "Udyamseva contact request",
        text: contactMessage(data),
      });
      if (!result.accepted.length) return saved;
      await db.contactRequest.update({
        where: { id: request.id },
        data: { emailedAt: new Date() },
      });
      return { ok: true, emailed: true };
    } catch {
      console.warn("Contact email delivery unconfirmed", request.id);
      return saved;
    }
  },
  limit("contact:", 5),
);
