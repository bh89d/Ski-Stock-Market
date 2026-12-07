import { Link, NavLink } from "react-router-dom";
import { useEffect, useState } from "react";
import { getMarketClock, type companyWithStockDTO, type marketClockDTO } from "../api/api";
import { formatMarketClock } from "../utils/util";

export function GameHeader() {
  const [clock, setClock] = useState<marketClockDTO>();
  useEffect(() => {
    let active = true;
    const sync = async () => {
      try { const value = await getMarketClock(); if (active) setClock(value && typeof value.currentMarketTick === "number" ? value : undefined); }
      catch { if (active) setClock(undefined); }
    };
    void sync();
    const timer = setInterval(sync, 5000);
    return () => { active = false; clearInterval(timer); };
  }, []);
  return <>
    <header className="masthead">
      <Link className="brand" to="/home">SKI <span>/</span> THE TRADING GAME</Link>
      <span className="edition">FICTIONAL COMPANIES. REAL DECISIONS.</span>
      {!localStorage.getItem("token") && <Link className="quiet-link" to="/home/signin">Sign in</Link>}
    </header>
    <div className="game-bar"><span>Stage: <strong>{clock?.currentPhase ?? "Connecting"}</strong></span><span>{clock ? `Day ${clock.days} / ${formatMarketClock(clock.currentMarketTick)}` : "Game clock unavailable"}</span><span className="game-label">PLAY MONEY ONLY</span></div>
    <nav className="game-nav" aria-label="Main navigation">
      <NavLink to="/home" end><span aria-hidden="true">01</span> Play</NavLink>
      <NavLink to="/user/portfolio"><span aria-hidden="true">02</span> Your holdings</NavLink>
      <NavLink to="/user/transactions"><span aria-hidden="true">03</span> Trade journal</NavLink>
    </nav>
  </>;
}

export function HeaderCompanyPage({ company }: { company: companyWithStockDTO }) {
  return <header className="company-heading"><Link className="quiet-link" to="/home">Back to companies</Link><p className="eyebrow">{company.industry}</p><h1>{company.companyName}</h1></header>;
}
