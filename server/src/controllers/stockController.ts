import { getStock } from "../services/marketState";
import type { Response, Request } from "express";
import prisma from "../config/db";
export const getStockCandles=async(req:Request,res:Response)=>{
  const stockId=req.params.id;
  const day=Number(req.query.day);
  if(typeof stockId!=="string" || !Number.isSafeInteger(day) || day<1)return res.status(400).json({error:"Valid stock and game day required"});
  res.setHeader('Cache-Control','no-store');
  const data=await prisma.marketCandle.findMany({where:{stockId,gameDay:day},orderBy:{bucketTick:'asc'}});
  return res.json({data});
};

export const getStocks = async(_req: Request, res: Response) => {
  const stocks = getStock().map((stock) => ({
    stockId: stock.stockId,
    tickerSymbol: stock.tickerSymbol,
    companyName: stock.company.companyName,
    currentPrice: stock.currentPrice,
    changePercent: ((stock.currentPrice - stock.basePrice) / stock.basePrice) * 100
  }));
  return res.status(200).json({
    status: "succes",
    data : stocks
  });
}

export const getStockHistory = async(req: Request, res: Response) => {
  const { id } = req.params;
  if (typeof id !== "string") {
    return res.status(400).json({err: "Invalid stock id" })
  } 
  const stocks = await prisma.priceHistory.findMany({
    where: {stockId: id},
    orderBy: {createdAt: 'desc'},
    take: 1440,
    select: { 
      price :true, gameDay: true, gameTick: true,
      createdAt: true}
  });

  return res.status(200).json({
    status: "success",
    data: stocks.reverse()});
}

export const getSingleStock = async(req: Request, res:  Response) => {
  const {id} = req.params;
  if (typeof id !== "string") {
    return res.status(400).json({ error: "Invalid Stock Id " })
  }
  const fetchStock = await prisma.stock.findUnique({
    where: {stockId: id},
    select : {
      stockId: true,
      currentPrice: true,
      company: {
        select: {
          companyName: true
        },
      },
    },
  });

  return res.status(200).json({ 
    status: "success",
    data : fetchStock
  });
}
