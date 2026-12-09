import { RenderGraph } from "../components/renderGraph";
import { CurrentPriceInfo, TradePanel } from "../components/companyPageComponents.tsx";
import { useParams } from "react-router-dom";
import { useState, useEffect } from "react";
import type { CompanyStockTimeDTO } from "../api/api";
import { getSingleCompany } from "../api/api";
import { HeaderCompanyPage } from "../components/header";
import { percentageChange } from "../utils/util.ts";
import { AnalyticalMetrics } from "../components/companyPageComponents.tsx";
import { RenderLongGraph } from "../components/renderLongGraph.tsx";
import { AdvancedOrders } from '../components/advancedOrders';


export function CompanyPage() {
  const [data, setData] = useState<CompanyStockTimeDTO | null>(null);
  const { companyId } = useParams();
  const [change, setChange] = useState<number>(0);

  const [error, setError] = useState(false);
  useEffect(() => {
    if (!companyId) return;
    let active = true;
    setData(null);
    setError(false);
    async function refresh() {
      try {
        const next: CompanyStockTimeDTO = await getSingleCompany(companyId!);
        if (!active) return;
        setData(next);
        setError(false);
        setChange(next.company.stock.previousClose === 0 ? 0 : Number(percentageChange(next.company.stock.previousClose, next.company.stock.currentPrice)));
      } catch { if (active) setError(true); }
    }
    void refresh();
    const interval = setInterval(refresh, 5000);
    return () => { active = false; clearInterval(interval); };
  }, [companyId]);
  if (!companyId) {
    return <p>Invalid Company ID</p>;
  }


  if (!data) {
    return <p className="page empty-state" role="status">{error ? "This company is unavailable right now. Reconnecting..." : "Getting your next move ready..."}</p>;
  }


  return (
    <div className="page">
      <HeaderCompanyPage company={data.company} />
      {data.company.stock.events?.[0] && <aside className="event-note" aria-label="Latest company event">
        <p className="eyebrow">LATEST EVENT / {new Date(data.company.stock.events[0].createdAt).toLocaleString()}</p>
        <strong>{data.company.stock.events[0].headline}</strong>
        <p>{data.company.stock.events[0].reason}</p>
      </aside>}
      <CurrentPriceInfo company={data.company} change={change} />
      <div className="play-layout">
        <RenderGraph key={`${data.company.stock.stockId}-${data.time.days}`} company={data.company} clock={data.time} />
        <TradePanel key={`trade-${data.company.stock.stockId}`} company={data.company} marketOpen={data.time.currentPhase === "OPEN"} />
      </div>

      <AdvancedOrders key={data.company.stock.stockId} stockId={data.company.stock.stockId} price={data.company.stock.currentPrice} marketOpen={data.time.currentPhase==='OPEN'} />
      <AnalyticalMetrics company={data.company} />
      <RenderLongGraph
        stockId={data.company.stock.stockId}
      />
    </div>
  );
}
