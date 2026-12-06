import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { authOptions } from "@/lib/auth";
import { allowLoginAttempt } from "@/lib/rate-limit";

const handler = NextAuth(authOptions);

export { handler as GET };

export async function POST(request: NextRequest, context: { params: Promise<{ nextauth: string[] }> }) {
  const url = new URL(request.url);
  if (url.pathname.endsWith("/callback/credentials")) {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (!allowLoginAttempt(ip)) {
      return NextResponse.json({ error: "Too many sign-in attempts. Wait a minute." }, { status: 429 });
    }
  }
  return handler(request, context);
}
