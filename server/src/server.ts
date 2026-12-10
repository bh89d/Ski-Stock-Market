import express from "express";
import { config } from "dotenv";
import authRoutes from "./routes/authRoutes.js";
import { priceEngine } from "./priceEngine/priceEngine";
import stockRoutes from "./routes/stockRoutes";
import companyRoutes from "./routes/companyRoutes";
import marketRoutes from "./routes/marketRoutes";
import tradeRoutes from "./routes/tradeRoutes";
import portfolioRouter from "./routes/portfolioRoutes";
import userRoutes from "./routes/userRoutes";
import cors from "cors";
import prisma from "./config/db";
import { ENGINE_LOCK } from "./game/rules";
import { syncRounds } from "./game/rounds";
import { ensureBots } from "./game/bots";
import { TICK_MS, staleClock } from './game/timing';
import {ensureCompanies} from './game/companyCatalog';

config();
const app = express();

//Security middlewares
app.use(cors());

//Body parsing middlewares
app.use(express.json());

//API routes
app.use("/home", authRoutes);
app.use("/stock", stockRoutes);
app.use("/company", companyRoutes);
app.use("/market", marketRoutes);
app.use("/trade", tradeRoutes);
app.use("/portfolio", portfolioRouter);
app.use("/user", userRoutes)

const PORT = Number(process.env.PORT);

app.get('/health',async (_req,res)=>{
  try {const clock=await prisma.marketClock.findUnique({where:{id:1}});const healthy=!!clock&&!staleClock(clock.currentTime);res.status(healthy?200:503).json({status:healthy?'ready':'recovering',lastTick:clock?.currentTime,revision:process.env.RENDER_GIT_COMMIT??process.env.APP_REVISION??null});}
  catch {res.status(503).json({status:'database unavailable'});}
});


async function startServer() {
  await prisma.$transaction(async tx=>{
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${ENGINE_LOCK})`;
    await ensureCompanies(tx);
    const clock=await tx.marketClock.findUnique({where:{id:1}});
    if(clock)await syncRounds(tx,clock.days,clock.currentMarketTick);
    await ensureBots(tx,await tx.stock.findMany({include:{activeStock:true}}));
  },{maxWait:30000,timeout:60000});
  let ticking = false;
  const timer=setInterval(async () => {
    if (ticking) return;
    ticking = true;
    try {
      await priceEngine();
    } catch (err) {
      console.error("Market tick failed:", err);
    } finally {
      ticking = false;
    }
  }, Math.min(TICK_MS,1000));
  const server=app.listen(PORT, "0.0.0.0", () => {
    console.log(`The server is running on port ${PORT}`)
  });
  const shutdown=()=>{clearInterval(timer);server.close(()=>{void prisma.$disconnect().finally(()=>process.exit(0));});setTimeout(()=>process.exit(1),30000).unref();};
  process.once('SIGTERM',shutdown);process.once('SIGINT',shutdown);
}

// Startup can race a database wake-up; retry instead of leaving an inert app.
async function boot(){try{await startServer();}catch(error){console.error('Startup failed; retrying in 5 seconds',error);setTimeout(boot,5000);}}
void boot();


