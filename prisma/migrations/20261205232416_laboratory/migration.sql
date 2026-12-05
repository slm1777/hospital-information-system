-- CreateTable
CREATE TABLE "Specimen" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "accessionNumber" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "collectedAt" DATETIME NOT NULL,
    "collectedById" TEXT NOT NULL,
    CONSTRAINT "Specimen_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Specimen_collectedById_fkey" FOREIGN KEY ("collectedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LabResult" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "specimenId" TEXT NOT NULL,
    "value" REAL NOT NULL,
    "unit" TEXT NOT NULL,
    "referenceLow" REAL NOT NULL,
    "referenceHigh" REAL NOT NULL,
    "flag" TEXT NOT NULL,
    "comment" TEXT NOT NULL DEFAULT '',
    "enteredById" TEXT NOT NULL,
    "enteredAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verifiedById" TEXT,
    "verifiedAt" DATETIME,
    "releasedAt" DATETIME,
    "turnaroundMinutes" INTEGER,
    CONSTRAINT "LabResult_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LabResult_specimenId_fkey" FOREIGN KEY ("specimenId") REFERENCES "Specimen" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LabResult_enteredById_fkey" FOREIGN KEY ("enteredById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "LabResult_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "readAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Notification_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Specimen_accessionNumber_key" ON "Specimen"("accessionNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Specimen_orderId_key" ON "Specimen"("orderId");

-- CreateIndex
CREATE INDEX "Specimen_collectedById_idx" ON "Specimen"("collectedById");

-- CreateIndex
CREATE UNIQUE INDEX "LabResult_orderId_key" ON "LabResult"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "LabResult_specimenId_key" ON "LabResult"("specimenId");

-- CreateIndex
CREATE INDEX "LabResult_enteredById_idx" ON "LabResult"("enteredById");

-- CreateIndex
CREATE INDEX "LabResult_releasedAt_idx" ON "LabResult"("releasedAt");

-- CreateIndex
CREATE INDEX "Notification_userId_readAt_idx" ON "Notification"("userId", "readAt");
