import "server-only";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

export const ADMIN_SESSION_COOKIE = "azul_admin_session";

export type AdminRoleType = "SUPER_ADMIN" | "EXPORT_MANAGER" | "SEO_EDITOR";

export interface AdminSessionPayload {
  userId: string;
  email: string;
  name: string;
  role: AdminRoleType;
}

export function getJwtSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET?.trim();
  const isProdRuntime =
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build";

  if (isProdRuntime) {
    if (
      !secret ||
      secret.length < 32 ||
      secret === "azul-global-trade-change-this-min-32-character-secret-key"
    ) {
      throw new Error(
        "[SECURITY] JWT_SECRET must be set to a strong 32+ character secret in production."
      );
    }
    return new TextEncoder().encode(secret);
  }

  return new TextEncoder().encode(
    secret || "azul-dev-local-jwt-secret-key-minimum-32-characters-long"
  );
}

export async function hashAdminPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function verifyAdminPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function signAdminSession(payload: AdminSessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecretKey());
}

export async function verifyAdminSessionToken(token: string): Promise<AdminSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey());
    if (!payload.userId || !payload.email || !payload.role) return null;
    return {
      userId: String(payload.userId),
      email: String(payload.email),
      name: String(payload.name || "Admin"),
      role: payload.role as AdminRoleType,
    };
  } catch {
    return null;
  }
}

export async function getCurrentAdminSession(): Promise<AdminSessionPayload | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
    if (!token) return null;
    return verifyAdminSessionToken(token);
  } catch {
    return null;
  }
}

/**
 * Mandatory server-side auth guard for every /api/admin/* and mutation endpoint.
 * Also supports CRON_SECRET Bearer token when `allowCron` is true.
 */
export async function requireAdminApiAuth(
  request?: NextRequest | Request,
  options?: { allowCron?: boolean }
): Promise<{ ok: true; session: AdminSessionPayload | null; isCron: boolean } | { ok: false; response: NextResponse }> {
  if (options?.allowCron && request) {
    const authHeader = request.headers.get("authorization") || "";
    const cronSecret = (process.env.CRON_SECRET || "").trim();
    if (cronSecret.length >= 16 && authHeader === `Bearer ${cronSecret}`) {
      return { ok: true, session: null, isCron: true };
    }
  }

  const session = await getCurrentAdminSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unauthorized: Admin authentication required." },
        { status: 401 }
      ),
    };
  }

  return { ok: true, session, isCron: false };
}
