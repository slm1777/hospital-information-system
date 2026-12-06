-- CreateTable
CREATE TABLE "ExternalRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "facilityName" TEXT NOT NULL,
    "resourceType" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "occurredAt" DATETIME,
    "summary" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "importedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ExternalRecord_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Patient" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "mrn" TEXT NOT NULL,
    "nationalId" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "dateOfBirth" DATETIME NOT NULL,
    "sex" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "address" TEXT NOT NULL DEFAULT '',
    "governorate" TEXT NOT NULL DEFAULT '',
    "city" TEXT NOT NULL DEFAULT '',
    "emergencyContactName" TEXT NOT NULL DEFAULT '',
    "emergencyContactPhone" TEXT NOT NULL DEFAULT '',
    "insuranceProvider" TEXT NOT NULL DEFAULT '',
    "policyNumber" TEXT NOT NULL DEFAULT '',
    "bloodGroup" TEXT,
    "sharingConsent" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Patient" ("address", "bloodGroup", "city", "createdAt", "dateOfBirth", "emergencyContactName", "emergencyContactPhone", "fullName", "governorate", "id", "insuranceProvider", "mrn", "nationalId", "phone", "policyNumber", "sex", "updatedAt") SELECT "address", "bloodGroup", "city", "createdAt", "dateOfBirth", "emergencyContactName", "emergencyContactPhone", "fullName", "governorate", "id", "insuranceProvider", "mrn", "nationalId", "phone", "policyNumber", "sex", "updatedAt" FROM "Patient";
DROP TABLE "Patient";
ALTER TABLE "new_Patient" RENAME TO "Patient";
CREATE UNIQUE INDEX "Patient_mrn_key" ON "Patient"("mrn");
CREATE INDEX "Patient_nationalId_idx" ON "Patient"("nationalId");
CREATE INDEX "Patient_fullName_dateOfBirth_idx" ON "Patient"("fullName", "dateOfBirth");
CREATE INDEX "Patient_phone_idx" ON "Patient"("phone");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "ExternalRecord_patientId_occurredAt_idx" ON "ExternalRecord"("patientId", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "ExternalRecord_patientId_facilityName_resourceType_externalId_key" ON "ExternalRecord"("patientId", "facilityName", "resourceType", "externalId");
