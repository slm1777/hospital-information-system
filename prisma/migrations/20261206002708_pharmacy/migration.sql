-- CreateTable
CREATE TABLE "FormularyDrug" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "genericName" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "drugClass" TEXT NOT NULL,
    "form" TEXT NOT NULL,
    "strength" TEXT NOT NULL,
    "unitPrice" REAL NOT NULL,
    "stock" INTEGER NOT NULL
);

-- CreateTable
CREATE TABLE "PharmacyFill" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "drugId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "quantity" INTEGER,
    "verifiedById" TEXT,
    "verifiedAt" DATETIME,
    "dispensedById" TEXT,
    "dispensedAt" DATETIME,
    "rejectedById" TEXT,
    "rejectedAt" DATETIME,
    "rejectReason" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "PharmacyFill_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PharmacyFill_drugId_fkey" FOREIGN KEY ("drugId") REFERENCES "FormularyDrug" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PharmacyFill_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PharmacyFill_dispensedById_fkey" FOREIGN KEY ("dispensedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PharmacyFill_rejectedById_fkey" FOREIGN KEY ("rejectedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Charge" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fillId" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "itemCode" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Charge_fillId_fkey" FOREIGN KEY ("fillId") REFERENCES "PharmacyFill" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MarDose" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "scheduledAt" DATETIME NOT NULL,
    "givenAt" DATETIME,
    "givenById" TEXT,
    CONSTRAINT "MarDose_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MarDose_givenById_fkey" FOREIGN KEY ("givenById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Order" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "encounterId" TEXT NOT NULL,
    "orderedById" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "priority" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ORDERED',
    "clinicalNotes" TEXT NOT NULL DEFAULT '',
    "labTestId" TEXT,
    "radiologyExamId" TEXT,
    "medicationName" TEXT NOT NULL DEFAULT '',
    "dose" TEXT NOT NULL DEFAULT '',
    "route" TEXT NOT NULL DEFAULT '',
    "frequency" TEXT NOT NULL DEFAULT '',
    "formularyDrugId" TEXT,
    "orderedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Order_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Order_encounterId_fkey" FOREIGN KEY ("encounterId") REFERENCES "Encounter" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Order_orderedById_fkey" FOREIGN KEY ("orderedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Order_labTestId_fkey" FOREIGN KEY ("labTestId") REFERENCES "LabTest" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Order_radiologyExamId_fkey" FOREIGN KEY ("radiologyExamId") REFERENCES "RadiologyExam" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Order_formularyDrugId_fkey" FOREIGN KEY ("formularyDrugId") REFERENCES "FormularyDrug" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Order" ("clinicalNotes", "dose", "encounterId", "frequency", "id", "labTestId", "medicationName", "orderedAt", "orderedById", "patientId", "priority", "radiologyExamId", "route", "status", "type", "updatedAt") SELECT "clinicalNotes", "dose", "encounterId", "frequency", "id", "labTestId", "medicationName", "orderedAt", "orderedById", "patientId", "priority", "radiologyExamId", "route", "status", "type", "updatedAt" FROM "Order";
DROP TABLE "Order";
ALTER TABLE "new_Order" RENAME TO "Order";
CREATE INDEX "Order_patientId_orderedAt_idx" ON "Order"("patientId", "orderedAt");
CREATE INDEX "Order_encounterId_orderedAt_idx" ON "Order"("encounterId", "orderedAt");
CREATE INDEX "Order_type_status_idx" ON "Order"("type", "status");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "FormularyDrug_genericName_brand_form_strength_key" ON "FormularyDrug"("genericName", "brand", "form", "strength");

-- CreateIndex
CREATE UNIQUE INDEX "PharmacyFill_orderId_key" ON "PharmacyFill"("orderId");

-- CreateIndex
CREATE INDEX "PharmacyFill_status_idx" ON "PharmacyFill"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Charge_fillId_key" ON "Charge"("fillId");

-- CreateIndex
CREATE INDEX "MarDose_scheduledAt_idx" ON "MarDose"("scheduledAt");

-- CreateIndex
CREATE UNIQUE INDEX "MarDose_orderId_scheduledAt_key" ON "MarDose"("orderId", "scheduledAt");
