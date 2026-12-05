-- CreateTable
CREATE TABLE "LabTest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "specimenType" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "price" REAL NOT NULL
);

-- CreateTable
CREATE TABLE "LabReferenceRange" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "labTestId" TEXT NOT NULL,
    "sex" TEXT NOT NULL,
    "ageGroup" TEXT NOT NULL,
    "low" REAL NOT NULL,
    "high" REAL NOT NULL,
    CONSTRAINT "LabReferenceRange_labTestId_fkey" FOREIGN KEY ("labTestId") REFERENCES "LabTest" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RadiologyExam" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "modality" TEXT NOT NULL,
    "bodyPart" TEXT NOT NULL,
    "price" REAL NOT NULL
);

-- CreateTable
CREATE TABLE "Order" (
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
    "orderedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Order_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Order_encounterId_fkey" FOREIGN KEY ("encounterId") REFERENCES "Encounter" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Order_orderedById_fkey" FOREIGN KEY ("orderedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Order_labTestId_fkey" FOREIGN KEY ("labTestId") REFERENCES "LabTest" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Order_radiologyExamId_fkey" FOREIGN KEY ("radiologyExamId") REFERENCES "RadiologyExam" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "LabTest_code_key" ON "LabTest"("code");

-- CreateIndex
CREATE UNIQUE INDEX "LabReferenceRange_labTestId_sex_ageGroup_key" ON "LabReferenceRange"("labTestId", "sex", "ageGroup");

-- CreateIndex
CREATE UNIQUE INDEX "RadiologyExam_modality_name_key" ON "RadiologyExam"("modality", "name");

-- CreateIndex
CREATE INDEX "Order_patientId_orderedAt_idx" ON "Order"("patientId", "orderedAt");

-- CreateIndex
CREATE INDEX "Order_encounterId_orderedAt_idx" ON "Order"("encounterId", "orderedAt");

-- CreateIndex
CREATE INDEX "Order_type_status_idx" ON "Order"("type", "status");
