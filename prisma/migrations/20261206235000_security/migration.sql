-- AlterTable
ALTER TABLE "Allergy" ADD COLUMN "deletedAt" DATETIME;

-- AlterTable
ALTER TABLE "AuditLog" ADD COLUMN "patientId" TEXT;

-- AlterTable
ALTER TABLE "CaseReport" ADD COLUMN "deletedAt" DATETIME;

-- AlterTable
ALTER TABLE "Diagnosis" ADD COLUMN "deletedAt" DATETIME;

-- AlterTable
ALTER TABLE "Immunization" ADD COLUMN "deletedAt" DATETIME;

-- AlterTable
ALTER TABLE "Medication" ADD COLUMN "deletedAt" DATETIME;

-- AlterTable
ALTER TABLE "Problem" ADD COLUMN "deletedAt" DATETIME;

-- CreateTable
CREATE TABLE "BreakGlass" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BreakGlass_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BreakGlass_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EmrRevision" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "encounterId" TEXT NOT NULL DEFAULT '',
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "editorId" TEXT NOT NULL,
    "change" TEXT NOT NULL,
    "before" JSONB NOT NULL,
    "at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EmrRevision_editorId_fkey" FOREIGN KEY ("editorId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "failedAttempts" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" DATETIME,
    CONSTRAINT "User_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_User" ("active", "departmentId", "email", "id", "name", "passwordHash", "role") SELECT "active", "departmentId", "email", "id", "name", "passwordHash", "role" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "BreakGlass_userId_patientId_createdAt_idx" ON "BreakGlass"("userId", "patientId", "createdAt");

-- CreateIndex
CREATE INDEX "EmrRevision_patientId_encounterId_at_idx" ON "EmrRevision"("patientId", "encounterId", "at");

-- CreateIndex
CREATE INDEX "AuditLog_patientId_idx" ON "AuditLog"("patientId");

-- CreateIndex
CREATE INDEX "AuditLog_timestamp_idx" ON "AuditLog"("timestamp");
