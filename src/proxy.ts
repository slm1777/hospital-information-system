import { encode, getToken, type JWT } from "next-auth/jwt";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  canAccessModule,
  isAppRole,
  moduleFromPath,
  safeCallbackUrl,
} from "@/lib/permissions";
import { idleTimeoutMs, sessionIsIdle } from "@/lib/session-policy";

function sessionCookie(request: NextRequest) {
  const secure = request.nextUrl.protocol === "https:";
  return {
    secure,
    name: secure ? "__Secure-next-auth.session-token" : "next-auth.session-token",
  };
}

function clearSession(response: NextResponse, request: NextRequest) {
  const cookie = sessionCookie(request);
  response.cookies.set(cookie.name, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: cookie.secure,
    maxAge: 0,
  });
  return response;
}

async function slideSession(response: NextResponse, request: NextRequest, token: JWT) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) {
    return response;
  }
  const cookie = sessionCookie(request);
  const encoded = await encode({
    token: {
      id: token.id,
      role: token.role,
      departmentId: token.departmentId,
      name: token.name,
      email: token.email,
      sub: token.sub,
      lastActivity: Date.now(),
    },
    secret,
    maxAge: idleTimeoutMs / 1000,
  });
  response.cookies.set(cookie.name, encoded, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: cookie.secure,
    maxAge: idleTimeoutMs / 1000,
  });
  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/auth") || pathname.startsWith("/api/fhir")) {
    return NextResponse.next();
  }

  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });
  const lastActivity = typeof token?.lastActivity === "number" ? token.lastActivity : null;
  const idle = token && lastActivity !== null && sessionIsIdle(lastActivity, Date.now());
  const role = !idle && isAppRole(token?.role) ? token.role : null;

  if (pathname === "/login") {
    if (role && token) {
      return slideSession(NextResponse.redirect(new URL("/", request.url)), request, token);
    }
    const response = NextResponse.next();
    return idle ? clearSession(response, request) : response;
  }

  if (pathname === "/access-denied") {
    return NextResponse.next();
  }

  const legacyRedirects: Record<string, string> = {
    "/lis": "/laboratory",
    "/ris": "/radiology",
    "/scheduling": "/appointments",
    "/users": "/admin",
  };
  if (!pathname.startsWith("/api/") && legacyRedirects[pathname]) {
    return NextResponse.redirect(new URL(legacyRedirects[pathname], request.url));
  }

  if (!role || !token) {
    const response = pathname.startsWith("/api/")
      ? NextResponse.json({ error: "Access denied" }, { status: 401 })
      : NextResponse.redirect(signedOutLogin(request, pathname));
    return idle ? clearSession(response, request) : response;
  }

  const moduleName = moduleFromPath(pathname);
  if (moduleName && !canAccessModule(role, moduleName)) {
    const response = pathname.startsWith("/api/")
      ? NextResponse.json({ error: "Access denied" }, { status: 403 })
      : NextResponse.redirect(new URL("/access-denied", request.url));
    return slideSession(response, request, token);
  }

  return slideSession(NextResponse.next(), request, token);
}

function signedOutLogin(request: NextRequest, pathname: string) {
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("callbackUrl", safeCallbackUrl(pathname));
  return loginUrl;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
