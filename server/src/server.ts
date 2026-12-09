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

const MARKET_TICK_MS = Number(process.env.MARKET_TICK_MS ?? 5000);


async function startServer() {
  await prisma.$transaction(async tx=>{
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${ENGINE_LOCK})`;
    const clock=await tx.marketClock.findUnique({where:{id:1}});
    if(clock)await syncRounds(tx,clock.days,clock.currentMarketTick);
    await ensureBots(tx,await tx.stock.findMany({include:{activeStock:true}}));
  },{maxWait:30000,timeout:60000});
  let ticking = false;
  setInterval(async () => {
    if (ticking) return;
    ticking = true;
    try {
      await priceEngine();
    } catch (err) {
      console.error("Market tick failed:", err);
    } finally {
      ticking = false;
    }
  }, MARKET_TICK_MS);
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`The server is running on port ${PORT}`)
  });
}

startServer();


