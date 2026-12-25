import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { TOTP } from "otpauth";
import { createInterface } from "node:readline/promises";
import { protect } from "../api/secrets";
async function main() {
  if (!process.stdin.isTTY || !process.stdout.isTTY)
    throw Error("Run interactively in a private terminal");
  if (process.argv.includes("--local")) {
    const password = process.env.POSTGRES_PASSWORD;
    if (!password || process.env.NODE_ENV === "production")
      throw Error("Local development credentials required");
    process.env.DATABASE_URL =
      "postgresql://postgres:" +
      encodeURIComponent(password) +
      "@127.0.0.1:55438/certify";
  }
  const db = new PrismaClient(),
    io = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const email = (await io.question("Verified account email > "))
      .trim()
      .toLowerCase();
    const user = await db.user.findFirstOrThrow({
      where: { email, verified: true, active: true },
    });
    const totp = new TOTP({ issuer: "CertifyOne", label: email });
    console.log(
      "Enter this private setup key into your authenticator and clear terminal scrollback afterwards.",
    );
    console.log(totp.secret.base32);
    if (
      totp.validate({
        token: (await io.question("Authenticator code > ")).trim(),
        window: 1,
      }) === null
    )
      throw Error("Incorrect code");
    await db.$transaction(async (t) => {
      await t.$queryRaw`SELECT id FROM "Role" WHERE name='SUPER_ADMIN' FOR UPDATE`;
      if (await t.userRole.count({ where: { role: { name: "SUPER_ADMIN" } } }))
        throw Error("Use staff management. A super admin already exists.");
      await t.userRole.deleteMany({ where: { userId: user.id } });
      await t.user.update({
        where: { id: user.id },
        data: {
          mfa: protect(totp.secret.base32),
          userRoles: { create: { role: { connect: { name: "SUPER_ADMIN" } } } },
          refreshSessions: { deleteMany: {} },
        },
      });
      await t.auditLog.create({
        data: {
          action: "First administrator",
          target: user.id,
          actor: "bootstrap",
        },
      });
    });
    console.log("Sign in again with your password and authenticator code.");
  } finally {
    io.close();
    await db.$disconnect();
  }
}
main();
