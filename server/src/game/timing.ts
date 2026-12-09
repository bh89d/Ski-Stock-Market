const configured=Number(process.env.MARKET_TICK_MS??5000);
export const TICK_MS=Number.isFinite(configured)&&configured>=1000?configured:5000;
// No offline trading: after an outage resume the persisted tick, not a burst
// of unseen price changes. Short scheduling jitter keeps its original cadence.
export function nextTickTime(previous:Date,now:Date,tickMs=TICK_MS) {
  const elapsed=now.getTime()-previous.getTime();
  if(elapsed<tickMs)return null;
  return elapsed>tickMs*3?now:new Date(previous.getTime()+tickMs);
}
export function staleClock(time:Date,now=Date.now()) {return now-time.getTime()>Math.max(20000,TICK_MS*3);}
