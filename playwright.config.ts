import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  use: { baseURL: "http://localhost:3108" },
  webServer:
    process.env.START_E2E_SERVERS === "1"
      ? [
          {
            command: "npm run api",
            url: "http://127.0.0.1:4108/api/health",
            timeout: 60000,
          },
          {
            command:
              "node node_modules/next/dist/bin/next start --hostname localhost -p 3118",
            url: "http://localhost:3118",
            timeout: 60000,
          },
        ]
      : undefined,
  workers: 1,
  timeout: 60000,
});
