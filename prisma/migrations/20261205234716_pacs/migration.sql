-- CreateTable
CREATE TABLE "PacsStudy" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studyInstanceUid" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "radiologyStudyId" TEXT NOT NULL,
    "modality" TEXT NOT NULL,
    "bodyPart" TEXT NOT NULL,
    "studyDate" DATETIME NOT NULL,
    "seriesCount" INTEGER NOT NULL DEFAULT 0,
    "imageCount" INTEGER NOT NULL DEFAULT 0,
    "uploadedById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PacsStudy_radiologyStudyId_fkey" FOREIGN KEY ("radiologyStudyId") REFERENCES "RadiologyStudy" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PacsStudy_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PacsSeries" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "pacsStudyId" TEXT NOT NULL,
    "seriesInstanceUid" TEXT NOT NULL,
    "seriesNumber" INTEGER NOT NULL,
    "imageCount" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "PacsSeries_pacsStudyId_fkey" FOREIGN KEY ("pacsStudyId") REFERENCES "PacsStudy" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PacsImage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "seriesId" TEXT NOT NULL,
    "sopInstanceUid" TEXT NOT NULL,
    "instanceNumber" INTEGER NOT NULL,
    "storagePath" TEXT NOT NULL,
    "media" TEXT NOT NULL,
    "windowCenter" REAL,
    "windowWidth" REAL,
    CONSTRAINT "PacsImage_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "PacsSeries" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "PacsStudy_studyInstanceUid_key" ON "PacsStudy"("studyInstanceUid");

-- CreateIndex
CREATE UNIQUE INDEX "PacsStudy_radiologyStudyId_key" ON "PacsStudy"("radiologyStudyId");

-- CreateIndex
CREATE INDEX "PacsStudy_patientId_studyDate_idx" ON "PacsStudy"("patientId", "studyDate");

-- CreateIndex
CREATE UNIQUE INDEX "PacsSeries_pacsStudyId_seriesInstanceUid_key" ON "PacsSeries"("pacsStudyId", "seriesInstanceUid");

-- CreateIndex
CREATE UNIQUE INDEX "PacsImage_sopInstanceUid_key" ON "PacsImage"("sopInstanceUid");

-- CreateIndex
CREATE INDEX "PacsImage_seriesId_instanceNumber_idx" ON "PacsImage"("seriesId", "instanceNumber");
