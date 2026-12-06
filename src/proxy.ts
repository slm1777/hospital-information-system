import { getToken } from "next-auth/jwt";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  canAccessModule,
  isAppRole,
  moduleFromPath,
  safeCallbackUrl,
} from "@/lib/permissions";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/auth") || pathname.startsWith("/api/fhir")) {
    return NextResponse.next();
  }

  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });
  const role = isAppRole(token?.role) ? token.role : null;

  if (pathname === "/login") {
    if (role) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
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

  if (!role) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Access denied" }, { status: 401 });
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", safeCallbackUrl(pathname));
    return NextResponse.redirect(loginUrl);
  }

  const moduleName = moduleFromPath(pathname);
  if (moduleName && !canAccessModule(role, moduleName)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
    return NextResponse.redirect(new URL("/access-denied", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
