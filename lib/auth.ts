import { createHmac, timingSafeEqual } from "node:crypto";

export type StaffRole = "vendor" | "admin";
export type StaffSession = { role: StaffRole; expiresAt: number };

export const staffCookieName = "morrow_staff";

const sessionLifetimeSeconds = 60 * 60 * 12;

export class AuthConfigurationError extends Error {}

function safeEqual(left: string, right: string): boolean {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);
  return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
}

function getSecret(): string | undefined {
  const secret = process.env.AUTH_SECRET;
  return secret && secret.length >= 32 ? secret : undefined;
}

export function authenticateStaff(
  role: StaffRole,
  username: string,
  password: string,
): boolean {
  const expectedUsername =
    role === "admin" ? process.env.ADMIN_USERNAME : process.env.VENDOR_USERNAME;
  const expectedPassword =
    role === "admin" ? process.env.ADMIN_PASSWORD : process.env.VENDOR_PASSWORD;
  const secret = getSecret();
  if (!expectedUsername || !expectedPassword || !secret) {
    throw new AuthConfigurationError(
      "Staff login is not configured. Set the staff credentials and AUTH_SECRET in .env.local, then restart the server.",
    );
  }

  return safeEqual(username, expectedUsername) && safeEqual(password, expectedPassword);
}

function sign(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("base64url");
}

export function createStaffToken(role: StaffRole): string {
  const secret = getSecret();
  if (!secret) {
    throw new AuthConfigurationError(
      "AUTH_SECRET must be set to at least 32 characters in .env.local.",
    );
  }
  const payload = Buffer.from(
    JSON.stringify({ role, expiresAt: Date.now() + sessionLifetimeSeconds * 1000 }),
  ).toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

export function readStaffToken(token?: string): StaffSession | undefined {
  const secret = getSecret();
  if (!token || !secret) return undefined;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return undefined;
  const expectedSignature = sign(payload, secret);
  if (!safeEqual(signature, expectedSignature)) return undefined;

  try {
    const session = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as Partial<StaffSession>;
    if (
      (session.role !== "vendor" && session.role !== "admin") ||
      !Number.isSafeInteger(session.expiresAt) ||
      (session.expiresAt ?? 0) <= Date.now()
    ) {
      return undefined;
    }
    return { role: session.role, expiresAt: session.expiresAt! };
  } catch {
    return undefined;
  }
}

export function staffSessionFromRequest(request: Request): StaffSession | undefined {
  const cookies = request.headers.get("cookie")?.split(";") ?? [];
  const staffCookie = cookies
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${staffCookieName}=`));
  return readStaffToken(staffCookie?.slice(staffCookieName.length + 1));
}

export function staffSessionCookie(token: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${staffCookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${sessionLifetimeSeconds}${secure}`;
}

export function clearStaffSessionCookie(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${staffCookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}
