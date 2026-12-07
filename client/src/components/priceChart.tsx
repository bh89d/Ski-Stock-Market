import { useState } from "react";
import { toCandles, type PriceSample } from "../utils/candles";
import { movementClass } from "../utils/priceDisplay";

export function PriceChart({ samples }: { samples: PriceSample[] }) {
  const [mode, setMode] = useState<"candles" | "line">("candles");
  const [minutes, setMinutes] = useState(5);
  const [selected, setSelected] = useState<number>();
  const candles = toCandles(samples, minutes * 60000).slice(-48);
  const active = candles.find(candle => candle.time === selected) ?? candles.at(-1);
  const width = 760, height = 280, left = 65, right = 18, top = 16, bottom = 36;
  const min = Math.min(...candles.map(c => c.low)), max = Math.max(...candles.map(c => c.high));
  const padding = Math.max((max - min) * 0.15, max * 0.002, 0.01);
  const low = Math.max(0, min - padding), high = max + padding;
  const y = (price: number) => top + (high - price) / (high - low) * (height - top - bottom);
  const start = candles[0]?.time ?? 0, end = candles.at(-1)?.time ?? start;
  const slot = (width - left - right) / Math.max(1, (end - start) / (minutes * 60000) + 1);
  const x = (time: number) => left + ((time - start) / (minutes * 60000) + 0.5) * slot;
  const candleWidth = Math.max(2, Math.min(13, slot * 0.55));
  const timeLabel = (time: number) => new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return <section className="price-chart" aria-label="Price chart">
    <div className="chart-toolbar"><h2>Price action</h2>
      <div className="chart-switch" role="group" aria-label="Chart style">{(["candles", "line"] as const).map(value => <button key={value} aria-pressed={mode === value} onClick={() => setMode(value)}>{value === "candles" ? "Candles" : "Line"}</button>)}</div>
      <div className="chart-switch" role="group" aria-label="Candle interval">{[5, 15, 60].map(value => <button key={value} aria-pressed={minutes === value} onClick={() => { setMinutes(value); setSelected(undefined); }}>{value === 60 ? "1h" : `${value}m`}</button>)}</div>
    </div>
    {active ? <>
      <div className="ohlc-readout"><span>{new Date(active.time).toLocaleDateString([], { month: "short", day: "numeric" })} {timeLabel(active.time)}</span>{(["open", "high", "low", "close"] as const).map(key => <span key={key}>{key[0].toUpperCase()} <strong className={movementClass(active.close - active.open)}>{active[key].toFixed(2)}</strong></span>)}</div>
      <svg className="candle-chart" viewBox={`0 0 ${width} ${height}`} role="group" aria-label={`${minutes}-minute ${mode === "candles" ? "candlestick" : "closing price line"} chart. Focus a candle to read its prices.`}>
        {[0, 1, 2, 3, 4].map(i => { const value = low + (high - low) * i / 4; return <g key={i}><line x1={left} x2={width - right} y1={y(value)} y2={y(value)} stroke="var(--rule)" strokeDasharray="3 5" /><text x={left - 10} y={y(value) + 4} textAnchor="end">{value.toFixed(2)}</text></g>; })}
        {mode === "line" && <polyline className={movementClass(candles.at(-1)!.close - candles[0].open)} points={candles.map(c => `${x(c.time)},${y(c.close)}`).join(" ")} fill="none" stroke="currentColor" strokeWidth="2" />}
        {candles.map(candle => <g key={candle.time} className={`candle ${movementClass(candle.close - candle.open)}`} tabIndex={0} role="img" aria-label={`${new Date(candle.time).toLocaleString()}: open ${candle.open.toFixed(2)}, high ${candle.high.toFixed(2)}, low ${candle.low.toFixed(2)}, close ${candle.close.toFixed(2)}; ${candle.samples} samples`} onMouseEnter={() => setSelected(candle.time)} onFocus={() => setSelected(candle.time)} onClick={() => setSelected(candle.time)}>
          <rect x={x(candle.time) - Math.max(candleWidth, 12) / 2} y={top} width={Math.max(candleWidth, 12)} height={height - top - bottom} fill="transparent" />
          {mode === "candles" ? <><line x1={x(candle.time)} x2={x(candle.time)} y1={y(candle.high)} y2={y(candle.low)} stroke="currentColor" strokeWidth="1.5" /><rect x={x(candle.time) - candleWidth / 2} y={Math.min(y(candle.open), y(candle.close))} width={candleWidth} height={Math.max(1.5, Math.abs(y(candle.open) - y(candle.close)))} fill="currentColor" /></> : <circle cx={x(candle.time)} cy={y(candle.close)} r={2.5} fill="currentColor" />}
        </g>)}
        {[...new Set([0, Math.floor((candles.length - 1) / 2), candles.length - 1])].map(i => <text key={i} x={x(candles[i].time)} y={height - 10} textAnchor="middle">{timeLabel(candles[i].time)}</text>)}
      </svg>
      <p className="chart-caption">{minutes}-minute candles from recorded price samples, not every tick. Gaps mean no samples; the latest candle may still be forming. Times are local.</p>
    </> : <p className="empty-state">Waiting for recorded prices. Candles will appear as the game runs.</p>}
  </section>;
}
