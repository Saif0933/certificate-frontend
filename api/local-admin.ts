// Only the local Docker development stack can use a password-only admin.
export function localAdminEmail(env: NodeJS.ProcessEnv) {
  if (
    env.NODE_ENV === "production" ||
    env.LOCAL_STACK === "false" ||
    env.PAYMENT_MODE !== "demo" ||
    env.API_HOST !== "127.0.0.1" ||
    env.ORIGIN !== "http://localhost:3108" ||
    !env.DATABASE_URL ||
    !env.LOCAL_ADMIN_EMAIL
  )
    return null;
  const url = new URL(env.DATABASE_URL);
  if (
    url.protocol !== "postgresql:" ||
    url.host !== "127.0.0.1:55438" ||
    url.pathname !== "/certify" ||
    url.search
  )
    return null;
  return env.LOCAL_ADMIN_EMAIL.trim().toLowerCase() || null;
}
