import "server-only";
import { createHmac, timingSafeEqual, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { getEnv } from "./env";
import { AppError } from "./errors";
const cookieName = "getpack_session";
const sign = (v: string, secret: string) =>
  createHmac("sha256", secret).update(v).digest("base64url");
export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export async function isOperator() {
  const env = getEnv();
  if (env.APP_READ_ONLY === "true" || !env.SESSION_SECRET) return false;
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return false;
  const [expires, nonce, signature] = token.split(".");
  return (
    !!signature &&
    Number(expires) > Date.now() &&
    safeEqual(signature, sign(`${expires}.${nonce}`, env.SESSION_SECRET))
  );
}
export function checkOrigin(request: Request) {
  if (request.headers.get("origin") !== new URL(getEnv().APP_ORIGIN).origin)
    throw new AppError(403, "INVALID_ORIGIN", "This request is not allowed.");
}
export async function requireOperator(request: Request) {
  checkOrigin(request);
  if (!(await isOperator()))
    throw new AppError(403, "READ_ONLY", "Sign in as an operator to make changes.");
}
export async function setSession() {
  const env = getEnv();
  const body = `${Date.now() + 8 * 60 * 60 * 1000}.${randomBytes(24).toString("base64url")}`;
  (await cookies()).set(cookieName, `${body}.${sign(body, env.SESSION_SECRET!)}`, {
    httpOnly: true,
    secure: new URL(env.APP_ORIGIN).protocol === "https:",
    sameSite: "strict",
    path: "/",
    maxAge: 8 * 60 * 60,
  });
}
export async function clearSession() {
  (await cookies()).delete(cookieName);
}
