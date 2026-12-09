import { useId, useState } from "react";
import { toCandles, aggregateCandles, type Candle, type PriceSample } from "../utils/candles";
import { movementClass } from "../utils/priceDisplay";

export function PriceChart({ samples, gameDay, recorded, trades = [] }: { samples: PriceSample[]; gameDay?: number; recorded?:Candle[]; trades?: {time:number;price:number;action:string;quantity:number}[] }) {
  const gradient = useId();
  const [mode, setMode] = useState<"candles" | "line">("candles");
  const [minutes, setMinutes] = useState(5);
  const [selected, setSelected] = useState<number>();
  const candles = recorded ? aggregateCandles(recorded,minutes*60000) : toCandles(samples, minutes * 60000);
  const active = candles.find(candle => candle.time === selected) ?? candles.at(-1);
  const width = 760, height = 380, left = 65, right = 55, top = 24, bottom = 36;
  const min = Math.min(...candles.map(c => c.low)), max = Math.max(...candles.map(c => c.high));
  const padding = Math.max((max - min) * 0.15, max * 0.002, 0.01);
  const low = Math.max(0, min - padding), high = max + padding;
  const y = (price: number) => top + (high - price) / (high - low) * (height - top - bottom);
  const slot = (width - left - right) / Math.max(1, candles.length);
  const x = (time: number) => left + (candles.findIndex(c => c.time === time) + .5) * slot;
  const candleWidth = Math.max(2, Math.min(24, slot * 0.7));
  const timeLabel = (time: number) => new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", ...(gameDay != null ? {timeZone:"UTC"} : {}) });
  const trend = candles.length ? movementClass(candles.at(-1)!.close - candles[0].open) : "neutral";
  return <section className="price-chart" aria-label="Price chart">
    <div className="chart-toolbar"><h2>Price action</h2>
      <div className="chart-switch" role="group" aria-label="Chart style">{(["candles", "line"] as const).map(value => <button key={value} aria-pressed={mode === value} onClick={() => setMode(value)}>{value === "candles" ? "Candles" : "Line"}</button>)}</div>
      <div className="chart-switch" role="group" aria-label="Candle interval">{[5, 15, 60].map(value => <button key={value} aria-pressed={minutes === value} onClick={() => { setMinutes(value); setSelected(undefined); }}>{value === 60 ? "1h" : `${value}m`}</button>)}</div>
    </div>
    {active ? <>
      <div className="ohlc-readout"><span>{gameDay != null ? `Day ${gameDay}` : new Date(active.time).toLocaleDateString()} / {timeLabel(active.time)}</span>{(["open", "high", "low", "close"] as const).map(key => <span key={key}>{key[0].toUpperCase()} <strong className={movementClass(active.close - active.open)}>{active[key].toFixed(2)}</strong></span>)}</div>
      <svg className="candle-chart" viewBox={`0 0 ${width} ${height}`} onPointerMove={event => { const bounds = event.currentTarget.getBoundingClientRect(); const px = (event.clientX - bounds.left) / bounds.width * width; const index = Math.max(0, Math.min(candles.length - 1, Math.floor((px - left) / slot))); setSelected(candles[index]?.time); }} onPointerLeave={() => setSelected(undefined)} role="group" aria-label={`${minutes}-minute ${mode === "candles" ? "candlestick" : "closing price line"} chart. Focus a candle to read its prices.`}>
        <defs><linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={trend === "gain" ? "#79cea0" : trend === "loss" ? "#f08080" : "#b9b19e"} stopOpacity={mode === "line" ? .4 : .18} /><stop offset="100%" stopColor={trend === "gain" ? "#79cea0" : trend === "loss" ? "#f08080" : "#b9b19e"} stopOpacity=".01" /></linearGradient></defs>
        <g className={trend}><path d={`M ${x(candles[0].time)} ${height-bottom} L ${candles.map(c => `${x(c.time)} ${y(c.close)}`).join(" L ")} L ${x(candles.at(-1)!.time)} ${height-bottom} Z`} fill={`url(#${gradient})`} /></g>
        {[0, 1, 2, 3, 4].map(i => { const value = low + (high - low) * i / 4; return <g key={i}><line x1={left} x2={width - right} y1={y(value)} y2={y(value)} stroke="var(--rule)" strokeDasharray="3 5" /><text x={left - 10} y={y(value) + 4} textAnchor="end">{value.toFixed(2)}</text></g>; })}
        <line x1={x(active.time)} x2={x(active.time)} y1={top} y2={height-bottom} stroke="#eee8d5" opacity=".3" strokeDasharray="3 4" />
        <line x1={left} x2={width-right} y1={y(candles.at(-1)!.close)} y2={y(candles.at(-1)!.close)} stroke="#ff8066" strokeDasharray="4 4" opacity=".7" />
        {mode === "line" && <polyline className={movementClass(candles.at(-1)!.close - candles[0].open)} points={candles.map(c => `${x(c.time)},${y(c.close)}`).join(" ")} fill="none" stroke="currentColor" strokeWidth="2" />}
        {candles.map(candle => <g key={candle.time} className={`candle ${movementClass(candle.close - candle.open)}`} tabIndex={0} role="img" aria-label={`${gameDay != null ? `Day ${gameDay}, ${timeLabel(candle.time)}` : new Date(candle.time).toLocaleString()}: open ${candle.open.toFixed(2)}, high ${candle.high.toFixed(2)}, low ${candle.low.toFixed(2)}, close ${candle.close.toFixed(2)}; ${candle.samples} samples`} onMouseEnter={() => setSelected(candle.time)} onFocus={() => setSelected(candle.time)} onClick={() => setSelected(candle.time)}>
          <rect x={x(candle.time) - Math.max(candleWidth, 12) / 2} y={top} width={Math.max(candleWidth, 12)} height={height - top - bottom} fill="transparent" />
          {mode === "candles" ? <><line x1={x(candle.time)} x2={x(candle.time)} y1={y(candle.high)} y2={y(candle.low)} stroke="currentColor" strokeWidth="1.5" /><rect x={x(candle.time) - candleWidth / 2} y={Math.min(y(candle.open), y(candle.close))} width={candleWidth} height={Math.max(1.5, Math.abs(y(candle.open) - y(candle.close)))} fill="currentColor" /></> : <circle cx={x(candle.time)} cy={y(candle.close)} r={2.5} fill="currentColor" />}
        </g>)}
        {trades.slice(-20).map((trade,i)=>{const bucket=Math.floor(trade.time/(minutes*60000))*minutes*60000;const candle=candles.find(c=>c.time===bucket);if(!candle)return null;return <g key={i} className="trade-marker" role="img" aria-label={`${trade.action} ${trade.quantity} shares at ${trade.price.toFixed(2)}`}><title>{trade.action} {trade.quantity} at {trade.price.toFixed(2)} cr</title><circle cx={x(bucket)} cy={Math.max(top+10,Math.min(height-bottom-10,y(trade.price)))} r="9" fill="#eee8d5" stroke="#171610"/><text x={x(bucket)} y={Math.max(top+10,Math.min(height-bottom-10,y(trade.price)))+4} textAnchor="middle" style={{fill:'#171610',fontSize:10,fontWeight:700}}>{trade.action==='BUY'?'B':'S'}</text></g>;})}
        {[...new Set([0, Math.floor((candles.length - 1) / 2), candles.length - 1])].map(i => <text key={i} x={x(candles[i].time)} y={height - 10} textAnchor="middle">{timeLabel(candles[i].time)}</text>)}
      </svg>
      {recorded && <div className="volume-chart"><div className="ohlc-readout"><span>VOLUME / {active.volume?.toLocaleString()??0} SHARES</span><span>{active.trades??0} executed trades in selected candle</span></div><svg viewBox={`0 0 ${width} 90`} role="img" aria-label="Executed share volume per candle">{candles.map(c=>{const bar=(c.volume??0)/Math.max(1,...candles.map(v=>v.volume??0))*62;return <rect key={c.time} className={movementClass(c.close-c.open)} x={x(c.time)-Math.max(2,slot*.7)/2} y={70-bar} width={Math.max(2,slot*.7)} height={bar} fill="currentColor" opacity={active.time===c.time?1:.55}><title>{timeLabel(c.time)}: {c.volume??0} shares in {c.trades??0} trades</title></rect>;})}<text x={left} y="87" fill="#b9b19e" fontSize="10">Executed shares · bot + player trades</text></svg></div>}
      <p className="chart-caption">{minutes}-minute game-clock candles · Current day only · Empty intervals compressed. {recorded?'OHLC includes every engine price update; volume counts executed bot and player shares.':'Showing sampled quotes while full candles connect.'} The latest candle is still forming while the market is open.</p>
    </> : <p className="empty-state">Waiting for recorded prices. Candles will appear as the game runs.</p>}
  </section>;
}
