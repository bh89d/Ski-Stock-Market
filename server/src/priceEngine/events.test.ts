import { test } from "node:test";
import assert from "node:assert/strict";
import {followUp,sectorStory} from './newsStories';
import { nextPrice, PRICE_RULES, recoveryEvents, coolingEvents, type EngineState } from "./events";

const initial: EngineState = { regime: "SIDE", regimeTicksLeft: 60, volatility: 0.004,
  liquidityFactor: 1, volatilityMultiplier: 1, lastReturn: 0, momentumCounter: 0,
  eventTicksLeft: 0, eventDirection: 0, eventCooldownTicks: 0 };
test('news updates the reference once, while corrective stories preserve it',()=>{
 const news={headline:'Contract',reason:'New demand',direction:1,strength:1,durationTicks:30,scope:'COMPANY'};
 const first=nextPrice(100,100,initial,'OPEN',0,()=>.5,0,news,undefined,100);
 assert.equal(first.referencePrice,106);
 const next=nextPrice(100,first.price,{...initial,...first.state},'OPEN',0,()=>.5,0,news,undefined,first.referencePrice);
 assert.equal(next.referencePrice,106);
 assert.equal(nextPrice(100,50,initial,'OPEN',0,()=>.5,0,news,undefined,100).referencePrice,100);
 for(const reference of [NaN,Infinity,-100,10000]){
  const result=nextPrice(100,100,initial,'OPEN',0,()=>.5,0,undefined,undefined,reference);
  assert.ok(result.referencePrice>=40&&result.referencePrice<=250);
 }
});
test('follow-ups confirm or reverse a story, without chains or next-day carryover',()=>{
 const previous={id:'event-1',headline:'New contract',direction:1,scope:'COMPANY',gameDay:3};
 assert.equal(followUp(previous,'Test',3,1,()=>.1)?.direction,1);
 const reversal=followUp(previous,'Test',3,1,()=>.59);
 assert.equal(reversal?.direction,-1);assert.equal(reversal?.parentEventId,'event-1');
 assert.equal(followUp(previous,'Test',3,1,()=>.9),undefined);
 assert.equal(followUp(previous,'Test',4,1,()=>.1),undefined);
 assert.equal(followUp(previous,'Test',3,0,()=>.1),undefined);
 assert.equal(followUp({...previous,scope:'FOLLOW_UP'},'Test',3,1,()=>.1),undefined);
});
test('macro news has differentiated sector effects',()=>{
 const fuel={industry:'ALL',headline:'Fuel prices surge',reason:'Costs rise',direction:-1};
 assert.equal(sectorStory(fuel,'ENERGY')?.direction,1);
 assert.equal(sectorStory(fuel,'TRANSPORT')?.direction,-1);
 assert.ok(sectorStory(fuel,'FOOD')!.strength<sectorStory(fuel,'TRANSPORT')!.strength);
 assert.equal(sectorStory({...fuel,industry:'ENERGY'},'FOOD'),undefined);
});
test('sector news carries its intensity and duration but cannot override recovery',()=>{
 const event={headline:'Sector demand rises',reason:'Bookings increase',direction:1,strength:1.4,durationTicks:45,scope:'SECTOR'};
 const result=nextPrice(100,100,initial,'OPEN',0,()=>.5,0,event);
 assert.equal(result.event?.scope,'SECTOR');assert.equal(result.state.eventTicksLeft,44);assert.equal(result.state.eventStrength,1.4);
 assert.equal(nextPrice(100,200,initial,'OPEN',0,()=>.5,0,event).event?.direction,-1);
});

test("low/high extremes produce reason-backed corrective moves", () => {
  const low = nextPrice(100, 50, initial, "OPEN", 0, () => 0.5);
  const high = nextPrice(100, 200, initial, "OPEN", 0, () => 0.5);
  assert.equal(low.event?.direction, 1); assert.ok(low.price > 50);
  assert.equal(high.event?.direction, -1); assert.ok(high.price < 200);
  assert.ok(low.event?.reason); assert.ok(high.event?.reason);
  assert.equal(recoveryEvents.length, 5); assert.equal(coolingEvents.length, 5);
});
test('ordinary quotes are not pulled toward their starting price without a market signal',()=>{
 for(const price of [70,100,150])assert.equal(nextPrice(100,price,initial,'OPEN',0,()=>.5).price,price);
});
test("events persist, expire, and respect cooldowns", () => {
  let state = initial;
  let count = 0;
  for (let tick = 0; tick < 90; tick++) {
    const next = nextPrice(100, 50, state, "OPEN", 0, () => 0.5);
    if (next.event) count++;
    state = { ...state, ...next.state };
    if (tick === 29) assert.equal(state.eventTicksLeft, 0);
  }
  assert.equal(count, 1);
  assert.ok(nextPrice(100, 50, state, "OPEN", 0, () => 0.5).event);
});
test("zero, astronomical and invalid prices recover to finite positive bounds", () => {
  for (const price of [0, -1, 1e37, Infinity, NaN]) {
    const next = nextPrice(100, price, initial, "OPEN", 100);
    assert.ok(Number.isFinite(next.price));
    assert.ok(next.price >= 25 && next.price <= 300);
  }
  assert.throws(() => nextPrice(0, 0, initial, "OPEN", 0));
});
test("regime durations are integers and expired regimes refresh", () => {
  const next = nextPrice(100, 100, { ...initial, regimeTicksLeft: -4 }, "OPEN", 0, () => 0.9);
  assert.ok(Number.isInteger(next.state.regimeTicksLeft));
  assert.ok(next.state.regimeTicksLeft >= 40);
});
test("sustained adverse noise cannot push prices beyond hard bounds", () => {
  for (const noise of [-100, 100]) {
    let state = initial; let price = 100;
    for (let tick = 0; tick < 10000; tick++) {
      const next = nextPrice(100, price, state, "OPEN", noise, () => 0.5);
      assert.ok(next.price >= 25 && next.price <= 300);
      price = next.price; state = { ...state, ...next.state };
    }
  }
});
test("bounded simulation stays healthy across 200,000 ticks", () => {
  let seed = 12345;
  const random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
  let state = initial; let price = 50; let events = 0;
  for (let tick = 0; tick < 200000; tick++) {
    const noise = Math.sqrt(-2 * Math.log(Math.max(random(), 1e-10))) * Math.cos(2 * Math.PI * random());
    const next = nextPrice(100, price, state, "OPEN", noise, random);
    assert.ok(next.price >= 100 * PRICE_RULES.floorRatio && next.price <= 100 * PRICE_RULES.ceilingRatio);
    assert.ok(Math.abs(next.state.lastReturn) <= 0.041);
    if (next.event) events++;
    state = { ...state, ...next.state }; price = next.price;
  }
  assert.ok(events > 0);
});
