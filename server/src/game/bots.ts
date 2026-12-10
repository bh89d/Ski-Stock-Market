import type { Prisma, Stock, activeStock, BotAgent } from "@prisma/client";
import { decideBot, orderImpact, strategies, valuationBias } from "./rules";

export type BotFlow={pressure:number;volume:number;trades:number};
type SimStock=Stock & {activeStock:activeStock[]};
export const BOTS_PER_COMPANY=240;
export const COHORTS=5;
export async function ensureBots(tx:Prisma.TransactionClient,stocks:SimStock[]) {
  const counts=await tx.botAgent.groupBy({by:['stockId'],_count:true});
  const additions=[];
  for(const stock of stocks){
    const count=counts.find(c=>c.stockId===stock.stockId)?._count??0;
    for(let i=count;i<BOTS_PER_COMPANY;i++){
      const strategy=strategies[i%strategies.length];
      additions.push({id:`company-bot-${stock.stockId}-${i}`,name:`${stock.tickerSymbol} / ${strategy} ${i+1}`,strategy,stockId:stock.stockId,cash:10000,shares:40});
    }
  }
  if(additions.length)await tx.botAgent.createMany({data:additions,skipDuplicates:true});
}

export async function runBots(tx: Prisma.TransactionClient, stocks: SimStock[], day: number, tick: number) {
  const flow=new Map<string,BotFlow>();
  if(!stocks.length)return flow;
  if(tick%60===0)await ensureBots(tx,stocks);
  // Rotate within every company so newly listed businesses are not starved by
  // a global alphabetical batch. Existing wallets and inventories stay intact.
  const agents=await tx.$queryRaw<BotAgent[]>`SELECT "id","name","strategy","stockId","cash","shares" FROM (SELECT b.*, row_number() OVER (PARTITION BY "stockId" ORDER BY "id") AS cohort_row FROM "BotAgent" b) ranked WHERE (cohort_row-1) % ${COHORTS}=${tick%COHORTS}`;
  const updates:{id:string;cash:number;shares:number}[]=[];
  const trades:Prisma.BotTradeCreateManyInput[]=[];
  const net=new Map<string,number>();
  for(const bot of agents){
    const stock=stocks.find(s=>s.stockId===bot.stockId),state=stock?.activeStock[0];
    if(!stock||!state)continue;
    const order=decideBot(bot.strategy,stock.currentPrice,stock.referencePrice??stock.basePrice,state.lastReturn,state.eventTicksLeft>0?state.eventDirection:0,bot.cash,bot.shares,Math.random,valuationBias(bot.id));
    if(!order)continue;
    updates.push({id:bot.id,cash:order.cash,shares:order.shares});
    trades.push({botName:bot.name,strategy:bot.strategy,stockId:stock.stockId,action:order.action,quantity:order.quantity,price:stock.currentPrice,reason:order.reason,gameDay:day,gameTick:tick});
    const previous=flow.get(stock.stockId)??{pressure:0,volume:0,trades:0};
    flow.set(stock.stockId,{pressure:0,volume:previous.volume+order.quantity,trades:previous.trades+1});
    net.set(stock.stockId,(net.get(stock.stockId)??0)+order.signedQuantity);
  }
  if(updates.length){
    const json=JSON.stringify(updates);
    await tx.$executeRaw`UPDATE "BotAgent" AS b SET "cash"=x."cash","shares"=x."shares" FROM jsonb_to_recordset(${json}::jsonb) AS x("id" text,"cash" float8,"shares" int) WHERE b."id"=x."id"`;
    await tx.botTrade.createMany({data:trades});
  }
  for(const [id,value] of flow)value.pressure=orderImpact(net.get(id)??0);
  // Keep a bounded execution tape; complete volume survives in candle aggregates.
  if(tick%12===0)await tx.$executeRaw`DELETE FROM "BotTrade" WHERE "id" IN (SELECT "id" FROM "BotTrade" ORDER BY "createdAt" DESC,"id" DESC OFFSET 2000)`;
  return flow;
}
