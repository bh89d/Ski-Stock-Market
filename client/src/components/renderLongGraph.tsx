import { useEffect, useState } from "react";
import type { stockHistoryDTO } from "../api/api";
import { getStockHistory } from "../api/api";
import { LongTermChart, type LongTermChartPoint } from "./chart";

export function RenderLongGraph({ stockId }: { stockId: string }) {
  const [data, setData] = useState<LongTermChartPoint[]>([]);
  const [status, setStatus] = useState("Loading price history...");
  useEffect(() => {
    let active = true;
    setData([]);
    async function load() {
      try {
        const history: stockHistoryDTO[] = await getStockHistory(stockId);
        const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
        const points = history.map(item => ({ time: new Date(item.createdAt).getTime(), price: item.price }))
          .filter(point => point.time >= cutoff && Number.isFinite(point.price))
          .sort((a, b) => a.time - b.time);
        if (active) {
          setData(points);
          setStatus(points.length < 2 ? "Fresh start. Price history will appear as the game runs." : "");
        }
      } catch { if (active) setStatus("Price history is temporarily unavailable."); }
    }
    void load();
    const timer = setInterval(load, 60000);
    return () => { active = false; clearInterval(timer); };
  }, [stockId]);
  return <div className="mt-10">
    <p className="pb-10 text-4xl font-bold">Price history</p>
    {status ? <p role="status">{status}</p> : <LongTermChart data={data} />}
  </div>;
}
