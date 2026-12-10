import {Link} from 'react-router-dom';
import {getPortfolio,type PortfolioItemDTO} from '../api/api';
import {movementClass,signed} from '../utils/priceDisplay';
import {PlayerDashboard} from '../components/playerDashboard';
import {useLiveResource} from '../utils/useLiveResource';
export function UserPortfolio(){
 const signedIn=!!localStorage.getItem('token');
 const {data,error,loading,retry}=useLiveResource<PortfolioItemDTO[]>(getPortfolio,signedIn);
 if(!signedIn)return <PlayerDashboard/>;
 return <main className="page account-page"><PlayerDashboard/><section aria-labelledby="holdings-title"><header className="account-heading"><p className="eyebrow">WHAT YOU OWN</p><h2 id="holdings-title">Your holdings</h2><p>Current positions and unrealized profit. Quotes refresh automatically.</p></header>
 {error&&<div className="connection-note" role="status">{data?'Connection interrupted. Showing your last positions.':'Your holdings could not load.'}<button onClick={retry}>Try again</button></div>}
 {loading?<p className="results-empty" role="status">Loading your positions...</p>:!error&&!data?.length?<section className="results-empty"><h3>A little room for possibility.</h3><p>You have no shares yet. Pick a company to start your portfolio.</p><Link className="button" to="/home">Explore companies</Link></section>:data?.map(p=>{const pnl=p.avgBuyPrice==null?null:(p.stock.currentPrice-p.avgBuyPrice)*p.quantity;return <article className="account-row" key={p.portfolioId}><header><p className="eyebrow">{p.stock.tickerSymbol}</p><h3>{p.stock.company.companyName}</h3></header><dl className="account-values"><div><dt>Shares</dt><dd>{p.quantity.toLocaleString()}</dd></div><div><dt>Current price</dt><dd>{p.stock.currentPrice.toFixed(2)} cr</dd></div><div><dt>Average paid</dt><dd>{p.avgBuyPrice==null?'—':`${p.avgBuyPrice.toFixed(2)} cr`}</dd></div><div><dt>Unrealized P/L</dt><dd className={pnl===null?'neutral':movementClass(pnl)}>{pnl===null?'—':`${signed(pnl)} cr`}</dd></div></dl></article>;})}
 </section></main>;
}
