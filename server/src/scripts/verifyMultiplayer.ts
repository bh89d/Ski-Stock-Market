import 'dotenv/config';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {Pool} from 'pg';
import {PrismaClient, type Prisma} from '@prisma/client';
import {PrismaPg} from '@prisma/adapter-pg';
import {executeOrder} from '../game/orders';
import {placePending,processPending} from '../game/pendingOrders';
import {syncRounds} from '../game/rounds';

// Separate committed transactions need a separate schema, not production fixtures.
// No public tables or production engine locks are used by this test.
const schema=`ski_test_${randomUUID().replaceAll('-','')}`;
const url=new URL(process.env.DATABASE_URL!);url.hostname=url.hostname.replace('-pooler','');
const pool=new Pool({connectionString:url.toString(),options:`-c search_path=${schema}`,max:12});
const db=new PrismaClient({adapter:new PrismaPg(pool,{schema})});
const lock=123000000+parseInt(schema.slice(-6),16);
let created=false;
const transaction=<T>(run:(tx:Prisma.TransactionClient)=>Promise<T>)=>db.$transaction(async tx=>{await tx.$executeRaw`SELECT pg_advisory_xact_lock(${lock})`;return run(tx);},{maxWait:30000,timeout:30000});
try{
 assert(/^ski_test_[a-f0-9]{32}$/.test(schema));
 let sql=execFileSync(process.execPath,['node_modules/prisma/build/index.js','migrate','diff','--from-empty','--to-schema','prisma/schema.prisma','--script'],{encoding:'utf8'});
 sql=sql.replace('CREATE SCHEMA IF NOT EXISTS "public";','');
 assert(sql.includes('CREATE TABLE "User"')&&!sql.includes('"public"'),'Test DDL must be unqualified and isolated');
 await pool.query(`CREATE SCHEMA "${schema}"`);created=true;
 await pool.query(sql);
 assert.equal((await pool.query('SHOW search_path')).rows[0].search_path,schema);
 await db.marketClock.create({data:{id:1,currentMarketTick:5,currentPhase:'OPEN',currentTime:new Date(),days:1}});
 const company=await db.company.create({data:{companyName:'Isolated test company',industry:'FOOD',annualRevenue:1,netWorth:1,establishedAt:new Date()}});
 const stock=await db.stock.create({data:{companyId:company.companyId,tickerSymbol:'TEST',basePrice:100,currentPrice:100,dayHigh:100,dayLow:100,allTimeHigh:100,allTimeLow:100}});
 const user=await db.user.create({data:{username:'test',email:'test@example.invalid',password:'not-a-login'}});
 const fresh=()=>db.marketClock.update({where:{id:1},data:{currentTime:new Date()}});
 const buy=(key:string,qty=1)=>transaction(tx=>executeOrder(tx,user.userId,stock.stockId,qty,'BUY',key));
 await fresh();await Promise.all(Array.from({length:8},()=>buy('same-retry',2)));
 assert.equal(await db.ledger.count(),1);assert.equal((await db.user.findUniqueOrThrow({where:{userId:user.userId}})).balance,800);
 await fresh();const competing=await Promise.allSettled(Array.from({length:12},(_,i)=>buy(`competing-${i}`)));
 assert.equal(competing.filter(r=>r.status==='fulfilled').length,8);
 assert.equal((await db.user.findUniqueOrThrow({where:{userId:user.userId}})).balance,0);
 assert.equal((await db.portfolio.findFirstOrThrow()).quantity,10);
 await fresh();const sells=await Promise.allSettled(Array.from({length:8},(_,i)=>transaction(tx=>executeOrder(tx,user.userId,stock.stockId,2,'SELL',`sell-${i}`))));
 assert.equal(sells.filter(r=>r.status==='fulfilled').length,5);assert.equal(await db.portfolio.count(),0);
 await fresh();const order=await transaction(tx=>placePending(tx,user.userId,{stockId:stock.stockId,action:'BUY',kind:'LIMIT',quantity:4,triggerPrice:100,requestId:'race-order'}));
 await Promise.all([transaction(tx=>processPending(tx,1,true)),transaction(tx=>tx.pendingOrder.updateMany({where:{id:order.id,userId:user.userId,status:'OPEN'},data:{status:'CANCELLED'}}))]);
 const outcome=await db.pendingOrder.findUniqueOrThrow({where:{id:order.id}});
 const fills=await db.ledger.count({where:{requestId:`pending:${order.id}`}});
 assert(['FILLED','CANCELLED'].includes(outcome.status));assert.equal(fills,outcome.status==='FILLED'?1:0);
 await fresh();await Promise.all([transaction(tx=>syncRounds(tx,1,0)),transaction(tx=>syncRounds(tx,1,0))]);
 assert.equal(await db.gameRound.count(),1);
 await Promise.all([transaction(tx=>syncRounds(tx,10,420)),transaction(tx=>syncRounds(tx,10,420))]);
 assert.equal((await db.roundEntry.findFirstOrThrow()).finalWealth,1000);
 await db.marketClock.update({where:{id:1},data:{currentPhase:'CLOSED'}});
 await assert.rejects(()=>buy('closed'),/closed/);
 await buy('same-retry',2); // Lost responses can be retried even after close.
 assert.equal(await db.ledger.count({where:{requestId:'same-retry'}}),1);
 console.log('PASS: concurrent retries, overspending, overselling, fill/cancel race, duplicate settlement and reconnect-after-close.');
}finally{
 await db.$disconnect();
 if(created)await pool.query(`DROP SCHEMA "${schema}" CASCADE`);
 await pool.end();
 console.log('Isolated test schema removed; live market tables were not touched.');
}
