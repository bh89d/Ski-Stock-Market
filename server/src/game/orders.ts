import type { Prisma } from "@prisma/client";
import { cents, validateOrder } from "./rules";
import { recordCandles } from './candles';
import { staleClock } from './timing';
export async function executeOrder(tx:Prisma.TransactionClient,userId:string,stockId:string,quantity:number,action:"BUY"|"SELL",requestId:string) {
  if(!validateOrder(quantity))throw new Error("Enter a positive whole number of shares");
  const previous=await tx.ledger.findUnique({where:{userId_requestId:{userId,requestId}}});
  if(previous){if(previous.stockId!==stockId||previous.quantity!==quantity||previous.transaction!==action)throw new Error("This request already executed. Check the trade journal before placing another order.");const total=cents(previous.price*quantity);return {stockId,quantity,totalCost:total,totalRevenue:total,buyPrice:previous.price,price:previous.price};}
      const clock=await tx.marketClock.findUnique({where:{id:1}});
      if (clock?.currentPhase!=="OPEN") throw new Error("Market is closed. Orders are not queued; return when it opens.");
      if(staleClock(clock.currentTime))throw new Error('Market is reconnecting. Please wait for fresh prices before trading.');
      const user=await tx.user.findUniqueOrThrow({where:{userId}});
      const stock=await tx.stock.findUniqueOrThrow({where:{stockId}});
      const position=await tx.portfolio.findUnique({where:{userId_stockId:{userId,stockId}}});
      const total=cents(stock.currentPrice*quantity);
      const reserved=await tx.pendingOrder.findMany({where:{userId,status:'OPEN'}});
      if(action==='BUY'&&cents(user.balance-reserved.filter(o=>o.action==='BUY').reduce((sum,o)=>sum+cents(o.quantity*o.triggerPrice),0))<total)throw new Error('Not enough credits: some credits are reserved for open orders.');
      if(action==='SELL'&&(position?.quantity??0)-reserved.filter(o=>o.action==='SELL'&&o.stockId===stockId).reduce((sum,o)=>sum+o.quantity,0)<quantity)throw new Error("You don't own enough unreserved shares. Cancel an open order first.");
      if (action==="BUY" && user.balance<total) throw new Error("Not enough credits at the latest price");
      if (action==="SELL" && (position?.quantity??0)<quantity) throw new Error("You don't own enough shares");
      const round=await tx.gameRound.findFirst({where:{endedAt:null},orderBy:{startDay:"desc"}});
      if (round) {
        const holdings=await tx.portfolio.findMany({where:{userId},include:{stock:true}});
        await tx.roundEntry.upsert({where:{roundId_userId:{roundId:round.id,userId}},create:{roundId:round.id,userId,startingWealth:cents(user.balance+holdings.reduce((s,p)=>s+p.quantity*p.stock.currentPrice,0)),eligible:false},update:{}});
      }
      const newQuantity=(position?.quantity??0)+(action==="BUY" ? quantity : -quantity);
      const average=action==="BUY" ? ((position?.avgBuyPrice??0)*(position?.quantity??0)+total)/newQuantity : position?.avgBuyPrice??0;
      if (newQuantity===0) await tx.portfolio.delete({where:{userId_stockId:{userId,stockId}}});
      else await tx.portfolio.upsert({where:{userId_stockId:{userId,stockId}},create:{userId,stockId,quantity:newQuantity,avgBuyPrice:average},update:{quantity:newQuantity,avgBuyPrice:average}});
      await tx.user.update({where:{userId},data:{balance:cents(user.balance+(action==="BUY" ? -total : total))}});
      await tx.stock.update({where:{stockId},data:{volume:{increment:quantity}}});
      await recordCandles(tx,[{stockId,gameDay:clock.days,tick:Math.max(0,clock.currentMarketTick-1),open:stock.currentPrice,close:stock.currentPrice,volume:quantity,trades:1}]);
      await tx.ledger.create({data:{userId,stockId,quantity,transaction:action,price:stock.currentPrice,avgBuyPrice:action==="SELL" ? position!.avgBuyPrice : null,time:new Date(),requestId,gameDay:clock.days,gameTick:Math.max(0,clock.currentMarketTick-1)}});
      return {stockId,quantity,totalCost:total,totalRevenue:total,buyPrice:stock.currentPrice,price:stock.currentPrice};
}
