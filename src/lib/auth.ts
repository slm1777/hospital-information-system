import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { logAction } from "@/lib/audit";
import { isAppRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { idleTimeoutMs, lockoutMs, maxFailedAttempts, sessionIsIdle } from "@/lib/session-policy";

const credentialsSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const authOptions: NextAuthOptions = {
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: idleTimeoutMs / 1000,
    updateAge: 60,
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) {
          return null;
        }

        const email = parsed.data.email.toLowerCase();
        const user = await prisma.user.findUnique({ where: { email } });

        if (!user || !isAppRole(user.role)) {
          await logAction({
            action: "LOGIN_FAILED",
            entity: "User",
            entityId: user?.id ?? "unknown",
            userId: user?.id,
            details: {
              reason: "unknown_account",
              email,
            },
          });
          return null;
        }

        if (!user.active) {
          await logAction({
            userId: user.id,
            action: "LOGIN_FAILED",
            entity: "User",
            entityId: user.id,
            details: { reason: "inactive" },
          });
          return null;
        }

        const now = new Date();
        if (user.lockedUntil && user.lockedUntil > now) {
          await logAction({
            userId: user.id,
            action: "LOGIN_FAILED",
            entity: "User",
            entityId: user.id,
            details: { reason: "locked" },
          });
          return null;
        }

        const passwordMatches = await bcrypt.compare(
          parsed.data.password,
          user.passwordHash,
        );
        if (!passwordMatches) {
          const attempts = user.failedAttempts + 1;
          await prisma.user.update({
            where: { id: user.id },
            data: {
              failedAttempts: attempts,
              lockedUntil: attempts >= maxFailedAttempts ? new Date(now.getTime() + lockoutMs) : null,
            },
          });
          await logAction({
            userId: user.id,
            action: "LOGIN_FAILED",
            entity: "User",
            entityId: user.id,
            details: { reason: attempts >= maxFailedAttempts ? "locked" : "invalid_password" },
          });
          return null;
        }

        if (user.failedAttempts > 0 || user.lockedUntil) {
          await prisma.user.update({
            where: { id: user.id },
            data: { failedAttempts: 0, lockedUntil: null },
          });
        }

        await logAction({
          userId: user.id,
          action: "LOGIN",
          entity: "User",
          entityId: user.id,
        });

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          departmentId: user.departmentId,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      const now = Date.now();
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.departmentId = user.departmentId;
        token.lastActivity = now;
        token.expired = false;
        return token;
      }
      const last = typeof token.lastActivity === "number" ? token.lastActivity : now;
      if (sessionIsIdle(last, now)) {
        token.expired = true;
        return token;
      }
      token.lastActivity = now;
      token.expired = false;
      return token;
    },
    async session({ session, token }) {
      if (token.expired || !token.id || !isAppRole(token.role) || !token.departmentId) {
        return session;
      }
      session.user = {
        id: token.id,
        name: token.name,
        email: token.email,
        role: token.role,
        departmentId: token.departmentId,
      };
      return session;
    },
  },
};
