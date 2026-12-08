import { useEffect, useState } from "react";
import { getStockHistory, type stockHistoryDTO } from "../api/api";
import { Area, Brush, ReferenceLine, CartesianGrid, Line, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { movementClass, signed } from "../utils/priceDisplay";

export function RenderLongGraph({ stockId }: { stockId: string }) {
  const [data, setData] = useState<stockHistoryDTO[]>([]);
  const [status, setStatus] = useState("Loading recorded history...");
  const [hours, setHours] = useState(0);
  const [average, setAverage] = useState(true);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const rows: stockHistoryDTO[] = await getStockHistory(stockId);
        if (active) { setData(rows.filter(r => Number.isFinite(r.price) && r.price > 0 && Number.isFinite(Date.parse(r.createdAt))).sort((a,b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))); setStatus(""); }
      } catch { if (active) setStatus("History couldn't refresh. Please try again shortly."); }
      finally { if (active) timer = setTimeout(load, 60000); }
    }
    void load();
    return () => { active = false; clearTimeout(timer); };
  }, [stockId]);
  const points = data.map((r, i) => ({ day: r.gameDay, time: Date.parse(r.createdAt), price: r.price, average: i < 9 ? null : data.slice(i - 9, i + 1).reduce((sum, p) => sum + p.price, 0) / 10 })).filter(r => !hours || r.time >= Date.now() - hours * 3600000);
  const first = points[0], last = points.at(-1);
  const change = first && last ? (last.price / first.price - 1) * 100 : 0;
  const high = Math.max(...points.map(p => p.price)), low = Math.min(...points.map(p => p.price));
  let peak = 0, drawdown = 0;
  for (const point of points) { peak = Math.max(peak, point.price); drawdown = Math.min(drawdown, (point.price / peak - 1) * 100); }
  const color = change > 0 ? "var(--positive)" : change < 0 ? "var(--negative)" : "#b9b19e";
  return <section className="history-section" aria-label="Long-term price analysis"><p className="eyebrow">ZOOM OUT</p><div className="chart-toolbar"><h2>The bigger picture</h2><div className="chart-switch" role="group" aria-label="History window">{[[24, "24h"], [72, "3 days"], [0, "Available"]].map(([value, label]) => <button key={value} aria-pressed={hours === value} onClick={() => setHours(Number(value))}>{label}</button>)}</div></div>
    <p className="section-copy">Compare price with its recent average and the window-start reference. Drag the handles below the chart to zoom in; summary metrics cover the selected time window.</p>
    {status && <p role="status" className="chart-caption">{status}</p>}
    {points.length < 2 ? <p className="empty-state">Not enough recorded prices in this window yet. Try Available or check back later.</p> : <>
      <dl className="analysis-strip"><div><dt>Window change</dt><dd className={movementClass(change)}>{signed(change)}%</dd></div><div><dt>Sampled low / high</dt><dd>{low.toFixed(2)} / {high.toFixed(2)}</dd></div><div><dt>Largest dip from a peak</dt><dd className={movementClass(drawdown)}>{signed(drawdown)}%</dd></div></dl>
      <p className="chart-caption">First / latest sample: {first.price.toFixed(2)} / {last!.price.toFixed(2)} cr. {new Set(points.map(p => p.day).filter(d => d != null)).size} tagged game days. Older untagged samples remain in history.</p><label className="average-toggle"><input type="checkbox" checked={average} onChange={e => setAverage(e.target.checked)} /> Show 10-sample moving average</label>
      <div className="history-plot" role="img" aria-label={`Recorded history: ${signed(change)} percent change; low ${low.toFixed(2)}, high ${high.toFixed(2)}.`}><ResponsiveContainer width="100%" height={380}><ComposedChart data={points} margin={{top: 16, right: 12, left: 0, bottom: 12}}><CartesianGrid vertical={false} stroke="var(--rule)" strokeDasharray="3 5" /><XAxis dataKey="time" type="number" domain={["dataMin", "dataMax"]} minTickGap={55} tickFormatter={n => new Date(n).toLocaleString([], {month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"})} /><YAxis width={62} domain={[(n: number) => Math.max(0, n * .98), (n: number) => n * 1.02]} tickFormatter={n => n.toFixed(1)} /><Tooltip contentStyle={{background:"#22211b",border:"1px solid #77705e",color:"#eee8d5"}} labelFormatter={n => new Date(Number(n)).toLocaleString()} formatter={v => typeof v === "number" ? `${v.toFixed(2)} cr` : "—"} /><Area name="Price" dataKey="price" stroke={color} fill={color} fillOpacity={.18} strokeWidth={3} dot={false} isAnimationActive={false} /><ReferenceLine y={first.price} stroke="#77705e" strokeDasharray="3 5" label={{value:"Window start",fill:"#b9b19e",fontSize:10,position:"insideTopLeft"}} /><Brush dataKey="time" height={24} stroke="#77705e" fill="#22211b" travellerWidth={8} tickFormatter={n => new Date(n).toLocaleDateString()} />{average && <Line name="10-sample average" dataKey="average" stroke="#d6cfbb" strokeDasharray="5 5" dot={false} isAnimationActive={false} />}</ComposedChart></ResponsiveContainer></div>
      <p className="chart-caption">{points.length} recorded samples · {new Date(first.time).toLocaleString()} — {new Date(last!.time).toLocaleString()}. Up to 1,440 recent samples from the last 7 days. Lines connect available samples across gaps.</p>
      <p className="chart-caption">The average smooths the last 10 recorded prices, not 10 days. Largest dip measures the biggest fall from an earlier peak within this window; neither predicts the next move.</p>
    </>}
  </section>;
}
