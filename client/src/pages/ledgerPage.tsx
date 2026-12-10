import {useState} from 'react';
import {Link} from 'react-router-dom';
import {getLedger,type LedgerItemDTO} from '../api/api';
import {movementClass,signed} from '../utils/priceDisplay';
import {useLiveResource} from '../utils/useLiveResource';
export function UserLedger(){
 const signedIn=!!localStorage.getItem('token');
 const {data,error,loading,retry}=useLiveResource<LedgerItemDTO[]>(getLedger,signedIn);
 const [filter,setFilter]=useState('ALL');
 const rows=[...(data??[])].filter(r=>filter==='ALL'||r.transaction===filter).sort((a,b)=>Date.parse(b.time)-Date.parse(a.time));
 return <main className="page account-page"><header className="account-heading"><p className="eyebrow">YOUR MOVES, RECORDED</p><h1>Trade journal</h1><p>Every executed trade, newest first. Pending orders appear below the trading panel for each company.</p></header>{!signedIn?<section className="results-empty"><h2>Your story starts with a move.</h2><p>Sign in to see your trades and realized profit.</p><Link className="button" to="/home/signin">Sign in</Link></section>:<>
 <div className="chart-toolbar"><label className="eyebrow">Show trades <select aria-label="Filter trades" value={filter} onChange={e=>setFilter(e.target.value)}><option value="ALL">All trades</option><option value="BUY">Buys</option><option value="SELL">Sells</option></select></label><span className="eyebrow">{rows.length} TRADES</span></div>
 {error&&<div className="connection-note" role="status">{data?'Connection interrupted. Showing the last saved journal.':'Your journal could not load.'}<button onClick={retry}>Try again</button></div>}
 {loading?<p className="results-empty" role="status">Loading your trades...</p>:!error&&!rows.length?<section className="results-empty"><h2>{filter==='ALL'?'No trades yet.':'No matching trades.'}</h2><p>{filter==='ALL'?'Explore a company and make your first move.':'Choose another filter to see your other trades.'}</p><Link to="/home">Explore companies →</Link></section>:<section aria-label="Trade history">{rows.map(r=>{const pnl=r.transaction==='SELL'&&r.avgBuyPrice!=null?(r.price-r.avgBuyPrice)*r.quantity:null;return <article className="account-row" key={r.id}><header><p className="eyebrow">{r.transaction} / {r.stock.tickerSymbol}</p><h2>{r.stock.company.companyName}</h2><time dateTime={r.time}>{new Date(r.time).toLocaleString()}</time></header><dl className="account-values"><div><dt>Shares</dt><dd>{r.quantity.toLocaleString()}</dd></div><div><dt>Price per share</dt><dd>{r.price.toFixed(2)} cr</dd></div><div><dt>{r.transaction==='BUY'?'Paid':'Received'}</dt><dd>{(r.quantity*r.price).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})} cr</dd></div><div><dt>Realized P/L</dt><dd className={pnl===null?'neutral':movementClass(pnl)}>{pnl===null?'—':`${signed(pnl)} cr`}</dd></div></dl></article>;})}</section>}
 </>}</main>;
}
