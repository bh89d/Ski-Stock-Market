import type { Request, Response } from "express";
import prisma from "../config/db";
import { randomUUID } from "node:crypto";
import { executeOrder } from "../game/orders";
import { ENGINE_LOCK, validateOrder } from "../game/rules";

async function execute(req: Request, res: Response, action: "BUY" | "SELL") {
  const { stockId, quantity } = req.body;
  const userId=req.user?.userId;
  const requestId=typeof req.body.requestId==="string" && req.body.requestId.length<=100 ? req.body.requestId : randomUUID();
  if (!userId) return res.status(401).json({error:"Sign in to trade"});
  if(requestId.startsWith('pending:'))return res.status(400).json({error:'Invalid market request identifier'});
  if (typeof stockId !== "string" || !validateOrder(quantity)) return res.status(400).json({error:"Enter a positive whole number of shares"});
  try {
    const result=await prisma.$transaction(async tx=>{
      // Shared lock serializes engine transitions and trades, preventing races
      // in balance, inventory, market phase and round settlement.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${ENGINE_LOCK})`;
      return executeOrder(tx,userId,stockId,quantity,action,requestId);
    },{maxWait:15000,timeout:30000});
    return res.json({status:"success",data:result});
  } catch (err) { return res.status(400).json({error:err instanceof Error ? err.message : "Trade failed"}); }
}
export const buyStock=(req:Request,res:Response)=>execute(req,res,"BUY");
export const sellStock=(req:Request,res:Response)=>execute(req,res,"SELL");
