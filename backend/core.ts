import "dotenv/config";
import { operation } from "./openapi";
import { PrismaClient, Prisma } from "@prisma/client";
import express, { Request, Response } from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { requestLogger } from "./request-logger";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import Redis from "ioredis";
import { rateLimit } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import { databaseStore, hit } from "./limits";
import { z } from "zod";
export type Tx = Prisma.TransactionClient;
export const db = new PrismaClient(),
  env = process.env,
  app = express();
export function config(k: string) {
  const s = env[k];
  if (!s) throw new Error("Missing " + k);
  return s;
}
export const serverless = env.VERCEL === "1";
export const secret = config("JWT_SECRET"),
  origin = serverless && env.VERCEL_PROJECT_PRODUCTION_URL
    ? "https://" + env.VERCEL_PROJECT_PRODUCTION_URL
    : config("ORIGIN");
if (
  secret.length < 32 ||
  (env.NODE_ENV === "production" && !origin.startsWith("https://"))
)
  throw Error("Invalid origin or secret");
export const redis = serverless ? null : new Redis(config("REDIS_URL"), {
  maxRetriesPerRequest: null,
});
export async function claim(key: string, seconds: number) {
  if (redis) return redis.set(key, "1", "EX", seconds, "NX");
  return (await hit(db, key, seconds)).totalHits === 1;
}
export function isLoopback(host: string | undefined) {
  return !!host && ["localhost", "127.0.0.1", "[::1]", "::1"].includes(
    URL.parse(host)?.hostname || host,
  );
}
export const smtp = serverless && isLoopback(env.SMTP_URL) ? undefined : env.SMTP_URL;
export const paymentMode = z
  .enum(["demo", "razorpay"])
  .parse(env.PAYMENT_MODE ?? "demo");
if (paymentMode === "razorpay") {
  for (const key of [
    "RAZORPAY_ID",
    "RAZORPAY_SECRET",
    "RAZORPAY_WEBHOOK_SECRET",
  ])
    config(key);
}
export const random = () => crypto.randomBytes(32).toString("hex");
export const digest = (s: string) =>
  crypto.createHash("sha256").update(s).digest("hex");
export function check(
  ok: unknown,
  message = "Access denied",
  status = 403,
): asserts ok {
  if (!ok) throw Object.assign(Error(message), { status, publicMessage: true });
}
export const str = z.string().trim().min(1).max(2000),
  id = z.string().cuid();
export const limit = (prefix: string, n: number) =>
  rateLimit({
    windowMs: 60000,
    limit: n,
    store: !redis ? databaseStore(db, prefix) : new RedisStore({
      prefix: env.NODE_ENV === "test" ? random() + prefix : prefix,
      sendCommand: (...args: string[]) =>
        redis.call(args[0], ...args.slice(1)) as any,
    }),
    message: { error: "Try again in a minute" },
  });
export const profile = {
  id: true,
  name: true,
  email: true,
  mobile: true,
  verified: true,
  active: true,
};
export async function session(sid: string) {
  const s = await db.refreshSession.findUnique({
    where: { id: sid },
    include: {
      user: {
        include: {
          userRoles: {
            include: {
              role: {
                include: { rolePermissions: { include: { permission: true } } },
              },
            },
          },
        },
      },
    },
  });
  check(
    s &&
      s.expires > new Date() &&
      s.user.active &&
      s.user.userRoles.length === 1 &&
      (s.user.verified || s.user.userRoles[0].role.name === "USER"),
    "Please sign in",
    401,
  );
  const { id, email, name, mobile } = s.user,
    r = s.user.userRoles[0].role;
  return {
    id,
    email,
    name,
    mobile,
    verified: s.user.verified,
    role: r.name,
    permissions: r.rolePermissions.map((p) => p.permission.name),
    sid,
  };
}
export type Actor = Awaited<ReturnType<typeof session>> & { guest?: boolean };

// Guest cookies are independent of staff access and refresh tokens.
function applicantGuest(q: Request, r: Response): Actor {
  const token = q.cookies.portal_guest;
  let owner: string | undefined;
  if (token) {
    try {
      const payload = jwt.verify(token, secret, {
        algorithms: ["HS256"],
        audience: "applicant",
      });
      if (typeof payload !== "string" && payload.sub && /^cguest[a-f0-9]{32}$/.test(payload.sub))
        owner = payload.sub;
    } catch {
      // Expired or invalid cookies never grant access to an earlier application.
    }
  }
  if (!owner) {
    check(q.headers["x-portal"] === "1", "Application session required", 401);
    owner = "cguest" + random().slice(0, 32);
    r.cookie("portal_guest", jwt.sign({}, secret, {
      audience: "applicant", subject: owner, expiresIn: "30d",
    }), {
      httpOnly: true,
      secure: origin.startsWith("https:"),
      sameSite: "strict",
      path: "/api",
      maxAge: 30 * 86400000,
    });
  }
  return {
    id: owner, guest: true, role: "USER", permissions: [], sid: "",
    name: "", mobile: "", email: "", verified: false,
  };
}

