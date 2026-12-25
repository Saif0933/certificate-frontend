import nodemailer from "nodemailer";
import { contactEmail, contactForm, contactMessage } from "../shared/contact";
import { check, env, limit, route, db } from "./core";

const mail = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null;

route(
  "post",
  "/contact",
  "public",
  async (req) => {
    const data = contactForm.parse(req.body);
    check(
      mail && env.MAIL_FROM,
      "Contact form unavailable. Please email us directly.",
      503,
    );
    const configured = await db.systemSetting.findUnique({
      where: { key: "email" },
    });
    const to =
      configured?.value ||
      env.CONTACT_EMAIL ||
      (env.NODE_ENV !== "production" ? contactEmail : undefined);
    check(
      typeof to === "string" && to,
      "Set a support email before accepting requests.",
      503,
    );
    const result = await mail.sendMail({
      from: env.MAIL_FROM,
      to,
      replyTo: data.email,
      subject: "Udyamseva contact request",
      text: contactMessage(data),
    });
    check(result.accepted.length, "Contact request could not be sent.", 502);
    return { ok: true };
  },
  limit("contact:", 5),
);
