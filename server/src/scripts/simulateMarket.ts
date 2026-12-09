import assert from 'node:assert/strict';
import { nextPrice, type EngineState } from '../priceEngine/events';
import { decideBot, orderImpact, strategies } from '../game/rules';

// Pure, seeded stress test: deliberately has no database imports.
const reports=[];
for (const seed of [7,42,2026]) {
  let value=seed;
  const random=()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296;};
  const stocks=Array.from({length:10},(_,i)=>({base:50+i*25,price:50+i*25,state:{regime:'SIDE',regimeTicksLeft:60,volatility:.004,liquidityFactor:1,volatilityMultiplier:1,lastReturn:0,momentumCounter:0,eventTicksLeft:0,eventDirection:0,eventCooldownTicks:0} as EngineState}));
  const bots=Array.from({length:1200},(_,i)=>({stock:i%10,strategy:strategies[Math.floor(i/10)%6],cash:10000,shares:40}));
  let trades=0,minRatio=1,maxRatio=1,events=0,lastDayTrades=0;
  for(let day=0;day<30;day++) {
    lastDayTrades=0;
    for(let tick=0;tick<420;tick++) {
      const net=Array(10).fill(0);
      for(let i=(tick%5)*240;i<(tick%5+1)*240;i++) {
        const b=bots[i],s=stocks[b.stock];
        const o=decideBot(b.strategy,s.price,s.base,s.state.lastReturn,s.state.eventTicksLeft?s.state.eventDirection:0,b.cash,b.shares,random);
        if(o){b.cash=o.cash;b.shares=o.shares;net[b.stock]+=o.signedQuantity;trades++;lastDayTrades++;}
        assert(b.cash>=0 && b.shares>=0,'No unlimited cash or short inventory');
      }
      stocks.forEach((s,i)=>{
        const noise=Math.sqrt(-2*Math.log(Math.max(random(),1e-9)))*Math.cos(2*Math.PI*random());
        const result=nextPrice(s.base,s.price,s.state,'OPEN',noise,random,orderImpact(net[i]));
        s.price=result.price;s.state={...s.state,...result.state};
        if(result.event)events++;
        const ratio=s.price/s.base;minRatio=Math.min(minRatio,ratio);maxRatio=Math.max(maxRatio,ratio);
        assert(Number.isFinite(ratio)&&ratio>=.25&&ratio<=3,'Bounded price');
      });
    }
    stocks.forEach(s=>{s.state.eventTicksLeft=0;s.state.eventDirection=0;});
  }
  assert(lastDayTrades>420,'Liquidity survives thirty days');
  reports.push({seed,days:30,trades,lastDayTrades,events,minRatio,maxRatio,strategyReturns:strategies.map(strategy=>{
    const group=bots.filter(b=>b.strategy===strategy);
    return {strategy,returnPct:Number((100*group.reduce((sum,b)=>sum+(b.cash+b.shares*stocks[b.stock].price)/(10000+40*stocks[b.stock].base)-1,0)/group.length).toFixed(2))};
  })});
}
console.log(JSON.stringify(reports,null,2));
