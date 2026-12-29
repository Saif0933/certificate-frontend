import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const cli = "node_modules/prisma/build/index.js";

// Only the Compose database may be migrated and seeded automatically.
export function localDatabaseUrl({ DATABASE_URL, POSTGRES_PASSWORD }) {
  if (DATABASE_URL) {
    const url = URL.parse(DATABASE_URL);
    if (!url?.hostname || !["postgres:", "postgresql:"].includes(url.protocol))
      throw Error("Set DATABASE_URL to a valid PostgreSQL connection URL.");
    if (
      url.host !== "127.0.0.1:55438" ||
      url.pathname !== "/certify" ||
      url.username !== "postgres" ||
      url.search ||
      url.hash
    )
      return null;
  }
  if (!POSTGRES_PASSWORD) throw Error("Set POSTGRES_PASSWORD for local PostgreSQL.");
  return `postgresql://postgres:${encodeURIComponent(POSTGRES_PASSWORD)}@127.0.0.1:55438/certify`;
}

// Prisma formats its copy of the schema. Ignore alignment and blank lines,
// preserving quoted defaults, field boundaries and changes to annotations.
function normalizedSchema(file) {
  return readFileSync(file, "utf8")
    .split(/\r?\n/)
    .map((line) =>
      line
        .trim()
        .replace(/"(?:\\.|[^"\\])*"|[ \t]+/g, (part) =>
          part.startsWith('"') ? part : " ",
        ),
    )
    .filter(Boolean)
    .join("\n");
}

export async function clientIsCurrent(root = process.cwd()) {
  const client = join(root, "node_modules/.prisma/client");
  const {
    getBinaryTargetForCurrentPlatform,
    getNodeAPIName,
  } = require("@prisma/get-platform");
  const engine = getNodeAPIName(
    await getBinaryTargetForCurrentPlatform(),
    "fs",
  );
  const schema = normalizedSchema(join(root, "prisma/schema.prisma"));
  try {
    for (const file of [
      "default.js",
      "default.d.ts",
      "index.js",
      "index.d.ts",
      engine,
    ]) {
      if (!statSync(join(client, file)).size) return false;
    }
    if (normalizedSchema(join(client, "schema.prisma")) !== schema)
      return false;
    const generated = require(join(client, "default.js")).Prisma?.prismaVersion;
    return (
      generated?.client === require("@prisma/client/package.json").version &&
      generated.engine === require("@prisma/engines").enginesVersion
    );
  } catch (error) {
    if (
      ["ENOENT", "MODULE_NOT_FOUND"].includes(error.code) ||
      error instanceof SyntaxError
    )
      return false;
    throw error;
  }
}

export async function ensurePrismaClient() {
  if (await clientIsCurrent()) {
    console.log("Prisma Client is current. Skipping generation.");
  } else {
    const result = spawnSync(process.execPath, [cli, "generate"], {
      encoding: "utf8",
    });
    if (result.error) throw result.error;
    if (result.stdout) process.stdout.write(result.stdout);
    if (result.stderr) process.stderr.write(result.stderr);
    if (result.status !== 0) {
      if (
        process.platform === "win32" &&
        /EPERM|EBUSY/.test(result.stderr) &&
        result.stderr.includes("query_engine-windows.dll.node")
      ) {
        console.error(
          "Windows blocked the Prisma engine update. Stop this project's API, worker and preview with Ctrl+C, then retry. Check DLL users with tasklist /m query_engine-windows.dll.node.",
        );
      }
      process.exit(result.status || 1);
    }
  }
}

export async function prepareLocalDatabase() {
  await ensurePrismaClient();
  execFileSync(process.execPath, [cli, "migrate", "deploy"], {
    stdio: "inherit",
  });
  execFileSync(process.execPath, ["--import", "tsx", "prisma/seed.ts"], {
    stdio: "inherit",
  });
}
