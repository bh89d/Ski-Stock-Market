import type { Prisma, Stock, activeStock } from "@prisma/client";
import { decideBot, orderImpact, strategies } from "./rules";

export async function runBots(tx: Prisma.TransactionClient, stocks: (Stock & {activeStock:activeStock[]})[], day: number, tick: number) {
  const pressure = new Map<string,number>();
  if (tick % 6 !== 0 || !stocks.length) return pressure;
  if (await tx.botAgent.count() === 0) await tx.botAgent.createMany({data:Array.from({length:60},(_,i)=>({id:`market-bot-${i+1}`,name:`${strategies[i%6]} ${String(i+1).padStart(2,"0")}`,strategy:strategies[i%6],stockId:stocks[i%stocks.length].stockId,cash:10000,shares:40})),skipDuplicates:true});
  // 10 agents per batch, rotating through the population; no tick-by-tick log.
  const agents = await tx.botAgent.findMany({orderBy:{id:"asc"},skip:(Math.floor(tick/6)%6)*10,take:10});
  for (const bot of agents) {
    const stock = stocks.find(s=>s.stockId===bot.stockId), state=stock?.activeStock[0];
    if (!stock || !state) continue;
    const order=decideBot(bot.strategy,stock.currentPrice,stock.basePrice,state.lastReturn,state.eventTicksLeft>0 ? state.eventDirection : 0,bot.cash,bot.shares);
    if (!order) continue;
    await tx.botAgent.update({where:{id:bot.id},data:{cash:order.cash,shares:order.shares}});
    await tx.botTrade.create({data:{botName:bot.name,strategy:bot.strategy,stockId:stock.stockId,action:order.action,quantity:order.quantity,price:stock.currentPrice,reason:order.reason,gameDay:day,gameTick:tick}});
    await tx.stock.update({where:{stockId:stock.stockId},data:{volume:{increment:order.quantity}}});
    pressure.set(stock.stockId,(pressure.get(stock.stockId)??0)+order.signedQuantity);
  }
  return new Map([...pressure].map(([id,quantity])=>[id,orderImpact(quantity)]));
}
