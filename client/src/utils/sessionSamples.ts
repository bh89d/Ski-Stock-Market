export type SessionSample = { price: number; gameDay?: number | null; gameTick?: number | null };
// Never infer a game day from wall time: the game can pause between ticks.
export function sessionSamples(rows: SessionSample[], day: number) {
  const ticks = new Map<number, SessionSample>();
  for (const row of rows) if (row.gameDay === day && row.gameTick != null && row.gameTick >= 0 && Number.isFinite(row.price) && row.price > 0) ticks.set(row.gameTick, row);
  return [...ticks.entries()].sort(([a], [b]) => a - b).map(([tick,row]) => ({price: row.price, createdAt: new Date((9 * 60 + tick * 420 / 480) * 60000).toISOString()}));
}
