export const hospitalName = "Teaching Hospital";

export const roles = [
  "ADMIN",
  "DOCTOR",
  "NURSE",
  "LAB_TECH",
  "PATHOLOGIST",
  "RADIOLOGIST",
  "PHARMACIST",
  "RECEPTIONIST",
  "ACCOUNTANT",
  "HR_OFFICER",
  "INVENTORY_MANAGER",
] as const;

export type AppRole = (typeof roles)[number];

export const roleLabels: Record<AppRole, string> = {
  ADMIN: "Admin",
  DOCTOR: "Doctor",
  NURSE: "Nurse",
  LAB_TECH: "Lab technician",
  PATHOLOGIST: "Pathologist",
  RADIOLOGIST: "Radiologist",
  PHARMACIST: "Pharmacist",
  RECEPTIONIST: "Receptionist",
  ACCOUNTANT: "Accountant",
  HR_OFFICER: "HR officer",
  INVENTORY_MANAGER: "Inventory manager",
};

export const modules = [
  "patients",
  "emr",
  "appointments",
  "admissions",
  "orders",
  "laboratory",
  "radiology",
  "pacs",
  "cdss",
  "pharmacy",
  "billing",
  "inventory",
  "hr",
  "reports",
  "public-health",
  "admin",
] as const;

export type AppModule = (typeof modules)[number];

export const moduleLabels: Record<AppModule, string> = {
  patients: "Patients",
  emr: "EMR",
  appointments: "Appointments",
  admissions: "Admissions & Beds",
  orders: "Orders",
  laboratory: "Laboratory",
  radiology: "Radiology",
  pacs: "PACS",
  cdss: "CDSS",
  pharmacy: "Pharmacy",
  billing: "Billing",
  inventory: "Inventory",
  hr: "HR",
  reports: "Reports",
  "public-health": "Public health",
  admin: "Admin",
};

export const modulePermissions: Record<AppModule, readonly AppRole[]> = {
  patients: [
    "ADMIN",
    "DOCTOR",
    "NURSE",
    "RECEPTIONIST",
    "LAB_TECH",
    "RADIOLOGIST",
    "PHARMACIST",
  ],
  emr: ["ADMIN", "DOCTOR", "NURSE"],
  appointments: ["ADMIN", "RECEPTIONIST", "DOCTOR", "NURSE"],
  admissions: ["ADMIN", "RECEPTIONIST", "DOCTOR", "NURSE"],
  orders: ["ADMIN", "DOCTOR", "NURSE"],
  laboratory: ["ADMIN", "DOCTOR", "LAB_TECH", "PATHOLOGIST"],
  radiology: ["ADMIN", "DOCTOR", "RADIOLOGIST"],
  pacs: ["ADMIN", "DOCTOR", "RADIOLOGIST"],
  cdss: ["ADMIN", "DOCTOR", "NURSE"],
  pharmacy: ["ADMIN", "DOCTOR", "PHARMACIST", "NURSE"],
  billing: ["ADMIN", "ACCOUNTANT"],
  inventory: ["ADMIN", "INVENTORY_MANAGER"],
  hr: ["ADMIN", "HR_OFFICER"],
  reports: [...roles],
  "public-health": ["ADMIN", "DOCTOR", "NURSE"],
  admin: ["ADMIN"],
};

export type NavItem = {
  module: AppModule;
  label: string;
  href: string;
};

export const navigation: { label: string; items: NavItem[] }[] = [
  {
    label: "Medical",
    items: [
      { module: "patients", label: "Patients", href: "/patients" },
      { module: "emr", label: "EMR", href: "/emr" },
      { module: "appointments", label: "Appointments", href: "/appointments" },
      { module: "admissions", label: "Admissions & Beds", href: "/admissions" },
      { module: "orders", label: "Orders", href: "/orders" },
      { module: "laboratory", label: "Laboratory", href: "/laboratory" },
      { module: "radiology", label: "Radiology", href: "/radiology" },
      { module: "pacs", label: "PACS", href: "/pacs" },
      { module: "cdss", label: "CDSS", href: "/cdss" },
      { module: "pharmacy", label: "Pharmacy", href: "/pharmacy" },
      { module: "public-health", label: "Public health", href: "/public-health" },
    ],
  },
  {
    label: "Administrative",
    items: [
      { module: "billing", label: "Billing", href: "/billing" },
      { module: "inventory", label: "Inventory", href: "/inventory" },
      { module: "hr", label: "HR", href: "/hr" },
      { module: "reports", label: "Reports", href: "/reports" },
      { module: "admin", label: "Admin", href: "/admin" },
    ],
  },
];

const legacyModules = {
  lis: "laboratory",
  ris: "radiology",
  scheduling: "appointments",
  users: "admin",
} as const satisfies Record<string, AppModule>;

export function isAppRole(value: unknown): value is AppRole {
  return typeof value === "string" && roles.includes(value as AppRole);
}

export function isAppModule(value: string): value is AppModule {
  return modules.includes(value as AppModule);
}

export function resolveModule(name: string): AppModule | null {
  if (isAppModule(name)) {
    return name;
  }
  if (name in legacyModules) {
    return legacyModules[name as keyof typeof legacyModules];
  }
  return null;
}

export function canAccessModule(role: AppRole, module: AppModule) {
  return modulePermissions[module].includes(role);
}

const patientEditors = [
  "ADMIN",
  "RECEPTIONIST",
  "NURSE",
  "DOCTOR",
] as const satisfies readonly AppRole[];

export function canEditPatients(role: AppRole) {
  return (patientEditors as readonly AppRole[]).includes(role);
}

export function navigationForRole(role: AppRole) {
  return navigation
    .map((section) => ({
      label: section.label,
      items: section.items.filter((item) => canAccessModule(role, item.module)),
    }))
    .filter((section) => section.items.length > 0);
}

export function moduleFromPath(pathname: string): AppModule | null {
  const parts = pathname.split("/").filter(Boolean);
  const name = parts[0] === "api" ? parts[1] : parts[0];
  if (!name) {
    return null;
  }
  return resolveModule(name);
}

export function safeCallbackUrl(value: string | null | undefined) {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.startsWith("/login") ||
    value.startsWith("/access-denied")
  ) {
    return "/";
  }
  return value;
}
