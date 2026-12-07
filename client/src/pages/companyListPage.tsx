import { Link } from "react-router-dom";
import { getCompany, getUser, type companyDTO, type userDTO } from "../api/api";
import { useEffect, useState } from "react";

export function CompanyList() {
  const [companies, setCompanies] = useState<companyDTO[]>([]);
  const [user, setUser] = useState<userDTO>();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(false);
    getCompany().then(data => { if (!Array.isArray(data)) throw new Error("Companies unavailable"); if (active) setCompanies(data); })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    if (localStorage.getItem("token")) getUser().then(data => { if (active) setUser(data); }).catch(() => {});
    return () => { active = false; };
  }, [attempt]);
  const visible = companies.filter(company => `${company.companyName} ${company.industry}`.toLowerCase().includes(query.toLowerCase()));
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
    <div className="board-tools"><label className="search-label"><span className="sr-only">Search companies or industries</span><input type="search" placeholder="Find your next move. Search companies or industries..." value={query} onChange={event => setQuery(event.target.value)} /></label><span className="eyebrow">{visible.length} COMPANIES</span></div>
    {loading ? <p className="empty-state" role="status">Getting the board ready...</p> : error ? <div className="empty-state" role="alert"><h2>The board is taking a break.</h2><p>We couldn't load the companies. Try again in a moment.</p><button onClick={() => setAttempt(value => value + 1)}>Try again</button></div> : visible.length === 0 ? <p className="empty-state">{query ? "No matches. Try another company or industry." : "No companies are available yet. Check back soon."}</p> : <section className="company-grid" aria-label="Companies">
      {visible.map((company, index) => <article className="company-card" key={company.companyId}>
        <div className="card-kicker"><span className="eyebrow">{String(index + 1).padStart(2, "0")} / {company.industry}</span><span className="stamp">IN PLAY</span></div>
        <h2><Link to={`/company/${company.companyId}`}>{company.companyName}</Link></h2>
        <p className="card-copy">Explore this {company.industry.toLowerCase()} company, follow its price, and decide your next move.</p>
        <div className="card-footer"><span className="eyebrow">YOUR CALL.</span><Link className="button" to={`/company/${company.companyId}`}>Explore & trade</Link></div>
      </article>)}
    </section>}
    <footer className="page-footer"><span>SKI / THE TRADING GAME</span><span>Good instincts start with a little curiosity.</span></footer>
  </main>;
}
