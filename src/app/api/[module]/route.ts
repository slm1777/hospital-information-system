import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  canAccessModule,
  isAppModule,
  isAppRole,
} from "@/lib/permissions";

export async function GET(
  _request: Request,
  context: { params: Promise<{ module: string }> },
) {
  const { module: moduleName } = await context.params;
  if (!isAppModule(moduleName)) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const session = await getServerSession(authOptions);
  if (!session?.user || !isAppRole(session.user.role)) {
    return Response.json({ error: "Access denied" }, { status: 401 });
  }

  if (!canAccessModule(session.user.role, moduleName)) {
    return Response.json({ error: "Access denied" }, { status: 403 });
  }

  return Response.json({
    module: moduleName,
    status: "not implemented",
  });
}
