import { config, env, check, random, db, serverless, isLoopback } from "./core";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import multer from "multer";
import net from "node:net";
const client = new S3Client({
  endpoint: env.S3_ENDPOINT,
  forcePathStyle: !!env.S3_ENDPOINT,
  region: env.AWS_REGION || "ap-south-1",
});
export const upload = multer({
  limits: { fileSize: Number(env.MAX_MB || 8) * 1048576, files: 1, fields: 5 },
}).single("file");
export function detect(b: Buffer) {
  if (b.subarray(0, 5).toString() === "%PDF-") return "application/pdf";
  if (b.subarray(0, 8).toString("hex") === "89504e470d0a1a0a")
    return "image/png";
  if (b.subarray(0, 3).toString("hex") === "ffd8ff") return "image/jpeg";
  return "";
}
export async function scan(
  file: Express.Multer.File | undefined,
  kind: string,
) {
  check(file, "Choose a file", 400);
  if (serverless)
    check(env.CLAM_HOST && !isLoopback(env.CLAM_HOST) && !isLoopback(env.S3_ENDPOINT),
      "File scanning and storage are unavailable.", 503);
  const type = detect(file.buffer);
  check(
    type &&
      type === file.mimetype &&
      (
        {
          "application/pdf": /\.pdf$/i,
          "image/png": /\.png$/i,
          "image/jpeg": /\.jpe?g$/i,
        } as Record<string, RegExp>
      )[type].test(file.originalname) &&
      (kind === "document" ||
        (kind === "image" && type.startsWith("image/")) ||
        (kind === "pdf" && type === "application/pdf")),
    "Unsupported file",
    400,
  );
  const clean = await new Promise<boolean>((resolve, reject) => {
    const s = net.connect(3310, config("CLAM_HOST"), () => {
      s.write("zINSTREAM\0");
      for (let i = 0; i < file.size; i += 65536) {
        const part = file.buffer.subarray(i, i + 65536),
          n = Buffer.alloc(4);
        n.writeUInt32BE(part.length);
        s.write(n);
        s.write(part);
      }
      s.write(Buffer.alloc(4));
    });
    let result = "";
    s.setTimeout(30000, () => s.destroy(Error("Scan timed out")));
    s.on("data", (b) => (result += b.toString()))
      .on("error", reject)
      .on("end", () => resolve(result === "stream: OK\0"));
  });
  check(clean, "File failed scanning", 400);
  return file;
}
export async function put(Body: Buffer, ContentType = "application/pdf") {
  const Key =
    random() +
    (ContentType === "application/pdf"
      ? ".pdf"
      : ContentType === "image/jpeg"
        ? ".jpg"
        : ".png");
  // A committed document or certificate removes this entry in its own transaction.
  await db.storageCleanup.create({
    data: { path: Key, dueAt: new Date(Date.now() + 3600000) },
  });
  await client.send(
    new PutObjectCommand({
      Bucket: config("S3_BUCKET"),
      Key,
      Body,
      ContentType,
      ServerSideEncryption: "AES256",
    }),
  );
  return Key;
}
export async function remove(Key: string) {
  await client.send(
    new DeleteObjectCommand({ Bucket: config("S3_BUCKET"), Key }),
  );
}
export function signed(Key: string, view = false) {
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: config("S3_BUCKET"),
      Key,
      ResponseContentDisposition:
        (view ? "inline" : "attachment") +
        (Key.endsWith(".pdf") ? "; filename=certificate.pdf" : ""),
    }),
    { expiresIn: 60 },
  );
}
