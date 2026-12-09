CREATE TABLE "PendingOrder" (
 "id" TEXT NOT NULL PRIMARY KEY, "userId" TEXT NOT NULL, "stockId" TEXT NOT NULL,
 "action" TEXT NOT NULL, "kind" TEXT NOT NULL, "quantity" INTEGER NOT NULL,
 "triggerPrice" DOUBLE PRECISION NOT NULL, "status" TEXT NOT NULL DEFAULT 'OPEN',
 "reason" TEXT, "fillPrice" DOUBLE PRECISION, "gameDay" INTEGER NOT NULL,
 "requestId" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "PendingOrder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "PendingOrder_quantity_check" CHECK ("quantity">0),
 CONSTRAINT "PendingOrder_price_check" CHECK ("triggerPrice">0),
 CONSTRAINT "PendingOrder_kind_check" CHECK ("kind" IN ('LIMIT','STOP') AND "action" IN ('BUY','SELL') AND ("kind"<>'STOP' OR "action"='SELL'))
);
CREATE UNIQUE INDEX "PendingOrder_userId_requestId_key" ON "PendingOrder"("userId","requestId");
CREATE INDEX "PendingOrder_status_gameDay_idx" ON "PendingOrder"("status","gameDay");
