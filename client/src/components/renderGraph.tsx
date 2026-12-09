import { useState, useEffect } from "react";
import { getStockHistory, getStockCandles, getLedger, type MarketCandleDTO, type LedgerItemDTO, type stockHistoryDTO, type companyWithStockDTO, type marketClockDTO } from "../api/api";
import { PriceChart } from "./priceChart";
import { movementClass, signed } from "../utils/priceDisplay";
import { sessionSamples } from "../utils/sessionSamples";

export function RenderGraph({ company, clock }: { company: companyWithStockDTO; clock: marketClockDTO }) {
  const [samples, setSamples] = useState<stockHistoryDTO[]>([]);
  const [observed, setObserved] = useState<stockHistoryDTO[]>([]);
  const [error, setError] = useState(false);
  const [recorded,setRecorded]=useState<MarketCandleDTO[]>();
  const stock = company.stock;
  const [trades,setTrades]=useState<LedgerItemDTO[]>([]);
  useEffect(()=>{if(!localStorage.getItem('token'))return;let active=true;const load=async()=>{try{const rows=await getLedger();if(active)setTrades(rows);}catch{/* Price chart stays usable if private trade history is unavailable. */}};void load();window.addEventListener('trade-complete',load);return()=>{active=false;window.removeEventListener('trade-complete',load);};},[stock.stockId]);
  useEffect(() => {
    if (clock.currentPhase === "CLOSED") return;
    const tick = Math.max(0, clock.currentMarketTick - 1);
    setObserved(rows => [...rows.filter(r => r.gameTick !== tick && r.gameDay === clock.days), {price: stock.currentPrice, createdAt: clock.currentTime, gameDay: clock.days, gameTick: tick}]);
  }, [clock.currentMarketTick, clock.days, clock.currentPhase, clock.currentTime, stock.currentPrice]);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const candles = await getStockCandles(stock.stockId,clock.days);
        if (!Array.isArray(candles)) throw new Error("Invalid candles");
        if (active) { setRecorded(candles); setError(false); }
      } catch { if (active) setError(true);try{const history=await getStockHistory(stock.stockId);if(active)setSamples(history);}catch{/* Keep last known data. */} }
      finally { if (active) timer = setTimeout(refresh, 5000); }
    }
    void refresh();
    return () => { active = false; clearTimeout(timer); };
  }, [stock.stockId, clock.days]);
  const today = sessionSamples([...samples, ...observed], clock.days);
  const fullCandles=recorded?.map(c=>({time:(9*60+c.bucketTick)*60000,open:c.open,high:c.high,low:c.low,close:c.close,samples:c.updates,volume:c.volume,trades:c.trades}));
  const first = fullCandles?.[0]?.open ?? today[0]?.price;
  const move = first ? (stock.currentPrice / first - 1) * 100 : null;
  const position = stock.dayHigh > stock.dayLow ? Math.max(0,Math.min(100,(stock.currentPrice-stock.dayLow)/(stock.dayHigh-stock.dayLow)*100)) : 50;
  return <div className="live-column">{error && <p role="status" className="chart-caption">History couldn't refresh. Showing available quotes.</p>}<PriceChart recorded={fullCandles} samples={today} gameDay={clock.days} trades={trades.filter(t=>t.stockId===stock.stockId && t.gameDay===clock.days && t.gameTick!=null).map(t=>({time:(9*60+t.gameTick!)*60000,price:t.price,action:t.transaction,quantity:t.quantity}))} /><p className="chart-caption">B / S markers show your most recent buys and sells where recorded chart samples exist.</p>
    <section className="session-insight" aria-label="Today's session"><div className="chart-toolbar"><h2>Today's pulse</h2><span className="eyebrow">DAY {clock.days} / {clock.currentPhase}</span></div><dl className="pulse-grid"><div><dt>Since first sample</dt><dd className={move === null ? "neutral" : movementClass(move)}>{move === null ? "—" : `${signed(move)}%`}</dd></div><div><dt>Session range</dt><dd>{(stock.dayHigh-stock.dayLow).toFixed(2)} cr</dd></div><div><dt>Below session high</dt><dd>{stock.dayHigh > 0 ? ((stock.dayHigh-stock.currentPrice)/stock.dayHigh*100).toFixed(2) : "0.00"}%</dd></div></dl><dl className="session-flow"><div><dt>Recorded session volume</dt><dd>{recorded?.reduce((s,c)=>s+c.volume,0).toLocaleString()??"?"} shares</dd></div><div><dt>Executed trades</dt><dd>{recorded?.reduce((s,c)=>s+c.trades,0).toLocaleString()??"?"}</dd></div></dl><p className="eyebrow">CURRENT PRICE WITHIN TODAY'S RANGE</p><div className="pulse-meter"><span style={{width:`${position}%`}} /></div><div className="range-labels"><span>{stock.dayLow.toFixed(2)} <small>Session low</small></span><span>{stock.dayHigh.toFixed(2)} <small>Session high</small></span></div><p className="section-copy">{position > 75 ? "Trading near today's high." : position < 25 ? "Trading near today's low." : "Trading in the middle of today's range."} {recorded ? `${recorded.length} persisted 5-minute candles this session.` : `${today.length} observed quotes this session.`} A new game day starts a fresh live chart.</p></section>
  </div>;
}
