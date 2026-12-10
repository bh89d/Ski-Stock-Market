import { marketPhase } from "@prisma/client";
import prisma from "../config/db";
import { gaussian } from "../utils/gaussian";
import { nextPrice,sectorEvents } from "./events";
import { runBots } from "../game/bots";
import { syncRounds } from "../game/rounds";
import { ENGINE_LOCK } from "../game/rules";
import { recordCandles, type CandleUpdate } from "../game/candles";
import type { BotFlow } from "../game/bots";
import { nextTickTime } from '../game/timing';
import { processPending } from '../game/pendingOrders';
import {sectorStory,followUp} from './newsStories';

// Shared with the reset command. One writer per database, including multiple server instances.
export { ENGINE_LOCK } from "../game/rules";
export async function priceEngine() {
  await prisma.$transaction(async tx => {
    const [lock] = await tx.$queryRaw<{ locked: boolean }[]>`SELECT pg_try_advisory_xact_lock(${ENGINE_LOCK}) AS locked`;
    if (!lock.locked) return;
    const clock = await tx.marketClock.findUnique({ where: { id: 1 } });
    if (!clock) return;
    const tickTime=nextTickTime(clock.currentTime,new Date());
    if(!tickTime)return;
    let tick = clock.currentMarketTick;
    let day = clock.days;
    let phase = clock.currentPhase;
    const stocks = await tx.stock.findMany({ include: { activeStock: true,company:true,events:{orderBy:{createdAt:"desc"},take:1} } });
    const sector=phase==='OPEN'&&Math.random()<1/240?sectorEvents[Math.floor(Math.random()*sectorEvents.length)]:undefined;
    const newDay = tick >= 600;
    if (newDay) { tick = 0; day += 1; phase = marketPhase.OPEN; }
    if (tick === 420) phase = marketPhase.CLOSED;
    if (newDay || tick % 60 === 0 || tick === 420) await syncRounds(tx, day, tick);
    const flow = phase === marketPhase.CLOSED ? new Map<string,BotFlow>() : await runBots(tx, stocks, day, tick);
    const candles:CandleUpdate[]=[];
    for (const stock of stocks) {
      if (tick === 420) {
        await tx.stock.update({ where: { stockId: stock.stockId }, data: { previousClose: stock.currentPrice } });
        await tx.activeStock.updateMany({where:{stockId:stock.stockId},data:{eventTicksLeft:0,eventDirection:0}});
      }
      const state = stock.activeStock[0];
      if (!state || phase === marketPhase.CLOSED) continue;
      const activity=flow.get(stock.stockId)??{pressure:0,volume:0,trades:0};
      const story=sectorStory(sector,stock.company.industry)??followUp(stock.events[0],stock.company.companyName,day,state.eventCooldownTicks);
      const result = nextPrice(stock.basePrice, stock.currentPrice, state, phase, gaussian(), Math.random, activity.pressure,story,stock.company.industry,stock.referencePrice);
      candles.push({stockId:stock.stockId,gameDay:day,tick,open:stock.currentPrice,close:result.price,volume:activity.volume,trades:activity.trades});
      const opening = newDay || tick === 0;
      await tx.activeStock.update({
        where: { stockId: stock.stockId },
        data: { ...result.state, ...(result.event ? { lastShockAt: new Date() } : {}) },
      });
      await tx.stock.update({
        where: { stockId: stock.stockId },
        data: {
          currentPrice: result.price,
          referencePrice:result.referencePrice,
          volume: {increment:activity.volume},
          dayHigh: Math.max(result.price, opening ? stock.currentPrice : stock.dayHigh),
          dayLow: Math.min(result.price, opening ? stock.currentPrice : stock.dayLow),
          allTimeHigh: Math.max(result.price, stock.allTimeHigh),
          allTimeLow: Math.min(result.price, stock.allTimeLow),
        },
      });
      if (result.event) await tx.marketEvent.create({ data: { stockId: stock.stockId, ...result.event, gameDay:day, gameTick:tick } });
      // Sparse chart snapshots, not a permanent record of every engine tick.
      if (tick % 12 === 0 || result.event) {
        await tx.priceHistory.create({ data: { stockId: stock.stockId, price: result.price, gameDay: day, gameTick: tick } });
      }
    }
    await recordCandles(tx,candles);
    if (newDay) {
      await tx.marketCandle.deleteMany({where:{gameDay:{lt:day-30}}});
      const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      await tx.priceHistory.deleteMany({ where: { createdAt: { lt: cutoff } } });
      await tx.marketEvent.deleteMany({ where: { createdAt: { lt: cutoff } } });
      await tx.botTrade.deleteMany({ where: { createdAt: { lt: cutoff } } });
    }
    await tx.marketClock.update({ where: { id: 1 }, data: { currentMarketTick: tick + 1, days: day, currentPhase: phase, currentTime: tickTime } });
    await processPending(tx,day,phase===marketPhase.OPEN);
  }, { timeout: 30000 });
}
