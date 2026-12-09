import type { Prisma } from '@prisma/client';
export type CandleUpdate={stockId:string;gameDay:number;tick:number;open:number;close:number;volume:number;trades:number};
export function candleRecord(row:CandleUpdate) {
  return {...row,bucketTick:Math.floor(row.tick/5)*5,high:Math.max(row.open,row.close),low:Math.min(row.open,row.close)};
}
// One compact OHLCV row per five game minutes, updated atomically under the
// shared engine/order lock. Never manufactures history for missing periods.
export async function recordCandles(tx:Prisma.TransactionClient, rows:CandleUpdate[]) {
  if(!rows.length)return;
  const json=JSON.stringify(rows.map(candleRecord));
  await tx.$executeRaw`
    INSERT INTO "MarketCandle" ("stockId","gameDay","bucketTick","open","high","low","close","volume","trades","updates","updatedAt")
    SELECT x."stockId",x."gameDay",x."bucketTick",x."open",x."high",x."low",x."close",x."volume",x."trades",1,NOW()
    FROM jsonb_to_recordset(${json}::jsonb) AS x("stockId" text,"gameDay" int,"bucketTick" int,"open" float8,"high" float8,"low" float8,"close" float8,"volume" int,"trades" int)
    ON CONFLICT ("stockId","gameDay","bucketTick") DO UPDATE SET
      "high"=GREATEST("MarketCandle"."high",EXCLUDED."high"),
      "low"=LEAST("MarketCandle"."low",EXCLUDED."low"),
      "close"=EXCLUDED."close",
      "volume"="MarketCandle"."volume"+EXCLUDED."volume",
      "trades"="MarketCandle"."trades"+EXCLUDED."trades",
      "updates"="MarketCandle"."updates"+1,"updatedAt"=NOW()`;
}
