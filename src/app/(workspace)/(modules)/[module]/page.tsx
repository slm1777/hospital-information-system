import { notFound, redirect } from "next/navigation";
import { ComingSoon } from "@/components/coming-soon";
import { moduleLabels, resolveModule } from "@/lib/permissions";
import { requireModule } from "@/lib/session";

const legacyRedirects: Record<string, string> = {
  lis: "/laboratory",
  ris: "/radiology",
  scheduling: "/appointments",
  users: "/admin",
};

export default async function ModulePage({
  params,
}: {
  params: Promise<{ module: string }>;
}) {
  const { module: moduleName } = await params;
  const destination = legacyRedirects[moduleName];
  if (destination) {
    redirect(destination);
  }

  const resolved = resolveModule(moduleName);
  if (!resolved || resolved === "admin") {
    notFound();
  }

  await requireModule(resolved);

  return <ComingSoon title={moduleLabels[resolved]} />;
}
