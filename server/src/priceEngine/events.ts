import {companySituations,additionalSectorSituations} from './situations';
export const recoveryEvents = [
  { headline: "Rescue investment secured", reason: "A new investor backs the company's turnaround, restoring confidence." },
  { headline: "Major contract won", reason: "A new multi-season contract improves the company's outlook." },
  { headline: "Buyback announced", reason: "Management announces a buyback after the recent price slump." },
  { headline: "Breakthrough product unveiled", reason: "A promising new release brings buyers back after weak performance." },
  { headline: "Strategic partnership signed", reason: "A larger partner offers distribution and funding support." },
];
export const coolingEvents = [
  { headline: "Investors take profits", reason: "After a sharp rally, early investors cash out and buying cools." },
  { headline: "Expansion delayed", reason: "An ambitious expansion slips behind schedule, tempering expectations." },
  { headline: "New competitor enters", reason: "A rival's launch challenges the company's optimistic growth forecasts." },
  { headline: "Costs rise unexpectedly", reason: "Higher operating costs put pressure on projected earnings." },
  { headline: "Growth forecast revised", reason: "Management lowers its outlook after an unusually strong run." },
];
export const everydayEvents = {
  positive: [
    {headline:"Customer demand strengthens",reason:"New orders beat expectations, improving the company's outlook."},
    {headline:"New distribution deal",reason:"A retail partner expands the company's reach into new markets."},
    {headline:"Product reviews impress",reason:"Positive customer reviews increase demand for the company's latest release."},
  ],
  negative: [
    {headline:"Supply delays reported",reason:"A supplier disruption slows deliveries and creates uncertainty."},
    {headline:"Major customer scales back",reason:"A large customer reduces planned purchases, weakening expected demand."},
    {headline:"Margins under pressure",reason:"Higher operating costs reduce expected profit margins."},
  ],
};

export const PRICE_RULES = {
  recoveryRatio: 0.6, coolingRatio: 1.8,
  floorRatio: 0.25, ceilingRatio: 3,
  eventTicks: 30, cooldownTicks: 60, maxReturn: 0.04,
} as const;

export type EngineState = {
  regime: "BULL" | "BEAR" | "SIDE";
  regimeTicksLeft: number; volatility: number; liquidityFactor: number;
  volatilityMultiplier: number; lastReturn: number; momentumCounter: number;
  eventTicksLeft: number; eventDirection: number; eventCooldownTicks: number;
  eventStrength?: number;
};
export type NewsEvent={headline:string;reason:string;direction:number;strength:number;durationTicks:number;scope:string;parentEventId?:string};
export const sectorEvents=[
  ...additionalSectorSituations,
  {industry:'EQUIPMENT',headline:'Equipment safety standard upgraded',reason:'Certification costs rise across equipment makers.',direction:-1},
  {industry:'APPAREL',headline:'Winter apparel demand accelerates',reason:'Retailers report stronger seasonal clothing orders.',direction:1},
  {industry:'RESORT',headline:'Fresh snowfall lifts resort bookings',reason:'Improved slope conditions attract more holiday visitors.',direction:1},
  {industry:'INFRASTRUCTURE',headline:'Mountain transport investment approved',reason:'New funding improves the outlook for infrastructure contractors.',direction:1},
  {industry:'TECHNOLOGY',headline:'Technology spending slows',reason:'Customers postpone upgrades across winter-sports technology suppliers.',direction:-1},
  {industry:'RESORT',headline:'Warm spell shortens the ski season',reason:'Resorts face cancellations as snow cover retreats.',direction:-1},
  {industry:'EQUIPMENT',headline:'Rental fleets renew equipment',reason:'Large replacement orders support equipment manufacturers.',direction:1},
  {industry:'APPAREL',headline:'Retailers discount winter stock',reason:'Excess clothing inventory puts pressure on sector margins.',direction:-1},
  {industry:'INFRASTRUCTURE',headline:'Construction permits delayed',reason:'Mountain projects face a sector-wide approval backlog.',direction:-1},
  {industry:'TECHNOLOGY',headline:'Digital lift-pass adoption expands',reason:'Resort operators increase investment in connected visitor services.',direction:1},
];

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const finite = (value: number, fallback: number) => Number.isFinite(value) ? value : fallback;

