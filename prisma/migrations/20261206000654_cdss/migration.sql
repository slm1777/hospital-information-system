-- CreateTable
CREATE TABLE "DrugInteraction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "drugA" TEXT NOT NULL,
    "drugB" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "effect" TEXT NOT NULL,
    "suggestedAction" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "CdssRuleSetting" (
    "ruleId" TEXT NOT NULL PRIMARY KEY,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "CdssOverride" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ruleId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "orderId" TEXT,
    "severity" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CdssOverride_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CdssOverride_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "DrugInteraction_drugA_drugB_key" ON "DrugInteraction"("drugA", "drugB");

-- CreateIndex
CREATE INDEX "CdssOverride_patientId_createdAt_idx" ON "CdssOverride"("patientId", "createdAt");

-- CreateIndex
CREATE INDEX "CdssOverride_ruleId_idx" ON "CdssOverride"("ruleId");
