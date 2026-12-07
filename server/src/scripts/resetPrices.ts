import prisma from "../config/db";
import { ENGINE_LOCK } from "../priceEngine/priceEngine";

// Run only after stopping the legacy engine. Never runs automatically on startup.
try {
  const result = await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(${ENGINE_LOCK})::text`;
    const stocks = await tx.stock.findMany();
    if (stocks.some(s => !Number.isFinite(s.basePrice) || s.basePrice < 0.04)) throw new Error("Invalid base prices; reset aborted.");
    const history = await tx.priceHistory.deleteMany();
    await tx.marketEvent.deleteMany();
    for (const stock of stocks) {
      const price = stock.basePrice;
      await tx.stock.update({ where: { stockId: stock.stockId }, data: {
        currentPrice: price, previousClose: price, dayHigh: price, dayLow: price,
        allTimeHigh: price, allTimeLow: price, volume: 0,
      } });
      const state = { regime: "SIDE" as const, regimeTicksLeft: 60, drift: 0,
        volatility: 0.004, liquidityFactor: 1, volatilityMultiplier: 1,
        momentumCounter: 0, lastReturn: 0, lastShockAt: new Date(0),
        eventTicksLeft: 0, eventDirection: 0, eventCooldownTicks: 0 };
      await tx.activeStock.upsert({ where: { stockId: stock.stockId }, update: state, create: { stockId: stock.stockId, ...state } });
    }
    await tx.marketClock.upsert({ where: { id: 1 },
      update: { currentMarketTick: 0, currentPhase: "OPEN", currentTime: new Date() },
      create: { id: 1, currentMarketTick: 0, currentPhase: "OPEN" } });
    return { stocksReset: stocks.length, priceHistoryDeleted: history.count };
  }, { maxWait: 30000, timeout: 60000 });
  console.log(JSON.stringify(result));
} finally { await prisma.$disconnect(); }
