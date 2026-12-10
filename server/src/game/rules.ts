export const ENGINE_LOCK = 739210;
export const ROUND_DAYS = 10;
export const cents = (n: number) => Math.round(n * 100) / 100;
export const strategies = ["News follower", "Momentum", "Value", "Contrarian", "Cautious", "Liquidity"] as const;
export function valuationBias(id:string){
 let hash=2166136261;for(const char of id)hash=Math.imul(hash^char.charCodeAt(0),16777619)>>>0;
 return .8+(hash%10001)/10000*.4;
}
export function decideBot(strategy: string, price: number, base: number, momentum: number, event: number, cash: number, shares: number, random = Math.random, valuation=1) {
  base*=valuation;
  let signal = 0, reason = "Providing two-way activity";
  if (strategy === "News follower") { signal = event; reason = event > 0 ? "Buying after positive company news" : "Reducing exposure after negative news"; }
  if (strategy === "Momentum") { signal = Math.sign(momentum); reason = signal > 0 ? "Following the recent rise" : "Following the recent decline"; }
  if (strategy === "Value") { signal = price < base * .9 ? 1 : price > base * 1.1 ? -1 : 0; reason = signal > 0 ? "Price is below its reference value" : "Price is above its reference value"; }
  if (strategy === "Contrarian") { signal = event ? -event : -Math.sign(momentum); reason = "Taking the other side of the prevailing reaction"; }
  if (strategy === "Cautious") { signal = event < 0 ? -1 : event > 0 && price < base * 1.2 ? 1 : 0; reason = signal > 0 ? "Small purchase after positive news" : "Cutting exposure to negative news"; }
  if (strategy === "Liquidity") signal = shares < 20 ? 1 : shares > 60 ? -1 : random() < .5 ? 1 : -1;
  // Finite position budgets prevent a whole cohort repeatedly piling all cash
  // into the same signal. Value investors scale exposure with their discount.
  const wealth=cash+shares*price;
  const allocation=strategy==='Value'?Math.max(.05,Math.min(.25,.1+(base/price-1)*.3)):strategy==='Cautious'?.55:.75;
  const capacity=Math.max(0,Math.floor(wealth*allocation/price)-shares);
  // Not every bot reacts every time; participation and order sizes vary.
  if (!signal || random() > .7 || price <= 0 || !Number.isFinite(price)) return null;
  const requested = strategy === "Cautious" ? 1 : 1 + Math.floor(random() * 4);
  const quantity = Math.min(requested, signal > 0 ? Math.min(Math.floor(cash / price),capacity) : shares);
  if (quantity < 1) return null;
  return { action: signal > 0 ? "BUY" : "SELL", quantity, reason, cash: cents(cash - signal * quantity * price), shares: shares + signal * quantity, signedQuantity: signal * quantity };
}
export function orderImpact(netShares: number) { return Math.max(-.003, Math.min(.003, netShares * .00015)); }
export function validateOrder(quantity: unknown) { return typeof quantity === "number" && Number.isSafeInteger(quantity) && quantity > 0 && quantity <= 1000000; }
