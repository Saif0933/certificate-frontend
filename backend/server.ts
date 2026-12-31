import { app, endpoints, env } from "./core";
import "./auth";
import "./payments";
import "./payment-proof";
import "./registrations";
import "./certificates";
import "./management";
import "./contact";
import "./admin/records";
import { ZodError } from "zod";
import { ErrorRequestHandler } from "express";
app.get("/api/openapi.json", (_q, r) =>
  r.json({
    openapi: "3.0.3",
    info: { title: "Udyamseva", version: "1" },
    components: {
      securitySchemes: {
        guest: { type: "apiKey", in: "cookie", name: "portal_guest" },
        access: { type: "apiKey", in: "cookie", name: "access" },
        refresh: { type: "apiKey", in: "cookie", name: "refresh" },
      },
    },
    paths: endpoints,
  }),
);
const errors: ErrorRequestHandler = (e, _q, r, _next) => {
  if (r.headersSent) return _next(e);
  if (
    env.NODE_ENV === "test" &&
    !(e instanceof ZodError) &&
    !e.status &&
    !e.code
  )
    console.error(e.message);
  const z = e instanceof ZodError;
  const status = z
    ? 400
    : e.code === "P2002"
      ? 409
      : e.code === "P2025"
        ? 404
        : e.name === "MulterError"
          ? 400
          : e.status || 500;
  r.status(status).json({
    error: z
      ? e.issues.map((i) => i.path.join(".") + " " + i.message).join(", ")
      : e.publicMessage && (status < 500 || status === 503)
        ? e.message
        : status === 409
          ? "Record already exists or has changed"
          : status === 404
            ? "Record unavailable"
            : status >= 500
              ? "Service unavailable"
              : e.type
                ? "Invalid request"
                : e.message,
  });
};
app.use(errors);
export { app };
if (env.NODE_ENV !== "test" && env.VERCEL !== "1")
  app.listen(Number(env.API_PORT || 4108), env.API_HOST || "0.0.0.0");
