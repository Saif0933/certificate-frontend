import { PrismaClient } from "@prisma/client";

// Give a sleeping Neon endpoint time to start for one-off CLI commands.
export function maintenanceClient() {
  const url = URL.parse(process.env.DATABASE_URL ?? "");
  if (url?.hostname.endsWith(".neon.tech") && !url.searchParams.has("connect_timeout")) {
    url.searchParams.set("connect_timeout", "30");
    return new PrismaClient({ datasourceUrl: url.href });
  }
  return new PrismaClient();
}
