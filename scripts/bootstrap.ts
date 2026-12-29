import "dotenv/config";
import { maintenanceClient } from "../prisma/maintenance";
import { TOTP } from "otpauth";
import { createInterface } from "node:readline/promises";
import { protect } from "../backend/secrets";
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
  const db = maintenanceClient(),
    io = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const email = (await io.question("Verified account email > "))
      .trim()
      .toLowerCase();
    const user = await db.user.findFirst({
      where: { email, verified: true, active: true },
      select: { id: true },
    });
    if (!user) {
      console.error("No active verified account found. Sign up and verify your email first.");
      process.exitCode = 1;
      return;
    }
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
    }, { timeout: 30000 });
    console.log("Sign in again with your password and authenticator code.");
  } finally {
    io.close();
    await db.$disconnect();
  }
}
main().catch((error) => {
  if (error.errorCode === "P1001" || error.code === "P1001" || error.message?.includes("Can't reach database server"))
    console.error("Could not connect to PostgreSQL. Check DATABASE_URL, network access and database status, then retry.");
  else console.error(error.message);
  process.exitCode = 1;
});
