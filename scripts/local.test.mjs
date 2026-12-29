import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { spawnSync } from "node:child_process";
import { localDatabaseUrl } from "./local-database.mjs";

vi.mock("node:child_process", () => ({
  spawnSync: vi.fn(),
  execFileSync: vi.fn(),
}));
vi.mock("dotenv", () => ({ default: { config: vi.fn() } }));
vi.mock("@aws-sdk/client-s3", () => ({
  S3Client: class {
    async send() {}
  },
  HeadBucketCommand: class {},
  CreateBucketCommand: class {},
}));

const neon = "postgresql://user:pass@db.neon.tech/db?sslmode=require";

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("S3_ENDPOINT", "http://127.0.0.1:59000");
  vi.stubEnv("POSTGRES_PASSWORD", "a:b");
  vi.stubEnv("DATABASE_URL", neon);
  vi.mocked(spawnSync).mockReset().mockReturnValue({ status: 0 });
});

afterEach(() => vi.unstubAllEnvs());

test("Neon keeps its URL and starts only supporting services", async () => {
  const { composeDatabaseUrl } = await import("./local.mjs");
  expect(composeDatabaseUrl).toBeNull();
  expect(process.env.DATABASE_URL).toBe(neon);
  expect(spawnSync.mock.lastCall[1].slice(-6)).toEqual([
    "up",
    "-d",
    "redis",
    "mail",
    "scan",
    "storage",
  ]);
});

test("the generated local URL still starts the full Compose stack", async () => {
  const local = "postgresql://postgres:a%3Ab@127.0.0.1:55438/certify";
  vi.stubEnv("DATABASE_URL", local);
  const { composeDatabaseUrl } = await import("./local.mjs");
  expect(composeDatabaseUrl).toBe(local);
  expect(spawnSync.mock.lastCall[1].slice(-2)).toEqual(["up", "-d"]);
});

test("invalid or custom URLs never select automatic local migrations", () => {
  expect(() => localDatabaseUrl({ DATABASE_URL: "bad-url" })).toThrow(
    /DATABASE_URL/,
  );
  expect(
    localDatabaseUrl({
      DATABASE_URL: "postgres://postgres@127.0.0.1:55438/other",
    }),
  ).toBeNull();
});

test.runIf(process.platform === "win32")(
  "a missing engine pipe starts Docker Desktop before Compose",
  async () => {
    spawnSync.mockReturnValueOnce({
      status: 1,
      stderr:
        "open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified.",
    });
    await import("./local.mjs");
    expect(spawnSync.mock.calls.map(([, args]) => args[0])).toEqual([
      "version",
      "desktop",
      "compose",
    ]);
    expect(spawnSync.mock.calls[1][1][1]).toBe("start");
  },
);
