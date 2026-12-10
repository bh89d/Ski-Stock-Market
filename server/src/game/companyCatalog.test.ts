import {test} from 'node:test';
import assert from 'node:assert/strict';
import {companyCatalog} from './companyCatalog';
import {companySituations,additionalSectorSituations} from '../priceEngine/situations';
import {nextPrice,type EngineState} from '../priceEngine/events';
test('twenty distinct companies span ten sectors with affordable and varied listings',()=>{
 assert.equal(companyCatalog.length,20);
 assert.equal(new Set(companyCatalog.map(c=>c.tickerSymbol)).size,20);
 assert.equal(new Set(companyCatalog.map(c=>c.companyName)).size,20);
 assert.equal(new Set(companyCatalog.map(c=>c.industry)).size,10);
 assert.equal(new Set(companyCatalog.map(c=>c.riskProfile)).size,3);
 for(const c of companyCatalog){assert(c.basePrice>0&&c.basePrice<=300);assert(c.volatility>=.001&&c.volatility<=.012);assert(companySituations[c.industry].positive.length>=2);assert(companySituations[c.industry].negative.length>=2);}
 assert(additionalSectorSituations.some(e=>e.industry==='ALL'&&e.direction===1));
 assert(additionalSectorSituations.some(e=>e.industry==='ALL'&&e.direction===-1));
});
test('company news is drawn from its sector rather than another business category',()=>{
 const state:EngineState={regime:'SIDE',regimeTicksLeft:60,volatility:.004,liquidityFactor:1,volatilityMultiplier:1,lastReturn:0,momentumCounter:0,eventTicksLeft:0,eventDirection:0,eventCooldownTicks:0};
 const rolls=[0,0,.5,.99];
 const result=nextPrice(100,100,state,'OPEN',0,()=>rolls.shift()??.5,0,undefined,'FOOD');
 assert.equal(result.event?.headline,companySituations.FOOD.positive[1].headline);
});
