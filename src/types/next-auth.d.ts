import type { AppRole } from "@/lib/permissions";
import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      role: AppRole;
      departmentId: string;
    };
  }

  interface User {
    role: AppRole;
    departmentId: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: AppRole;
    departmentId?: string;
    lastActivity?: number;
    expired?: boolean;
  }
}
