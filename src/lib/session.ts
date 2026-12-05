import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import {
  canAccessModule,
  isAppRole,
  type AppModule,
} from "@/lib/permissions";

export async function getCurrentUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user || !isAppRole(session.user.role)) {
    return null;
  }
  return session.user;
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requireModule(module: AppModule) {
  const user = await requireUser();
  if (!canAccessModule(user.role, module)) {
    redirect("/access-denied");
  }
  return user;
}
