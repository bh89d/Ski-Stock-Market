ALTER TABLE "priceHistory" ADD COLUMN "gameDay" INTEGER, ADD COLUMN "gameTick" INTEGER;
CREATE INDEX "priceHistory_stockId_gameDay_gameTick_idx" ON "priceHistory"("stockId", "gameDay", "gameTick");
