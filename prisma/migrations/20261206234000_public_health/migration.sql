-- CreateTable
CREATE TABLE "Area" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "governorate" TEXT NOT NULL,
    "city" TEXT NOT NULL DEFAULT '',
    "district" TEXT NOT NULL DEFAULT '',
    "latitude" REAL NOT NULL,
    "longitude" REAL NOT NULL
);

-- CreateTable
CREATE TABLE "NotifiableDisease" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "prefix" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "CaseReport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "diagnosisId" TEXT NOT NULL,
    "disease" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "sex" TEXT NOT NULL,
    "ageGroup" TEXT NOT NULL,
    "governorate" TEXT NOT NULL DEFAULT '',
    "city" TEXT NOT NULL DEFAULT '',
    "district" TEXT NOT NULL DEFAULT '',
    "occurredOn" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CaseReport_diagnosisId_fkey" FOREIGN KEY ("diagnosisId") REFERENCES "Diagnosis" ("id") ON DELETE CASCADE ON UPDATE CASCADE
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
    "district" TEXT NOT NULL DEFAULT '',
    "emergencyContactName" TEXT NOT NULL DEFAULT '',
    "emergencyContactPhone" TEXT NOT NULL DEFAULT '',
    "insuranceProvider" TEXT NOT NULL DEFAULT '',
    "policyNumber" TEXT NOT NULL DEFAULT '',
    "bloodGroup" TEXT,
    "sharingConsent" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Patient" ("address", "bloodGroup", "city", "createdAt", "dateOfBirth", "emergencyContactName", "emergencyContactPhone", "fullName", "governorate", "id", "insuranceProvider", "mrn", "nationalId", "phone", "policyNumber", "sex", "sharingConsent", "updatedAt") SELECT "address", "bloodGroup", "city", "createdAt", "dateOfBirth", "emergencyContactName", "emergencyContactPhone", "fullName", "governorate", "id", "insuranceProvider", "mrn", "nationalId", "phone", "policyNumber", "sex", "sharingConsent", "updatedAt" FROM "Patient";
DROP TABLE "Patient";
ALTER TABLE "new_Patient" RENAME TO "Patient";
CREATE UNIQUE INDEX "Patient_mrn_key" ON "Patient"("mrn");
CREATE INDEX "Patient_nationalId_idx" ON "Patient"("nationalId");
CREATE INDEX "Patient_fullName_dateOfBirth_idx" ON "Patient"("fullName", "dateOfBirth");
CREATE INDEX "Patient_phone_idx" ON "Patient"("phone");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Area_governorate_city_district_key" ON "Area"("governorate", "city", "district");

-- CreateIndex
CREATE UNIQUE INDEX "NotifiableDisease_prefix_key" ON "NotifiableDisease"("prefix");

-- CreateIndex
CREATE UNIQUE INDEX "CaseReport_diagnosisId_key" ON "CaseReport"("diagnosisId");

-- CreateIndex
CREATE INDEX "CaseReport_disease_occurredOn_idx" ON "CaseReport"("disease", "occurredOn");

-- CreateIndex
CREATE INDEX "CaseReport_occurredOn_idx" ON "CaseReport"("occurredOn");
