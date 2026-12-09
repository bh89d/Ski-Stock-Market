import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {getDashboard} from '../api/api';
import type {DashboardDTO} from '../api/gameTypes';
import {credits} from '../components/playerDashboard';
import {movementClass,signed} from '../utils/priceDisplay';
export function ResultsPage(){
 const [data,setData]=useState<DashboardDTO>();const [error,setError]=useState(false);const [attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;if(localStorage.getItem('token'))getDashboard().then(d=>{if(active){setData(d);setError(false);}}).catch(()=>{if(active)setError(true);});return()=>{active=false;};},[attempt]);
 if(!localStorage.getItem('token'))return <main className="page empty-state"><h1>Your round results</h1><Link to="/home/signin">Sign in to see your results</Link></main>;
 const finished=data?.rounds.filter(r=>r.round.endedAt);
 return <main className="page results-page"><p className="eyebrow">THE CLOSING BELL</p><h1>A round to remember.</h1>{!data?<p role="status">{error?'Results could not load.':'Counting the results…'}{error&&<button onClick={()=>setAttempt(a=>a+1)}>Try again</button>}</p>:!finished?.length?<section className="empty-state"><h2>Your story is still unfolding.</h2><p>Finish a ten-day round to see your final rank, return and standout trades here.</p></section>:finished.map((r,i)=><section className="result-card" key={r.id}><p className="eyebrow">{i===0?'LATEST FINISH / ':''}DAYS {r.round.startDay}–{r.round.endDay} / {r.eligible?'RANKED':'PRACTICE'}</p><h2>{r.rank===1?'Top of the mountain.':r.returnPercent>0?'You finished ahead.':'A new round. A fresh approach.'}</h2><dl className="player-score"><div><dt>Final rank</dt><dd>{r.rank?`#${r.rank}`:'Practice'}</dd></div><div><dt>Round return</dt><dd className={movementClass(r.returnPercent)}>{signed(r.returnPercent)}%</dd></div><div><dt>Opening wealth</dt><dd>{credits(r.startingWealth)} cr</dd></div><div><dt>Closing wealth</dt><dd>{credits(r.finalWealth??r.startingWealth)} cr</dd></div></dl><p>Best sale: {r.bestTrade?`${r.bestTrade.ticker} / ${signed(r.bestTrade.pnl)} cr`:'No shares sold this round'}</p><p>Worst sale: {r.worstTrade?`${r.worstTrade.ticker} / ${signed(r.worstTrade.pnl)} cr`:'No shares sold this round'}</p><p className="chart-caption">Your holdings carry forward. The next round measures growth from a new starting wealth.</p></section>)}<div className="ticket-secondary"><Link className="button" to="/home">Back to the game →</Link><Link to="/user/portfolio">Review your portfolio</Link></div></main>;
}