// Existing application, ticket and download foreign keys require an owner.
// This row has no login, credentials, roles or personal contact details.
export async function ensureGuestOwner(t: Tx, actor: Actor) {
  if (!actor.guest) return;
  await t.user.upsert({
    where: { id: actor.id },
    create: {
      id: actor.id,
      active: false,
      name: "Guest",
      email: actor.id + "@guest.invalid",
      mobile: "",
      password: "",
    },
    update: {},
    select: { id: true },
  });
}
export const admin = (u: Actor) => ["ADMIN", "SUPER_ADMIN"].includes(u.role);
export const can = (u: Actor, p: string) =>
  admin(u) || (u.role === "SUPPORT_EXECUTIVE" && u.permissions.includes(p));
export const scope = (u: Actor) =>
  admin(u) ? {} : u.role === "USER" ? { userId: u.id } : { assigneeId: u.id };
export const audit = (t: Tx, actor: string, action: string, target: string) =>
  t.auditLog.create({ data: { actor, action, target } });
export const notify = (t: Tx, userId: string, message: string) =>
  t.notification.create({ data: { userId, message } });
app.disable("x-powered-by");
app.set("trust proxy", serverless ? 1 : Number(env.PROXY_HOPS || 0));
app.use(helmet(), requestLogger(env.NODE_ENV), cookieParser());
app.get("/api/health", async (_q, r) => {
  await db.$queryRaw`SELECT 1`;
  if (redis) await redis.ping();
  else await db.$queryRaw`SELECT 1 FROM "PortalRequestWindow" LIMIT 1`;
  r.json({ ok: true });
});
app.use(
  (q, r, next) => {
    r.set("Cache-Control", "no-store");
    if (q.method !== "GET" && q.path !== "/api/payments/webhook")
      check(
        q.headers.origin === origin && q.headers["x-portal"] === "1",
        "Invalid origin",
      );
    next();
  },
  express.json({
    limit: "256kb",
    verify(req, _res, b) {
      (req as any).raw = b;
    },
  }),
);
app.use("/api/auth", limit("auth:", 15));
app.use("/api/verify", limit("lookup:", 20));
app.post(
  ["/api/registrations", "/api/registrations/:id/correct"],
  limit("registration:", 30),
);
app.post(
  [
    "/api/applications/:id/file",
    "/api/payments/:id/proof",
    "/api/applications/:id/issue",
  ],
  limit("upload:", 30),
);
app.post(
  [
    "/api/applications/:id/order",
    "/api/applications/:id/pay",
    "/api/payments/verify",
    "/api/refunds/:id",
    "/api/applications/:id/reconcile",
  ],
  limit("checkout:", 30),
);
app.post(
  ["/api/support", "/api/applications", "/api/applications/track"],
  limit("submit:", 40),
);
export const endpoints: Record<string, any> = {};
export function route(
  method: "get" | "post",
  path: string,
  access: "public" | "applicant" | "member" | "admin" | "super" | "staff",
  fn: (q: Request, u: Actor, r: Response) => Promise<any>,
  middleware?: express.RequestHandler,
) {
  const key = "/api" + path.replace(/:(\w+)/g, "{$1}");
  (endpoints[key] ??= {})[method] = operation(method, path, access);
  app[method](
    "/api" + path,
    async (q, r, next) => {
      if (access === "applicant" && !q.cookies.access && !q.cookies.refresh) {
        r.locals.actor = applicantGuest(q, r);
      } else if (access !== "public") {
        let sid;
        try {
          sid = (
            jwt.verify(q.cookies.access, secret, {
              algorithms: ["HS256"],
            }) as any
          ).sid;
        } catch {
          check(false, "Please sign in", 401);
        }
        check(typeof sid === "string" && sid, "Please sign in", 401);
        const u = await session(sid);
        r.locals.actor = u;
        check(
          access === "member" ||
            access === "applicant" ||
            (access === "staff" && u.role !== "USER") ||
            (access === "admin" && admin(u)) ||
            u.role === "SUPER_ADMIN",
        );
      }
      next();
    },
    middleware || ((_q, _r, next) => next()),
    async (q, r) => {
      const data = await fn(q, r.locals.actor, r);
      if (!r.headersSent) r.json(data ?? { ok: true });
    },
  );
}
