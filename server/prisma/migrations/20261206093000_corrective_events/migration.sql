ALTER TABLE "activeStock"
  ADD COLUMN "eventTicksLeft" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "eventDirection" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "eventCooldownTicks" INTEGER NOT NULL DEFAULT 0;
CREATE TABLE "MarketEvent" (
  "id" TEXT NOT NULL,
  "stockId" TEXT NOT NULL,
  "headline" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "direction" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MarketEvent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MarketEvent_stockId_fkey" FOREIGN KEY ("stockId") REFERENCES "Stock"("stockId") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "MarketEvent_stockId_createdAt_idx" ON "MarketEvent"("stockId", "createdAt");
