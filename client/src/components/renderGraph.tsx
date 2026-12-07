import { useState, useEffect } from "react";
import { getStockHistory, type stockHistoryDTO } from "../api/api";
import { PriceChart } from "./priceChart";

export function RenderGraph({ stockId }: { stockId: string }) {
  const [samples, setSamples] = useState<stockHistoryDTO[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    setSamples([]); setError(false);
    async function refresh() {
      try {
        const history = await getStockHistory(stockId);
        if (!Array.isArray(history)) throw new Error("Invalid history");
        if (active) { setSamples(history); setError(false); }
      } catch { if (active) setError(true); }
      finally { if (active) timer = setTimeout(refresh, 15000); }
    }
    void refresh();
    return () => { active = false; clearTimeout(timer); };
  }, [stockId]);
  return <div>{error && <p role="status" className="chart-caption">Price history could not refresh. Reconnecting...</p>}<PriceChart samples={samples} /></div>;
}