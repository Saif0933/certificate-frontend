import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { localDatabaseUrl } from "./local-database.mjs";
import {
  S3Client,
  CreateBucketCommand,
  HeadBucketCommand,
} from "@aws-sdk/client-s3";
import dotenv from "dotenv";
if (process.argv.includes("--init")) {
  const password = randomBytes(24).toString("hex");
  writeFileSync(
    ".env",
    `POSTGRES_PASSWORD=${password}
DATABASE_URL=postgresql://postgres:${password}@127.0.0.1:55438/certify
REDIS_URL=redis://127.0.0.1:56388
JWT_SECRET=${randomBytes(48).toString("hex")}
MFA_KEY=${randomBytes(32).toString("hex")}
ORIGIN=http://localhost:3108
AWS_ACCESS_KEY_ID=${randomBytes(10).toString("hex")}
AWS_SECRET_ACCESS_KEY=${randomBytes(32).toString("hex")}
AWS_REGION=us-east-1
RUSTFS_SSE_S3_MASTER_KEY=${randomBytes(32).toString("base64")}
S3_BUCKET=certify
S3_ENDPOINT=http://127.0.0.1:59000
CLAM_HOST=127.0.0.1
SMTP_URL=smtp://127.0.0.1:51025
MAIL_FROM=portal@example.test
`,
    { flag: "wx", mode: 0o600 },
  );
}
dotenv.config({ quiet: true });
if (process.env.S3_ENDPOINT !== "http://127.0.0.1:59000")
  throw Error("Local RustFS only");
export const composeDatabaseUrl = localDatabaseUrl(process.env);
console.log(
  composeDatabaseUrl
    ? "Preparing local PostgreSQL and supporting Docker services."
    : "Using configured DATABASE_URL without migrations or seeding. Starting Redis, Mailpit, ClamAV and RustFS.",
);

function docker(args, errorMessage) {
  const result = spawnSync("docker", args, { stdio: "inherit" });
  if (result.status !== 0) {
    console.error(
      result.error?.code === "ENOENT"
        ? "Install Docker Desktop to run local services."
        : errorMessage,
    );
    process.exit(result.status || 1);
  }
}

if (process.platform === "win32") {
  const engine = spawnSync(
    "docker",
    ["version", "--format", "{{.Server.Version}}"],
    {
      encoding: "utf8",
    },
  );
  if (
    engine.status !== 0 &&
    /pipe[\\/]+docker(?:DesktopLinuxEngine|_engine)\b/i.test(engine.stderr)
  ) {
    console.log("Starting Docker Desktop for local services...");
    docker(
      ["desktop", "start", "--timeout", "120"],
      "Open Docker Desktop, wait for the Linux engine to start, then retry.",
    );
  }
}
docker(
  [
    "compose",
    "-f",
    "compose.yaml",
    "-f",
    "compose.local.yaml",
    "up",
    "-d",
    ...(composeDatabaseUrl ? [] : ["redis", "mail", "scan", "storage"]),
  ],
  "Could not start local services. Check Docker Compose and the Docker engine, then retry.",
);
const client = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  forcePathStyle: true,
});
const Bucket = process.env.S3_BUCKET;
for (let i = 0; i < 30; i++) {
  try {
    await client.send(new HeadBucketCommand({ Bucket }));
    break;
  } catch (error) {
    if (error.$metadata?.httpStatusCode === 404) {
      await client.send(new CreateBucketCommand({ Bucket }));
      break;
    }
    if (i === 29) throw error;
    await new Promise((r) => setTimeout(r, 2000));
  }
}
