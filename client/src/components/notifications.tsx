import {useEffect,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {getGameFeed,getDashboard,getOrders} from '../api/api';
import type {FeedDTO,DashboardDTO} from '../api/gameTypes';
type Notice={id:string;text:string;href:string};
export function Notifications(){
 const location=useLocation();const [items,setItems]=useState<Notice[]>([]);
 useEffect(()=>{
  let active=true,timer:ReturnType<typeof setTimeout>;const token=localStorage.getItem('token');const key=`ski-notices:${token?.slice(-16)??'guest'}`;
  let seen:Set<string>;try{seen=new Set(JSON.parse(localStorage.getItem(key)??'[]'));}catch{seen=new Set();}
  let previousPhase:string|undefined;let initialized=seen.size>0;
  async function poll(){try{
    const feed:FeedDTO=await getGameFeed();if(!active)return;
    const next:Notice[]=[];
    if(previousPhase&&previousPhase!=='OPEN'&&feed.clock.currentPhase==='OPEN')next.push({id:`open:${feed.clock.days}`,text:'The market is open. Your next move awaits.',href:'/home'});
    previousPhase=feed.clock.currentPhase;
    for(const e of feed.events){if(!seen.has(e.id)&&initialized&&(e.strength??1)>1)next.push({id:e.id,text:e.headline,href:`/company/${e.stock.companyId}`});seen.add(e.id);}
    if(token){const dashboard:DashboardDTO=await getDashboard();if(!active)return;for(const r of dashboard.rounds.filter(r=>r.round.endedAt)){if(!seen.has(r.id))next.push({id:r.id,text:`Results are in for days ${r.round.startDay}–${r.round.endDay}.`,href:'/results'});seen.add(r.id);}}
    if(token){const orders=await getOrders();if(!active)return;for(const order of orders.filter(o=>o.status==='FILLED')){const id=`filled:${order.id}`;if(!seen.has(id)&&initialized)next.push({id,text:`${order.kind} ${order.action.toLowerCase()} filled: ${order.quantity} shares at ${order.fillPrice?.toFixed(2)} cr.`,href:'/user/transactions'});seen.add(id);}}
    initialized=true;
    if(active){setItems(old=>[...next.filter(n=>!old.some(o=>o.id===n.id)),...old].slice(0,5));localStorage.setItem(key,JSON.stringify([...seen].slice(-200)));}
  }catch{/* Background notifications must never interrupt gameplay. */}finally{if(active)timer=setTimeout(poll,15000);}}
  setItems([]);void poll();return()=>{active=false;clearTimeout(timer);};
 },[location.pathname]);
 if(!items.length)return null;
 return <aside className="game-notices" aria-label="Game notifications" aria-live="polite">{items.map(n=><div key={n.id}><Link to={n.href}>{n.text}</Link><button aria-label={`Dismiss: ${n.text}`} onClick={()=>setItems(a=>a.filter(i=>i.id!==n.id))}>×</button></div>)}</aside>;
}
