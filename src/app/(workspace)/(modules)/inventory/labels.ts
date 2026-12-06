export const categoryLabels = {
  MEDICINE: "Medicine",
  CONSUMABLE: "Consumable",
  DEVICE: "Device",
  LAB_REAGENT: "Lab reagent",
} as const;

export const storeKindLabels = {
  MAIN: "Main store",
  PHARMACY: "Pharmacy",
  WARD: "Ward store",
  LAB: "Laboratory",
} as const;

export const movementLabels = {
  RECEIPT: "Goods received",
  ISSUE: "Issue",
  TRANSFER: "Transfer",
  ADJUSTMENT: "Adjustment",
} as const;

export const purchaseStatusLabels = {
  OPEN: "Open",
  PARTIAL: "Partial",
  RECEIVED: "Received",
  CANCELLED: "Cancelled",
} as const;

export const equipmentStatusLabels = {
  IN_SERVICE: "In service",
  OUT_OF_SERVICE: "Out of service",
} as const;

export const itemCategories = Object.keys(categoryLabels) as (keyof typeof categoryLabels)[];
export const storeKinds = Object.keys(storeKindLabels) as (keyof typeof storeKindLabels)[];
export const equipmentStatuses = Object.keys(equipmentStatusLabels) as (keyof typeof equipmentStatusLabels)[];

export type ItemCategoryName = keyof typeof categoryLabels;
export type StoreKindName = keyof typeof storeKindLabels;
export type EquipmentStatusName = keyof typeof equipmentStatusLabels;
