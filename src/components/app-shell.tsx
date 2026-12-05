import type { ReactNode } from "react";
import { AppFrame } from "@/components/app-frame";
import {
  canAccessModule,
  hospitalName,
  navigationForRole,
  roleLabels,
  type AppRole,
} from "@/lib/permissions";

export function AppShell({
  name,
  role,
  children,
}: {
  name: string;
  role: AppRole;
  children: ReactNode;
}) {
  return (
    <AppFrame
      hospitalName={hospitalName}
      userName={name}
      roleLabel={roleLabels[role]}
      sections={navigationForRole(role)}
      canSearchPatients={canAccessModule(role, "patients")}
    >
      {children}
    </AppFrame>
  );
}
