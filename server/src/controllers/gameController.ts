import type { Request, Response } from "express";
import prisma from "../config/db";
import { cents } from "../game/rules";
import { BOTS_PER_COMPANY, COHORTS } from '../game/bots';

export async function getGameFeed(_req:Request,res:Response) {
  const [clock,events,activity,bots,companies,round]=await Promise.all([
    prisma.marketClock.findUnique({where:{id:1}}),
    prisma.marketEvent.findMany({orderBy:{createdAt:"desc"},take:20,include:{stock:{select:{tickerSymbol:true,companyId:true}}}}),
    prisma.botTrade.findMany({orderBy:{createdAt:"desc"},take:20}),
    prisma.botAgent.groupBy({by:["strategy"],_count:true}),
    prisma.stock.findMany({select:{stockId:true,tickerSymbol:true,companyId:true}}),
    prisma.gameRound.findFirst({orderBy:{startDay:"desc"},include:{entries:{include:{user:{select:{username:true,balance:true,portfolio:{include:{stock:{select:{currentPrice:true}}}}}}}}}}),
  ]);
  const volume=await prisma.marketCandle.aggregate({where:{gameDay:clock?.days??-1},_sum:{volume:true,trades:true}});
  const simulation={populationTarget:companies.length*BOTS_PER_COMPANY,agentsPerTick:Math.ceil(bots.reduce((sum,b)=>sum+b._count,0)/COHORTS),volume:volume._sum.volume??0,trades:volume._sum.trades??0};
  const leaderboard=round?.entries.filter(e=>e.eligible).map(e=>({username:e.user.username,returnPercent:e.startingWealth>0?((e.finalWealth??(e.user.balance+e.user.portfolio.reduce((s,p)=>s+p.quantity*p.stock.currentPrice,0)))/e.startingWealth-1)*100:0})).sort((a,b)=>b.returnPercent-a.returnPercent)||[];
  return res.json({data:{clock,simulation,events:events.map(e=>({...e,remainingTicks:clock?.currentPhase==="OPEN" && e.gameDay===clock?.days&&e.gameTick!=null?Math.max(0,e.durationTicks-(clock.currentMarketTick-1-e.gameTick)):0})),activity:activity.map(t=>({...t,ticker:companies.find(s=>s.stockId===t.stockId)?.tickerSymbol})),bots,round:round?{id:round.id,startDay:round.startDay,endDay:round.endDay,endedAt:round.endedAt}:null,leaderboard:leaderboard.slice(0,20)}});
}

export async function getDashboard(req:Request,res:Response) {
  const userId=req.user!.userId;
  const [user,history,entries,sales]=await Promise.all([
    prisma.user.findUniqueOrThrow({where:{userId},select:{username:true,balance:true,startingCapital:true,watchlist:true,onboardingDone:true,portfolio:{include:{stock:{include:{company:true}}}}}}),
    prisma.equitySnapshot.findMany({where:{userId},orderBy:[{gameDay:"desc"},{gameTick:"desc"}],take:500}),
    prisma.roundEntry.findMany({where:{userId},include:{round:true},orderBy:{round:{startDay:"desc"}},take:4}),
    prisma.ledger.findMany({where:{userId,transaction:"SELL"},select:{id:true,price:true,quantity:true,avgBuyPrice:true,time:true,stock:{select:{tickerSymbol:true}}}}),
  ]);
  const holdingsValue=cents(user.portfolio.reduce((s,p)=>s+p.quantity*p.stock.currentPrice,0));
  const unrealized=cents(user.portfolio.reduce((s,p)=>s+(p.stock.currentPrice-(p.avgBuyPrice??p.stock.currentPrice))*p.quantity,0));
  const results=await Promise.all(entries.map(async entry=>{
    const peers=await prisma.roundEntry.findMany({where:{roundId:entry.roundId,eligible:true},include:{user:{select:{balance:true,portfolio:{include:{stock:{select:{currentPrice:true}}}}}}}});
    const score=(value:number,start:number)=>start>0?(value/start-1)*100:0;
    const ret=score(entry.finalWealth??(user.balance+holdingsValue),entry.startingWealth);
    const rank=entry.eligible ? 1+peers.filter(e=>score(e.finalWealth??(e.user.balance+e.user.portfolio.reduce((s,p)=>s+p.quantity*p.stock.currentPrice,0)),e.startingWealth)>ret).length : null;
    const trades=sales.filter(t=>t.time>=entry.round.startedAt&&(!entry.round.endedAt||t.time<=entry.round.endedAt)).map(t=>({ticker:t.stock.tickerSymbol,pnl:cents((t.price-(t.avgBuyPrice??t.price))*t.quantity)})).sort((a,b)=>b.pnl-a.pnl);
    return {...entry,returnPercent:ret,rank,bestTrade:trades[0]??null,worstTrade:trades.at(-1)??null};
  }));
  return res.json({data:{...user,holdingsValue,totalWealth:cents(user.balance+holdingsValue),overallPnl:cents(user.balance+holdingsValue-user.startingCapital),unrealized,realized:cents(sales.reduce((s,t)=>s+(t.price-(t.avgBuyPrice??t.price))*t.quantity,0)),history:history.reverse(),rounds:results}});
}

export async function updatePreferences(req:Request,res:Response) {
  const data:{watchlist?:string[];onboardingDone?:boolean}={};
  if (Array.isArray(req.body.watchlist)) {
    const ids=req.body.watchlist.filter((id:unknown):id is string=>typeof id==="string").slice(0,100);
    const companies=await prisma.company.findMany({where:{companyId:{in:ids}},select:{companyId:true}});
    data.watchlist=companies.map(c=>c.companyId);
  }
  if (typeof req.body.onboardingDone==="boolean") data.onboardingDone=req.body.onboardingDone;
  await prisma.user.update({where:{userId:req.user!.userId},data});
  return res.json({data:{saved:true}});
}
