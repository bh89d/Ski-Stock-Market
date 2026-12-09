export type PriceSample = { price: number; createdAt: string };
export type Candle = { time: number; open: number; high: number; low: number; close: number; samples: number; volume?:number; trades?:number };

// Rebucket complete base candles without losing intrabucket extrema or volume.
export function aggregateCandles(rows:Candle[],intervalMs:number):Candle[] {
  if(!Number.isFinite(intervalMs)||intervalMs<5*60000||intervalMs%(5*60000)!==0)throw new Error('Invalid candle interval');
  const buckets=new Map<number,Candle>();
  for(const row of [...rows].sort((a,b)=>a.time-b.time)){
    const time=Math.floor(row.time/intervalMs)*intervalMs;
    const existing=buckets.get(time);
    if(existing){existing.high=Math.max(existing.high,row.high);existing.low=Math.min(existing.low,row.low);existing.close=row.close;existing.samples+=row.samples;existing.volume=(existing.volume??0)+(row.volume??0);existing.trades=(existing.trades??0)+(row.trades??0);}
    else buckets.set(time,{...row,time});
  }
  return [...buckets.values()];
}

// Recorded quotes only: gaps stay gaps, and no missing highs/lows are invented.
export function toCandles(samples: PriceSample[], intervalMs: number): Candle[] {
  if (!Number.isFinite(intervalMs) || intervalMs <= 0) throw new Error("Invalid candle interval");
  const ordered = samples.map(sample => ({ price: sample.price, time: Date.parse(sample.createdAt) }))
    .filter(sample => Number.isFinite(sample.time) && Number.isFinite(sample.price) && sample.price > 0)
    .sort((a, b) => a.time - b.time);
  const buckets = new Map<number, Candle>();
  for (const sample of ordered) {
    const time = Math.floor(sample.time / intervalMs) * intervalMs;
    const candle = buckets.get(time);
    if (candle) {
      candle.high = Math.max(candle.high, sample.price);
      candle.low = Math.min(candle.low, sample.price);
      candle.close = sample.price;
      candle.samples++;
    } else buckets.set(time, { time, open: sample.price, high: sample.price, low: sample.price, close: sample.price, samples: 1 });
  }
  return [...buckets.values()];
}
