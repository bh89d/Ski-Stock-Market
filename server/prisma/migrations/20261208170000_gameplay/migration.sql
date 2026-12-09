ALTER TABLE "User" ALTER COLUMN "balance" TYPE DOUBLE PRECISION;
ALTER TABLE "User" ALTER COLUMN "balance" SET DEFAULT 1000;
ALTER TABLE "User" ADD COLUMN "startingCapital" DOUBLE PRECISION NOT NULL DEFAULT 1000,
ADD COLUMN "watchlist" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "onboardingDone" BOOLEAN NOT NULL DEFAULT false;
-- Existing players receive the same 900-credit increase; trades/holdings survive.
UPDATE "User" SET "balance" = "balance" + 900;
ALTER TABLE "MarketEvent" ADD COLUMN "gameDay" INTEGER, ADD COLUMN "gameTick" INTEGER, ADD COLUMN "durationTicks" INTEGER NOT NULL DEFAULT 30;
ALTER TABLE "ledger" ADD COLUMN "gameDay" INTEGER, ADD COLUMN "gameTick" INTEGER;
ALTER TABLE "ledger" ADD COLUMN "requestId" TEXT;
CREATE UNIQUE INDEX "ledger_userId_requestId_key" ON "ledger"("userId", "requestId");
CREATE TABLE "GameRound" ("id" TEXT PRIMARY KEY, "startDay" INTEGER NOT NULL UNIQUE, "endDay" INTEGER NOT NULL, "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "endedAt" TIMESTAMP(3));
CREATE TABLE "RoundEntry" ("id" TEXT PRIMARY KEY, "roundId" TEXT NOT NULL REFERENCES "GameRound"("id"), "userId" TEXT NOT NULL REFERENCES "User"("userId"), "startingWealth" DOUBLE PRECISION NOT NULL, "finalWealth" DOUBLE PRECISION, "eligible" BOOLEAN NOT NULL DEFAULT false);
CREATE UNIQUE INDEX "RoundEntry_roundId_userId_key" ON "RoundEntry"("roundId", "userId");
CREATE TABLE "EquitySnapshot" ("id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL REFERENCES "User"("userId"), "gameDay" INTEGER NOT NULL, "gameTick" INTEGER NOT NULL, "wealth" DOUBLE PRECISION NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE UNIQUE INDEX "EquitySnapshot_userId_gameDay_gameTick_key" ON "EquitySnapshot"("userId", "gameDay", "gameTick");
CREATE TABLE "BotAgent" ("id" TEXT PRIMARY KEY, "name" TEXT NOT NULL, "strategy" TEXT NOT NULL, "stockId" TEXT NOT NULL, "cash" DOUBLE PRECISION NOT NULL, "shares" INTEGER NOT NULL);
CREATE TABLE "BotTrade" ("id" TEXT PRIMARY KEY, "botName" TEXT NOT NULL, "strategy" TEXT NOT NULL, "stockId" TEXT NOT NULL, "action" TEXT NOT NULL, "quantity" INTEGER NOT NULL, "price" DOUBLE PRECISION NOT NULL, "reason" TEXT NOT NULL, "gameDay" INTEGER NOT NULL, "gameTick" INTEGER NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "BotTrade_createdAt_idx" ON "BotTrade"("createdAt");
