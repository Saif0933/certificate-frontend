import "dotenv/config";
import { execFileSync } from "node:child_process";
import { createServer } from "node:net";
import { concurrently } from "concurrently";

const preview = process.argv.includes("--preview");
const webPort = 3108;
const url = "http://localhost:" + webPort;
const apiPort = Number(process.env.API_PORT || 4108);
const demo = process.env.NEXT_PUBLIC_STATIC_DEMO === "true";

function available(port) {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", (error) => {
      if (error.code === "EADDRINUSE") resolve(false);
      else reject(error);
    });
    probe.listen(port, () => probe.close(() => resolve(true)));
  });
}

async function isPortal() {
  try {
    const result = await fetch(demo ? url : url + "/api/openapi.json", {
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    });
    if (!result.ok) return false;
    return demo
      ? (await result.text()).includes("<title>CertifyOne")
      : (await result.json()).info?.title === "Udyamseva";
  } catch {
    return false;
  }
}

if (!(await available(webPort))) {
  if (await isPortal()) {
    console.log("CertifyOne is already running at " + url);
    console.log(
      "To restart in dev mode, stop the original server with Ctrl+C first.",
    );
  } else {
    console.error(
      "Port 3108 is occupied. Check its owner before starting CertifyOne.",
    );
    process.exitCode = 1;
  }
} else if (!demo && !(await available(apiPort))) {
  console.error(
    "API port %d is occupied. Stop the previous API before starting.",
    apiPort,
  );
  process.exitCode = 1;
} else {
  if (
    !demo &&
    process.env.LOCAL_STACK !== "false" &&
    process.env.POSTGRES_PASSWORD &&
    process.env.S3_ENDPOINT === "http://127.0.0.1:59000"
  ) {
    if (process.env.NODE_ENV === "production")
      throw Error("Use a development environment for the local stack.");
    console.log("Preparing local Docker services on ports 55438 and 56388.");
    Object.assign(process.env, {
      DATABASE_URL:
        "postgresql://postgres:" +
        encodeURIComponent(process.env.POSTGRES_PASSWORD) +
        "@127.0.0.1:55438/certify",
      REDIS_URL: "redis://127.0.0.1:56388/0",
      SMTP_URL: "smtp://127.0.0.1:51025",
      CLAM_HOST: "127.0.0.1",
      API_HOST: "127.0.0.1",
      API_ORIGIN: "http://127.0.0.1:" + apiPort,
      ORIGIN: url,
      IMPORT_REGISTRATIONS: "yes",
      ADMIN_EMAIL: "",
      PAYMENT_MODE: "demo",
      RAZORPAY_ID: "",
      RAZORPAY_SECRET: "",
      RAZORPAY_WEBHOOK_SECRET: "",
    });
    await import("./local.mjs");
    for (const args of [
      ["node_modules/prisma/build/index.js", "generate"],
      ["node_modules/prisma/build/index.js", "migrate", "deploy"],
      ["--import", "tsx", "prisma/seed.ts"],
    ]) {
      execFileSync(process.execPath, args, { stdio: "inherit" });
    }
  }
  console.log("Starting CertifyOne at " + url);
  const { result } = concurrently(
    [
      {
        name: "web",
        command:
          (preview
            ? "next start --hostname localhost -p "
            : "next dev --webpack -p ") + webPort,
      },
      ...(demo
        ? []
        : [
            {
              name: "api",
              command: preview
                ? "tsx api/server.ts"
                : "tsx watch api/server.ts",
            },
            { name: "worker", command: "tsx api/worker.ts" },
          ]),
    ],
    { killOthersOn: ["failure", "success"] },
  );
  await result.catch(() => {
    process.exitCode = 1;
  });
}
