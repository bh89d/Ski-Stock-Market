ALTER TABLE "Stock" ADD COLUMN "referencePrice" DOUBLE PRECISION;
UPDATE "Stock" SET "referencePrice"="basePrice";
ALTER TABLE "MarketEvent" ADD COLUMN "parentEventId" TEXT;
