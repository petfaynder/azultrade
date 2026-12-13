import { NextResponse, type NextRequest } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/db";
import {
  ADMIN_SESSION_COOKIE,
  hashAdminPassword,
  signAdminSession,
  verifyAdminPassword,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/security";

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`login:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many login attempts. Retry in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const { email, password } = await request.json();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPassword = String(password || "");

    if (!cleanEmail || !cleanPassword) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    let userId = "bootstrap-super-admin";
    let userName = "Azul Super Admin";
    let userRole: "SUPER_ADMIN" | "EXPORT_MANAGER" | "SEO_EDITOR" = "SUPER_ADMIN";
    let authenticated = false;

    if (isDatabaseConfigured()) {
      try {
        let user = await prisma.adminUser.findUnique({ where: { email: cleanEmail } });
        const adminCount = await prisma.adminUser.count();

        // Auto-bootstrap initial admin on very first login if table is empty
        if (!user && adminCount === 0) {
          const initEmail = (process.env.ADMIN_INITIAL_EMAIL || "admin@azulglobaltrade.com")
            .trim()
            .toLowerCase();
          const initPass = process.env.ADMIN_INITIAL_PASSWORD || "ChangeMe_Azul2026!";
          if (cleanEmail === initEmail && cleanPassword === initPass) {
            user = await prisma.adminUser.create({
              data: {
                email: initEmail,
                name: "Azul Super Admin",
                passwordHash: await hashAdminPassword(initPass),
                role: "SUPER_ADMIN",
                isActive: true,
              },
            });
          }
        }

        if (user && user.isActive && (await verifyAdminPassword(cleanPassword, user.passwordHash))) {
          authenticated = true;
          userId = user.id;
          userName = user.name;
          userRole = user.role;
          await prisma.adminUser
            .update({
              where: { id: user.id },
              data: { lastLoginAt: new Date(), lastLoginIp: ip.slice(0, 60) },
            })
            .catch(() => {});
        }
      } catch {
        // Fallback check against env bootstrap credentials if DB not yet migrated
      }
    }

    if (!authenticated) {
      const initEmail = (process.env.ADMIN_INITIAL_EMAIL || "admin@azulglobaltrade.com")
        .trim()
        .toLowerCase();
      const initPass = process.env.ADMIN_INITIAL_PASSWORD || "ChangeMe_Azul2026!";
      if (cleanEmail === initEmail && cleanPassword === initPass) {
        authenticated = true;
      }
    }

    if (!authenticated) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const token = await signAdminSession({
      userId,
      email: cleanEmail,
      name: userName,
      role: userRole,
    });

    const response = NextResponse.json({
      ok: true,
      user: { email: cleanEmail, name: userName, role: userRole },
    });

    response.cookies.set({
      name: ADMIN_SESSION_COOKIE,
      value: token,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return response;
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Authentication failed." },
      { status: 500 }
    );
  }
}
