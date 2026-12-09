import { useEffect, useState } from "react";
import { getLedger, type LedgerItemDTO } from "../api/api";
import { movementClass, signed } from "../utils/priceDisplay";
import { Link } from "react-router-dom";

export function UserLedger() {
  const [loading, setLoading] = useState<boolean>(false);
  const [data, setData] = useState<LedgerItemDTO[]>();
  const [error, setError] = useState<string | Error>("");

  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    async function fetchLedger() {
      setLoading(true);
      try {
        const data = await getLedger();
        setData(data);
        setLoading(false);
      } catch {
        setError("Cannot fetch user transaction history right now");
      } finally {
        setLoading(false);
      }
    }
    fetchLedger();
  }, [])
  if (!localStorage.getItem('token')) return <main className="page empty-state"><h2>Your trade journal</h2><p>Sign in to see your buys, sells, and realized profit.</p><Link className="button" to="/home/signin">Sign in</Link></main>;

  if (loading) {
    return (
      <div className="flex min-h-60 items-center justify-center text-lg font-medium text-slate-600">
        Loading transaction history ...
      </div>
    )
  }

  if (error !== "") {
    return (
      <div className="flex min-h-60 items-center justify-center text-lg font-medium text-red-500">
        Cannot fetch transaction history right now...
      </div>
    )
  }

  return (
    <div className="collection-page">
      <div className="mx-auto max-w-5xl">
        <p className="pb-8 text-4xl font-bold text-slate-900">Trade journal</p>

        {!data || data.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-lg text-slate-500 shadow-sm">
            No transactions yet.
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_1.5fr] gap-4 border-b border-slate-200 px-8 py-5 text-sm font-semibold uppercase tracking-wide text-slate-500">
              <div className="flex items-center justify-center">Company</div>
              <div className="flex items-center justify-center">Transaction</div>
              <div className="flex items-center justify-center">Sold/Bought At</div>
              <div className="flex items-center justify-center">Quantity</div>
              <div className="flex items-center justify-center">Realized P/L</div>
              <div className="flex items-center justify-center">Time</div>
            </div>

            {data.map((option, index) => {
              return (
                <div
                  key={option.id}
                  className={`grid grid-cols-[2fr_1fr_1fr_1fr_1fr_1.5fr] gap-4 px-8 py-5 ${index !== data.length - 1 ? "border-b border-slate-100" : ""
                    }`}
                >
                  <div className="flex items-center justify-center text-center font-medium text-slate-900">
                    {option.stock.company.companyName}
                  </div>
                  <div className="flex items-center justify-center text-center neutral">
                    {option.transaction}
                  </div>
                  <div className="flex items-center justify-center text-center font-medium text-slate-900">
                    {(option.price).toFixed(2)}
                  </div>
                  <div className="flex items-center justify-center text-center text-slate-700">
                    {option.quantity}
                  </div>
                  <div className={`flex items-center justify-center font-mono ${option.transaction === "SELL" && option.avgBuyPrice != null ? movementClass((option.price - option.avgBuyPrice) * option.quantity) : "neutral"}`}>
                    {option.transaction === "SELL" && option.avgBuyPrice != null ? `${signed((option.price - option.avgBuyPrice) * option.quantity)} cr` : "--"}
                  </div>
                  <div className="flex items-center justify-center text-center font-medium text-slate-900">
                    {new Date(option.time).toLocaleString(undefined, {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false
                    })
                    }
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
