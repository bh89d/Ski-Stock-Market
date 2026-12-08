import { Link, NavLink } from "react-router-dom";
import { useEffect, useState } from "react";
import { getMarketClock, type companyWithStockDTO, type marketClockDTO } from "../api/api";
import { liveClock } from "../utils/liveClock";

export function GameHeader() {
  const [clock, setClock] = useState<marketClockDTO>();
  const [receivedAt, setReceivedAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const sync = async () => {
      try { const value = await getMarketClock(); if (!value || typeof value.currentMarketTick !== "number") throw new Error("Invalid clock"); if (active) { setClock(value); setReceivedAt(Date.now()); setNow(Date.now()); setOffline(false); } }
      catch { if (active) setOffline(true); }
      finally { if (active) timer = setTimeout(sync, 5000); }
    };
    void sync();
    const displayTimer = setInterval(() => setNow(Date.now()), 1000);
    return () => { active = false; clearTimeout(timer); clearInterval(displayTimer); };
  }, []);
  const display = clock ? liveClock(clock, now - receivedAt) : undefined;
  return <>
    <header className="masthead">
      <Link className="brand" to="/home">SKI <span>/</span> THE TRADING GAME</Link>
      <span className="edition">FICTIONAL COMPANIES. REAL DECISIONS.</span>
      {!localStorage.getItem("token") && <Link className="quiet-link" to="/home/signin">Sign in</Link>}
    </header>
    <div className="game-bar"><span>Stage: <strong>{clock?.currentPhase ?? "Connecting"}</strong></span><span>{clock && display ? `Day ${clock.days} / ${display.time}` : "Connecting to game clock..."}</span><span className="market-countdown">{!display || offline || display.stale ? "Clock reconnecting — waiting for server" : display.waiting ? "Session changing — syncing..." : `${display.closed ? "Opens" : "Closes"} in ~${display.countdown}`} <span className="neutral">/ real time</span></span><span className="game-label">PLAY MONEY ONLY</span></div>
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
