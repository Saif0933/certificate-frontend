import "dotenv/config";
import { ensurePrismaClient, localDatabaseUrl, prepareLocalDatabase } from "./local-database.mjs";
import { connect, createServer } from "node:net";
import { concurrently } from "concurrently";

const preview = process.argv.includes("--preview");
const local = process.argv.includes("--local");
const webPort = 3108;
const url = "http://localhost:" + webPort;
const apiPort = Number(process.env.API_PORT || 4108);
const demo = process.env.NEXT_PUBLIC_STATIC_DEMO === "true";

// A Windows wildcard bind may succeed while the preview listens on ::1
// and the API listens on 127.0.0.1. Probe the actual loopback listeners.
function listening(port, host) {
  return new Promise((resolve, reject) => {
    const socket = connect({ port, host });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", (error) => {
      if (
        [
          "ECONNREFUSED",
          "EADDRNOTAVAIL",
          "EAFNOSUPPORT",
          "ENETUNREACH",
        ].includes(error.code)
      )
        resolve(false);
      else reject(error);
    });
  });
}
async function occupied(port) {
  return (await listening(port, "127.0.0.1")) || (await listening(port, "::1"));
}

async function isPortal() {
  try {
    const result = await fetch(demo ? url : url + "/api/openapi.json", {
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    });
    if (!result.ok) return false;
    return demo
      ? (await result.text()).includes("<title>Udyamseva")
      : (await result.json()).info?.title === "Udyamseva";
  } catch {
    return false;
  }
}

// Windows releases the pipe automatically when the launcher exits. Hold it
// across Docker setup and Next startup, before either app port is listening.
async function acquireLauncher() {
  if (process.platform !== "win32") return true;
  const guard = createServer((socket) => socket.destroy());
  return new Promise((resolve, reject) => {
    guard.once("error", (error) => {
      if (error.code === "EADDRINUSE") resolve(false);
      else reject(error);
    });
    guard.listen("\\\\.\\pipe\\udyamseva-dev-" + webPort, () => {
      guard.unref();
      resolve(true);
    });
  });
}

async function portsAvailable() {
  if (await occupied(webPort)) {
    if (await isPortal()) {
      console.log("Udyamseva is already running at " + url);
    } else {
      console.error("Port %d is occupied. Check its owner before starting Udyamseva.", webPort);
      process.exitCode = 1;
    }
    return false;
  }
  if (!demo && (await occupied(apiPort))) {
    console.error("API port %d is occupied. Stop the previous API before starting.", apiPort);
    process.exitCode = 1;
    return false;
  }
  return true;
}

async function start() {
  if (local && (demo || process.env.LOCAL_STACK === "false" ||
      !process.env.POSTGRES_PASSWORD || process.env.S3_ENDPOINT !== "http://127.0.0.1:59000"))
    throw Error("--local requires the local Docker development stack.");
  if (!(await portsAvailable())) return;
  if (!(await acquireLauncher())) {
    console.log("Udyamseva is starting or already running at " + url);
    return;
  }
  if (
    !demo &&
    process.env.LOCAL_STACK !== "false" &&
    process.env.POSTGRES_PASSWORD &&
    process.env.S3_ENDPOINT === "http://127.0.0.1:59000"
  ) {
    if (process.env.NODE_ENV === "production")
      throw Error("Use a development environment for the local stack.");
    if (local)
      process.env.DATABASE_URL = localDatabaseUrl({
        POSTGRES_PASSWORD: process.env.POSTGRES_PASSWORD,
      });
    const { composeDatabaseUrl } = await import("./local.mjs");
    Object.assign(process.env, {
      REDIS_URL: "redis://127.0.0.1:56388/0",
      SMTP_URL: "smtp://127.0.0.1:51025",
      CLAM_HOST: "127.0.0.1",
      API_HOST: "127.0.0.1",
      API_ORIGIN: "http://127.0.0.1:" + apiPort,
      ORIGIN: url,
      IMPORT_REGISTRATIONS: "yes",
      ADMIN_EMAIL: "",
      PAYMENT_MODE: "demo",
      LOCAL_OTP_PREVIEW: process.env.LOCAL_OTP_PREVIEW ?? "1",
      RAZORPAY_ID: "",
      RAZORPAY_SECRET: "",
      RAZORPAY_WEBHOOK_SECRET: "",
    });
    if (composeDatabaseUrl) {
      process.env.DATABASE_URL = composeDatabaseUrl;
      await prepareLocalDatabase();
    } else {
      await ensurePrismaClient();
    }
  }
  if (!(await portsAvailable())) return;
  console.log("Starting Udyamseva at " + url);
  const { result } = concurrently(
    [
      {
        name: "web",
        command:
          (preview
            ? "next start --hostname localhost -p "
            : process.env.LOCAL_ADMIN_EMAIL
              ? "next dev --webpack --hostname localhost -p "
              : "next dev --webpack -p ") + webPort,
      },
      ...(demo
        ? []
        : [
            {
              name: "api",
              command: preview
                ? "tsx backend/server.ts"
                : "tsx watch backend/server.ts",
            },
            { name: "worker", command: "tsx backend/worker.ts" },
          ]),
    ],
    { killOthersOn: ["failure", "success"] },
  );
  await result.catch(() => {
    process.exitCode = 1;
  });
}

await start();
