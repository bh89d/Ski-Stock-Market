// Integration assertions are deliberately rolled back, including all test users,
// trades, clock changes, bots, rounds and equity snapshots. Never starts the engine.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import prisma from '../config/db';
import {ENGINE_LOCK} from '../game/rules';
import {executeOrder} from '../game/orders';
import {syncRounds} from '../game/rounds';
import {runBots,BOTS_PER_COMPANY,ensureBots} from '../game/bots';
import {recordCandles} from '../game/candles';
import {placePending,processPending} from '../game/pendingOrders';
import type {activeStock} from '@prisma/client';
const rollback=new Error('ROLLBACK_GAMEPLAY_TEST');
try {
 await prisma.$transaction(async tx=>{
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${ENGINE_LOCK})`;
  const [contender]=await prisma.$queryRaw<{locked:boolean}[]>`SELECT pg_try_advisory_xact_lock(${ENGINE_LOCK}) AS locked`;
  assert.equal(contender.locked,false,'A competing worker cannot enter while a trade transaction owns the lock');
  const clock=await tx.marketClock.findUniqueOrThrow({where:{id:1}});
  const company=await tx.company.create({data:{companyName:`Verification ${randomUUID()}`,industry:'TECHNOLOGY',netWorth:1000,annualRevenue:100,establishedAt:new Date()}});
  const stock=await tx.stock.create({data:{companyId:company.companyId,tickerSymbol:'TEST',basePrice:100,currentPrice:100.25,dayHigh:100.25,dayLow:100.25,allTimeHigh:100.25,allTimeLow:100.25}});
  const user=await tx.user.create({data:{username:`verify-${randomUUID()}`,email:`${randomUUID()}@example.invalid`,password:'not-a-login-hash'}});
  assert.equal(user.balance,1000);
  await tx.marketClock.update({where:{id:1},data:{currentPhase:'OPEN',currentTime:new Date()}});
  await tx.marketClock.update({where:{id:1},data:{currentTime:new Date(0)}});
  await assert.rejects(()=>executeOrder(tx,user.userId,stock.stockId,1,'BUY',randomUUID()),/reconnecting/);
  await tx.marketClock.update({where:{id:1},data:{currentTime:new Date()}});
  const key=randomUUID();await executeOrder(tx,user.userId,stock.stockId,2,'BUY',key);
  await executeOrder(tx,user.userId,stock.stockId,2,'BUY',key);
  assert.equal((await tx.user.findUniqueOrThrow({where:{userId:user.userId}})).balance,799.5);
  assert.equal(await tx.ledger.count({where:{userId:user.userId}}),1);
  await assert.rejects(()=>executeOrder(tx,user.userId,stock.stockId,100,'BUY',randomUUID()),/Not enough/);
  await assert.rejects(()=>executeOrder(tx,user.userId,stock.stockId,3,'SELL',randomUUID()),/don't own/);
  await executeOrder(tx,user.userId,stock.stockId,2,'SELL',randomUUID());
  assert.equal((await tx.user.findUniqueOrThrow({where:{userId:user.userId}})).balance,1000);
  const tradeCandle=await tx.marketCandle.findFirstOrThrow({where:{stockId:stock.stockId}});
  assert.equal(tradeCandle.volume,4);assert.equal(tradeCandle.trades,2);
  // Keep production pending orders out of this rollback-only fixture run.
  await tx.pendingOrder.updateMany({where:{status:'OPEN'},data:{status:'CANCELLED'}});
  const input={stockId:stock.stockId,action:'BUY',kind:'LIMIT',quantity:9,triggerPrice:100,requestId:randomUUID()};
  const pending=await placePending(tx,user.userId,input);
  assert.equal((await placePending(tx,user.userId,input)).id,pending.id);
  await assert.rejects(()=>executeOrder(tx,user.userId,stock.stockId,1,'BUY',randomUUID()),/reserved/);
  await processPending(tx,clock.days,true);
  assert.equal((await tx.pendingOrder.findUniqueOrThrow({where:{id:pending.id}})).status,'OPEN');
  await tx.stock.update({where:{stockId:stock.stockId},data:{currentPrice:99}});
  await processPending(tx,clock.days,true);
  await processPending(tx,clock.days,true);
  assert.equal((await tx.user.findUniqueOrThrow({where:{userId:user.userId}})).balance,109);
  assert.equal(await tx.ledger.count({where:{requestId:`pending:${pending.id}`}}),1);
  const stop=await placePending(tx,user.userId,{...input,action:'SELL',kind:'STOP',triggerPrice:95,requestId:randomUUID()});
  await assert.rejects(()=>executeOrder(tx,user.userId,stock.stockId,1,'SELL',randomUUID()),/unreserved/);
  await tx.stock.update({where:{stockId:stock.stockId},data:{currentPrice:90}});
  await processPending(tx,clock.days,true);
  assert.equal((await tx.pendingOrder.findUniqueOrThrow({where:{id:stop.id}})).fillPrice,90);
  assert.equal((await tx.user.findUniqueOrThrow({where:{userId:user.userId}})).balance,919);
  const expiring=await placePending(tx,user.userId,{...input,quantity:1,triggerPrice:50,requestId:randomUUID()});
  await processPending(tx,clock.days,false);
  assert.equal((await tx.pendingOrder.findUniqueOrThrow({where:{id:expiring.id}})).status,'EXPIRED');
  // Restore the fixture baseline for the round assertions below.
  await tx.user.update({where:{userId:user.userId},data:{balance:1000}});
  await recordCandles(tx,[{stockId:stock.stockId,gameDay:100000,tick:0,open:100,close:110,volume:10,trades:2}]);
  await recordCandles(tx,[{stockId:stock.stockId,gameDay:100000,tick:4,open:110,close:95,volume:20,trades:3}]);
  const merged=await tx.marketCandle.findUniqueOrThrow({where:{stockId_gameDay_bucketTick:{stockId:stock.stockId,gameDay:100000,bucketTick:0}}});
  assert.deepEqual([merged.open,merged.high,merged.low,merged.close,merged.volume,merged.trades],[100,110,95,95,30,5]);
  await tx.marketClock.update({where:{id:1},data:{currentPhase:'CLOSED'}});
  await assert.rejects(()=>executeOrder(tx,user.userId,stock.stockId,1,'BUY',randomUUID()),/closed/);
  const latest=await tx.gameRound.findFirst({orderBy:{startDay:'desc'}});
  const day=(latest?.endDay??clock.days)+1;
  await syncRounds(tx,day,0);
  const round=await tx.gameRound.findFirstOrThrow({orderBy:{startDay:'desc'}});
  const entry=await tx.roundEntry.findUniqueOrThrow({where:{roundId_userId:{roundId:round.id,userId:user.userId}}});
  assert.equal(entry.eligible,true);assert.equal(entry.startingWealth,1000);
  await syncRounds(tx,round.endDay,420);
  assert.equal((await tx.roundEntry.findUniqueOrThrow({where:{id:entry.id}})).finalWealth,1000);
  assert.ok((await tx.gameRound.findUniqueOrThrow({where:{id:round.id}})).endedAt);
  await syncRounds(tx,round.endDay+1,0);
  const newcomer=await tx.user.create({data:{username:`late-${randomUUID()}`,email:`${randomUUID()}@example.invalid`,password:'not-a-login-hash'}});
  await syncRounds(tx,round.endDay+1,60);
  const late=await tx.roundEntry.findFirstOrThrow({where:{userId:newcomer.userId}});
  assert.equal(late.eligible,false);
  const random=Math.random;
  try {
    Math.random=()=>0;
    const populationBefore=await tx.botAgent.count();
    await ensureBots(tx,[{...stock,activeStock:[]}]);
    // Redirect the simulation inside this rollback-only transaction, so the
    // actual bulk-write path is tested even when production bots already exist.
    await tx.botAgent.updateMany({data:{stockId:stock.stockId,cash:10000,shares:40}});
    const pressure=await runBots(tx,[{...stock,activeStock:[{eventTicksLeft:20,eventDirection:1,lastReturn:.01} as activeStock]}],day,0);
    assert.equal(await tx.botAgent.count(),populationBefore+BOTS_PER_COMPANY);
    assert.ok([...pressure.values()].every(value=>Math.abs(value.pressure)<=.003));
    assert.ok(pressure.get(stock.stockId)!.trades>100);
    assert.equal(pressure.get(stock.stockId)!.volume,pressure.get(stock.stockId)!.trades);
    assert.equal(await tx.botAgent.count({where:{OR:[{cash:{lt:0}},{shares:{lt:0}}]}}),0);
  } finally {Math.random=random;}
  throw rollback;
 },{maxWait:30000,timeout:60000});
}catch(err){if(err!==rollback)throw err;console.log('PASS: starting credits, exact balances, idempotent execution, overspend/oversell rejection, closed-market rejection, round enrollment/settlement, late-join eligibility and bounded bot inventories. All test mutations rolled back.');}
finally{await prisma.$disconnect();}
process.exit(0);
