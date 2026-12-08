// Engine: 420 open ticks, then 180 closed ticks before the next session.
export function gameTime(tick: number) {
  const safe = Math.max(0, Math.min(tick, 600));
  const minutes = Math.floor(safe <= 420 ? 9 * 60 + safe : 16 * 60 + (safe - 420) * 1020 / 180) % 1440;
  const hours = Math.floor(minutes / 60);
  return `${String(hours % 12 || 12).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")} ${hours >= 12 ? "PM" : "AM"}`;
}
export function liveClock(clock: { currentMarketTick: number; currentPhase: string; currentTime: string; serverTime?: string; tickMs?: number }, elapsedMs: number) {
  const tickMs = clock.tickMs && clock.tickMs > 0 ? clock.tickMs : 5000;
  const serverAge = clock.serverTime ? Math.max(0, Date.parse(clock.serverTime) - Date.parse(clock.currentTime)) : 0;
  const age = serverAge + Math.max(0, elapsedMs);
  const stale = !Number.isFinite(age) || age > Math.max(20000, tickMs * 3);
  const closed = clock.currentPhase === "CLOSED";
  // currentMarketTick is the NEXT tick to process. The transition is committed
  // when tick 420 (close) or 600 (open) finishes; only the server changes phase.
  const remaining = Math.max(0, ( (closed ? 601 : 421) - clock.currentMarketTick) * tickMs - age);
  const seconds = Math.ceil(remaining / 1000);
  return { stale, time: gameTime(stale ? clock.currentMarketTick : Math.min(closed ? 600 : 420, clock.currentMarketTick + age / tickMs)), countdown: `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, "0")}s`, waiting: remaining === 0, closed };
}
