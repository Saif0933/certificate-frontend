import "dotenv/config";
import { createServer } from "node:net";
import { concurrently } from "concurrently";

const webPort = 3108;
const url = "http://localhost:" + webPort;
const apiPort = Number(process.env.API_PORT || 4108);
const demo = process.env.NEXT_PUBLIC_STATIC_DEMO !== "false";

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
      : (await result.json()).info?.title === "CertifyOne";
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
  console.log("Starting CertifyOne at " + url);
  const { result } = concurrently(
    [
      { name: "web", command: "next dev --webpack -p " + webPort },
      ...(demo
        ? []
        : [
            { name: "api", command: "tsx watch api/server.ts" },
            { name: "worker", command: "tsx api/worker.ts" },
          ]),
    ],
    { killOthersOn: ["failure", "success"] },
  );
  await result.catch(() => {
    process.exitCode = 1;
  });
}
