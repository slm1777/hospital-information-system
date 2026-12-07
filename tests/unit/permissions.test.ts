import { describe, expect, it } from "vitest";
import {
  canAccessModule,
  canEditPatients,
  moduleFromPath,
  navigationForRole,
  resolveModule,
  roles,
  safeCallbackUrl,
} from "@/lib/permissions";

describe("permissions", () => {
  it("lets a doctor open the chart and keeps billing and admin closed", () => {
    expect(canAccessModule("DOCTOR", "patients")).toBe(true);
    expect(canAccessModule("DOCTOR", "emr")).toBe(true);
    expect(canAccessModule("DOCTOR", "laboratory")).toBe(true);
    expect(canAccessModule("DOCTOR", "billing")).toBe(false);
    expect(canAccessModule("DOCTOR", "admin")).toBe(false);
    expect(canEditPatients("DOCTOR")).toBe(true);
  });

  it("limits the laboratory, billing, and HR roles to their modules", () => {
    expect(canAccessModule("LAB_TECH", "laboratory")).toBe(true);
    expect(canAccessModule("LAB_TECH", "emr")).toBe(false);
    expect(canEditPatients("LAB_TECH")).toBe(false);
    expect(canAccessModule("PATHOLOGIST", "laboratory")).toBe(true);
    expect(canAccessModule("PATHOLOGIST", "patients")).toBe(false);
    expect(canAccessModule("ACCOUNTANT", "billing")).toBe(true);
    expect(canAccessModule("ACCOUNTANT", "patients")).toBe(false);
    expect(canAccessModule("HR_OFFICER", "hr")).toBe(true);
    expect(canAccessModule("INVENTORY_MANAGER", "inventory")).toBe(true);
    expect(canAccessModule("RECEPTIONIST", "appointments")).toBe(true);
    expect(canAccessModule("NURSE", "pharmacy")).toBe(true);
    expect(canAccessModule("RADIOLOGIST", "pacs")).toBe(true);
    expect(canAccessModule("PHARMACIST", "pharmacy")).toBe(true);
  });

  it("opens reports to every role and admin to the administrator only", () => {
    for (const role of roles) {
      expect(canAccessModule(role, "reports")).toBe(true);
      expect(canAccessModule(role, "admin")).toBe(role === "ADMIN");
    }
  });

  it("builds the sidebar from the role and resolves routes, including old names", () => {
    const accountant = navigationForRole("ACCOUNTANT").flatMap((section) => section.items.map((item) => item.module));
    expect(accountant).toContain("billing");
    expect(accountant).toContain("reports");
    expect(accountant).not.toContain("patients");

    expect(moduleFromPath("/laboratory")).toBe("laboratory");
    expect(moduleFromPath("/api/billing/export")).toBe("billing");
    expect(moduleFromPath("/")).toBeNull();
    expect(resolveModule("lis")).toBe("laboratory");
    expect(resolveModule("ris")).toBe("radiology");
    expect(resolveModule("scheduling")).toBe("appointments");
    expect(resolveModule("unknown")).toBeNull();
  });

  it("keeps the post-login redirect inside the app", () => {
    expect(safeCallbackUrl("/patients")).toBe("/patients");
    expect(safeCallbackUrl(null)).toBe("/");
    expect(safeCallbackUrl("//evil.example")).toBe("/");
    expect(safeCallbackUrl("/login")).toBe("/");
    expect(safeCallbackUrl("/access-denied")).toBe("/");
    expect(safeCallbackUrl("https://example.com")).toBe("/");
  });
});
