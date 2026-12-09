import type { Prisma, Stock, activeStock } from "@prisma/client";
import { decideBot, orderImpact, strategies } from "./rules";

export const BOT_COUNT=1200;
export const BOT_BATCH=240;
export type BotFlow={pressure:number;volume:number;trades:number};
type SimStock=Stock & {activeStock:activeStock[]};
export async function ensureBots(tx:Prisma.TransactionClient,stocks:SimStock[]) {
  if(!stocks.length)return;
  const count=await tx.botAgent.count();
  // Upsert-by-ID expansion preserves the original bots' budgets and inventories.
  const sorted=[...stocks].sort((a,b)=>a.stockId.localeCompare(b.stockId));
  if(count<BOT_COUNT)await tx.botAgent.createMany({data:Array.from({length:BOT_COUNT},(_,i)=>({id:`market-bot-${i+1}`,name:`${strategies[Math.floor(i/sorted.length)%6]} ${String(i+1).padStart(4,"0")}`,strategy:strategies[Math.floor(i/sorted.length)%6],stockId:sorted[i%sorted.length].stockId,cash:10000,shares:40})),skipDuplicates:true});
  // Mix all six strategies within each company, including existing populations.
  // Change behaviour only: never refill wallets or replace held inventory.
  const assignments=JSON.stringify(Array.from({length:BOT_COUNT},(_,i)=>({id:`market-bot-${i+1}`,strategy:strategies[Math.floor(i/sorted.length)%6],name:`${strategies[Math.floor(i/sorted.length)%6]} ${String(i+1).padStart(4,"0")}`})));
  await tx.$executeRaw`UPDATE "BotAgent" b SET "strategy"=x."strategy","name"=x."name" FROM jsonb_to_recordset(${assignments}::jsonb) AS x("id" text,"strategy" text,"name" text) WHERE b."id"=x."id" AND b."strategy"<>x."strategy"`;
}

export async function runBots(tx: Prisma.TransactionClient, stocks: SimStock[], day: number, tick: number) {
  const flow=new Map<string,BotFlow>();
  if(!stocks.length)return flow;
  if(tick%60===0 || await tx.botAgent.count() < BOT_COUNT)await ensureBots(tx,stocks);
  const agents=await tx.botAgent.findMany({orderBy:{id:'asc'},skip:(tick%Math.ceil(BOT_COUNT/BOT_BATCH))*BOT_BATCH,take:BOT_BATCH});
  const updates:{id:string;cash:number;shares:number}[]=[];
  const trades:Prisma.BotTradeCreateManyInput[]=[];
  const net=new Map<string,number>();
  for(const bot of agents){
    const stock=stocks.find(s=>s.stockId===bot.stockId),state=stock?.activeStock[0];
    if(!stock||!state)continue;
    const order=decideBot(bot.strategy,stock.currentPrice,stock.basePrice,state.lastReturn,state.eventTicksLeft>0?state.eventDirection:0,bot.cash,bot.shares);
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
