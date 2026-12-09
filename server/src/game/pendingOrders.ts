import type {Prisma} from '@prisma/client';
import {cents,validateOrder} from './rules';
import {staleClock} from './timing';
import {executeOrder} from './orders';
import {orderTriggered} from './orderTriggers';
export async function placePending(tx:Prisma.TransactionClient,userId:string,input:{stockId:string;action:string;kind:string;quantity:number;triggerPrice:number;requestId:string}){
 const {stockId,action,kind,quantity,requestId}=input;const triggerPrice=cents(input.triggerPrice);
 if(!validateOrder(quantity)||!Number.isFinite(input.triggerPrice)||triggerPrice<=0||triggerPrice>1e9||!['BUY','SELL'].includes(action)||!['LIMIT','STOP'].includes(kind)||(kind==='STOP'&&action!=='SELL')||typeof stockId!=='string'||typeof requestId!=='string'||!requestId||requestId.length>100)throw new Error('Invalid order. Use whole shares and a positive trigger price.');
 const previous=await tx.pendingOrder.findUnique({where:{userId_requestId:{userId,requestId}}});
 if(previous){if(previous.stockId!==stockId||previous.action!==action||previous.kind!==kind||previous.quantity!==quantity||previous.triggerPrice!==triggerPrice)throw new Error('This request already belongs to a different order.');return previous;}
 const clock=await tx.marketClock.findUniqueOrThrow({where:{id:1}});
 if(clock.currentPhase!=='OPEN'||staleClock(clock.currentTime))throw new Error('Place orders while the market is open and connected.');
 await tx.stock.findUniqueOrThrow({where:{stockId}});
 const open=await tx.pendingOrder.findMany({where:{userId,status:'OPEN'}});
 if(open.length>=20)throw new Error('You can have up to 20 open orders.');
 const user=await tx.user.findUniqueOrThrow({where:{userId}});
 if(action==='BUY'&&cents(user.balance-open.filter(o=>o.action==='BUY').reduce((sum,o)=>sum+cents(o.quantity*o.triggerPrice),0))<cents(quantity*triggerPrice))throw new Error('Not enough unreserved credits.');
 const position=await tx.portfolio.findUnique({where:{userId_stockId:{userId,stockId}}});
 if(action==='SELL'&&(position?.quantity??0)-open.filter(o=>o.stockId===stockId&&o.action==='SELL').reduce((sum,o)=>sum+o.quantity,0)<quantity)throw new Error('Not enough unreserved shares.');
 return tx.pendingOrder.create({data:{userId,stockId,action,kind,quantity,triggerPrice,requestId,gameDay:clock.days}});
}
export async function processPending(tx:Prisma.TransactionClient,day:number,open:boolean){
 await tx.pendingOrder.updateMany({where:{status:'OPEN',OR:[{gameDay:{lt:day}},...(!open?[{gameDay:day}]:[])]},data:{status:'EXPIRED',reason:'Day order expired at the closing bell.'}});
 if(!open)return;
 const orders=await tx.pendingOrder.findMany({where:{status:'OPEN',gameDay:day},orderBy:[{createdAt:'asc'},{id:'asc'}]});
 const stocks=await tx.stock.findMany();
 for(const order of orders){
  const stock=stocks.find(s=>s.stockId===order.stockId);
  if(!stock||!orderTriggered(order.kind,order.action,stock.currentPrice,order.triggerPrice))continue;
  // Release this reservation inside the same locked transaction as the fill.
  await tx.pendingOrder.update({where:{id:order.id},data:{status:'FILLED',fillPrice:stock.currentPrice}});
  await executeOrder(tx,order.userId,order.stockId,order.quantity,order.action as 'BUY'|'SELL',`pending:${order.id}`);
 }
}
