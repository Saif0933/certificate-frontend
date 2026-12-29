import type { NextApiRequest, NextApiResponse } from "next";

// Express owns the request stream, including multipart data and signed webhooks.
export const config = { api: { bodyParser: false, externalResolver: true } };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (
    process.env.VERCEL !== "1" ||
    process.env.VERCEL_ENV !== "production" ||
    process.env.API_ORIGIN ||
    process.env.NEXT_PUBLIC_STATIC_DEMO === "true"
  ) {
    return res.status(404).end();
  }
  const { app } = await import("../../backend/server");
  app(req, res);
}
