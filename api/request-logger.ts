import type { RequestHandler } from "express";
import pino from "pino-http";

export function requestLogger(mode: string | undefined): RequestHandler {
  if (mode === "production" || mode === "test") {
    return pino({
      enabled: mode !== "test",
      serializers: {
        req: (r) => ({ method: r.method, id: r.id }),
        res: (r) => ({ status: r.statusCode }),
      },
      customLogLevel: (_req, res, error) => {
        if (error || res.statusCode >= 500) return "error";
        return res.statusCode >= 400 ? "warn" : "info";
      },
    });
  }

  return (req, res, next) => {
    const start = Date.now();
    // Only print Express route patterns. URLs can contain private IDs or tokens.
    const route = () => req.route?.path ?? "(unmatched route)";
    res.once("error", () => {
      console.error(`ERROR ${req.method} ${route()} - response failed`);
    });
    res.once("finish", () => {
      const status = res.statusCode;
      if (status < 400) return;
      if (
        status === 401 &&
        (route() === "/api/auth/refresh" ||
          (req.method === "GET" &&
            (route() === "/api/me" || !req.cookies?.access)))
      )
        return;

      const line = `${status} ${req.method} ${route()} (${Date.now() - start}ms)`;
      if (status >= 500) console.error("ERROR " + line);
      else console.warn("WARN " + line);
    });
    next();
  };
}
