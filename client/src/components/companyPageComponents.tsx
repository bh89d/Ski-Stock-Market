import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { getSingleStockPortfolio, getUser, getOrders, tradeStock, type companyWithStockDTO, type PortfolioItemDTO, type userDTO } from "../api/api";
import { movementClass, signed } from "../utils/priceDisplay";

type Props = { company: companyWithStockDTO };
const money = (value: number) => value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function CurrentPriceInfo({ company, change }: Props & { change: number }) {
  const s = company.stock;
  const position = s.dayHigh > s.dayLow ? Math.max(0, Math.min(100, (s.currentPrice - s.dayLow) / (s.dayHigh - s.dayLow) * 100)) : 50;
  return <section className="price-summary">
    <div><p className="eyebrow">{s.tickerSymbol} / PRICE IN CREDITS</p><div className="quote-value">{money(s.currentPrice)}</div><p className={movementClass(change)}>{signed(change)}% today</p></div>
    <div className="session-range"><p className="eyebrow">TODAY'S RANGE</p><div className="range-track"><span style={{ left: `${position}%` }} /></div><div className="range-labels"><span>{money(s.dayLow)} <small>Low</small></span><span>{money(s.dayHigh)} <small>High</small></span></div></div>
  </section>;
}

export function AnalyticalMetrics({ company }: Props) {
  const s = company.stock;
  const compact = (n: number) => Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(n);
  return <section className="company-facts"><div><p className="eyebrow">THE COMPANY, AT A GLANCE</p><h2>Behind the ticker</h2><p className="section-copy">{company.description} {company.riskProfile??"Balanced"} price behaviour. Established in {new Date(company.establishedAt).getFullYear()}. A little context for your next move.</p></div>
    <dl className="facts-grid">{[["News-adjusted reference",`${money(s.referencePrice??s.basePrice)} cr`],["Annual revenue", compact(company.annualRevenue)], ["Net worth", compact(company.netWorth)], ["Previous close", `${money(s.previousClose)} cr`], ["Traded volume", `${s.volume.toLocaleString()} shares`], ["Recorded low", `${money(s.allTimeLow)} cr`], ["Recorded high", `${money(s.allTimeHigh)} cr`]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <p className="chart-caption">The reference reflects the company outlook after news. It is not a guaranteed future price.</p>
  </section>;
}

export function TradePanel({ company, marketOpen = false }: Props & {marketOpen?:boolean}) {
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [step, setStep] = useState<"input" | "review" | "processing" | "success">("input");
  const [quantity, setQuantity] = useState("1");
  const [user, setUser] = useState<userDTO>();
  const [portfolio, setPortfolio] = useState<PortfolioItemDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [reserved,setReserved]=useState({cash:0,shares:0});
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [receipt, setReceipt] = useState({ quantity: 0, total: 0 });
  const loadedStock = useRef<string | null>(null);
  const submitting = useRef(false);
  const requestId = useRef(crypto.randomUUID());
  const title = useRef<HTMLHeadingElement>(null);
  const stockId = company.stock.stockId;
  const signedIn = Boolean(localStorage.getItem("token"));
  useEffect(() => {
    let active = true;
    if (!signedIn) { setLoading(false); return; }
    setLoading(loadedStock.current !== stockId);
    Promise.all([getUser(), getSingleStockPortfolio(stockId),getOrders()]).then(([u, p, orders]) => { if (active) { loadedStock.current=stockId; setUser(u); setPortfolio(p); const open=orders.filter(o=>o.status==='OPEN');setReserved({cash:open.filter(o=>o.action==='BUY').reduce((sum,o)=>sum+Math.round(o.quantity*o.triggerPrice*100)/100,0),shares:open.filter(o=>o.action==='SELL'&&o.stockId===stockId).reduce((sum,o)=>sum+o.quantity,0)});setError(""); } }).catch(() => { if (active) setError("Couldn't load your balance and shares. Please retry or sign in again."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [stockId, signedIn, attempt]);
  useEffect(()=>{const refresh=()=>setAttempt(a=>a+1);const timer=setInterval(refresh,15000);window.addEventListener('trade-complete',refresh);return()=>{clearInterval(timer);window.removeEventListener('trade-complete',refresh);};},[]);
  useEffect(() => { if (step !== "input") title.current?.focus(); }, [step]);
  const qty = Number(quantity);
  const total = qty * company.stock.currentPrice;
  const owned = portfolio?.quantity ?? 0;
  const limit = side === "buy" ? Math.max(0,Math.floor(((user?.balance ?? 0)-reserved.cash) / company.stock.currentPrice)) : Math.max(0,owned-reserved.shares);
  const valid = marketOpen && Number.isSafeInteger(qty) && qty > 0 && qty <= limit && Number.isFinite(total);
  const pnl = portfolio?.avgBuyPrice != null ? (company.stock.currentPrice - portfolio.avgBuyPrice) * qty : null;
  function reset() { requestId.current=crypto.randomUUID();setStep("input"); setQuantity("1"); setError(""); }
  async function execute() {
    if (submitting.current || !valid) return;
    submitting.current = true; setError(""); setStep("processing");
    try {
      const result = await tradeStock({ stockId, quantity: qty, action: side, requestId:requestId.current });
      setReceipt({ quantity: result.quantity, total: side === "buy" ? result.totalCost : result.totalRevenue });
      window.dispatchEvent(new Event('trade-complete'));
      setStep("success");
      try { const [u, p] = await Promise.all([getUser(), getSingleStockPortfolio(stockId)]); setUser(u); setPortfolio(p); }
      catch { setUser(undefined); setError("Trade completed. Refresh your account before making another trade."); }
    } catch (err) { const apiError=(err as {response?:{data?:{error?:string}}}).response?.data?.error;setError(apiError || "Trade couldn't be confirmed. Check your trade journal and balance before trying again."); setStep("review"); }
    finally { submitting.current = false; }
  }
  return <aside className="trade-ticket" aria-label="Trade shares" aria-busy={loading || step === "processing"}>
    <p className="eyebrow">YOUR NEXT MOVE / {company.stock.tickerSymbol}</p>
    <h2 ref={title} tabIndex={-1}>{step === "success" ? "Move made." : step === "processing" ? "Placing your trade..." : step === "review" ? "Review your move" : "Make it yours."}</h2>
    {!marketOpen && <p className="round-banner">Market closed. Orders are not queued. The live countdown shows when trading returns.</p>}
    {portfolio && owned>0 && <div className="position-note"><p className="eyebrow">YOUR POSITION / {owned} SHARES</p><p>Average paid: {(portfolio.avgBuyPrice??0).toFixed(2)} cr</p><strong className={movementClass((company.stock.currentPrice-(portfolio.avgBuyPrice??company.stock.currentPrice))*owned)}>{signed((company.stock.currentPrice-(portfolio.avgBuyPrice??company.stock.currentPrice))*owned)} cr unrealized</strong></div>}
    {!signedIn ? <><p className="section-copy">Back this company or take your profits. Sign in to trade with game credits.</p><Link className="button ticket-primary" to="/home/signin">Sign in to trade</Link><Link className="ticket-link" to="/home/register">New here? Join the game</Link></> : loading ? <p role="status" className="section-copy">Getting your balance and shares...</p> : step === "success" ? <div role="status"><p className="receipt-mark" aria-hidden="true">✓</p><p>{side === "buy" ? "Bought" : "Sold"} {receipt.quantity} {company.stock.tickerSymbol} shares.</p><dl className="ticket-summary"><div><dt>{side === "buy" ? "Paid" : "Received"}</dt><dd>{money(receipt.total)} cr</dd></div></dl><button className="ticket-primary" onClick={reset}>Another move</button><Link className="ticket-link" to="/user/transactions">View trade journal →</Link></div> : !user ? <><p className="section-copy">Your account isn't ready yet.</p><button onClick={() => setAttempt(a => a + 1)}>Retry account</button><Link className="ticket-link" to="/home/signin">Sign in again</Link></> : <>
      <ol className="trade-progress" aria-label="Trade progress"><li className={step === "input" ? "current" : ""}>01 Quantity</li><li className={step === "review" ? "current" : ""}>02 Review</li><li className={step === "processing" ? "current" : ""}>03 Place</li></ol>
      {step === "input" && <><div className="trade-tabs" role="group" aria-label="Trade action">{(["buy", "sell"] as const).map(action => <button key={action} aria-pressed={side === action} onClick={() => { setSide(action); setQuantity("1"); setError(""); }}>{action === "buy" ? "Buy shares" : "Sell shares"}</button>)}</div>
      <div className="ticket-account"><span>Available <strong>{money(Math.max(0,user.balance-reserved.cash))} cr</strong></span><span>You own <strong>{owned} shares</strong></span></div>
      {(reserved.cash>0||reserved.shares>0)&&<p className="chart-caption">Reserved for open orders: {money(reserved.cash)} cr / {reserved.shares} shares in this company.</p>}
      <label className="quantity-label" htmlFor="trade-quantity">Number of shares</label><div className="quantity-control"><button aria-label="Decrease quantity" disabled={qty <= 1 || !Number.isFinite(qty)} onClick={() => setQuantity(String(qty - 1))}>−</button><input id="trade-quantity" type="number" inputMode="numeric" min="1" max={limit} step="1" value={quantity} onChange={e => setQuantity(e.target.value)} /><button aria-label="Increase quantity" disabled={qty >= limit || !Number.isFinite(qty)} onClick={() => setQuantity(String(qty + 1))}>+</button></div>
      <div className="quantity-presets">{[1, 5, 10].map(n => <button key={n} disabled={n > limit} onClick={() => setQuantity(String(n))}>{n}</button>)}<button disabled={limit < 1} onClick={() => setQuantity(String(limit))}>Max {limit}</button></div>
      {limit === 0 && <p className="section-copy">{side === "sell" ? "No shares to sell yet. Buy some to start your position." : "You don't have enough credits for one share."}</p>}</>}
      <dl className="ticket-summary">{step !== "input" && <div><dt>{side === "buy" ? "Buying" : "Selling"}</dt><dd>{qty} {company.stock.tickerSymbol}</dd></div>}<div><dt>Price per share</dt><dd>{money(company.stock.currentPrice)} cr</dd></div><div className="ticket-total"><dt>Estimated {side === "buy" ? "cost" : "proceeds"}</dt><dd>{money(Number.isFinite(total) && qty > 0 ? total : 0)} cr</dd></div>{side === "sell" && pnl !== null && qty > 0 && <div><dt>Estimated profit / loss</dt><dd className={movementClass(pnl)}>{signed(pnl)} cr</dd></div>}<div><dt>Credits after trade</dt><dd>{valid ? money(user.balance + (side === "buy" ? -total : total)) : "—"}</dd></div></dl>
      <p className="chart-caption">Market order · The final price is set when your trade executes.</p>
      {step === "input" ? <button className="ticket-primary" disabled={!valid} onClick={() => { setError(""); setStep("review"); }}>Review {side} →</button> : step === "review" ? <><button className="ticket-primary" disabled={!valid} onClick={execute}>Confirm {side} · {qty} shares</button>{!valid && <p role="alert" className="loss">Your quote or available balance changed. Edit this trade.</p>}<div className="ticket-secondary"><button onClick={() => setStep("input")}>Edit quantity</button><button onClick={reset}>Cancel</button></div></> : <p role="status" className="section-copy">Sending your order. Please wait...</p>}
    </>}
    {error && <p role="alert" className="ticket-error">{error}</p>}
  </aside>;
}
