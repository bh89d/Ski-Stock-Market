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
    {headline:"Strong winter bookings",reason:"Early reservations beat expectations, improving the company's outlook."},
    {headline:"New distribution deal",reason:"A retail partner expands the company's reach into new markets."},
    {headline:"Product reviews impress",reason:"Positive customer reviews increase demand for the company's latest release."},
  ],
  negative: [
    {headline:"Supply delays reported",reason:"A supplier disruption slows deliveries and creates uncertainty."},
    {headline:"Mild-weather forecast",reason:"Warmer conditions weigh on expected winter demand."},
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
};

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const finite = (value: number, fallback: number) => Number.isFinite(value) ? value : fallback;

// Pure calculation: injectable noise/randomness makes long-running simulations reproducible.
export function nextPrice(base: number, current: number, state: EngineState, phase: string,
  noise: number, random: () => number = Math.random, orderPressure = 0) {
  if (!Number.isFinite(base) || base < 0.04) throw new Error("Invalid stock base price");
  const floor = Math.max(0.01, base * PRICE_RULES.floorRatio);
  const ceiling = base * PRICE_RULES.ceilingRatio;
  const price = clamp(finite(current, base), floor, ceiling);
  const ratio = price / base;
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
  let event: { headline: string; reason: string; direction: number } | undefined;
  if (eventTicksLeft === 0 && eventCooldownTicks === 0) {
    const direction = ratio <= PRICE_RULES.recoveryRatio ? 1 : ratio >= PRICE_RULES.coolingRatio ? -1 : random() < 1/240 ? (random() < .5 ? 1 : -1) : 0;
    if (direction) {
      const extreme = ratio <= PRICE_RULES.recoveryRatio || ratio >= PRICE_RULES.coolingRatio;
      const pool = extreme ? (direction > 0 ? recoveryEvents : coolingEvents) : direction > 0 ? everydayEvents.positive : everydayEvents.negative;
      event = { ...pool[Math.floor(random() * pool.length)], direction };
      eventDirection = direction;
      eventTicksLeft = PRICE_RULES.eventTicks;
      eventCooldownTicks = PRICE_RULES.eventTicks + PRICE_RULES.cooldownTicks;
      regime = direction > 0 ? "BULL" : "BEAR";
      regimeTicksLeft = PRICE_RULES.eventTicks;
    }
  }
  const drift = regime === "BULL" ? 0.0006 : regime === "BEAR" ? -0.0006 : 0;
  const volatilityMultiplier = clamp(Math.abs(state.lastReturn) > 0.01 ? 1.3 : finite(state.volatilityMultiplier, 1) * 0.95, 1, 1.5);
  const volatility = clamp(finite(state.volatility, 0.004), 0.001, 0.012);
  const liquidity = clamp(finite(state.liquidityFactor, 1), 0.5, 1.5);
  const damping = phase === "OPEN" ? 1 : phase === "PRE_MARKET" ? 0.3 : phase === "AFTER_HOURS" ? 0.2 : 0;
  // Mean reversion works between events; narrative events add a temporary directional impulse.
  const reversion = clamp(-Math.log(ratio) * 0.003, -0.008, 0.008);
  const impulse = eventDirection * (event ? 0.025 : 0.006);
  const move = clamp((clamp(finite(noise, 0), -3, 3) * volatility * volatilityMultiplier * liquidity + drift + reversion + impulse + clamp(finite(orderPressure,0),-.003,.003)) * damping, -PRICE_RULES.maxReturn, PRICE_RULES.maxReturn);
  const newPrice = clamp(Math.round(price * (1 + move) * 100) / 100, floor, ceiling);
  const lastReturn = (newPrice - price) / price;
  const momentumCounter = lastReturn > 0 ? Math.max(0, state.momentumCounter) + 1 : lastReturn < 0 ? Math.min(0, state.momentumCounter) - 1 : 0;
  return { price: newPrice, event, state: { regime, regimeTicksLeft, drift, volatilityMultiplier,
    lastReturn, momentumCounter: clamp(momentumCounter, -100, 100),
    eventTicksLeft: Math.max(0, eventTicksLeft - 1), eventDirection,
    eventCooldownTicks } };
}
