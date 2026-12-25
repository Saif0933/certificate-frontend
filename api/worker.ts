import { db, redis, config, env } from "./core";
import { Queue, Worker } from "bullmq";
import { remove } from "./storage";
import nodemailer from "nodemailer";
const connection = redis as any,
  queue = new Queue("mail", { connection });
const transport = env.SMTP_URL
  ? nodemailer.createTransport(env.SMTP_URL)
  : null;
const worker = new Worker(
  "mail",
  async (job) => {
    if (!transport) throw Error("Configure SMTP_URL");
    const { userId, message, id } = job.data;
    const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
    if (!u.active || (id && !u.verified)) return;
    if (
      id &&
      !(await db.notification.findFirst({ where: { id, sent: false } }))
    )
      return;
    await transport.sendMail({
      from: config("MAIL_FROM"),
      to: u.email,
      subject: "Udyamseva account update",
      text: message,
    });
    if (id)
      await db.notification.update({ where: { id }, data: { sent: true } });
  },
  { connection, concurrency: 4 },
);
worker.on("failed", (job) =>
  console.error(JSON.stringify({ event: "delivery failed", job: job?.id })),
);
async function poll() {
  const list = await db.notification.findMany({
    where: { sent: false, user: { active: true, verified: true } },
    take: 200,
    orderBy: { createdAt: "asc" },
  });
  for (const { id, userId, message } of list)
    await queue.add(
      "notify",
      { id, userId, message },
      {
        jobId: id,
        attempts: 6,
        backoff: { type: "exponential", delay: 10000 },
        removeOnComplete: true,
        removeOnFail: { age: 86400 },
      },
    );
  const now = new Date();
  await db.refreshSession.deleteMany({ where: { expires: { lt: now } } });
  await db.emailVerificationToken.deleteMany({
    where: { expires: { lt: now } },
  });
  await db.passwordResetToken.deleteMany({ where: { expires: { lt: now } } });
  const days = Number(env.NOTIFICATION_DAYS || 180);
  if (days > 0)
    await db.notification.deleteMany({
      where: {
        sent: true,
        createdAt: { lt: new Date(Date.now() - days * 86400000) },
      },
    });
}
setInterval(
  () => poll().catch(() => console.error("Queue polling failed")),
  15000,
);

let cleaning = false;
async function cleanup() {
  if (cleaning) return;
  cleaning = true;
  try {
    const jobs = await db.storageCleanup.findMany({
      where: { dueAt: { lte: new Date() } },
      orderBy: { dueAt: "asc" },
      take: 25,
    });
    for (const { path } of jobs) {
      const claim = await db.storageCleanup.updateMany({
        where: { path, dueAt: { lte: new Date() } },
        data: { dueAt: new Date(Date.now() + 300000) },
      });
      if (!claim.count) continue;
      try {
        await remove(path);
        await db.storageCleanup.deleteMany({ where: { path } });
      } catch {
        console.error("Storage cleanup will retry");
      }
    }
  } finally {
    cleaning = false;
  }
}
setInterval(
  () => cleanup().catch(() => console.error("Storage cleanup unavailable")),
  60000,
);
