import { randomInt } from "node:crypto";
import { check, digest, env, origin, paymentMode, redis } from "./core";

// Enable only in a local sandbox. Never expose account tokens or authenticator secrets.
export const localOtp =
  env.LOCAL_OTP_PREVIEW === "1" &&
  env.NODE_ENV !== "production" &&
  paymentMode === "demo" &&
  env.API_HOST === "127.0.0.1" &&
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) &&
  env.SMTP_URL === "smtp://127.0.0.1:51025" &&
  new URL(env.DATABASE_URL!).host === "127.0.0.1:55438";

const key = (userId: string) => "local-otp:signup:" + userId;
export async function createLocalOtp(userId: string) {
  check(localOtp && redis, "Local OTP preview is disabled.", 404);
  const code = String(randomInt(100000, 1000000));
  await redis.set(key(userId), digest(code), "EX", 300);
  console.log(`[Local demo] Signup OTP: ${code}`);
  return code;
}

export async function consumeLocalOtp(userId: string, value: unknown) {
  check(localOtp && redis, "Local OTP preview is disabled.", 404);
  check(
    typeof value === "string" && /^\d{6}$/.test(value),
    "Enter the six-digit OTP.",
    400,
  );
  const used = await redis.eval(
    "if redis.call('GET',KEYS[1]) == ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0",
    1,
    key(userId),
    digest(value),
  );
  check(used === 1, "Incorrect or expired OTP. Request a new code.", 400);
}
