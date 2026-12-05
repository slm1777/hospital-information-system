import { Suspense, type ReactNode } from "react";
import { CriticalResultAlert } from "@/app/(workspace)/(modules)/laboratory/alerts";
import { RadiologyReportAlert } from "@/app/(workspace)/(modules)/radiology/alerts";
import { AppShell } from "@/components/app-shell";
import { requireUser } from "@/lib/session";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <WorkspaceFrame>{children}</WorkspaceFrame>
    </Suspense>
  );
}

async function WorkspaceFrame({ children }: { children: ReactNode }) {
  const user = await requireUser();

  return (
    <AppShell
      name={user.name ?? user.email ?? "User"}
      role={user.role}
      alerts={
        <>
          <CriticalResultAlert userId={user.id} />
          <RadiologyReportAlert userId={user.id} />
        </>
      }
    >
      {children}
    </AppShell>
  );
}
