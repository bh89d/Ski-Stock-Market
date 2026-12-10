import assert from 'node:assert/strict';
import { nextPrice, sectorEvents, type NewsEvent, type EngineState } from '../priceEngine/events';
import { decideBot, orderImpact, strategies, valuationBias } from '../game/rules';
import {companyCatalog} from '../game/companyCatalog';
import {sectorStory,followUp} from '../priceEngine/newsStories';

// Pure, seeded stress test: deliberately has no database imports.
const reports=[];
const days=Number(process.env.SIM_DAYS??30);
assert(Number.isInteger(days)&&days>=1&&days<=365,'SIM_DAYS must be 1-365');
const seeds=(process.env.SIM_SEEDS??'7,42,2026').split(',').map(Number);
assert(seeds.length>0&&seeds.length<=20&&seeds.every(Number.isSafeInteger),'Use 1–20 integer seeds');
for (const seed of seeds) {
  let value=seed;
  const random=()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296;};
  const stocks=companyCatalog.map(c=>({industry:c.industry,base:c.basePrice,price:c.basePrice,reference:c.basePrice,lastEvent:undefined as (NewsEvent & {id:string;gameDay:number})|undefined,state:{regime:'SIDE',regimeTicksLeft:60,volatility:c.volatility,liquidityFactor:1,volatilityMultiplier:1,lastReturn:0,momentumCounter:0,eventTicksLeft:0,eventDirection:0,eventCooldownTicks:0} as EngineState}));
  const bots=stocks.flatMap((_,stock)=>Array.from({length:240},(_,i)=>({id:`company-bot-${stock}-${i}`,stock,strategy:strategies[i%6],cash:10000,shares:40})).sort((a,b)=>a.id<b.id?-1:1).map((b,index)=>({...b,cohort:index%5,valuation:valuationBias(b.id)})));
  let trades=0,minRatio=1,maxRatio=1,events=0,lastDayTrades=0,quietCandles=0,totalCandles=0;
  const checkpoints=[];
  for(let day=0;day<days;day++) {
    lastDayTrades=0;
    const dailyTrades=Array(stocks.length).fill(0);let candleTrades=Array(stocks.length).fill(0);
    for(let tick=0;tick<420;tick++) {
      const net=Array(stocks.length).fill(0);
      const sector=random()<1/240?sectorEvents[Math.floor(random()*sectorEvents.length)]:undefined;
      for(const b of bots.filter(b=>b.cohort===tick%5)) {
        const s=stocks[b.stock];
        const o=decideBot(b.strategy,s.price,s.reference,s.state.lastReturn,s.state.eventTicksLeft?s.state.eventDirection:0,b.cash,b.shares,random,b.valuation);
        if(o){b.cash=o.cash;b.shares=o.shares;net[b.stock]+=o.signedQuantity;trades++;lastDayTrades++;dailyTrades[b.stock]++;candleTrades[b.stock]++;}
        assert(Number.isFinite(b.cash)&&b.cash>=0&&Number.isSafeInteger(b.shares)&&b.shares>=0,'No unlimited cash or short inventory');
      }
      stocks.forEach((s,i)=>{
        const noise=Math.sqrt(-2*Math.log(Math.max(random(),1e-9)))*Math.cos(2*Math.PI*random());
        const story=sectorStory(sector,s.industry)??followUp(s.lastEvent,companyCatalog[i].companyName,day,s.state.eventCooldownTicks,random);
        const result=nextPrice(s.base,s.price,s.state,'OPEN',noise,random,orderImpact(net[i]),story,s.industry,s.reference);
        s.price=result.price;s.reference=result.referencePrice;s.state={...s.state,...result.state};
        if(result.event){events++;s.lastEvent={...result.event,id:`sim-${events}`,gameDay:day};}
        const ratio=s.price/s.base;minRatio=Math.min(minRatio,ratio);maxRatio=Math.max(maxRatio,ratio);
        assert(Number.isFinite(ratio)&&ratio>=.25&&ratio<=3,'Bounded price');
      });
      if(tick%5===4){totalCandles+=stocks.length;quietCandles+=candleTrades.filter(n=>n===0).length;candleTrades=Array(stocks.length).fill(0);}
    }
    assert(Math.min(...dailyTrades)>420,`Company liquidity dried up on day ${day+1}`);
    if((day+1)%10===0)checkpoints.push({day:day+1,trades:lastDayTrades,leastActiveCompany:Math.min(...dailyTrades)});
    stocks.forEach(s=>{s.state.eventTicksLeft=0;s.state.eventDirection=0;});
  }
  assert(lastDayTrades>420,'Liquidity survives the entire simulation');
  reports.push({seed,days,trades,lastDayTrades,events,minRatio,maxRatio,quietCandles,totalCandles,checkpoints,strategyReturns:strategies.map(strategy=>{
    const group=bots.filter(b=>b.strategy===strategy);
    return {strategy,returnPct:Number((100*group.reduce((sum,b)=>sum+(b.cash+b.shares*stocks[b.stock].price)/(10000+40*stocks[b.stock].base)-1,0)/group.length).toFixed(2))};
  })});
}
console.log(JSON.stringify(reports,null,2));