// Pure calculation: injectable noise/randomness makes long-running simulations reproducible.
export function nextPrice(base: number, current: number, state: EngineState, phase: string,
  noise: number, random: () => number = Math.random, orderPressure = 0, sectorEvent?:NewsEvent, industry?:string, reference?:number|null) {
  if (!Number.isFinite(base) || base < 0.04) throw new Error("Invalid stock base price");
  const floor = Math.max(0.01, base * PRICE_RULES.floorRatio);
  const ceiling = base * PRICE_RULES.ceilingRatio;
  const price = clamp(finite(current, base), floor, ceiling);
  let referencePrice=clamp(finite(reference??base,base),base*.4,base*2.5);
  const ratio = price / referencePrice;
  let regime = state.regime;
  let regimeTicksLeft = Math.max(0, Math.floor(finite(state.regimeTicksLeft, 0)) - 1);
  if (regimeTicksLeft === 0) {
    const roll = random();
    regime = roll < 0.35 ? "BEAR" : roll < 0.7 ? "BULL" : "SIDE";
    regimeTicksLeft = 40 + Math.floor(random() * 81);
  }
  let eventTicksLeft = Math.max(0, state.eventTicksLeft);
  let eventDirection = eventTicksLeft > 0 ? state.eventDirection : 0;
  let eventCooldownTicks = Math.max(0, state.eventCooldownTicks - 1);
  let event: NewsEvent | undefined;
  let eventStrength=state.eventStrength??1;
  if (eventTicksLeft === 0 && eventCooldownTicks === 0) {
    const direction = ratio <= PRICE_RULES.recoveryRatio ? 1 : ratio >= PRICE_RULES.coolingRatio ? -1 : sectorEvent?.direction ?? (random() < 1/240 ? (random() < .5 ? 1 : -1) : 0);
    if (direction) {
      const extreme = ratio <= PRICE_RULES.recoveryRatio || ratio >= PRICE_RULES.coolingRatio;
      const local=industry?companySituations[industry]:undefined;
      const pool = extreme ? (direction > 0 ? recoveryEvents : coolingEvents) : direction > 0 ? [...everydayEvents.positive,...local?.positive??[]] : [...everydayEvents.negative,...local?.negative??[]];
      const strength=extreme?1:([.6,1,1.4][Math.floor(random()*3)]);
      event = !extreme&&sectorEvent?sectorEvent:{ ...pool[Math.floor(random() * pool.length)], direction,strength,durationTicks:extreme?30:strength<1?15:strength>1?45:30,scope:'COMPANY' };
      eventStrength=event.strength;
      // News can change the business outlook, not just temporarily move its quote.
      // Corrective rescue/cooling stories retain the existing reference.
      if(!extreme)referencePrice=clamp(Math.round(referencePrice*(1+direction*event.strength*.06)*100)/100,base*.4,base*2.5);
      eventDirection = direction;
      eventTicksLeft = event.durationTicks;
      eventCooldownTicks = event.durationTicks + PRICE_RULES.cooldownTicks;
      regime = direction > 0 ? "BULL" : "BEAR";
      regimeTicksLeft = PRICE_RULES.eventTicks;
    }
  }
  const drift = regime === "BULL" ? 0.0006 : regime === "BEAR" ? -0.0006 : 0;
  const volatilityMultiplier = clamp(Math.abs(state.lastReturn) > 0.01 ? 1.3 : finite(state.volatilityMultiplier, 1) * 0.95, 1, 1.5);
  const volatility = clamp(finite(state.volatility, 0.004), 0.001, 0.012);
  const liquidity = clamp(finite(state.liquidityFactor, 1), 0.5, 1.5);
  const damping = phase === "OPEN" ? 1 : phase === "PRE_MARKET" ? 0.3 : phase === "AFTER_HOURS" ? 0.2 : 0;
  // Let ordinary prices discover their direction. Automatic reversion is only
  // an extreme-price safeguard, not a constant pull toward a known starting price.
  const reversion = ratio < PRICE_RULES.recoveryRatio
    ? clamp(Math.log(PRICE_RULES.recoveryRatio / ratio) * 0.003, 0, 0.004)
    : ratio > PRICE_RULES.coolingRatio
      ? clamp(-Math.log(ratio / PRICE_RULES.coolingRatio) * 0.003, -0.004, 0) : 0;
  const impulse = eventDirection * eventStrength * (event ? 0.012 : 0.003 * Math.min(1,eventTicksLeft / PRICE_RULES.eventTicks));
  const move = clamp((clamp(finite(noise, 0), -3, 3) * volatility * volatilityMultiplier * liquidity + drift + reversion + impulse + clamp(finite(orderPressure,0),-.003,.003)) * damping, -PRICE_RULES.maxReturn, PRICE_RULES.maxReturn);
  const newPrice = clamp(Math.round(price * (1 + move) * 100) / 100, floor, ceiling);
  const lastReturn = (newPrice - price) / price;
  const momentumCounter = lastReturn > 0 ? Math.max(0, state.momentumCounter) + 1 : lastReturn < 0 ? Math.min(0, state.momentumCounter) - 1 : 0;
  return { price: newPrice, referencePrice, event, state: { regime, regimeTicksLeft, drift, volatilityMultiplier,
    lastReturn, momentumCounter: clamp(momentumCounter, -100, 100),
    eventTicksLeft: Math.max(0, eventTicksLeft - 1), eventDirection,
    eventCooldownTicks,eventStrength } };
}
