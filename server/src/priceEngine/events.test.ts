import { test } from "node:test";
import assert from "node:assert/strict";
import { nextPrice, PRICE_RULES, recoveryEvents, coolingEvents, type EngineState } from "./events";

const initial: EngineState = { regime: "SIDE", regimeTicksLeft: 60, volatility: 0.004,
  liquidityFactor: 1, volatilityMultiplier: 1, lastReturn: 0, momentumCounter: 0,
  eventTicksLeft: 0, eventDirection: 0, eventCooldownTicks: 0 };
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
