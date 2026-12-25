import "dotenv/config";
import { execFileSync } from "node:child_process";
import { createServer } from "node:net";
import { concurrently } from "concurrently";

// Use the local Compose ports even if .env points at another database.
const env = process.env;
if (env.NODE_ENV === "production" || !env.POSTGRES_PASSWORD)
  throw Error("Use a development environment with POSTGRES_PASSWORD.");
for (const [host, port] of [
  ["localhost", 3118],
  ["127.0.0.1", 4108],
]) {
  await new Promise((resolve, reject) => {
    const probe = createServer();
    probe.on("error", () =>
      reject(
        new Error(
          `Port ${port} is already in use. Check the running backend before restarting.`,
        ),
      ),
    );
    probe.listen(port, host, () => probe.close(resolve));
  });
}
Object.assign(env, {
  DATABASE_URL: `postgresql://postgres:${encodeURIComponent(env.POSTGRES_PASSWORD)}@127.0.0.1:55438/certify`,
  REDIS_URL: "redis://127.0.0.1:56388/0",
  SMTP_URL: "smtp://127.0.0.1:51025",
  CLAM_HOST: "127.0.0.1",
  NEXT_PUBLIC_STATIC_DEMO: "false",
  PAYMENT_MODE: "demo",
  IMPORT_REGISTRATIONS: "yes",
  IMPORT_REFERENCE: "no",
  ADMIN_EMAIL: "",
  AUTHORIZED_ISSUERS: "",
  API_HOST: "127.0.0.1",
  API_PORT: "4108",
  API_ORIGIN: "http://127.0.0.1:4108",
  ORIGIN: "http://localhost:3118",
  RAZORPAY_ID: "",
  RAZORPAY_SECRET: "",
  RAZORPAY_WEBHOOK_SECRET: "",
  S3_ENDPOINT: "http://127.0.0.1:59000",
});
const compose = [
  "compose",
  "-p",
  "udyamseva-check",
  "-f",
  "compose.yaml",
  "-f",
  "compose.local.yaml",
];
execFileSync(
  "docker",
  [...compose, "up", "-d", "db", "redis", "mail", "scan"],
  { stdio: "inherit" },
);
for (let i = 0; i < 30; i++) {
  try {
    execFileSync(
      "docker",
      [
        ...compose,
        "exec",
        "-T",
        "db",
        "pg_isready",
        "-U",
        "postgres",
        "-d",
        "certify",
      ],
      { stdio: "ignore" },
    );
    break;
  } catch (error) {
    if (i === 29) throw error;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}
for (const args of [["generate"], ["migrate", "deploy"]])
  execFileSync(
    process.execPath,
    ["node_modules/prisma/build/index.js", ...args],
    { stdio: "inherit" },
  );
execFileSync(process.execPath, ["--import", "tsx", "prisma/seed.ts"], {
  stdio: "inherit",
});
execFileSync(
  process.execPath,
  ["node_modules/next/dist/bin/next", "build", "--webpack"],
  { stdio: "inherit" },
);
const { result } = concurrently(
  [
    { name: "api", command: "tsx api/server.ts" },
    { name: "worker", command: "tsx api/worker.ts" },
    { name: "web", command: "next start --hostname localhost -p 3118" },
  ],
  { killOthersOn: ["failure", "success"] },
);
await result.catch(() => {
  process.exitCode = 1;
});
