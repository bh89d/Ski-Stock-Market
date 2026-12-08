import { marketPhase } from "@prisma/client";
import prisma from "../config/db";
import { gaussian } from "../utils/gaussian";
import { nextPrice } from "./events";

// Shared with the reset command. One writer per database, including multiple server instances.
export const ENGINE_LOCK = 739210;
export async function priceEngine() {
  await prisma.$transaction(async tx => {
    const [lock] = await tx.$queryRaw<{ locked: boolean }[]>`SELECT pg_try_advisory_xact_lock(${ENGINE_LOCK}) AS locked`;
    if (!lock.locked) return;
    const clock = await tx.marketClock.findUnique({ where: { id: 1 } });
    if (!clock) return;
    let tick = clock.currentMarketTick;
    let day = clock.days;
    let phase = clock.currentPhase;
    const stocks = await tx.stock.findMany({ include: { activeStock: true } });
    const newDay = tick >= 600;
    if (newDay) { tick = 0; day += 1; phase = marketPhase.OPEN; }
    if (tick === 420) phase = marketPhase.CLOSED;
    for (const stock of stocks) {
      if (tick === 420) {
        await tx.stock.update({ where: { stockId: stock.stockId }, data: { previousClose: stock.currentPrice } });
      }
      const state = stock.activeStock[0];
      if (!state || phase === marketPhase.CLOSED) continue;
      const result = nextPrice(stock.basePrice, stock.currentPrice, state, phase, gaussian());
      const opening = newDay || tick === 0;
      await tx.activeStock.update({
        where: { stockId: stock.stockId },
        data: { ...result.state, ...(result.event ? { lastShockAt: new Date() } : {}) },
      });
      await tx.stock.update({
        where: { stockId: stock.stockId },
        data: {
          currentPrice: result.price,
          dayHigh: Math.max(result.price, opening ? stock.currentPrice : stock.dayHigh),
          dayLow: Math.min(result.price, opening ? stock.currentPrice : stock.dayLow),
          allTimeHigh: Math.max(result.price, stock.allTimeHigh),
          allTimeLow: Math.min(result.price, stock.allTimeLow),
        },
      });
      if (result.event) await tx.marketEvent.create({ data: { stockId: stock.stockId, ...result.event } });
      // Sparse chart snapshots, not a permanent record of every engine tick.
      if (tick % 12 === 0 || result.event) {
        await tx.priceHistory.create({ data: { stockId: stock.stockId, price: result.price, gameDay: day, gameTick: tick } });
      }
    }
    if (newDay) {
      const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      await tx.priceHistory.deleteMany({ where: { createdAt: { lt: cutoff } } });
      await tx.marketEvent.deleteMany({ where: { createdAt: { lt: cutoff } } });
    }
    await tx.marketClock.update({ where: { id: 1 }, data: { currentMarketTick: tick + 1, days: day, currentPhase: phase, currentTime: new Date() } });
  }, { timeout: 30000 });
}
