-- CreateTable
CREATE TABLE "ModalityRoom" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "modality" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "slotMinutes" INTEGER NOT NULL
);

-- CreateTable
CREATE TABLE "RadiologyStudy" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "roomId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "scheduledStart" DATETIME,
    "scheduledEnd" DATETIME,
    "scheduledAt" DATETIME,
    "arrivedAt" DATETIME,
    "scannedAt" DATETIME,
    "reportedAt" DATETIME,
    "deliveredAt" DATETIME,
    "pacsKey" TEXT,
    "scheduledById" TEXT,
    CONSTRAINT "RadiologyStudy_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RadiologyStudy_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "ModalityRoom" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "RadiologyStudy_scheduledById_fkey" FOREIGN KEY ("scheduledById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RadiologyReport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studyId" TEXT NOT NULL,
    "technique" TEXT NOT NULL,
    "findings" TEXT NOT NULL,
    "impression" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'DRAFT',
    "authoredById" TEXT NOT NULL,
    "authoredAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "signedById" TEXT,
    "signedAt" DATETIME,
    "emailedAt" DATETIME,
    CONSTRAINT "RadiologyReport_studyId_fkey" FOREIGN KEY ("studyId") REFERENCES "RadiologyStudy" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RadiologyReport_authoredById_fkey" FOREIGN KEY ("authoredById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "RadiologyReport_signedById_fkey" FOREIGN KEY ("signedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ReportTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "radiologyExamId" TEXT NOT NULL,
    "technique" TEXT NOT NULL,
    "findings" TEXT NOT NULL,
    "impression" TEXT NOT NULL,
    CONSTRAINT "ReportTemplate_radiologyExamId_fkey" FOREIGN KEY ("radiologyExamId") REFERENCES "RadiologyExam" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Notification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'CRITICAL_LAB',
    "body" TEXT NOT NULL,
    "readAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Notification_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Notification" ("body", "createdAt", "id", "orderId", "readAt", "userId") SELECT "body", "createdAt", "id", "orderId", "readAt", "userId" FROM "Notification";
DROP TABLE "Notification";
ALTER TABLE "new_Notification" RENAME TO "Notification";
CREATE INDEX "Notification_userId_readAt_idx" ON "Notification"("userId", "readAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "ModalityRoom_modality_name_key" ON "ModalityRoom"("modality", "name");

-- CreateIndex
CREATE UNIQUE INDEX "RadiologyStudy_orderId_key" ON "RadiologyStudy"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "RadiologyStudy_pacsKey_key" ON "RadiologyStudy"("pacsKey");

-- CreateIndex
CREATE INDEX "RadiologyStudy_status_idx" ON "RadiologyStudy"("status");

-- CreateIndex
CREATE INDEX "RadiologyStudy_roomId_scheduledStart_idx" ON "RadiologyStudy"("roomId", "scheduledStart");

-- CreateIndex
CREATE UNIQUE INDEX "RadiologyReport_studyId_key" ON "RadiologyReport"("studyId");

-- CreateIndex
CREATE INDEX "RadiologyReport_authoredById_idx" ON "RadiologyReport"("authoredById");

-- CreateIndex
CREATE INDEX "RadiologyReport_state_idx" ON "RadiologyReport"("state");

-- CreateIndex
CREATE UNIQUE INDEX "ReportTemplate_radiologyExamId_key" ON "ReportTemplate"("radiologyExamId");
