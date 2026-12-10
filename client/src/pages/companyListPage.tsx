import { Link } from "react-router-dom";
import { getCompany, getUser, savePreferences, type companyDTO, type userDTO } from "../api/api";
import { NewsPage } from "./newsPage";
import { Welcome } from "../components/playerDashboard";
import { useEffect, useState } from "react";
import { Sparkline } from "../components/sparkline";
import { movementClass, priceChange, signed } from "../utils/priceDisplay";

export function CompanyList() {
  const [companies, setCompanies] = useState<companyDTO[]>([]);
  const [user, setUser] = useState<userDTO>();
  const [query, setQuery] = useState("");
  const [sector,setSector]=useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [watchlist,setWatchlist]=useState<string[]>(()=>{try{return JSON.parse(localStorage.getItem('ski-watchlist')??'[]');}catch{return [];}});
  const [saving,setSaving]=useState(false);
  const [preferenceError,setPreferenceError]=useState('');
  async function toggleWatch(id:string){if(saving)return;const next=watchlist.includes(id)?watchlist.filter(x=>x!==id):[...watchlist,id];setSaving(true);try{if(user)await savePreferences({watchlist:next});else localStorage.setItem('ski-watchlist',JSON.stringify(next));setWatchlist(next);setPreferenceError('');}catch{setPreferenceError('Could not save your watchlist. Please try again.');}finally{setSaving(false);}}
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    setLoading(true); setError(false);
    function refresh() { getCompany().then(data => { if (!Array.isArray(data)) throw new Error("Companies unavailable"); if (active) { setCompanies(data); setError(false); } })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) { setLoading(false); timer = setTimeout(refresh, 15000); } }); }
    refresh();
    if (localStorage.getItem("token")) getUser().then(data => { if (active) {setUser(data);setWatchlist(data.watchlist??[]);} }).catch(() => {});
    return () => { active = false; clearTimeout(timer); };
  }, [attempt]);
  const visible = companies.filter(company => (!sector||company.industry===sector)&&`${company.companyName} ${company.industry} ${company.description??""} ${company.stock?.tickerSymbol??""}`.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>Number(watchlist.includes(b.companyId))-Number(watchlist.includes(a.companyId)));
  return <main className="page board">
    <section className="hero">
      <p className="eyebrow">A LITTLE STRATEGY. A LITTLE INSTINCT.</p>
      <h1>MAKE YOUR MOVE.</h1>
      <p className="standfirst">Pick your companies. Back your instincts. Build your fortune.<br />A trading game, with nothing real to lose.</p>
      <div className="score-strip">
        <div><span>PLAYER</span><strong>{user?.username ?? "Guest"}</strong></div>
        <div><span>AVAILABLE CREDITS</span><strong>{user ? user.balance.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "--"}</strong></div>
        <div><span>COMPANIES</span><strong>{loading || error ? "--" : companies.length}</strong></div>
        <Link to={user ? "/user/portfolio" : "/home/register"}>{user ? "Your holdings" : "Join the game"}</Link>
      </div>
    </section>
    {user && !user.onboardingDone && <Welcome onDone={async()=>{try{await savePreferences({onboardingDone:true});setUser({...user,onboardingDone:true});}catch{setPreferenceError("Could not save tour preference.");}}} />}
    {preferenceError && <p role="alert" className="loss">{preferenceError}</p>}
    <div className="board-tools"><label className="search-label"><span className="sr-only">Search companies or industries</span><input type="search" placeholder="Find your next move. Search companies or industries..." value={query} onChange={event => setQuery(event.target.value)} /></label><label><span className="sr-only">Filter by sector</span><select aria-label="Filter by sector" value={sector} onChange={e=>setSector(e.target.value)}><option value="">All sectors</option>{[...new Set(companies.map(c=>c.industry))].sort().map(industry=><option key={industry} value={industry}>{industry.toLowerCase()}</option>)}</select></label><span className="eyebrow">{visible.length} COMPANIES</span></div>
    {loading ? <p className="empty-state" role="status">Getting the board ready...</p> : error ? <div className="empty-state" role="alert"><h2>The board is taking a break.</h2><p>We couldn't load the companies. Try again in a moment.</p><button onClick={() => setAttempt(value => value + 1)}>Try again</button></div> : visible.length === 0 ? <p className="empty-state">{query ? "No matches. Try another company or industry." : "No companies are available yet. Check back soon."}</p> : <section className="company-list" aria-label="Companies">
      {visible.map(company => {
        const stock = company.stock;
        const change = stock && stock.previousClose > 0 ? priceChange(stock.currentPrice, stock.previousClose) : null;
        const history = [...(stock?.priceHistory ?? [])].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
        return <article className="company-row" key={company.companyId}>
          <div className="company-identity"><button className="watch-button" aria-pressed={watchlist.includes(company.companyId)} aria-label={`Watch ${company.companyName}`} disabled={saving} onClick={()=>toggleWatch(company.companyId)}>{watchlist.includes(company.companyId)?"? Watching":"? Watch"}</button><p className="eyebrow">{stock?.tickerSymbol ?? "SKI"} / {company.industry}</p>
            <h2><Link to={`/company/${company.companyId}`}>{company.companyName}</Link></h2>
            <p className="company-meta">{company.description}</p><p className="eyebrow">{company.riskProfile??"Balanced"} price behaviour</p>
            <p className="company-meta">Revenue {Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(company.annualRevenue)} <span aria-hidden="true"> / </span> Est. {new Date(company.establishedAt).getFullYear()}</p>
          </div>
          <div className="row-price"><span className="eyebrow">PRICE / CREDITS</span><strong>{stock ? stock.currentPrice.toFixed(2) : "--"}</strong><span className={change === null ? "neutral" : movementClass(change)}>{change === null ? "No previous close" : `${signed(change)}% today`}</span></div>
          <div className="row-trend"><Sparkline prices={history.map(sample => sample.price)} /><span className="eyebrow">RECENT SAMPLES</span></div>
          <Link className="button row-action" to={`/company/${company.companyId}`}>Explore & trade <span aria-hidden="true"> →</span></Link>
        </article>;
      })}
    </section>}
    <NewsPage compact />
    <footer className="page-footer"><span>SKI / THE TRADING GAME</span><span>Good instincts start with a little curiosity.</span></footer>
  </main>;
}
