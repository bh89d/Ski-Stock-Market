import assert from 'node:assert/strict';
import prisma from '../config/db';
import {ENGINE_LOCK} from '../game/rules';
import {ensureCompanies,companyCatalog} from '../game/companyCatalog';
import {ensureBots,runBots,BOTS_PER_COMPANY} from '../game/bots';
const rollback=new Error('ROLLBACK_CATALOG');
try{await prisma.$transaction(async tx=>{
 await tx.$executeRaw`SELECT pg_advisory_xact_lock(${ENGINE_LOCK})`;
 const existing=await tx.stock.findMany({orderBy:{stockId:'asc'}});
 const wallets=await tx.botAgent.findMany({orderBy:{id:'asc'}});
 await ensureCompanies(tx);
 const stocks=await tx.stock.findMany({include:{activeStock:true}});
 await ensureBots(tx,stocks);
 const count=await tx.company.count();const population=await tx.botAgent.count();
 await ensureCompanies(tx);await ensureBots(tx,stocks);
 assert.equal(await tx.company.count(),count);assert.equal(await tx.botAgent.count(),population);
 assert.equal(await tx.company.count({where:{companyName:{in:companyCatalog.map(c=>c.companyName)}}}),20);
 assert.deepEqual(await tx.stock.findMany({where:{stockId:{in:existing.map(s=>s.stockId)}},orderBy:{stockId:'asc'}}),existing);
 assert.deepEqual(await tx.botAgent.findMany({where:{id:{in:wallets.map(b=>b.id)}},orderBy:{id:'asc'}}),wallets);
 for(const stock of stocks)assert((await tx.botAgent.count({where:{stockId:stock.stockId}}))>=BOTS_PER_COMPANY);
 const random=Math.random;
 try{Math.random=()=>0;const flow=await runBots(tx,stocks.map(s=>({...s,currentPrice:s.basePrice,activeStock:s.activeStock.map(a=>({...a,eventTicksLeft:20,eventDirection:1,lastReturn:.01}))})),1,1);for(const stock of stocks)assert((flow.get(stock.stockId)?.trades??0)>0,'Every listing gets trading activity');}finally{Math.random=random;}
 console.log(`Verified ${count} companies and ${population} bots; existing prices/wallets preserved; repeated seeding is idempotent.`);
 throw rollback;
},{maxWait:30000,timeout:120000});}catch(e){if(e!==rollback)throw e;console.log('All catalog test changes rolled back.');}finally{await prisma.$disconnect();}
process.exit(0);
