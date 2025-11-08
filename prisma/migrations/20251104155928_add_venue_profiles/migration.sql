-- CreateTable
CREATE TABLE "venue_profiles" (
    "id" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "maxCapacity" INTEGER,
    "cateringOptions" TEXT[],
    "venueType" TEXT,
    "parkingSpaces" INTEGER,
    "hasStage" BOOLEAN,
    "hasAvEquipment" BOOLEAN,
    "pricePerPerson" DECIMAL(10,2),
    "availableDate" TIMESTAMP(3),
    "notes" TEXT,
    "amenities" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "venue_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "venue_profiles_contactId_key" ON "venue_profiles"("contactId");

-- AddForeignKey
ALTER TABLE "venue_profiles" ADD CONSTRAINT "venue_profiles_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
